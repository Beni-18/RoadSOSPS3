"""
SOS trigger, cancel, resolve, sync endpoints.
This is the most critical router — handles all emergency dispatch.
"""
import asyncio
import structlog
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, Field
from typing import Optional, List
import redis.asyncio as aioredis

from app.database import get_db
from app.dependencies import get_current_user, get_optional_user, get_redis
from app.models import User, Incident, IncidentEvent, EmergencyContact, MedicalProfile, Vehicle
from app.security import generate_incident_id
from app.config import settings
from app.services.dispatch import DispatchService
from app.services.severity import SeverityScorer
from app.services.locator import ServicesLocator

log = structlog.get_logger()
router = APIRouter()


# ─── SCHEMAS ──────────────────────────────────────────────────────────────────

class LocationIn(BaseModel):
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)
    accuracy_m: Optional[float] = None
    plus_code: Optional[str] = None
    road_name: Optional[str] = None


class SensorSnapshot(BaseModel):
    delta_v: Optional[float] = None
    impact_axis: Optional[str] = None
    pre_impact_speed: Optional[float] = None
    peak_accel: Optional[float] = None
    rms_accel: Optional[float] = None


class SOSTriggerRequest(BaseModel):
    device_id: str
    triggered_by: str = "auto_ml"  # auto_ml | manual | bystander
    severity_score: float = Field(..., ge=0, le=1)
    severity_tier: str  # noise | possible | probable | critical
    location: LocationIn
    sensor_snapshot: Optional[SensorSnapshot] = None
    vehicle_id: Optional[str] = None


class SOSCancelRequest(BaseModel):
    reason: str = "user_cancelled"


class SOSSyncRequest(BaseModel):
    packets: List[SOSTriggerRequest]


class DispatchedService(BaseModel):
    type: str
    name: str
    phone: Optional[str] = None
    distance_km: Optional[float] = None
    eta_minutes: Optional[int] = None
    status: str = "notified"


class SOSTriggerResponse(BaseModel):
    incident_id: str
    status: str = "dispatching"
    dispatched_to: List[DispatchedService] = []
    contacts_notified: int = 0
    bystander_url: str = ""
    severity_tier: str
    severity_score: float


# ─── SOS TRIGGER (CRITICAL ENDPOINT) ─────────────────────────────────────────

@router.post("/trigger", response_model=SOSTriggerResponse)
async def trigger_sos(
    body: SOSTriggerRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    user: Optional[User] = Depends(get_optional_user),
    redis: aioredis.Redis = Depends(get_redis),
):
    """
    Trigger emergency SOS. Authenticated or unauthenticated (offline recovery).
    Dedup: same device_id within 60s → 429.
    """
    log.info("SOS triggered",
             device_id=body.device_id,
             severity=body.severity_tier,
             score=body.severity_score,
             user_id=user.id if user else None)

    # ── 1. Redis dedup ───────────────────────────────────────────────────────────
    dedup_key = f"sos:dedup:{body.device_id}"
    if await redis.exists(dedup_key):
        raise HTTPException(
            status_code=429,
            detail="Duplicate SOS detected. Cooldown in effect.",
        )
    await redis.setex(dedup_key, settings.DEDUP_WINDOW_SECONDS, "1")

    # ── 2. Create incident ────────────────────────────────────────────────────
    incident_id = generate_incident_id()
    bystander_url = ""

    # Get vehicle QR for bystander URL
    if user and body.vehicle_id:
        result = await db.execute(
            select(Vehicle).where(Vehicle.id == body.vehicle_id, Vehicle.user_id == user.id)
        )
        vehicle = result.scalar_one_or_none()
        if vehicle:
            bystander_url = f"https://sos.roadsos.app/b/{vehicle.qr_code}"

    incident = Incident(
        id=incident_id,
        user_id=user.id if user else None,
        device_id=body.device_id,
        triggered_by=body.triggered_by,
        severity_score=body.severity_score,
        severity_tier=body.severity_tier,
        lat=body.location.lat,
        lng=body.location.lng,
        plus_code=body.location.plus_code,
        road_name=body.location.road_name,
        accuracy_m=body.location.accuracy_m,
        status="active",
        sensor_snapshot=body.sensor_snapshot.model_dump() if body.sensor_snapshot else None,
    )
    db.add(incident)
    await db.flush()

    # ── 3. Fetch nearby services ──────────────────────────────────────────────
    locator = ServicesLocator()
    nearby_services = await locator.get_nearby_services(
        lat=body.location.lat,
        lng=body.location.lng,
        severity=body.severity_tier,
        radius_km=settings.MAX_SOS_RADIUS_KM,
    )

    # ── 4. Get contacts (if authenticated) ────────────────────────────────────
    contacts = []
    medical = None
    if user:
        contacts_result = await db.execute(
            select(EmergencyContact).where(EmergencyContact.user_id == user.id)
        )
        contacts = contacts_result.scalars().all()

        medical_result = await db.execute(
            select(MedicalProfile).where(MedicalProfile.user_id == user.id)
        )
        medical = medical_result.scalar_one_or_none()

    # ── 5. Parallel dispatch ──────────────────────────────────────────────────
    dispatch_svc = DispatchService(db, redis)
    dispatch_result = await dispatch_svc.dispatch(
        incident=incident,
        user=user,
        contacts=contacts,
        medical=medical,
        nearby_services=nearby_services,
    )

    # Update incident with dispatch results
    incident.dispatched_to = [s.model_dump() if hasattr(s, 'model_dump') else s for s in nearby_services[:5]]
    incident.contacts_notified = len(contacts)
    await db.commit()

    # ── 6. Log event ──────────────────────────────────────────────────────────
    event = IncidentEvent(
        incident_id=incident_id,
        event_type="sos_triggered",
        status="dispatched",
        event_metadata={"channels": dispatch_result.get("channels", [])},
    )
    db.add(event)
    await db.commit()

    return SOSTriggerResponse(
        incident_id=incident_id,
        status="dispatching",
        dispatched_to=[
            DispatchedService(
                type=s.get("type", "hospital"),
                name=s.get("name", "Unknown"),
                phone=s.get("phone"),
                distance_km=s.get("distance_km"),
                eta_minutes=s.get("eta_minutes"),
            )
            for s in (nearby_services[:5] if nearby_services else [])
        ],
        contacts_notified=len(contacts),
        bystander_url=bystander_url,
        severity_tier=body.severity_tier,
        severity_score=body.severity_score,
    )


