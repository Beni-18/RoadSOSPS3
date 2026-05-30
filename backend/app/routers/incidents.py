"""Incidents history and details."""
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
import redis.asyncio as aioredis
from app.database import get_db
from app.dependencies import get_current_user, get_redis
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


@router.get("/active/map")
async def get_active_map_incidents(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Returns un-paginated lightweight coordinates for the Live Map."""
    # Note: In a real fleet dashboard, this would bypass user_id for admins.
    result = await db.execute(
        select(Incident)
        .where(Incident.user_id == user.id, Incident.status == "active")
    )
    incidents = result.scalars().all()
    return [
        {
            "id": i.id,
            "lat": i.lat,
            "lng": i.lng,
            "severity_tier": i.severity_tier,
            "status": i.status,
            "road_name": i.road_name,
        }
        for i in incidents
    ]


@router.get("/stream")
async def incident_stream(
    user: User = Depends(get_current_user),
    redis: aioredis.Redis = Depends(get_redis),
):
    """Server-Sent Events (SSE) stream for real-time dashboard updates."""
    async def event_generator():
        pubsub = redis.pubsub()
        await pubsub.subscribe("incidents:stream")
        try:
            async for message in pubsub.listen():
                if message["type"] == "message":
                    # SSE standard format
                    yield f"data: {message['data']}\n\n"
        finally:
            await pubsub.unsubscribe("incidents:stream")
            await pubsub.close()

    return StreamingResponse(event_generator(), media_type="text/event-stream")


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

