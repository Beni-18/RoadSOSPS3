"""FastAPI dependency injection."""
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import redis.asyncio as aioredis

from app.database import get_db, AsyncSessionLocal
from app.models import User
from app.security import decode_token
from app.config import settings

security = HTTPBearer(auto_error=False)

# Redis client (singleton)
_redis_client = None


async def get_redis() -> aioredis.Redis:
    global _redis_client
    if _redis_client is None:
        try:
            # redis.asyncio.from_url is synchronous in v4+
            client = aioredis.from_url(
                settings.REDIS_URL,
                encoding="utf-8",
                decode_responses=True,
            )
            await client.ping()
            _redis_client = client
        except Exception as e:
            import structlog
            import fakeredis.aioredis
            log = structlog.get_logger()
            log.warning("Real Redis unavailable, falling back to FakeRedis", error=str(e))
            _redis_client = fakeredis.aioredis.FakeRedis(decode_responses=True)
            
    return _redis_client


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User:
    token = None
    if credentials:
        token = credentials.credentials
    elif "token" in request.query_params:
        token = request.query_params.get("token")

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    user_id = payload.get("sub")
    result = await db.execute(select(User).where(User.id == user_id, User.is_active == True))
    user = result.scalar_one_or_none()

    if not user:
        # For development/demo recovery, if the database was reset but the client
        # possesses a valid JWT token, we auto-create the user to prevent 401s
        # and allow them to sync their local offline data.
        phone_placeholder = user_id[:20]
        user = User(id=user_id, phone=phone_placeholder, name="Recovered User")
        db.add(user)
        try:
            await db.commit()
            await db.refresh(user)
        except Exception:
            await db.rollback()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found and auto-creation failed",
            )

    return user


async def get_optional_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    token = None
    if credentials:
        token = credentials.credentials
    elif "token" in request.query_params:
        token = request.query_params.get("token")

    if not token:
        return None

    try:
        return await get_current_user(request, credentials, db)
    except HTTPException:
        return None
