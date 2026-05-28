# SCALABILITY
## RoadSOS | Scaling Architecture & Bottleneck Analysis
*Version 1.0 | May 2026*

---

## 1. Scaling Stages

### Stage 1: MVP (0–1,000 users)
**Architecture:** Single FastAPI instance on Render + Neon PostgreSQL + Upstash Redis
**Cost:** ~$0–12/month
**Bottlenecks:** None at this scale. Don't over-engineer.

### Stage 2: Growth (1,000–10,000 users)
**Architecture:** 2 FastAPI workers + separate Celery worker + managed PostgreSQL (Supabase)
**Cost:** ~$50–100/month
**First bottlenecks:**
- OSM Overpass rate limits → self-host Overpass or add caching layer
- Telemetry writes → add write buffer (Redis → PostgreSQL batch)

### Stage 3: Scale (10,000–100,000 users)
**Architecture:** Load-balanced FastAPI (3–5 instances) + read replicas + PostGIS optimizations
**Cost:** ~$500–2,000/month
**Bottlenecks:**
- Geographic queries → partition `emergency_services` by country
- Telemetry table → partition by month, archive to cold storage
- SOS dispatch latency → dedicated dispatch service microservice
- OSRM → regional OSRM instances (India-N, India-S, Bangladesh, etc.)

### Stage 4: Fleet Scale (100,000+ users, 10,000+ vehicles)
**Architecture:** Multi-region, Kubernetes, CDN for model updates
**Cost:** $5,000–20,000/month
**Requires:** Series A funding

---

## 2. Database Scaling Plan

### PostgreSQL Optimizations (Stage 2–3)

```sql
-- Partition telemetry_events by month (already in schema)
CREATE TABLE telemetry_events_2026_05
    PARTITION OF telemetry_events
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');

-- Auto-drop partitions older than 12 months (Celery weekly job)
SELECT drop_old_partitions('telemetry_events', interval '12 months');

-- Spatial query optimization
-- Instead of full table scan:
SELECT * FROM emergency_services
WHERE ST_DWithin(location, ST_SetSRID(ST_Point(77.34, 11.10), 4326)::geography, 25000)
  AND type = 'hospital'
ORDER BY ST_Distance(location, ST_SetSRID(ST_Point(77.34, 11.10), 4326)::geography);
-- With GIST index: ~2ms for 100K services

-- Read replica for analytics queries (don't hit primary)
# In config: DATABASE_URL_REPLICA=postgresql://...?target_session_attrs=prefer_standby
```

### PostGIS Performance (Stage 3+)

```sql
-- Add spatial clustering index
CLUSTER emergency_services USING idx_services_location;

-- Pre-compute service grids (optional, Stage 4)
CREATE MATERIALIZED VIEW service_grid AS
SELECT
    ST_SnapToGrid(location::geometry, 0.01) AS grid_cell,  -- ~1km cells
    array_agg(id) AS service_ids,
    type
FROM emergency_services
GROUP BY grid_cell, type;

REFRESH MATERIALIZED VIEW CONCURRENTLY service_grid;
```

---

## 3. API Scaling

### Horizontal Scaling (Stage 2+)
```yaml
# render.yaml — scale to multiple instances
services:
  - type: web
    name: roadsos-api
    numInstances: 3
    autoscaling:
      minInstances: 2
      maxInstances: 10
      targetCPUPercent: 70
```

### Rate Limiting Strategy
```python
# Tiered rate limits
RATE_LIMITS = {
    "/v1/sos/trigger": "10/minute",          # Life-safety: generous
    "/v1/services/nearby": "60/minute",      # Frequent polling: moderate
    "/v1/telemetry/events": "5/minute",      # Batch upload: strict
    "/v1/auth/otp/send": "3/minute",         # Auth: strict
    "/v1/bystander/*": "100/minute",         # Many bystanders per scene
}

# Per device_id, not just per IP (mobile apps share IPs on carrier NAT)
```

