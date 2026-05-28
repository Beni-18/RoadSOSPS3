"""Services locator router."""
import structlog
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
import redis.asyncio as aioredis
import json

from app.database import get_db
from app.dependencies import get_current_user, get_redis
from app.models import User
from app.services.locator import ServicesLocator
from app.config import settings

log = structlog.get_logger()
router = APIRouter()

CACHE_TTL = 3600  # 1 hour


@router.get("/nearby")
async def get_nearby_services(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    severity: str = Query("critical"),
    radius_km: float = Query(25, le=100),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
    redis: aioredis.Redis = Depends(get_redis),
):
    # Cache key based on rounded coords (1km grid)
    cache_key = f"services:{lat:.2f}:{lng:.2f}:{severity}:{radius_km}"
    cached = await redis.get(cache_key)
    if cached:
        services = json.loads(cached)
        return {"services": services, "total": len(services), "cached": True}

    locator = ServicesLocator()
    services = await locator.get_nearby_services(lat, lng, severity, radius_km)

    await redis.setex(cache_key, CACHE_TTL, json.dumps(services))

    return {"services": services, "total": len(services), "cached": False}


@router.get("/cache")
async def get_offline_cache(
    lat: float = Query(...),
    lng: float = Query(...),
    radius_km: float = Query(100, le=150),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Download all services in radius for offline use."""
    locator = ServicesLocator()
    all_services = []

    for severity in ["critical", "probable"]:
        services = await locator.get_nearby_services(lat, lng, severity, radius_km)
        all_services.extend(services)

    # Deduplicate by ID
    seen = set()
    unique = []
    for s in all_services:
        if s["id"] not in seen:
            seen.add(s["id"])
            unique.append(s)

    from datetime import datetime, timedelta, timezone
    expires = datetime.now(timezone.utc) + timedelta(days=7)

    return {
        "services": unique,
        "total": len(unique),
        "cache_valid_until": expires.isoformat(),
    }
