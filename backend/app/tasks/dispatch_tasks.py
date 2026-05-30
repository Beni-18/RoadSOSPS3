"""Celery tasks for offloaded emergency dispatching."""
from __future__ import annotations

import asyncio
from typing import Any

import structlog
from app.tasks.celery_app import celery_app
from app.services.dispatch import DispatchService
from app.services.locator import ServicesLocator
from app.config import settings

log = structlog.get_logger()

def _get_async_session_maker():
    from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
    engine = create_async_engine(settings.DATABASE_URL)
    return async_sessionmaker(engine, expire_on_commit=False)

def _get_redis():
    import redis.asyncio as aioredis
    return aioredis.from_url(settings.REDIS_URL, decode_responses=True)

@celery_app.task(name="dispatch.process_incident", queue="default", bind=True, max_retries=3)
def process_incident(self, incident_id: str, user_id: str | None = None) -> dict[str, Any]:
    """
    Background worker task to handle Twilio SMS/WA, FCM, and Service notifications.
    Runs an asyncio event loop to execute the async dispatch logic.
    """
    try:
        return asyncio.run(_async_process_incident(incident_id, user_id))
    except Exception as exc:
        log.error("dispatch.process_incident.error", incident_id=incident_id, error=str(exc))
        raise self.retry(exc=exc, countdown=5)


async def _async_process_incident(incident_id: str, user_id: str | None) -> dict[str, Any]:
    from sqlalchemy import select
    from app.models import Incident, User, EmergencyContact, MedicalProfile, IncidentEvent

    async_session = _get_async_session_maker()
    redis = _get_redis()

    async with async_session() as db:
        # 1. Fetch incident
        result = await db.execute(select(Incident).where(Incident.id == incident_id))
        incident = result.scalar_one_or_none()
        if not incident:
            log.error("Dispatch aborted: Incident not found", incident_id=incident_id)
            return {"error": "Incident not found"}

        # 2. Fetch user data
        user = None
        contacts = []
        medical = None
        if user_id:
            user_result = await db.execute(select(User).where(User.id == user_id))
            user = user_result.scalar_one_or_none()

            contacts_result = await db.execute(
                select(EmergencyContact).where(EmergencyContact.user_id == user_id)
            )
            contacts = contacts_result.scalars().all()

            medical_result = await db.execute(
                select(MedicalProfile).where(MedicalProfile.user_id == user_id)
            )
            medical = medical_result.scalar_one_or_none()

        # 3. Fetch nearby services
        locator = ServicesLocator()
        nearby_services = await locator.get_nearby_services(
            lat=incident.lat or 0,
            lng=incident.lng or 0,
            severity=incident.severity_tier,
            radius_km=settings.MAX_SOS_RADIUS_KM,
        )

        # 4. Dispatch!
        dispatch_svc = DispatchService(db, redis)
        dispatch_result = await dispatch_svc.dispatch(
            incident=incident,
            user=user,
            contacts=contacts,
            medical=medical,
            nearby_services=nearby_services,
        )

        # 5. Update Incident state
        incident.dispatched_to = [s.model_dump() if hasattr(s, 'model_dump') else s for s in nearby_services[:5]]
        incident.contacts_notified = len(contacts)

        event = IncidentEvent(
            incident_id=incident_id,
            event_type="sos_dispatched",
            status="dispatched",
            event_metadata={"channels": dispatch_result.get("channels", [])},
        )
        db.add(event)
        
        # Also publish real-time event to Redis for the Web Dashboard
        await redis.publish(
            "incidents:stream",
            f'{{"type": "INCIDENT_UPDATE", "incident_id": "{incident_id}", "status": "dispatching"}}'
        )
        
        await db.commit()

        await redis.aclose()

        return dispatch_result