### Connection Pooling (Stage 2)
```python
# asyncpg pool settings
engine = create_async_engine(
    DATABASE_URL,
    pool_size=20,          # Stage 2: 20 connections
    max_overflow=10,       # Burst: up to 30 total
    pool_pre_ping=True,    # Detect stale connections
    pool_recycle=3600,     # Recycle after 1 hour
)
```

---

## 4. Dispatch System Scaling

### Current (Stage 1): Synchronous dispatch
```
API request → dispatch_engine.dispatch() → await all channels → return
Latency: 1–3 seconds (Twilio, OSM, OSRM calls)
Throughput: ~50 simultaneous SOS events (fine for MVP)
```

### Stage 3: Event-driven dispatch
```
API request → validate + persist incident → publish to SQS → return immediately (< 50ms)
SQS worker → dispatch_engine.dispatch() (parallel workers)
Throughput: 1,000+ simultaneous SOS events
```

```python
# Stage 3 dispatch router
@router.post("/sos/trigger")
async def trigger_sos(packet: SOSPacket, db: AsyncSession = Depends(get_db)):
    # 1. Validate + persist (sync, < 10ms)
    incident = await persist_incident(packet, db)

    # 2. Publish to SQS (async, < 5ms)
    await sqs.send_message(
        QueueUrl=SOS_QUEUE_URL,
        MessageBody=incident.id,
        MessageGroupId=packet.device_id,  # FIFO: one-at-a-time per device
    )

    # 3. Return immediately (dispatch happens async)
    return {"incident_id": incident.id, "status": "queued"}
```

---

## 5. Offline Cache Scaling

### Challenge: 1M users × 100km radius cache = huge data transfers

### Solution: Region-based delta sync
```python
class CacheManager:
    def get_cache_for_user(self, lat: float, lng: float, last_sync: datetime):
        # Only send services added/modified since last_sync
        return db.query(EmergencyService).filter(
            ST_DWithin(location, point, 100_000),  # 100km
            EmergencyService.updated_at > last_sync
        ).all()
```

### CDN-backed static region packs
```
For each state/country, pre-generate static JSON pack:
  - roadsos-cdn.app/cache/IN-TN-v3.json (Tamil Nadu, version 3)
  - roadsos-cdn.app/cache/BD-DK-v1.json (Bangladesh Dhaka)

Served via Cloudflare CDN (free tier: 100GB/month)
Updated nightly by Celery job
App downloads state pack on install + weekly refresh
```

---

## 6. ML Model Scaling

| Users | Data volume | Retrain frequency | Infrastructure |
|---|---|---|---|
| < 1,000 | Synthetic only | Monthly | Google Colab (free) |
| 1,000–10,000 | Mixed synthetic + real | Weekly | Colab + local GPU |
| 10,000–100,000 | Primarily real | Daily | GCP AI Platform |
| 100,000+ | Real labeled | Continuous | MLOps pipeline |

### Model versioning
```python
MODEL_REGISTRY = {
    "v1.0": {"path": "models/crash_v1.tflite", "min_app": "1.0", "region": "all"},
    "v1.4": {"path": "models/crash_v1.4.tflite", "min_app": "2.0", "region": "IN"},
    "v2.0": {"path": "models/crash_v2.tflite", "min_app": "2.5", "region": "IN,BD"},
}
# App fetches latest compatible version on WiFi
```

---

## 7. Known Scalability Drawbacks & Mitigations

| Drawback | Root Cause | Mitigation |
|---|---|---|
| PostGIS slow on radius queries at 1M+ services | Index size | Spatial partitioning by country + regular CLUSTER |
| Twilio SMS cost scales linearly | Per-message pricing | Volume discount negotiation at 100K+ SMS/month |
| Celery worker single process | No horizontal scaling yet | Kubernetes + multiple Celery replicas at Stage 3 |
| On-device model staleness | Users don't update app | Force model update via remote config; delta patches |
| Offline cache stale in fast-changing cities | New hospitals, closed ones | 7-day TTL + correction reporting by users |
| WebSocket connections at scale | Stateful connections | Switch to Server-Sent Events (stateless) at Stage 3 |
