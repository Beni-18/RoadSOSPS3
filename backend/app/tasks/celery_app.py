"""Celery application — bound to Redis broker/result backend."""
from celery import Celery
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
)

# Autodiscover tasks in app.tasks package
celery_app.autodiscover_tasks(["app.tasks"])
