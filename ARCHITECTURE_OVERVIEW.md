# RoadSOS — Architecture Overview

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      USER MOBILE APP                         │
│  ┌────────────┐  ┌──────────────┐  ┌───────────────────┐   │
│  │  SensorPipeline  │  │ CrashClassifier  │  │ DispatchEngine │   │
│  │  50Hz IMU  │  │  TFLite +    │  │ SMS + WA + FCM │   │
│  │  Circular  │→│  Rule-based  │→│  Offline Queue │   │
│  │  Buffer    │  │  Fallback    │  │  Auto Retry    │   │
│  └────────────┘  └──────────────┘  └───────────────────┘   │
└─────────────────────────────────────────────────────────────┘
         │ HTTPS (JWT)         │ SMS (direct Android API)
         ↓                     ↓ (offline fallback)
┌────────────────────────┐   ┌─────────────────┐
│   FastAPI Backend       │   │ Emergency Contact│
│                         │   │ Phone            │
│  /v1/sos/trigger        │   └─────────────────┘
│      ↓                  │
│  1. Redis dedup (60s)   │
│  2. OSM/OSRM locator    │
│  3. asyncio.gather:     │
│     - SMS (Twilio)      │ → Emergency Contacts
│     - WhatsApp (Twilio) │ → Emergency Contacts
│     - FCM Push          │ → User's Device
│     - Service notify    │ → Hospitals/Police
│  4. Persist incident    │
│  5. Celery report task  │
└────────────────────────┘
         │
    ┌────┴─────┐
    │PostgreSQL│  ← Append-only incident log
    │+ PostGIS │  ← Geospatial service queries
    └──────────┘
    ┌──────────┐
    │  Redis   │  ← Dedup cache, offline sync
    └──────────┘
         │
┌────────────────────────┐
│  Bystander PWA          │  (Next.js 15, Vercel)
│  /b/{QR_CODE}           │
│  - Blood group, allergy │ ← Accident scene
│  - SOS trigger button   │
│  - First aid guide      │
└────────────────────────┘
```

## Three-Layer Reliability Model

```
Layer 1 (Always works):
  Direct Android SMS API → Emergency contacts
  ↓ Requires: phone number only

Layer 2 (Cellular):
  FastAPI dispatch → Twilio SMS + WhatsApp + FCM
  ↓ Requires: 2G or better

Layer 3 (Full stack):
  FastAPI → PostgreSQL → Celery → PDF report → FCM rich notification
  ↓ Requires: broadband
```

## Offline-First Data Flow

```
Crash Detected
      │
      ├──→ [ALWAYS] Android SMS API ───→ Emergency contacts
      │
      ├──→ [IF ONLINE] POST /v1/sos/trigger ──→ Full dispatch
      │
      └──→ [IF OFFLINE] SQLite Queue ──→ [WHEN RECONNECTED] POST /v1/sos/sync
```

## ML Pipeline

```
Physical phone sensors (50Hz)
      │
   [200 samples = 4 seconds]
      │
 Feature Window [200 × 7 channels]:
   ax, ay, az  →  Accelerometer (g-force)
   gx, gy, gz  →  Gyroscope (rad/s)
   speed_mps   →  GPS speed
      │
 CNN-LSTM TFLite Model (INT8, ~850KB):
   Conv1D(32, k=5) → MaxPool → Conv1D(64, k=3) → MaxPool → LSTM(64) → Dense(3)
      │
 Output: [p_noise, p_probable, p_critical]
      │
 Rule-based fallback (if TFLite unavailable):
   peak_accel > 4g AND delta_v > 8 m/s AND pre_speed > 5 m/s → crash
      │
 Severity Tier:
   ≥0.85 → CRITICAL  (10s countdown, auto-dial)
   ≥0.60 → PROBABLE  (20s countdown)
   ≥0.35 → POSSIBLE  (false positive filter)
   <0.35 → NOISE     (suppressed)
```

## Database Schema

```
users ←─ medical_profiles
      ←─ emergency_contacts
      ←─ vehicles ──→ qr_code
      ←─ incidents ──→ incident_events (append-only)
           │
           └→ dispatched_to (JSONB) ← emergency_services

emergency_services ← PostGIS spatial index
hazards ← bounding box query
```

## Security

- JWT access tokens (60min) + refresh tokens (30 days)
- Bystander tokens: 15-min expiry, QR-code bound
- OTP: Redis-backed, 5-min TTL
- Dedup: 60-second per-device Redis key
- Medical data: encrypted at rest (PostgreSQL TDE)
- Bystander portal: first name + blood group only (no full name, no phone)

## Scalability

| Component | Current | Scale-to |
|---|---|---|
| API workers | 2 | Auto-scale via Render/Railway |
| DB connections | Pool(10) + overflow(20) | PgBouncer |
| Redis | Single node | Upstash clustered |
| Dispatch | asyncio.gather | Celery workers |
| ML inference | On-device | N/A (no server cost) |

## BIMSTEC Country Support

| Country | Ambulance | Police | Fire | Currency |
|---|---|---|---|---|
| 🇮🇳 India | 108 | 100 | 101 | INR |
| 🇧🇩 Bangladesh | 999 | 999 | 999 | BDT |
| 🇱🇰 Sri Lanka | 1990 | 119 | 110 | LKR |
| 🇳🇵 Nepal | 102 | 100 | 101 | NPR |
| 🇲🇲 Myanmar | 192 | 199 | 191 | MMK |
| 🇹🇭 Thailand | 1669 | 191 | 199 | THB |
| 🇧🇹 Bhutan | 112 | 113 | 110 | BTN |
| 🇲🇻 Maldives | 102 | 119 | 118 | MVR |
