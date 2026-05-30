"""Analytics router: personal and fleet analytics."""
import structlog
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, extract, case, and_

from app.database import get_db
from app.dependencies import get_current_user
from app.models import User, Incident
from app.schemas.analytics import (
    PersonalAnalytics,
    TimeDataPoint,
    SeverityDistribution,
    DispatchTimeTrend,
    HourlyData,
    RoadTypeData,
)

log = structlog.get_logger()
router = APIRouter()


@router.get("/personal", response_model=PersonalAnalytics)
async def get_personal_analytics(
    days: int = Query(90, ge=1, le=365),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Get personal analytics for the authenticated user."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    first_of_month = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    # Total incidents
    total_q = await db.execute(
        select(func.count()).select_from(Incident).where(
            Incident.user_id == user.id,
            Incident.created_at >= cutoff,
        )
    )
    total_incidents = total_q.scalar() or 0

    # This month
    month_q = await db.execute(
        select(func.count()).select_from(Incident).where(
            Incident.user_id == user.id,
            Incident.created_at >= first_of_month,
        )
    )
    incidents_this_month = month_q.scalar() or 0

    # Avg dispatch seconds (resolved incidents only)
    avg_q = await db.execute(
        select(
            func.avg(
                extract('epoch', Incident.resolved_at) - extract('epoch', Incident.created_at)
            )
        ).where(
            Incident.user_id == user.id,
            Incident.status == 'resolved',
            Incident.resolved_at.isnot(None),
            Incident.created_at >= cutoff,
        )
    )
    avg_dispatch = avg_q.scalar() or 0.0

    # Severity distribution
    sev_q = await db.execute(
        select(Incident.severity_tier, func.count()).where(
            Incident.user_id == user.id,
            Incident.created_at >= cutoff,
        ).group_by(Incident.severity_tier)
    )
    sev_map = dict(sev_q.all())
    severity_dist = SeverityDistribution(
        critical=sev_map.get('critical', 0),
        high=sev_map.get('high', 0),
        probable=sev_map.get('probable', 0),
        possible=sev_map.get('possible', 0),
        false_positive=sev_map.get('false_positive', 0),
    )

    # Incidents by hour
    hour_q = await db.execute(
        select(
            extract('hour', Incident.created_at).label('hour'),
            func.count().label('count'),
        ).where(
            Incident.user_id == user.id,
            Incident.created_at >= cutoff,
        ).group_by('hour').order_by('hour')
    )
    hour_map = {int(r.hour): r.count for r in hour_q.all()}
    incidents_by_hour = [HourlyData(hour=h, count=hour_map.get(h, 0)) for h in range(24)]

    # Safety score: 100 - (incidents * 5), floored at 0
    safety_score = max(0.0, 100.0 - (total_incidents * 5))

    # False positive count
    fp_q = await db.execute(
        select(func.count()).select_from(Incident).where(
            Incident.user_id == user.id,
            Incident.resolution_type == 'user_cancelled',
            Incident.created_at >= cutoff,
        )
    )
    false_positive_count = fp_q.scalar() or 0

    return PersonalAnalytics(
        total_incidents=total_incidents,
        incidents_this_month=incidents_this_month,
        avg_dispatch_seconds=round(avg_dispatch, 1),
        safety_score=round(safety_score, 1),
        severity_distribution=severity_dist,
        incidents_by_hour=incidents_by_hour,
        false_positive_count=false_positive_count,
        incidents_over_time=[],  # Simplified — full time series can be added later
        dispatch_time_trend=[],
        incidents_by_road_type=[],
    )
