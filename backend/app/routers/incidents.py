"""Incidents history and details."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from app.database import get_db
from app.dependencies import get_current_user
from app.models import User, Incident, IncidentEvent

router = APIRouter()


@router.get("")
async def list_incidents(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    result = await db.execute(
        select(Incident)
        .where(Incident.user_id == user.id)
        .order_by(desc(Incident.created_at))
        .limit(limit)
        .offset(offset)
    )
    incidents = result.scalars().all()
    return {
        "incidents": [
            {
                "id": i.id,
                "severity_tier": i.severity_tier,
                "severity_score": i.severity_score,
                "status": i.status,
                "lat": i.lat,
                "lng": i.lng,
                "created_at": i.created_at.isoformat() if i.created_at else None,
                "contacts_notified": i.contacts_notified,
                "dispatched_to": i.dispatched_to or [],
            }
            for i in incidents
        ],
        "total": len(incidents),
        "limit": limit,
        "offset": offset,
    }


@router.get("/{incident_id}")
async def get_incident(
    incident_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Incident).where(
            Incident.id == incident_id,
            Incident.user_id == user.id,  # FIX: ownership check
        )
    )
    incident = result.scalar_one_or_none()
    if not incident:
        raise HTTPException(404, "Incident not found")

    # FIX: Serialize to dict — do not return raw ORM object
    return {
        "id": incident.id,
        "severity_tier": incident.severity_tier,
        "severity_score": incident.severity_score,
        "status": incident.status,
        "triggered_by": incident.triggered_by,
        "lat": incident.lat,
        "lng": incident.lng,
        "plus_code": incident.plus_code,
        "road_name": incident.road_name,
        "accuracy_m": incident.accuracy_m,
        "dispatched_to": incident.dispatched_to or [],
        "contacts_notified": incident.contacts_notified,
        "sensor_snapshot": incident.sensor_snapshot,
        "created_at": incident.created_at.isoformat() if incident.created_at else None,
        "resolved_at": incident.resolved_at.isoformat() if incident.resolved_at else None,
        "resolution_type": incident.resolution_type,
    }


@router.get("/{incident_id}/report")
async def get_incident_report(
    incident_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Returns report URL (async generation via Celery in production)."""
    # Verify ownership before returning report link
    result = await db.execute(
        select(Incident.id).where(
            Incident.id == incident_id,
            Incident.user_id == user.id,
        )
    )
    if not result.scalar_one_or_none():
        raise HTTPException(404, "Incident not found")
    return {"report_url": f"/reports/{incident_id}.pdf", "status": "generating"}

