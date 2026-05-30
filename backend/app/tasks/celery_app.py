"""Celery application — bound to Redis broker/result backend."""
from celery import Celery
from celery.schedules import crontab
from app.config import settings

celery_app = Celery(
    "roadsos",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_default_queue="default",
    task_queues={
        "default": {},
        "reports": {},
        "ml": {},
    },
    # ── Scheduled cleanup jobs ─────────────────────────────────────────────────
    beat_schedule={
        # Delete GPS pings older than 24 hours — runs daily at 2 AM UTC
        "purge-old-location-pings-daily": {
            "task": "cleanup.purge_old_locations",
            "schedule": crontab(hour=2, minute=0),
        },
        # Delete expired hazard reports — runs every hour
        "purge-expired-hazards-hourly": {
            "task": "cleanup.purge_expired_hazards",
            "schedule": crontab(minute=0),
        },
    },
)

# Autodiscover tasks in app.tasks package
celery_app.autodiscover_tasks(["app.tasks"])
