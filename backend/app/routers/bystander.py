"""Bystander portal backend — no auth required."""
import re
import structlog
from fastapi import APIRouter, HTTPException, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, field_validator
from typing import Optional

from app.database import get_db
from app.models import Vehicle, User, MedicalProfile, EmergencyContact, Incident, IncidentEvent
from app.security import create_bystander_token, decode_token, generate_incident_id
from app.services.dispatch import DispatchService, EMERGENCY_NUMBERS
from app.services.locator import ServicesLocator
from app.utils.country_config import detect_country, get_emergency_numbers
from app.dependencies import get_redis
from app.config import settings
import redis.asyncio as aioredis

log = structlog.get_logger()
router = APIRouter()

# ── QR Code validation patterns ──────────────────────────────────────────────
# New format: QR-{uuid4}  e.g. QR-550e8400-e29b-41d4-a716-446655440000 (39 chars)
_QR_UUID_PATTERN = re.compile(
    r'^QR-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
    re.IGNORECASE,
)
# Legacy format: QR-{8 HEX}  e.g. QR-A3F8B2C1 (backward compatibility)
_QR_LEGACY_PATTERN = re.compile(r'^QR-[0-9A-F]{8}$')


class BystanderLocation(BaseModel):
    lat: float
    lng: float

    @field_validator("lat")
    @classmethod
    def validate_lat(cls, v: float) -> float:
        if not -90 <= v <= 90:
            raise ValueError("lat must be between -90 and 90")
        return v

    @field_validator("lng")
    @classmethod
    def validate_lng(cls, v: float) -> float:
        if not -180 <= v <= 180:
            raise ValueError("lng must be between -180 and 180")
        return v


class BystanderSOSRequest(BaseModel):
    # Accept both field names for PWA/mobile compatibility
    bystander_sos_token: Optional[str] = None
    token: Optional[str] = None  # PWA sends this field
    bystander_location: Optional[BystanderLocation] = None
    location: Optional[BystanderLocation] = None  # PWA sends this field
    description: Optional[str] = None

    def get_token(self) -> Optional[str]:
        return self.bystander_sos_token or self.token

    def get_location(self) -> Optional[BystanderLocation]:
        return self.bystander_location or self.location


