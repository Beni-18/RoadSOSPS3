"""
Shared test fixtures for RoadSOS backend tests.

Uses:
- Async SQLite (aiosqlite) so tests run without Docker / Postgres
- fakeredis for Redis mock
- Real FastAPI app with overridden dependencies

Key trick: We must replace app.database module-level engine BEFORE
database.py runs its create_async_engine with PostgreSQL-only args.
We do this by pre-loading the module with mocked attributes.
"""
import os
import asyncio
import sys
import types

# ── Ensure event-loop policy is set BEFORE any async import on Windows ────────
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

# ── Force test-safe environment variables BEFORE app.config is imported ────────
os.environ.update({
    "ENVIRONMENT": "development",
    "DATABASE_URL": "sqlite+aiosqlite://",
    "REDIS_URL": "redis://localhost:6379",
    "ALLOW_OTP_BYPASS": "True",
    "SKIP_SMS_IN_DEV": "True",
    "DEBUG": "False",
    "SECRET_KEY": "test-secret-key-min-32-chars-long-enough",
})

import pytest
import fakeredis.aioredis
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker

# ── Import models FIRST (it only imports Base, no engine creation) ────────────
from app.models import Base

# ── Create our test engine (SQLite, no pool_size / max_overflow) ──────────────
TEST_DB_URL = "sqlite+aiosqlite://"
_test_engine = create_async_engine(TEST_DB_URL, echo=False)

TestSessionLocal = async_sessionmaker(
    _test_engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


# ── Pre-create & register app.database module BEFORE anyone imports it ────────
# This prevents the real database.py from running create_async_engine with
# PostgreSQL-only pool_size/max_overflow args that crash with SQLite.
async def _test_get_db():
    async with TestSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


async def _test_init_db():
    async with _test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


# Build a fake module with the same attributes the rest of the app expects
_fake_db_mod = types.ModuleType("app.database")
_fake_db_mod.engine = _test_engine
_fake_db_mod.Base = Base
_fake_db_mod.AsyncSessionLocal = TestSessionLocal
_fake_db_mod.get_db = _test_get_db
_fake_db_mod.init_db = _test_init_db
_fake_db_mod.create_async_engine = create_async_engine
_fake_db_mod.AsyncSession = AsyncSession
_fake_db_mod.async_sessionmaker = async_sessionmaker

# Register it before any other import can trigger the real module
sys.modules["app.database"] = _fake_db_mod

# ── NOW we can safely import security (it only imports from app.config) ───────
from app.security import create_access_token, create_refresh_token


# ── DB lifecycle ──────────────────────────────────────────────────────────────

@pytest.fixture(scope="session", autouse=True)
async def _create_tables():
    """Create all tables at the start of the test session."""
    async with _test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with _test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await _test_engine.dispose()


@pytest.fixture()
async def db_session():
    """Yield a fresh AsyncSession."""
    async with TestSessionLocal() as session:
        yield session
        await session.rollback()


# ── Fake Redis ────────────────────────────────────────────────────────────────

@pytest.fixture()
async def fake_redis():
    """Return a fresh fakeredis async client per test."""
    server = fakeredis.aioredis.FakeServer()
    r = fakeredis.aioredis.FakeRedis(server=server, decode_responses=True)
    yield r
    await r.flushall()
    await r.aclose()


# ── FastAPI test app with overridden dependencies ─────────────────────────────

@pytest.fixture()
async def client(db_session: AsyncSession, fake_redis):
    """
    httpx.AsyncClient wired to the real FastAPI app, but with:
    - get_db → test SQLite session
    - get_redis → fakeredis
    """
    from app.main import app
    from app.database import get_db
    from app.dependencies import get_redis

    async def _override_db():
        yield db_session

    async def _override_redis():
        return fake_redis

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[get_redis] = _override_redis

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()


# ── Helper fixtures ───────────────────────────────────────────────────────────

@pytest.fixture()
async def test_user(db_session: AsyncSession):
    """Create and return a test user in the DB with unique ID/phone."""
    import uuid
    from app.models import User
    uid = str(uuid.uuid4())[:8]
    user = User(
        id=f"test-user-{uid}",
        phone=f"+91900{uid.replace('-', '')[:7]}",
        name="Test User",
        is_active=True,
    )
    db_session.add(user)
    await db_session.flush()
    await db_session.commit()
    return user


@pytest.fixture()
async def auth_headers(test_user):
    """Return Authorization headers for the test user."""
    token = create_access_token(test_user.id)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
async def auth_tokens(test_user):
    """Return both access and refresh tokens."""
    return {
        "access_token": create_access_token(test_user.id),
        "refresh_token": create_refresh_token(test_user.id),
    }


# ── Mock Celery send_task globally to avoid Redis broker connection hanging ────
from unittest.mock import MagicMock
from app.tasks.celery_app import celery_app
celery_app.send_task = MagicMock()

