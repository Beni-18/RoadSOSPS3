# DATABASE DESIGN
## RoadSOS | PostgreSQL + PostGIS + SQLite (On-Device)
*Version 1.0 | May 2026*

---

## 1. Philosophy

- **One primary database:** PostgreSQL + PostGIS. No dual-DB complexity.
- **Redis:** Only for ephemeral data (sessions, rate limits, dedup, task queue).
- **SQLite (on-device):** Mirrors critical subsets of server data for offline access.
- **Append-only incidents:** Incident records are never updated, only appended to — provides full audit trail.

---

## 2. Server Schema (PostgreSQL + PostGIS)

### Table: `users`
```sql
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone           VARCHAR(20) UNIQUE NOT NULL,
    name            VARCHAR(100),
    country_code    CHAR(2) DEFAULT 'IN',
    locale          VARCHAR(10) DEFAULT 'en',
    fcm_token       TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ           -- Soft delete for DPDP compliance
);
CREATE INDEX idx_users_phone ON users(phone);
```

### Table: `medical_profiles`
```sql
CREATE TABLE medical_profiles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
    blood_group     VARCHAR(5),           -- A+, O-, AB+, etc.
    organ_donor     BOOLEAN DEFAULT FALSE,
    allergies       JSONB DEFAULT '[]',   -- ["penicillin", "latex"]
    conditions      JSONB DEFAULT '[]',   -- ["diabetes", "hypertension"]
    medications     JSONB DEFAULT '[]',   -- ["metformin 500mg"]
    insurance_no    VARCHAR(50),
    insurance_co    VARCHAR(100),
    health_id       VARCHAR(20),          -- ABDM Health ID (optional)
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);
-- Medical data encrypted at application layer before storage
```

### Table: `emergency_contacts`
```sql
CREATE TABLE emergency_contacts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
    name            VARCHAR(100) NOT NULL,
    phone           VARCHAR(20) NOT NULL,
    relationship    VARCHAR(50),          -- mother, father, spouse, friend
    notify_order    INTEGER DEFAULT 0,    -- Contact priority
    whatsapp_opt_in BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);
```

### Table: `vehicles`
```sql
CREATE TABLE vehicles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
    qr_code         VARCHAR(20) UNIQUE NOT NULL,  -- Bystander QR identifier
    type            VARCHAR(20),          -- two_wheeler, car, truck, bus
    make            VARCHAR(50),
    model           VARCHAR(50),
    color           VARCHAR(30),
    registration    VARCHAR(20),
    created_at      TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_vehicles_qr ON vehicles(qr_code);
```

### Table: `incidents` (append-only)
```sql
CREATE TABLE incidents (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID REFERENCES users(id),
    vehicle_id      UUID REFERENCES vehicles(id),
    triggered_by    VARCHAR(20) NOT NULL,  -- 'auto_ml', 'manual', 'bystander'

    -- Location
    location        GEOGRAPHY(POINT, 4326) NOT NULL,
    plus_code       VARCHAR(20),
    road_name       VARCHAR(200),
    accuracy_m      FLOAT,

    -- Severity
    severity_score  FLOAT NOT NULL,
    severity_tier   VARCHAR(20) NOT NULL,  -- possible, probable, high, critical
    impact_direction VARCHAR(20),          -- frontal, side, rear, rollover

    -- Status
    status          VARCHAR(20) DEFAULT 'active',  -- active, resolved, false_positive
    resolved_at     TIMESTAMPTZ,
    resolution_type VARCHAR(20),  -- user_cancelled, services_arrived, timeout

    -- Dispatch
    dispatched_to   JSONB DEFAULT '[]',  -- Array of dispatched services
    contacts_notified JSONB DEFAULT '[]',

    -- Report
    report_url      TEXT,         -- S3/R2 URL of PDF report
    report_ready    BOOLEAN DEFAULT FALSE,

    created_at      TIMESTAMPTZ DEFAULT NOW()
    -- NOTE: Never updated after creation. Append status_events instead.
);

CREATE INDEX idx_incidents_user ON incidents(user_id);
CREATE INDEX idx_incidents_location ON incidents USING GIST(location);
CREATE INDEX idx_incidents_created ON incidents(created_at DESC);
```

### Table: `incident_events` (timeline)
```sql
CREATE TABLE incident_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id     UUID REFERENCES incidents(id),
    event_type      VARCHAR(50),   -- sms_sent, whatsapp_sent, service_notified,
                                   -- service_arrived, report_generated
    channel         VARCHAR(30),
    recipient       VARCHAR(100),
    status          VARCHAR(20),   -- sent, delivered, failed
    metadata        JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_events_incident ON incident_events(incident_id);
```

### Table: `emergency_services`
```sql
CREATE TABLE emergency_services (
    id              VARCHAR(50) PRIMARY KEY,  -- OSM node ID
    name            TEXT NOT NULL,
    type            VARCHAR(30) NOT NULL,  -- hospital, police, ambulance, towing, puncture
    sub_type        VARCHAR(50),           -- trauma_centre, icu, fire_station
    location        GEOGRAPHY(POINT, 4326) NOT NULL,
    address         TEXT,
    phone           VARCHAR(20),
    country_code    CHAR(2),
    verified        BOOLEAN DEFAULT FALSE,
    last_verified   TIMESTAMPTZ,
    metadata        JSONB DEFAULT '{}',   -- hours, rating, capacity
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_services_location ON emergency_services USING GIST(location);
CREATE INDEX idx_services_type ON emergency_services(type);
CREATE INDEX idx_services_country ON emergency_services(country_code);
```

