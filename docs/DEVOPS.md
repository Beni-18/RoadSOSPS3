# DEVOPS
## RoadSOS | Infrastructure, CI/CD, Deployment
*Version 1.1 | May 2026 (updated 2026-05-29)*

> **⚠️ NOTE (updated 2026-05-29):**
> This document has been updated to match the ACTUAL `docker-compose.yml` and project state.
> Key changes: no OSRM service (graceful degradation), no PWA service, secrets via env var guards, web service replaces pwa.

---

## 1. Infrastructure Overview (Zero-Cost MVP Stack)

| Service | Provider | Free Tier Limit | Used For |
|---|---|---|---|
| Backend API | Render | 750h/month | FastAPI + Celery |
| PostgreSQL | Neon | 512MB storage | Primary database |
| Redis | Upstash | 10K cmds/day | Cache + queue |
| Web Dashboard | Vercel | 100GB bandwidth | React + Vite frontend |
| Object storage (reports) | Cloudflare R2 | 10GB free | PDF reports |
| Email (OTP) | Resend | 3K emails/month | Auth OTPs |
| SMS | Twilio | Trial credits | Emergency SMS |
| Push notifications | Firebase FCM | Free (unlimited) | Push alerts |
| App CI/CD | GitHub Actions | 2000 min/month | Build + test |
| Mobile builds | EAS (Expo) | 30 builds/month | App binaries |

> **Note:** OSRM is NOT deployed as a service. The backend gracefully degrades ETA calculation when OSRM is unavailable (uses Haversine distance fallback). See ARCHITECTURE_OVERVIEW.md for details.

**Estimated monthly cost at MVP: $0–$5**

---

## 2. Docker Setup

### `docker-compose.yml` (Local Development)

The real `docker-compose.yml` defines **5 services**: `api`, `worker`, `db`, `redis`, `web`.

> **Important:** A root `.env` file is required. Copy `.env.example` to `.env` and set the required secrets (`SECRET_KEY`, `POSTGRES_PASSWORD`). Docker Compose will refuse to start without them.

```yaml
services:
  api:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - DATABASE_URL=postgresql+asyncpg://${POSTGRES_USER:-roadsos}:${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}@db:5432/${POSTGRES_DB:-roadsos}
      - REDIS_URL=redis://redis:6379
      - SECRET_KEY=${SECRET_KEY:?Set SECRET_KEY in .env}
      - ALGORITHM=HS256
      - ACCESS_TOKEN_EXPIRE_MINUTES=60
      - REFRESH_TOKEN_EXPIRE_DAYS=30
      - TWILIO_ACCOUNT_SID=${TWILIO_ACCOUNT_SID:-ACXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX}
      - TWILIO_AUTH_TOKEN=${TWILIO_AUTH_TOKEN:-your_auth_token}
      - TWILIO_PHONE_NUMBER=${TWILIO_PHONE_NUMBER:-+14155238886}
      - ENVIRONMENT=${ENVIRONMENT:-development}
      - ALLOW_OTP_BYPASS=${ALLOW_OTP_BYPASS:-false}
      - MAX_SOS_RADIUS_KM=25
      - FCM_SERVER_KEY=${FCM_SERVER_KEY:-}
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy
    volumes:
      - ./backend:/app
    command: >
      sh -c "alembic upgrade head &&
             uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
    healthcheck:
      test: ["CMD-SHELL", "curl -sf http://localhost:8000/health || exit 1"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 15s
    restart: unless-stopped

  worker:
    build: ./backend
    environment:
      - DATABASE_URL=postgresql+asyncpg://${POSTGRES_USER:-roadsos}:${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}@db:5432/${POSTGRES_DB:-roadsos}
      - REDIS_URL=redis://redis:6379
      - SECRET_KEY=${SECRET_KEY:?Set SECRET_KEY in .env}
      - ENVIRONMENT=${ENVIRONMENT:-development}
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy
    volumes:
      - ./backend:/app
    command: celery -A app.tasks.celery_app worker --loglevel=info -Q default,reports,ml
    restart: unless-stopped

  db:
    image: postgis/postgis:16-3.4
    environment:
      - POSTGRES_DB=${POSTGRES_DB:-roadsos}
      - POSTGRES_USER=${POSTGRES_USER:-roadsos}
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports:
      - "5435:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-roadsos}"]
      interval: 5s
      timeout: 5s
      retries: 10
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redisdata:/data
    command: redis-server --appendonly yes
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5
    restart: unless-stopped

  web:
    build: ./web
    ports:
      - "3000:80"
    depends_on:
      - api
    restart: unless-stopped

volumes:
  pgdata:
  redisdata:
```

### Key Differences from Original Docs

| Change | Before | After |
|---|---|---|
| OSRM service | Included as `osrm` container | Removed — graceful degradation |
| PWA service | `pwa` container (Next.js) | Removed — replaced by `web` |
| Web service | Not present | `web` container (React + Vite, nginx) |
| Secrets | Hardcoded dev values | Env var guards with `${VAR:?error}` |
| Health checks | None | All services have health checks |
| DB port | 5432:5432 | 5435:5432 (avoids host conflict) |
| Redis persistence | None | AOF enabled (`--appendonly yes`) |