# ─── SOS CANCEL ───────────────────────────────────────────────────────────────

@router.post("/{incident_id}/cancel")
async def cancel_sos(
    incident_id: str,
    body: SOSCancelRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Incident).where(
            Incident.id == incident_id,
            Incident.user_id == user.id,  # FIX: enforce ownership
        )
    )
    incident = result.scalar_one_or_none()
    if not incident:
        raise HTTPException(404, "Incident not found")

    if incident.status in ("cancelled", "resolved"):
        raise HTTPException(400, f"Incident is already {incident.status}")

    incident.status = "cancelled"
    incident.resolution_type = "user_cancelled"
    incident.resolved_at = datetime.now(timezone.utc)

    # Log cancel event (negative label for ML training)
    event = IncidentEvent(
        incident_id=incident_id,
        event_type="sos_cancelled",
        status="cancelled",
        event_metadata={"reason": body.reason, "label": "negative"},
    )
    db.add(event)
    await db.commit()

    log.info("SOS cancelled", incident_id=incident_id, reason=body.reason)
    return {"cancelled": True, "incident_id": incident_id}



# ─── SOS RESOLVE ──────────────────────────────────────────────────────────────

@router.post("/{incident_id}/resolve")
async def resolve_sos(
    incident_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Incident).where(
            Incident.id == incident_id,
            Incident.user_id == user.id,  # FIX: enforce ownership
        )
    )
    incident = result.scalar_one_or_none()
    if not incident:
        raise HTTPException(404, "Incident not found")

    if incident.status == "resolved":
        raise HTTPException(400, "Incident is already resolved")

    incident.status = "resolved"
    incident.resolution_type = "services_arrived"
    incident.resolved_at = datetime.now(timezone.utc)

    event = IncidentEvent(
        incident_id=incident_id,
        event_type="sos_resolved",
        status="resolved",
        event_metadata={"label": "positive"},
    )
    db.add(event)
    await db.commit()

    return {"resolved": True, "incident_id": incident_id}



# ─── SOS SYNC (offline batch) ─────────────────────────────────────────────────

@router.post("/sync")
async def sync_offline_sos(
    body: SOSSyncRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    user: Optional[User] = Depends(get_optional_user),
    redis: aioredis.Redis = Depends(get_redis),
):
    """Process offline-queued SOS packets in batch."""
    synced = 0
    failed = 0

    for packet in body.packets:
        # Each packet gets its own transaction — one failure doesn't abort all
        try:
            dedup_key = f"sos:dedup:{packet.device_id}:sync"
            already_exists = await redis.exists(dedup_key)
            if already_exists:
                synced += 1  # Already processed
                continue

            await redis.setex(dedup_key, 3600, "1")  # 1-hour dedup for synced packets

            incident_id = generate_incident_id()
            incident = Incident(
                id=incident_id,
                user_id=user.id if user else None,
                device_id=packet.device_id,
                triggered_by="offline_sync",
                severity_score=packet.severity_score,
                severity_tier=packet.severity_tier,
                lat=packet.location.lat,
                lng=packet.location.lng,
                status="synced",
                sensor_snapshot=packet.sensor_snapshot.model_dump() if packet.sensor_snapshot else None,
            )
            db.add(incident)
            await db.flush()
            await db.commit()
            synced += 1
        except Exception as e:
            log.error("Offline sync packet failed", error=str(e), device_id=packet.device_id)
            await db.rollback()
            failed += 1

    return {"synced": synced, "failed": failed}

