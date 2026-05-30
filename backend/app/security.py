"""Security utilities: JWT + password hashing."""
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional
import jwt as pyjwt
from jwt.exceptions import PyJWTError
from app.config import settings


def create_access_token(user_id: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {"sub": user_id, "exp": expire, "type": "access"}
    return pyjwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    payload = {"sub": user_id, "exp": expire, "type": "refresh"}
    return pyjwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_bystander_token(qr_code: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=15)
    payload = {"sub": qr_code, "exp": expire, "type": "bystander"}
    return pyjwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> Optional[dict]:
    try:
        return pyjwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except PyJWTError:
        return None


def generate_otp() -> str:
    return str(secrets.randbelow(900000) + 100000)


def generate_incident_id() -> str:
    """e.g. INC-A3F8B2"""
    suffix = secrets.token_hex(3).upper()
    return f"INC-{suffix}"


def generate_qr_code() -> str:
    """Generate a cryptographically secure UUID-based QR token.

    Format: QR-{uuid4} — 122 bits of entropy, impossible to enumerate.
    Example: QR-550e8400-e29b-41d4-a716-446655440000

    Legacy format QR-{8 hex chars} remains supported for backward
    compatibility via the validation regex in bystander router.
    """
    return f"QR-{uuid.uuid4()}"