### Table: `hazards`
```sql
CREATE TABLE hazards (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type            VARCHAR(30),   -- pothole, animal, accident, waterlogging, blind_spot
    location        GEOGRAPHY(POINT, 4326) NOT NULL,
    severity        INTEGER DEFAULT 1 CHECK (severity BETWEEN 1 AND 5),
    reported_by     UUID REFERENCES users(id),
    confirmation_count INTEGER DEFAULT 1,
    expires_at      TIMESTAMPTZ NOT NULL,  -- 2 hours default
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_hazards_location ON hazards USING GIST(location);
CREATE INDEX idx_hazards_expires ON hazards(expires_at);
```

### Table: `telemetry_events`
```sql
CREATE TABLE telemetry_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID REFERENCES users(id),
    session_id      UUID,           -- Driving session
    event_type      VARCHAR(30),    -- hard_brake, pothole, crash_candidate, normal
    location        GEOGRAPHY(POINT, 4326),
    road_segment_id VARCHAR(50),    -- Snapped to OSM way ID (anonymized)
    sensor_data     JSONB,          -- IMU window features (anonymized)
    ml_score        FLOAT,
    label           VARCHAR(20),    -- confirmed_crash, cancelled, pothole (ground truth)
    vehicle_type    VARCHAR(20),
    speed_kmh       FLOAT,
    created_at      TIMESTAMPTZ DEFAULT NOW()
) PARTITION BY RANGE (created_at);  -- Monthly partitions for performance

CREATE INDEX idx_telemetry_label ON telemetry_events(label);
CREATE INDEX idx_telemetry_road ON telemetry_events(road_segment_id);
```

---

## 3. On-Device Schema (SQLite — Offline)

```sql
-- Emergency services cache (refreshed on WiFi, 7-day TTL)
CREATE TABLE services_cache (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    type        TEXT NOT NULL,
    sub_type    TEXT,
    lat         REAL NOT NULL,
    lng         REAL NOT NULL,
    phone       TEXT,
    address     TEXT,
    distance_km REAL,
    eta_min     REAL,
    country     TEXT,
    cached_at   INTEGER NOT NULL,  -- Unix timestamp
    expires_at  INTEGER NOT NULL
);
CREATE INDEX idx_svc_cache_type ON services_cache(type);
CREATE INDEX idx_svc_cache_lat_lng ON services_cache(lat, lng);

-- SOS dispatch queue (persisted across app restarts)
CREATE TABLE sos_queue (
    incident_id TEXT PRIMARY KEY,
    payload     TEXT NOT NULL,  -- JSON blob (encrypted)
    created_at  INTEGER NOT NULL,
    sync_status TEXT DEFAULT 'queued',  -- queued, sent, confirmed, failed
    retry_count INTEGER DEFAULT 0,
    last_attempt INTEGER
);

-- Medical profile (encrypted, AES-256 via SQLCipher)
CREATE TABLE medical_profile (
    user_id     TEXT PRIMARY KEY,
    blood_group TEXT,
    allergies   TEXT,    -- JSON array
    conditions  TEXT,    -- JSON array
    medications TEXT,    -- JSON array
    insurance   TEXT,    -- JSON object
    contacts    TEXT,    -- JSON array
    updated_at  INTEGER
);

-- Hazard cache (pre-downloaded for current route)
CREATE TABLE hazard_cache (
    hazard_id   TEXT PRIMARY KEY,
    type        TEXT,
    lat         REAL,
    lng         REAL,
    severity    INTEGER,
    expires_at  INTEGER
);

-- Driving sessions (for ML telemetry batch upload)
CREATE TABLE driving_sessions (
    session_id  TEXT PRIMARY KEY,
    started_at  INTEGER,
    ended_at    INTEGER,
    distance_km REAL,
    events      TEXT,  -- JSON array of sensor events
    synced      INTEGER DEFAULT 0
);
```

---

## 4. Redis Key Structure

```
# Sessions
session:{user_id}           → JWT payload (TTL: 7 days)
refresh:{user_id}           → Refresh token (TTL: 30 days)

# Rate limiting
ratelimit:sos:{device_id}   → Count (TTL: 60s, max: 3)
ratelimit:api:{ip}          → Count (TTL: 1min, max: 100)

# SOS deduplication
sos:dedup:{device_id}       → "1" (TTL: 60s)

# WebSocket presence
ws:incident:{incident_id}   → Set of connection IDs

# Celery task results
celery-task-meta-{task_id}  → Task result (TTL: 24h)

# Service cache metadata
cache:services:{region}     → Cache freshness timestamp (TTL: 24h)
```

---

## 5. Known Drawbacks & Mitigations

| Drawback | Root Cause | Mitigation |
|---|---|---|
| PostGIS queries slow at scale (>1M services) | No spatial partitioning | Partition by country_code; GIST index; limit radius |
| SQLite concurrent write on device | Single-writer model | Write queue in Zustand; batch inserts |
| telemetry_events table bloats fast | High insert rate | Monthly partitions + auto-purge after 6 months |
| Medical data in JSONB not queryable | Schema-less storage | Acceptable — never queried server-side; device-authoritative |
| Incident append-only means no corrections | Design constraint | Add `incident_corrections` table for amendments without mutation |
| SQLite file encryption key management | Key must survive app reinstall | Store key in Android Keystore / iOS Keychain |