def _get_client_ip(request: Request) -> str:
    """Extract client IP, respecting X-Forwarded-For behind a proxy."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.get("/{qr_code}")
async def get_victim_info(
    qr_code: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    """
    Public endpoint — no auth.
    Returns non-sensitive medical info for emergency responders.
    """
    # ── Rate limiting: 10 requests per minute per IP ──────────────────────────
    client_ip = _get_client_ip(request)
    rate_key = f"bystander:rate:{client_ip}"
    rate_count = await redis.incr(rate_key)
    if rate_count == 1:
        await redis.expire(rate_key, 60)
    if rate_count > 10:
        raise HTTPException(
            status_code=429,
            detail="Too many requests. Please wait 1 minute.",
        )

    # Validate QR code format — accept UUID or legacy hex tokens.
    # This prevents enumeration of internal database IDs.
    if not (_QR_UUID_PATTERN.match(qr_code) or _QR_LEGACY_PATTERN.match(qr_code)):
        raise HTTPException(404, "QR code not found or expired")

    # Find vehicle by QR code
    result = await db.execute(
        select(Vehicle).where(Vehicle.qr_code == qr_code)
    )
    vehicle = result.scalar_one_or_none()
    if not vehicle:
        raise HTTPException(404, "QR code not found or expired")

    # Get user
    user_result = await db.execute(select(User).where(User.id == vehicle.user_id, User.is_active == True))
    user = user_result.scalar_one_or_none()
    if not user:
        raise HTTPException(404, "User not found")

    # Get medical profile
    medical_result = await db.execute(
        select(MedicalProfile).where(MedicalProfile.user_id == user.id)
    )
    medical = medical_result.scalar_one_or_none()

    # Get emergency contacts (masked)
    contacts_result = await db.execute(
        select(EmergencyContact).where(EmergencyContact.user_id == user.id)
    )
    contacts = contacts_result.scalars().all()

    # Mask phone numbers for privacy
    from app.utils.geo import mask_phone

    # Generate 15-min bystander token
    bystander_token = create_bystander_token(qr_code)

    # Safely extract first name — handle None, empty, or whitespace-only names
    name_stripped = (user.name or "").strip()
    victim_first_name = name_stripped.split()[0] if name_stripped else "Unknown"

    return {
        "victim_name": victim_first_name,
        "blood_group": medical.blood_group if medical else None,
        "critical_allergies": (medical.allergies[:3] if medical and medical.allergies else []),
        "conditions": (medical.conditions[:3] if medical and medical.conditions else []),
        "medications": (medical.medications[:2] if medical and medical.medications else []),
        "emergency_contacts": [
            {"name": c.name, "phone_masked": mask_phone(c.phone)}
            for c in contacts[:2]
        ],
        # FIX: Use EMERGENCY_NUMBERS dict directly since detect_country needs lat/lng we don't have here
        "emergency_numbers": EMERGENCY_NUMBERS.get("IN", EMERGENCY_NUMBERS["IN"]),
        "vehicle_type": vehicle.type,
        "first_aid_guide": "/first-aid",
        "bystander_sos_token": bystander_token,
    }



@router.post("/{qr_code}/sos")
async def bystander_trigger_sos(
    qr_code: str,
    body: BystanderSOSRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    """Bystander triggers SOS — validates token, creates incident, dispatches."""
    # Validate bystander token (accept both field names)
    token = body.get_token()
    if not token:
        raise HTTPException(400, "bystander_sos_token is required")

    payload = decode_token(token)
    if not payload or payload.get("type") != "bystander" or payload.get("sub") != qr_code:
        raise HTTPException(401, "Invalid or expired bystander token")

    # Find vehicle → user
    result = await db.execute(select(Vehicle).where(Vehicle.qr_code == qr_code))
    vehicle = result.scalar_one_or_none()
    if not vehicle:
        raise HTTPException(404, "QR code not found")

    user_result = await db.execute(select(User).where(User.id == vehicle.user_id))
    user = user_result.scalar_one_or_none()

    # Get contacts + medical
    contacts_result = await db.execute(
        select(EmergencyContact).where(EmergencyContact.user_id == vehicle.user_id)
    )
    contacts = contacts_result.scalars().all()

    medical_result = await db.execute(
        select(MedicalProfile).where(MedicalProfile.user_id == vehicle.user_id)
    )
    medical = medical_result.scalar_one_or_none()

    # FIX: Use validated location or None (not 0,0 which is Gulf of Guinea)
    loc = body.get_location()
    lat = loc.lat if loc else None
    lng = loc.lng if loc else None

    # Detect country for correct emergency numbers
    country_emergency = EMERGENCY_NUMBERS.get("IN")
    if lat is not None and lng is not None:
        from app.utils.country_config import detect_country, get_emergency_numbers
        country = detect_country(lat, lng)
        country_emergency = get_emergency_numbers(country)
    ambulance_number = (country_emergency or {}).get("ambulance", "108")

    # Create incident
    incident_id = generate_incident_id()
    incident = Incident(
        id=incident_id,
        user_id=vehicle.user_id,
        device_id=f"bystander-{qr_code}",
        triggered_by="bystander",
        severity_score=0.90,
        severity_tier="critical",
        lat=lat,
        lng=lng,
        status="active",
    )
    db.add(incident)
    await db.flush()

    # Dispatch
    dispatch_svc = DispatchService(db, redis)
    await dispatch_svc.dispatch(
        incident=incident,
        user=user,
        contacts=contacts,
        medical=medical,
        nearby_services=[],
    )

    await db.commit()

    log.info("Bystander SOS triggered", incident_id=incident_id, qr_code=qr_code)

    return {
        "incident_id": incident_id,
        "dispatched": True,
        "message": "Emergency services have been alerted. Help is on the way.",
        "emergency_number": ambulance_number,
    }
