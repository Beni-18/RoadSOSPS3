"""Auth Pydantic schemas."""
from __future__ import annotations

from pydantic import BaseModel, Field


class OTPSendRequest(BaseModel):
    phone: str = Field(..., examples=["+91-9876543210"])


class OTPSendResponse(BaseModel):
    otp_sent: bool = True
    expires_in: int = 300


class OTPVerifyRequest(BaseModel):
    phone: str
    otp: str = Field(..., min_length=6, max_length=6)


class OTPVerifyResponse(BaseModel):
    access_token: str
    refresh_token: str
    user_id: str
    is_new_user: bool


class RefreshRequest(BaseModel):
    refresh_token: str


class RefreshResponse(BaseModel):
    access_token: str
