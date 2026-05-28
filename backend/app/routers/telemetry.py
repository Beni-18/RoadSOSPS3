"""Telemetry ingestion endpoint."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel
from typing import List, Optional
import structlog

from app.database import get_db
from app.dependencies import get_optional_user
from app.models import User

log = structlog.get_logger()
router = APIRouter()


class TelemetryEvent(BaseModel):
    event_type: str
    ml_score: Optional[float] = None
    label: Optional[str] = None
    road_segment_id: Optional[str] = None
    vehicle_type: Optional[str] = None
    timestamp: Optional[str] = None


class TelemetryBatch(BaseModel):
    session_id: str
    consent_version: str
    events: List[TelemetryEvent]


@router.post("/events")
async def ingest_telemetry(
    body: TelemetryBatch,
    db: AsyncSession = Depends(get_db),
    user: Optional[User] = Depends(get_optional_user),
):
    """Accept telemetry events for ML data flywheel."""
    log.info("Telemetry received",
             session=body.session_id,
             events=len(body.events),
             user_id=user.id if user else "anonymous")

    # In production: persist to telemetry_events table partitioned by month
    # For MVP: just log receipt
    return {"received": len(body.events), "session_id": body.session_id}
