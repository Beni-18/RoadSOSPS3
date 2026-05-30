"""Celery tasks package."""
from app.tasks.celery_app import celery_app
from app.tasks.incident_tasks import generate_incident_report, export_training_labels
from app.tasks.cleanup_tasks import purge_old_locations, purge_expired_hazards  # noqa: F401
from app.tasks.dispatch_tasks import process_incident

__all__ = [
    "celery_app",
    "generate_incident_report",
    "export_training_labels",
    "purge_old_locations",
    "purge_expired_hazards",
    "process_incident",
]
