-- =============================================================
--  RoadSOS — PostgreSQL Schema
--  Generated from backend/app/models.py (SQLAlchemy 2.0 async)
--  Run with:  psql -U <user> -d <dbname> -f schema.sql
-- =============================================================

-- Enable the pgcrypto extension if you want gen_random_uuid()
-- (optional, we use VARCHAR UUIDs to match the Python layer)
-- CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── 1. USERS ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id          VARCHAR(36)  PRIMARY KEY,
    phone       VARCHAR(20)  NOT NULL UNIQUE,
    name        VARCHAR(100),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    fcm_token   VARCHAR(500)
);

CREATE INDEX IF NOT EXISTS ix_users_phone ON users (phone);

-- ─── 2. MEDICAL PROFILES ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS medical_profiles (
    id           VARCHAR(36)  PRIMARY KEY,
    user_id      VARCHAR(36)  NOT NULL UNIQUE
                              REFERENCES users (id) ON DELETE CASCADE,
    blood_group  VARCHAR(5),
    allergies    JSONB        NOT NULL DEFAULT '[]',
    conditions   JSONB        NOT NULL DEFAULT '[]',
    medications  JSONB        NOT NULL DEFAULT '[]',
    insurance_no VARCHAR(100),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── 3. EMERGENCY CONTACTS ───────────────────────────────────
CREATE TABLE IF NOT EXISTS emergency_contacts (
    id               VARCHAR(36)  PRIMARY KEY,
    user_id          VARCHAR(36)  NOT NULL
                                  REFERENCES users (id) ON DELETE CASCADE,
    name             VARCHAR(100) NOT NULL,
    phone            VARCHAR(20)  NOT NULL,
    relationship     VARCHAR(50),
    whatsapp_enabled BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── 4. VEHICLES ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS vehicles (
    id              VARCHAR(36) PRIMARY KEY,
    user_id         VARCHAR(36) NOT NULL
                                REFERENCES users (id) ON DELETE CASCADE,
    type            VARCHAR(20) NOT NULL DEFAULT 'car',
    make            VARCHAR(50),
    model           VARCHAR(50),
    registration_no VARCHAR(20),
    qr_code         VARCHAR(20) NOT NULL UNIQUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── 5. INCIDENTS ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS incidents (
    id                 VARCHAR(20)  PRIMARY KEY,
    user_id            VARCHAR(36)  REFERENCES users (id),
    device_id          VARCHAR(100),
    triggered_by       VARCHAR(20)  NOT NULL DEFAULT 'auto_ml',
    severity_score     FLOAT,
    severity_tier      VARCHAR(20),
    lat                FLOAT,
    lng                FLOAT,
    plus_code          VARCHAR(20),
    road_name          VARCHAR(200),
    accuracy_m         FLOAT,
    status             VARCHAR(20)  NOT NULL DEFAULT 'active',
    dispatched_to      JSONB        NOT NULL DEFAULT '[]',
    contacts_notified  INTEGER      NOT NULL DEFAULT 0,
    vehicle_id         VARCHAR(36)  REFERENCES vehicles (id),
    sensor_snapshot    JSONB,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    resolved_at        TIMESTAMPTZ,
    resolution_type    VARCHAR(20)
);

CREATE INDEX IF NOT EXISTS ix_incidents_user_id   ON incidents (user_id);
CREATE INDEX IF NOT EXISTS ix_incidents_status    ON incidents (status);
CREATE INDEX IF NOT EXISTS ix_incidents_created_at ON incidents (created_at);

-- ─── 6. INCIDENT EVENTS ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS incident_events (
    id          VARCHAR(36)  PRIMARY KEY,
    incident_id VARCHAR(20)  NOT NULL REFERENCES incidents (id),
    event_type  VARCHAR(50),
    channel     VARCHAR(50),
    recipient   VARCHAR(100),
    status      VARCHAR(20),
    metadata    JSONB,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_incident_events_incident_id ON incident_events (incident_id);

-- ─── 7. OTP CODES ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS otp_codes (
    id         VARCHAR(36)  PRIMARY KEY,
    phone      VARCHAR(20)  NOT NULL,
    code       VARCHAR(6)   NOT NULL,
    expires_at TIMESTAMPTZ  NOT NULL,
    used       BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_otp_codes_phone ON otp_codes (phone);

-- ─── 8. EMERGENCY SERVICES ───────────────────────────────────
CREATE TABLE IF NOT EXISTS emergency_services (
    id           VARCHAR(50)  PRIMARY KEY,
    name         VARCHAR(200) NOT NULL,
    type         VARCHAR(50)  NOT NULL,
    sub_type     VARCHAR(50),
    lat          FLOAT        NOT NULL,
    lng          FLOAT        NOT NULL,
    phone        VARCHAR(50),
    address      TEXT,
    country_code VARCHAR(2)   NOT NULL DEFAULT 'IN',
    verified     BOOLEAN      NOT NULL DEFAULT FALSE,
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_emergency_services_type         ON emergency_services (type);
CREATE INDEX IF NOT EXISTS ix_emergency_services_country_code ON emergency_services (country_code);

-- ─── 9. HAZARDS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS hazards (
    id             VARCHAR(36)  PRIMARY KEY,
    type           VARCHAR(50)  NOT NULL,
    lat            FLOAT        NOT NULL,
    lng            FLOAT        NOT NULL,
    severity       INTEGER      NOT NULL DEFAULT 1,
    reported_count INTEGER      NOT NULL DEFAULT 1,
    reported_by    VARCHAR(36)  REFERENCES users (id),
    expires_at     TIMESTAMPTZ,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── OPTIONAL: auto-update updated_at columns ────────────────
-- Requires a trigger function. Add this if you want DB-level
-- auto-update (the Python ORM already handles it too).

CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER set_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE OR REPLACE TRIGGER set_medical_profiles_updated_at
    BEFORE UPDATE ON medical_profiles
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE OR REPLACE TRIGGER set_emergency_services_updated_at
    BEFORE UPDATE ON emergency_services
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- =============================================================
--  END OF SCHEMA
-- =============================================================
