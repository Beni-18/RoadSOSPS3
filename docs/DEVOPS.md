# DEVOPS
## RoadSOS | Infrastructure, CI/CD, Deployment
*Version 1.0 | May 2026*

---

## 1. Infrastructure Overview (Zero-Cost MVP Stack)

| Service | Provider | Free Tier Limit | Used For |
|---|---|---|---|
| Backend API | Render | 750h/month | FastAPI + Celery |
| PostgreSQL | Neon | 512MB storage | Primary database |
| Redis | Upstash | 10K cmds/day | Cache + queue |
| PWA / Bystander Portal | Vercel | 100GB bandwidth | Next.js frontend |
| OSRM (routing) | Railway | $5/month credit | ETA calculation |
| Object storage (reports) | Cloudflare R2 | 10GB free | PDF reports |
| Email (OTP) | Resend | 3K emails/month | Auth OTPs |
| SMS | Twilio | Trial credits | Emergency SMS |
| Push notifications | Firebase FCM | Free (unlimited) | Push alerts |
| App CI/CD | GitHub Actions | 2000 min/month | Build + test |
| Mobile builds | EAS (Expo) | 30 builds/month | App binaries |

**Estimated monthly cost at MVP: $0–$12**

---

## 2. Docker Setup

### `docker-compose.yml` (Local Development)
```yaml
version: '3.9'

services:
  api:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - DATABASE_URL=postgresql://roadsos:roadsos@db:5432/roadsos
      - REDIS_URL=redis://redis:6379
      - SECRET_KEY=dev-secret-key-change-in-prod
    depends_on:
      - db
      - redis
    volumes:
      - ./backend:/app
    command: uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

  worker:
    build: ./backend
    environment:
      - DATABASE_URL=postgresql://roadsos:roadsos@db:5432/roadsos
      - REDIS_URL=redis://redis:6379
    depends_on:
      - db
      - redis
    command: celery -A app.tasks worker --loglevel=info

  db:
    image: postgis/postgis:16-3.4
    environment:
      - POSTGRES_DB=roadsos
      - POSTGRES_USER=roadsos
      - POSTGRES_PASSWORD=roadsos
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  osrm:
    image: osrm/osrm-backend
    volumes:
      - ./osrm-data:/data
    command: osrm-routed --algorithm mld /data/india-latest.osrm
    ports:
      - "5000:5000"

volumes:
  pgdata:
```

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

### `.github/workflows/deploy.yml`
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

  deploy-pwa:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: cd pwa && npm ci && npm run build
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

```bash
# Backend (.env)
DATABASE_URL=postgresql+asyncpg://user:pass@host/roadsos
REDIS_URL=redis://localhost:6379
SECRET_KEY=your-secret-key-min-32-chars
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=30

# External APIs
TWILIO_ACCOUNT_SID=ACxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxx
TWILIO_PHONE_NUMBER=+14155238886
WHATSAPP_API_TOKEN=xxxxxxxx
FCM_SERVER_KEY=xxxxxxxx
ANTHROPIC_API_KEY=sk-ant-xxxxxxxx

# Services
OSRM_BASE_URL=http://osrm:5000
OVERPASS_API_URL=https://overpass-api.de/api/interpreter
GOOGLE_PLACES_API_KEY=xxxxxxxx  # Optional

# Storage
CLOUDFLARE_R2_BUCKET=roadsos-reports
CLOUDFLARE_R2_ACCESS_KEY=xxxxxxxx
CLOUDFLARE_R2_SECRET_KEY=xxxxxxxx
CLOUDFLARE_R2_ENDPOINT=https://xxx.r2.cloudflarestorage.com

# App config
ENVIRONMENT=production  # development | staging | production
MAX_SOS_RADIUS_KM=25
CACHE_TTL_HOURS=168  # 7 days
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
        "osrm": await check_osrm(),
    }
    status = "ok" if all(v == "ok" for v in checks.values()) else "degraded"
    return {"status": status, "checks": checks, "version": "1.0.0"}
```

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

## 7. OSRM Setup (India Data)

```bash
# Download India OSM data (~800MB)
wget https://download.geofabrik.de/asia/india-latest.osm.pbf

# Process with OSRM (Docker)
docker run -t -v $(pwd):/data osrm/osrm-backend \
  osrm-extract -p /opt/car.lua /data/india-latest.osm.pbf

docker run -t -v $(pwd):/data osrm/osrm-backend \
  osrm-partition /data/india-latest.osrm

docker run -t -v $(pwd):/data osrm/osrm-backend \
  osrm-customize /data/india-latest.osrm

# Run server
docker run -t -p 5000:5000 -v $(pwd):/data osrm/osrm-backend \
  osrm-routed --algorithm mld /data/india-latest.osrm
```

---

## 8. Known DevOps Drawbacks & Mitigations

| Drawback | Root Cause | Mitigation |
|---|---|---|
| Render free tier sleeps after 15min | No paid plan | Ping `/health` every 10 min via Betterstack |
| Neon PostgreSQL cold start (~500ms) | Serverless DB | Connection pooling with pgbouncer; warm pool |
| No zero-downtime deploys on free tier | Single instance | Deploy during off-peak hours; SMS queue absorbs gap |
| OSRM India data requires 4GB RAM | Large graph | Use Railway $5 credit for OSRM only; 1GB RAM sufficient with MLD |
| No staging environment on free tier | Cost | Use `develop` branch Render preview + Vercel preview URLs |
| Celery worker shares Render dyno | No separate worker free | Use background threads for light tasks; Celery only for PDF gen |