### `Dockerfile` (Backend)
```dockerfile
FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y \
    libpq-dev gcc \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
```

---

## 3. CI/CD Pipeline (GitHub Actions)

> **Note:** As of 2026-05-29, no `.github/workflows/` directory exists in the repo. The pipeline below is the planned configuration. Create `.github/workflows/ci.yml` when ready.

### Planned `.github/workflows/ci.yml`
```yaml
name: CI/CD

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgis/postgis:16-3.4
        env:
          POSTGRES_DB: roadsos_test
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
        ports: ['5432:5432']
      redis:
        image: redis:7-alpine
        ports: ['6379:6379']

    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'

      - name: Install dependencies
        run: pip install -r backend/requirements.txt

      - name: Run tests
        run: |
          cd backend
          pytest tests/ -v --cov=app --cov-report=xml
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/roadsos_test
          REDIS_URL: redis://localhost:6379
          SECRET_KEY: test-secret-key-for-ci-only-32chars!!

      - name: Upload coverage
        uses: codecov/codecov-action@v4

  deploy-backend:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to Render
        run: |
          curl -X POST "${{ secrets.RENDER_DEPLOY_HOOK }}"

  deploy-web:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: cd web && npm ci && npm run build
      - uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: '--prod'

  mobile-build:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: expo/expo-github-action@v8
        with:
          eas-version: latest
          token: ${{ secrets.EXPO_TOKEN }}
      - run: cd mobile && eas build --platform all --non-interactive --profile preview
```

---

## 4. Environment Variables

All secrets are managed via the root `.env` file (see `.env.example`):

```bash
# ─── REQUIRED (docker-compose will refuse to start without these) ───
SECRET_KEY=CHANGE-ME-generate-with-openssl-rand-hex-32
POSTGRES_PASSWORD=CHANGE-ME-use-a-strong-password

# ─── DATABASE ───
POSTGRES_USER=roadsos
POSTGRES_DB=roadsos

# ─── ENVIRONMENT ───
ENVIRONMENT=development                    # development | staging | production
ALLOW_OTP_BYPASS=true                      # dev only — enables OTP bypass code 123456

# ─── EXTERNAL APIs ───
TWILIO_ACCOUNT_SID=ACxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxx
TWILIO_PHONE_NUMBER=+14155238886
FCM_SERVER_KEY=xxxxxxxx                    # Optional — for push notifications
ANTHROPIC_API_KEY=sk-ant-xxxxxxxx          # Optional — for AI features

# ─── CORS (production only) ───
# ALLOWED_ORIGINS=https://sos.roadsos.app,https://roadsos.app
```

---

## 5. Database Migrations (Alembic)

```bash
# Create new migration
alembic revision --autogenerate -m "add_hazards_table"

# Run migrations (on deploy)
alembic upgrade head

# Rollback
alembic downgrade -1
```

### Migration in Render Deploy Hook
```bash
# render.yaml
services:
  - type: web
    name: roadsos-api
    buildCommand: pip install -r requirements.txt
    startCommand: alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

---

## 6. Monitoring & Observability

### Health Check Endpoint
```python
@app.get("/health")
async def health_check(db: AsyncSession = Depends(get_db)):
    checks = {
        "api": "ok",
        "database": await check_db(db),
        "redis": await check_redis(),
    }
    status = "ok" if all(v == "ok" for v in checks.values()) else "degraded"
    return {"status": status, "checks": checks, "version": "1.0.0"}
```

> **Note:** OSRM health check removed — the system gracefully degrades when OSRM is unavailable.

### Logging (structlog)
```python
import structlog
log = structlog.get_logger()

# On SOS trigger
log.info("sos_triggered",
    incident_id=incident.id,
    severity=packet.severity_tier,
    lat=round(packet.location.lat, 3),  # Rounded for privacy
    dispatch_channels=len(dispatch_tasks)
)
```

### Uptime Monitoring
- **Betterstack** (free tier): Ping `/health` every 60s
- Alert via Slack webhook on downtime

---

## 7. Known DevOps Drawbacks & Mitigations

| Drawback | Root Cause | Mitigation |
|---|---|---|
| Render free tier sleeps after 15min | No paid plan | Ping `/health` every 10 min via Betterstack |
| Neon PostgreSQL cold start (~500ms) | Serverless DB | Connection pooling with pgbouncer; warm pool |
| No zero-downtime deploys on free tier | Single instance | Deploy during off-peak hours; SMS queue absorbs gap |
| No OSRM for ETA calculation | Not deployed | Haversine distance fallback; OSRM can be added as separate service |
| No staging environment on free tier | Cost | Use `develop` branch Render preview + Vercel preview URLs |
| Celery worker shares Render dyno | No separate worker free | Use background threads for light tasks; Celery only for PDF gen |
| No `.github/workflows/` yet | Not created | CI/CD pipeline documented above; create when ready |
