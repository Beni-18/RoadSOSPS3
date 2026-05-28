"""Auth router: OTP send/verify/refresh."""
import asyncio
import re
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, field_validator
import redis.asyncio as aioredis
import structlog

from app.database import get_db
from app.dependencies import get_redis
from app.models import User, OTPCode
from app.security import create_access_token, create_refresh_token, decode_token, generate_otp
from app.config import settings

log = structlog.get_logger()
router = APIRouter()

PHONE_RE = re.compile(r"^\+?[1-9]\d{6,14}$")


class OTPSendRequest(BaseModel):
    phone: str

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        v = v.strip()
        if not PHONE_RE.match(v):
            raise ValueError("Invalid phone number format. Use E.164 format e.g. +919876543210")
        return v


class OTPVerifyRequest(BaseModel):
    phone: str
    otp: str

    @field_validator("otp")
    @classmethod
    def validate_otp(cls, v: str) -> str:
        v = v.strip()
        if not v.isdigit() or len(v) != 6:
            raise ValueError("OTP must be exactly 6 digits")
        return v


class TokenRefreshRequest(BaseModel):
    refresh_token: str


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

    otp = settings.OTP_BYPASS_CODE if settings.SKIP_SMS_IN_DEV else generate_otp()

    # Store in Redis (5 min expiry)
    await redis.setex(f"otp:{phone}", 300, otp)

    if not settings.SKIP_SMS_IN_DEV:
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

    log.info("OTP sent", phone=phone, dev_mode=settings.SKIP_SMS_IN_DEV)

    response: dict = {"otp_sent": True, "expires_in": 300}
    # Only expose OTP hint in development
    if settings.SKIP_SMS_IN_DEV and settings.ENVIRONMENT != "production":
        response["dev_hint"] = otp
    return response


@router.post("/otp/verify")
async def verify_otp(
    body: OTPVerifyRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    phone = body.phone.strip()
    stored_otp = await redis.get(f"otp:{phone}")

    if not stored_otp or stored_otp != body.otp:
        raise HTTPException(400, "Invalid or expired OTP")

    await redis.delete(f"otp:{phone}")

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

