"""Scheduled cleanup tasks — GPS data retention and hazard expiry.

Retention Policy:
  - location_pings older than 24 hours → DELETE (GDPR + performance)
  - hazards with expires_at < NOW()    → DELETE (stale hazard reports)

Tasks run via Celery Beat on a schedule defined in celery_app.py.
Batch deletion prevents table-level locks and keeps rows at manageable size.
"""
from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any

import structlog

from app.tasks.celery_app import celery_app

log = structlog.get_logger()

# Maximum rows to delete in a single batch to avoid table locks
_BATCH_SIZE = 10_000


def _get_sync_engine():
    """Return a sync SQLAlchemy engine (psycopg2) for use inside Celery workers."""
    from sqlalchemy import create_engine
    from app.config import settings

    # Celery workers are synchronous; replace asyncpg driver with psycopg2
    sync_url = settings.DATABASE_URL.replace("+asyncpg", "+psycopg2").replace("+psycopg", "+psycopg2")
    return create_engine(sync_url, pool_pre_ping=True, pool_size=2, max_overflow=0)


@celery_app.task(
    name="cleanup.purge_old_locations",
    queue="default",
    bind=True,
    max_retries=3,
    default_retry_delay=300,  # 5 min between retries
)
def purge_old_locations(self) -> dict[str, Any]:
    """Delete location_pings records older than 24 hours.

    Uses batch deletion (BATCH_SIZE rows at a time) to:
      - Prevent table-level locks that block active writes
      - Allow autovacuum to reclaim pages progressively
      - Keep individual transactions short

    Returns a metrics dict compatible with Celery result storage.
    """
    from sqlalchemy import text

    start_ts = time.monotonic()
    total_deleted = 0

    try:
        engine = _get_sync_engine()

        with engine.begin() as conn:
            # Safety check: ensure table exists before operating
            table_exists = conn.execute(
                text(
                    "SELECT EXISTS ("
                    "  SELECT 1 FROM information_schema.tables"
                    "  WHERE table_name = 'location_pings'"
                    ")"
                )
            ).scalar()

            if not table_exists:
                log.warning("cleanup.purge_old_locations: table does not exist yet — skipping")
                return {"deleted": 0, "duration_ms": 0.0, "skipped": True}

        # Batch delete loop — each iteration is its own transaction
        while True:
            with engine.begin() as conn:
                result = conn.execute(
                    text(
                        "DELETE FROM location_pings "
                        "WHERE id IN ("
                        "  SELECT id FROM location_pings "
                        "  WHERE created_at < NOW() - INTERVAL '24 hours' "
                        f"  LIMIT {_BATCH_SIZE}"
                        ")"
                    )
                )
                rows = result.rowcount

            total_deleted += rows
            log.info(
                "cleanup.purge_old_locations.batch",
                batch_deleted=rows,
                total_so_far=total_deleted,
            )

            if rows < _BATCH_SIZE:
                # No more rows to delete in this run
                break

        duration_ms = (time.monotonic() - start_ts) * 1000
        metrics = {
            "deleted": total_deleted,
            "duration_ms": round(duration_ms, 2),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        log.info("cleanup.purge_old_locations.done", **metrics)
        return metrics

    except Exception as exc:
        log.error("cleanup.purge_old_locations.error", error=str(exc))
        raise self.retry(exc=exc)


@celery_app.task(
    name="cleanup.purge_expired_hazards",
    queue="default",
    bind=True,
    max_retries=3,
    default_retry_delay=300,
)
def purge_expired_hazards(self) -> dict[str, Any]:
    """Delete hazards whose expires_at timestamp has passed.

    Hazards that were never given an expiry (expires_at IS NULL) are
    permanent and will not be deleted by this task.
    """
    from sqlalchemy import text

    start_ts = time.monotonic()

    try:
        engine = _get_sync_engine()

        with engine.begin() as conn:
            result = conn.execute(
                text(
                    "DELETE FROM hazards "
                    "WHERE expires_at IS NOT NULL "
                    "AND expires_at < NOW()"
                )
            )
            total_deleted = result.rowcount

        duration_ms = (time.monotonic() - start_ts) * 1000
        metrics = {
            "deleted": total_deleted,
            "duration_ms": round(duration_ms, 2),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        log.info("cleanup.purge_expired_hazards.done", **metrics)
        return metrics

    except Exception as exc:
        log.error("cleanup.purge_expired_hazards.error", error=str(exc))
        raise self.retry(exc=exc)
