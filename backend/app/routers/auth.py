"""Auth router: OTP send/verify/refresh."""
import asyncio
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import redis.asyncio as aioredis
import structlog

from app.database import get_db
from app.dependencies import get_redis
from app.models import User
from app.security import create_access_token, create_refresh_token, decode_token, generate_otp
from app.config import settings
from app.schemas.auth import (
    OTPSendRequest,
    OTPVerifyRequest,
    RefreshRequest as TokenRefreshRequest,
)

log = structlog.get_logger()
router = APIRouter()

# ── Helper: check if OTP bypass is allowed ───────────────────────────────────
def _otp_bypass_allowed() -> bool:
    """OTP bypass requires BOTH development environment AND explicit flag."""
    return settings.ENVIRONMENT == "development" and settings.ALLOW_OTP_BYPASS


@router.post("/otp/send")
async def send_otp(
    body: OTPSendRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    phone = body.phone

    # ── Rate limiting: max 3 OTP requests per phone per minute ──
    rate_key = f"otp:rate:{phone}"
    count = await redis.incr(rate_key)
    if count == 1:
        await redis.expire(rate_key, 60)
    if count > settings.RATE_LIMIT_OTP_PER_MINUTE:
        raise HTTPException(status_code=429, detail="Too many OTP requests. Please wait 1 minute.")

    # Use bypass code ONLY when both conditions are met
    use_bypass = _otp_bypass_allowed() and settings.SKIP_SMS_IN_DEV
    otp = settings.OTP_BYPASS_CODE if use_bypass else generate_otp()

    # Store in Redis (5 min expiry)
    await redis.setex(f"otp:{phone}", 300, otp)

    if not use_bypass:
        # Send real OTP via Twilio (sync client → run in threadpool)
        try:
            from twilio.rest import Client
            client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
            await asyncio.to_thread(
                client.messages.create,
                body=f"Your RoadSOS OTP: {otp}. Valid for 5 minutes.",
                from_=settings.TWILIO_PHONE_NUMBER,
                to=phone,
            )
        except Exception as e:
            log.error("OTP SMS failed", phone=phone, error=str(e))
            # Don't leak the OTP on error
            raise HTTPException(status_code=503, detail="SMS service temporarily unavailable. Please try again.")

    log.info("OTP sent", phone=phone, dev_mode=use_bypass)

    response: dict = {"otp_sent": True, "expires_in": 300}
    # Only expose OTP hint when bypass is explicitly allowed in development
    if use_bypass and _otp_bypass_allowed():
        response["dev_hint"] = otp
    return response


@router.post("/otp/verify")
async def verify_otp(
    body: OTPVerifyRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    phone = body.phone.strip()

    # ── Lockout check: 10 failed attempts → 15-min lock ──────────────────────
    lockout_key = f"otp:lockout:{phone}"
    if await redis.exists(lockout_key):
        ttl = await redis.ttl(lockout_key)
        raise HTTPException(
            status_code=429,
            detail=f"Too many failed attempts. Account locked for {max(ttl, 1)} seconds. Try again later.",
        )

    # ── Rate limiting: max 5 verify attempts per phone per minute ─────────────
    verify_rate_key = f"otp:verify_rate:{phone}"
    rate_count = await redis.incr(verify_rate_key)
    if rate_count == 1:
        await redis.expire(verify_rate_key, 60)
    if rate_count > 5:
        raise HTTPException(status_code=429, detail="Too many verification attempts. Please wait 1 minute.")

    stored_otp = await redis.get(f"otp:{phone}")

    if not stored_otp or stored_otp != body.otp:
        # ── Track total failures for lockout ──────────────────────────────────
        fail_key = f"otp:fail_total:{phone}"
        fail_count = await redis.incr(fail_key)
        if fail_count == 1:
            await redis.expire(fail_key, 900)  # 15-min window
        if fail_count >= 10:
            await redis.setex(lockout_key, 900, "locked")  # 15-min lockout
            await redis.delete(fail_key)
            log.warning("OTP lockout activated", phone=phone)
            raise HTTPException(
                status_code=429,
                detail="Too many failed attempts. Account locked for 15 minutes.",
            )
        raise HTTPException(400, "Invalid or expired OTP")

    # ── Success: clean up rate-limit / failure counters ────────────────────────
    await redis.delete(f"otp:{phone}", verify_rate_key, f"otp:fail_total:{phone}")

    # Get or create user
    result = await db.execute(select(User).where(User.phone == phone))
    user = result.scalar_one_or_none()
    is_new = False

    if not user:
        user = User(phone=phone)
        db.add(user)
        await db.flush()
        is_new = True

    await db.commit()

    return {
        "access_token": create_access_token(user.id),
        "refresh_token": create_refresh_token(user.id),
        "token_type": "bearer",
        "user_id": user.id,
        "is_new_user": is_new,
    }


@router.post("/refresh")
async def refresh_token(body: TokenRefreshRequest, db: AsyncSession = Depends(get_db)):
    payload = decode_token(body.refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise HTTPException(401, "Invalid refresh token")

    user_id = payload["sub"]
    result = await db.execute(select(User).where(User.id == user_id, User.is_active == True))
    if not result.scalar_one_or_none():
        raise HTTPException(401, "User not found or deactivated")

    return {
        "access_token": create_access_token(user_id),
        "token_type": "bearer",
    }
