"""Hazards, Incidents, Telemetry routers."""
# hazards.py
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timedelta, timezone

from app.database import get_db
from app.dependencies import get_current_user, get_optional_user
from app.models import User, Hazard

router = APIRouter()


class HazardReportRequest(BaseModel):
    type: str  # pothole | animal | accident | waterlogging | other
    lat: float
    lng: float
    severity: int = 1


@router.get("")
async def get_hazards(
    lat: float = Query(...),
    lng: float = Query(...),
    radius_km: float = Query(5),
    db: AsyncSession = Depends(get_db),
):
    # Simple bounding box query (PostGIS would be better but works for MVP)
    delta = radius_km / 111.0
    result = await db.execute(
        select(Hazard).where(
            Hazard.lat.between(lat - delta, lat + delta),
            Hazard.lng.between(lng - delta, lng + delta),
            Hazard.expires_at > datetime.now(timezone.utc),
        )
    )
    hazards = result.scalars().all()
    return {
        "hazards": [
            {
                "id": h.id,
                "type": h.type,
                "lat": h.lat,
                "lng": h.lng,
                "severity": h.severity,
                "reported_count": h.reported_count,
            }
            for h in hazards
        ]
    }


@router.post("/report")
async def report_hazard(
    body: HazardReportRequest,
    db: AsyncSession = Depends(get_db),
    user: Optional[User] = Depends(get_optional_user),
):
    hazard = Hazard(
        type=body.type,
        lat=body.lat,
        lng=body.lng,
        severity=body.severity,
        reported_by=user.id if user else None,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=2),
    )
    db.add(hazard)
    await db.commit()
    return {"hazard_id": hazard.id}
