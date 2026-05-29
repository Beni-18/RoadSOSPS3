"""Auth Pydantic schemas."""
from __future__ import annotations

import re

from pydantic import BaseModel, Field, field_validator

PHONE_RE = re.compile(r"^\+?[1-9]\d{6,14}$")


class OTPSendRequest(BaseModel):
    phone: str = Field(..., examples=["+91-9876543210"])

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        v = v.strip()
        if not PHONE_RE.match(v):
            raise ValueError("Invalid phone number format. Use E.164 format e.g. +919876543210")
        return v


class OTPSendResponse(BaseModel):
    otp_sent: bool = True
    expires_in: int = 300


class OTPVerifyRequest(BaseModel):
    phone: str
    otp: str = Field(..., min_length=6, max_length=6)

    @field_validator("otp")
    @classmethod
    def validate_otp(cls, v: str) -> str:
        v = v.strip()
        if not v.isdigit() or len(v) != 6:
            raise ValueError("OTP must be exactly 6 digits")
        return v


class OTPVerifyResponse(BaseModel):
    access_token: str
    refresh_token: str
    user_id: str
    is_new_user: bool


class RefreshRequest(BaseModel):
    refresh_token: str


class RefreshResponse(BaseModel):
    access_token: str
