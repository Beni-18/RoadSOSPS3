"""Celery tasks for incident processing."""
from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import List, Optional

from app.tasks.celery_app import celery_app


@celery_app.task(name="generate_incident_report", queue="reports", bind=True, max_retries=3)
def generate_incident_report(self, incident_id: str) -> dict:
    """
    Fetch incident from DB (sync) and generate a text report.
    Returns a dict with the report text and metadata.
    """
    from sqlalchemy import create_engine, text
    from app.config import settings

    # Use sync driver for Celery worker (replace asyncpg with psycopg2)
    sync_url = settings.DATABASE_URL.replace("+asyncpg", "+psycopg2")
    engine = create_engine(sync_url)

    try:
        with engine.connect() as conn:
            row = conn.execute(
                text(
                    "SELECT id, user_id, triggered_by, severity_score, severity_tier, "
                    "lat, lng, plus_code, road_name, status, contacts_notified, "
                    "created_at, resolved_at, resolution_type, sensor_snapshot "
                    "FROM incidents WHERE id = :id"
                ),
                {"id": incident_id},
            ).fetchone()

            if not row:
                return {"error": f"Incident {incident_id} not found"}

            # Fetch events
            events = conn.execute(
                text(
                    "SELECT event_type, channel, status, created_at "
                    "FROM incident_events WHERE incident_id = :id ORDER BY created_at"
                ),
                {"id": incident_id},
            ).fetchall()

        # Build text report
        created = row.created_at.isoformat() if row.created_at else "N/A"
        resolved = row.resolved_at.isoformat() if row.resolved_at else "Ongoing"
        lat = row.lat or 0
        lng = row.lng or 0

        report_lines = [
            f"═══════════════════════════════════════════",
            f"  ROADSOS INCIDENT REPORT",
            f"  Incident ID: {row.id}",
            f"═══════════════════════════════════════════",
            f"",
            f"Severity:        {row.severity_tier} ({row.severity_score:.2f})",
            f"Triggered By:    {row.triggered_by}",
            f"Status:          {row.status}",
            f"Created:         {created}",
            f"Resolved:        {resolved}",
            f"Resolution:      {row.resolution_type or 'N/A'}",
            f"",
            f"── Location ──────────────────────────────",
            f"Coordinates:     {lat:.6f}, {lng:.6f}",
            f"Plus Code:       {row.plus_code or 'N/A'}",
            f"Road:            {row.road_name or 'N/A'}",
            f"Maps:            https://maps.google.com/?q={lat},{lng}",
            f"",
            f"── Dispatch ──────────────────────────────",
            f"Contacts Notified: {row.contacts_notified}",
            f"",
            f"── Timeline ──────────────────────────────",
        ]

        for ev in events:
            ev_time = ev.created_at.isoformat() if ev.created_at else "?"
            report_lines.append(
                f"  [{ev_time}] {ev.event_type} via {ev.channel or 'system'} → {ev.status}"
            )

        if not events:
            report_lines.append("  No events recorded.")

        report_lines.append(f"")
        report_lines.append(f"═══════════════════════════════════════════")
        report_lines.append(f"  Generated at {datetime.now(timezone.utc).isoformat()}")
        report_lines.append(f"═══════════════════════════════════════════")

        report_text = "\n".join(report_lines)

        return {
            "incident_id": incident_id,
            "report": report_text,
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }

    except Exception as exc:
        raise self.retry(exc=exc, countdown=30)
    finally:
        engine.dispose()


@celery_app.task(name="export_training_labels", queue="ml", bind=True, max_retries=2)
def export_training_labels(self, incident_ids: List[str]) -> dict:
    """
    Export incident events as training data labels for the ML model.
    Each incident's cancel/resolve outcome becomes a label.
    Returns a list of labelled training rows.
    """
    from sqlalchemy import create_engine, text
    from app.config import settings

    sync_url = settings.DATABASE_URL.replace("+asyncpg", "+psycopg2")
    engine = create_engine(sync_url)

    try:
        with engine.connect() as conn:
            if not incident_ids:
                return {"labels": [], "count": 0}

            # Use parameterised IN query
            placeholders = ", ".join(f":id{i}" for i in range(len(incident_ids)))
            params = {f"id{i}": iid for i, iid in enumerate(incident_ids)}

            rows = conn.execute(
                text(
                    f"SELECT i.id, i.severity_score, i.severity_tier, i.status, "
                    f"i.resolution_type, i.triggered_by, i.sensor_snapshot "
                    f"FROM incidents i WHERE i.id IN ({placeholders})"
                ),
                params,
            ).fetchall()

            labels = []
            for row in rows:
                # Determine ground-truth label from outcome
                if row.status == "cancelled" and row.resolution_type == "user_cancelled":
                    label = "false_positive"
                elif row.status == "resolved":
                    label = "true_positive"
                elif row.status == "active":
                    label = "pending"
                else:
                    label = "unknown"

                sensor = row.sensor_snapshot if row.sensor_snapshot else {}
                if isinstance(sensor, str):
                    sensor = json.loads(sensor)

                labels.append({
                    "incident_id": row.id,
                    "severity_score": row.severity_score,
                    "severity_tier": row.severity_tier,
                    "triggered_by": row.triggered_by,
                    "delta_v": sensor.get("delta_v"),
                    "pre_impact_speed": sensor.get("pre_impact_speed"),
                    "peak_accel": sensor.get("peak_accel"),
                    "ground_truth": label,
                })

        return {
            "labels": labels,
            "count": len(labels),
            "exported_at": datetime.now(timezone.utc).isoformat(),
        }

    except Exception as exc:
        raise self.retry(exc=exc, countdown=30)
    finally:
        engine.dispose()
