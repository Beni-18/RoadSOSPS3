"""Health check endpoint."""
from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from app.database import get_db
from app.dependencies import get_redis
from app.config import settings
import redis.asyncio as aioredis

router = APIRouter()


@router.get("/health")
async def health_check(
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
    response: Response = None,  # type: ignore[assignment]
):
    db_ok = False
    redis_ok = False

    try:
        await db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        pass

    try:
        await redis.ping()
        redis_ok = True
    except Exception:
        pass

    is_healthy = db_ok and redis_ok

    # FIX: Return 503 when unhealthy — load balancers depend on this
    if response is not None and not is_healthy:
        response.status_code = 503

    return {
        "status": "ok" if is_healthy else "degraded",
        "database": "ok" if db_ok else "error",
        "redis": "ok" if redis_ok else "error",
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
    }


@router.get("/")
async def root():
    return {
        "name": "RoadSOS API",
        "version": settings.VERSION,
        "status": "running",
        "docs": "/docs" if settings.ENVIRONMENT != "production" else None,
    }

