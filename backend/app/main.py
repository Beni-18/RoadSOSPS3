"""
FastAPI application entry point.
"""
import structlog
import sys
import asyncio

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.database import engine, Base
from app.routers import auth, sos, services, profile, bystander, hazards, incidents, telemetry, health, analytics
try:
    import sentry_sdk
    sentry_sdk.init(
        dsn=getattr(settings, "SENTRY_DSN", None),
        traces_sample_rate=1.0,
        environment=settings.ENVIRONMENT,
    )
except ImportError:
    pass

log = structlog.get_logger()

# ── CORS Origins ─────────────────────────────────────────────────────
# Production: explicit origins from config (never wildcard).
# Development: specific localhost origins (never wildcard with credentials).
if settings.ENVIRONMENT == "production":
    _configured = [o.strip() for o in settings.ALLOWED_ORIGINS.split(",") if o.strip()]
    CORS_ORIGINS = _configured or [
        "https://sos.roadsos.app",
        "https://roadsos.app",
        "https://www.roadsos.app",
    ]
else:
    CORS_ORIGINS = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:8081",
    ]


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events."""
    log.info("RoadSOS API starting", version=settings.VERSION, env=settings.ENVIRONMENT)
    yield
    log.info("RoadSOS API shutting down")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.VERSION,
    description="Offline-first AI emergency dispatch platform for road accidents.",
    # Disable interactive docs in production to reduce attack surface
    docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
    redoc_url="/redoc" if settings.ENVIRONMENT != "production" else None,
    lifespan=lifespan,
)

# CORS — credentials are only safe with explicit origins, never with "*"
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "X-Request-ID"],
)

# Routers
API_V1 = "/v1"
app.include_router(health.router, tags=["health"])
app.include_router(auth.router, prefix=f"{API_V1}/auth", tags=["auth"])
app.include_router(sos.router, prefix=f"{API_V1}/sos", tags=["sos"])
app.include_router(services.router, prefix=f"{API_V1}/services", tags=["services"])
app.include_router(profile.router, prefix=f"{API_V1}/profile", tags=["profile"])
app.include_router(bystander.router, prefix=f"{API_V1}/bystander", tags=["bystander"])
app.include_router(hazards.router, prefix=f"{API_V1}/hazards", tags=["hazards"])
app.include_router(incidents.router, prefix=f"{API_V1}/incidents", tags=["incidents"])
app.include_router(telemetry.router, prefix=f"{API_V1}/telemetry", tags=["telemetry"])
app.include_router(analytics.router, prefix=f"{API_V1}/analytics", tags=["analytics"])


@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    log.error("Unhandled exception", exc=str(exc), path=str(request.url))
    # Never expose internal error details in production
    detail = str(exc) if settings.ENVIRONMENT != "production" else "Internal server error"
    return JSONResponse(status_code=500, content={"detail": detail})
