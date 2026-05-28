# PROMPTS
## RoadSOS | Reusable LLM Prompts Library
*Version 1.0 | May 2026*

---

## System Prompt (Use for All RoadSOS Agent Tasks)

```
You are a senior full-stack engineer working on RoadSOS, a safety-critical
emergency dispatch platform. You write production-quality code:
- TypeScript strict mode (no 'any')
- Async/await throughout
- Full error handling with meaningful messages
- Tests for every critical path
- No hardcoded secrets
- Comments on non-obvious logic only

RoadSOS core rules:
1. Offline-first: every feature must work without internet
2. False positives in SOS are dangerous: never over-trigger
3. Dispatch is append-only: never update incident records, only append events
4. Medical data: never log, never transmit without explicit consent
```

---

## Category 1: Backend Prompts

### P-BE-01: Generate FastAPI Router
```
Generate a complete FastAPI router for [FEATURE] following these specs:
- File: app/routers/[feature].py
- Endpoints: [list from API_CONTRACTS.md]
- Use async SQLAlchemy 2.0 (AsyncSession, not Session)
- Pydantic v2 schemas in app/schemas/[feature].py
- HTTP status codes from API_CONTRACTS.md error table
- structlog for logging (no print statements)
- pytest tests in tests/test_[feature].py

Schema reference: [paste relevant section from API_CONTRACTS.md]
Model reference: [paste relevant section from DATABASE_DESIGN.md]
```

### P-BE-02: Generate SQLAlchemy Model
```
Generate a SQLAlchemy 2.0 async ORM model for the following PostgreSQL table.
Use declarative_base, proper type annotations, and include:
- All columns with correct Python types
- Indexes matching the CREATE INDEX statements
- __repr__ method
- to_dict() method returning serializable dict

Table definition:
[paste from DATABASE_DESIGN.md]
```

### P-BE-03: Generate Alembic Migration
```
Generate an Alembic migration file that creates the following tables.
Use op.create_table with all columns, constraints, and indexes.
Include both upgrade() and downgrade() functions.

Tables to create: [list]
Schema: [paste from DATABASE_DESIGN.md]
```

### P-BE-04: Dispatch Channel Integration
```
Implement the [SMS/WhatsApp/Voice] notification channel for RoadSOS
using Twilio Python SDK.

Requirements:
- Async HTTP client (httpx, not requests)
- Retry with exponential backoff (max 3 retries)
- Return {success: bool, delivery_id: str, error: str | None}
- Log dispatch result (structlog, no PII in logs)
- Respect Twilio India DLT sender ID format

Message format: [paste from NOTIFICATION_SYSTEM.md]
Twilio credentials from: environment variables (never hardcoded)
```

---

## Category 2: Mobile / Frontend Prompts

### P-FE-01: Generate React Native Screen
```
Generate a complete React Native screen component for [SCREEN NAME].

Specification:
- Screen purpose: [describe from APP_FLOW.md]
- States: [list states from APP_FLOW.md]
- Navigation: [describe nav from APP_FLOW.md]
- Data: [describe Zustand store used]

Requirements:
- TypeScript with full type annotations
- Zustand store access (not local state for shared data)
- TanStack Query for API calls
- Loading + error + empty states
- Accessibility: WCAG AA contrast, min 48dp touch targets
- i18next for all user-facing strings (no hardcoded English)
- React Navigation for back/forward
```

### P-FE-02: Generate Zustand Store
```
Generate a Zustand store for [STORE NAME] based on this interface:

[paste interface from FRONTEND_ARCHITECTURE.md]

Requirements:
- TypeScript strict
- Persist slice to AsyncStorage for [list keys that survive restart]
- Do NOT persist: [list transient keys]
- Actions must be synchronous where possible
- Async actions use zustand's async pattern (set inside try/catch)
- Include reset() action that clears all state
```

### P-FE-03: Generate SQLite Migration (Drizzle)
```
Generate a Drizzle ORM schema file and migration for React Native SQLite.

Tables needed:
[paste SQLite section from DATABASE_DESIGN.md]

Requirements:
- expo-sqlite driver
- Drizzle ORM syntax
- Index definitions matching DATABASE_DESIGN.md
- TypeScript types exported for each table
- Migration file that can be run at app startup
```

### P-FE-04: Background Service
```
Implement the RoadSOS background crash detection service for React Native.

Specification: FRONTEND_ARCHITECTURE.md section 5, MOBILE_ARCHITECTURE.md

Requirements:
- expo-task-manager for background task registration
- expo-location for GPS location updates
- react-native-sensors for IMU (accelerometer + gyroscope) at 50Hz
- Foreground service notification (Android) with dismiss-prevention
- Duty cycle: full 50Hz when speed > 5 km/h, 5Hz when parked
- Crash on detection: call onCrashDetected(score) from crashStore
- Must survive app backgrounding on Xiaomi/Oppo/Vivo

Handle these edge cases:
- Permission denied: log warning, don't crash
- Sensor unavailable: fall back to GPS-only detection
- App killed: service restarts from system notification tap
```

---

## Category 3: ML Prompts

### P-ML-01: Feature Extractor
```
Implement a Python class FeatureExtractor that processes raw IMU sensor data
for crash detection. Based on AI_ARCHITECTURE.md section 4.

Input: numpy array shape [200, 7] where columns are [ax, ay, az, gx, gy, gz, speed_mps]
Output: dict of scalar features (all described in AI_ARCHITECTURE.md)

Requirements:
- Pure NumPy, no TensorFlow/PyTorch dependencies
- All functions documented with expected input/output ranges
- Unit tests with synthetic data:
  - Test: phone drop (should have high peak, zero speed before/after)
  - Test: hard brake (high deceleration, no lateral G)
  - Test: simulated frontal crash (high delta-v, speed drops to near-zero)
  - Test: normal driving (low values throughout)
```

### P-ML-02: Model Training Script
```
Write a complete Python training script for the RoadSOS crash detection model.

Architecture: AI_ARCHITECTURE.md section 2
Training strategy: AI_ARCHITECTURE.md section 6 (Phase 1)

Requirements:
- TensorFlow/Keras
- Load data from: [NHTSA CSV format / synthetic generator]
- Class balancing: weighted loss OR oversampling (specify which and why)
- 80/20 temporal split (NOT random split — explain why temporal matters for crash data)
- Metrics: precision, recall, F1 per class; confusion matrix
- Export to TFLite INT8 with calibration dataset
- Save: model checkpoints + training history + threshold calibration report
- Print final: model size (KB), inference time (ms estimate), P/R/F1
```

### P-ML-03: Synthetic Crash Data Generator
```
Generate synthetic IMU sensor data for crash detection model training.

Based on: AI_ARCHITECTURE.md section 6, crash simulation section

Generate these event types with realistic physics:
1. frontal_crash(speed_kmh: float, duration_ms: int) → [200, 7]
2. side_impact(speed_kmh: float, angle_deg: float) → [200, 7]
3. rollover(initial_speed_kmh: float) → [200, 7]
4. rear_end(impact_speed_kmh: float) → [200, 7]
5. phone_drop(height_m: float, surface: str) → [200, 7]
6. speed_bump(vehicle_speed_kmh: float) → [200, 7]
7. hard_brake(initial_speed: float, decel_g: float) → [200, 7]
8. normal_driving(duration_s: float, avg_speed: float) → [200, 7]

Each function should:
- Return realistic sensor readings at 50Hz
- Add Gaussian noise (σ = 0.05 m/s² for accelerometer)
- Include GPS speed channel correctly
- Be physically plausible (F=ma respected)
```

---

## Category 4: Infrastructure Prompts

### P-INFRA-01: Docker Compose
```
Generate a complete docker-compose.yml for RoadSOS local development.

Services needed: FastAPI, Celery worker, PostgreSQL+PostGIS, Redis, OSRM

Based on: DEVOPS.md section 2

Requirements:
- Health checks for all services
- Volume mounts for hot reload (backend) and data persistence (DB)
- Network isolation between services
- .env file loading
- Startup order: DB → Redis → API → Worker
- OSRM: use osrm/osrm-backend image, mount ./osrm-data volume
```

### P-INFRA-02: GitHub Actions CI/CD
```
Generate a complete GitHub Actions workflow for RoadSOS.

Based on: DEVOPS.md section 3

Workflows needed:
1. ci.yml: Run on all PRs — test backend (pytest), lint (ruff), typecheck (mypy)
2. deploy.yml: Run on main push — deploy backend to Render, PWA to Vercel
3. mobile-build.yml: Run on tag push — EAS build for Android + iOS

Use secrets for: RENDER_DEPLOY_HOOK, VERCEL_TOKEN, EXPO_TOKEN
Use caching for: pip packages, npm packages, EAS build cache
```

---

## Category 5: Report & Documentation Prompts

### P-DOC-01: Incident Report Generation
```
Generate a Python function that creates a professional PDF incident report
for a road accident using WeasyPrint.

Input: Incident object with all fields from DATABASE_DESIGN.md incidents table
Output: PDF bytes

Report must include:
- Header: RoadSOS logo, incident ID, date/time
- Incident summary (AI-generated narrative, 2-3 sentences)
- Location section: map thumbnail + Plus.Code + address
- Crash data: severity score, impact direction, estimated speed
- Dispatch timeline: who was notified, when, delivery status
- Victim medical summary: blood group, allergies, conditions
- Services alerted: name, type, estimated ETA
- Legal notice: "This report is auto-generated. Verify all details."
- Footer: incident ID + QR code linking to this report

Style: Clean, professional, high contrast, A4 page
```

---

## Category 6: Testing Prompts

### P-TEST-01: Crash Simulation Test Suite
```
Generate a pytest test suite for RoadSOS crash detection model.

Based on: TESTING.md section 3 (ML Model Tests)

Tests required (from TESTING.md exactly):
- test_phone_drop_does_not_trigger_sos
- test_speed_bump_does_not_trigger_sos
- test_high_speed_frontal_crash_triggers_critical
- test_rollover_triggers_critical
- test_model_inference_under_15ms
- test_model_size_under_1mb

Use test data files from: tests/fixtures/ (numpy .npy files)
Mock the model file path for CI (use a tiny dummy TFLite model)
Include parametrize for multiple speed/angle variations.
```

### P-TEST-02: Full Integration Test
```
Generate integration tests for the complete RoadSOS SOS dispatch flow.

Based on: TESTING.md section 4

Test the following end-to-end:
1. POST /v1/sos/trigger → returns dispatched status
2. Twilio SMS mock called with correct phone + message format
3. Incident persisted in test database with correct severity
4. Duplicate dispatch blocked (429) within 60 seconds
5. Bystander QR flow: GET /bystander/{code} → POST /bystander/{code}/sos

Use: pytest-asyncio, httpx AsyncClient, pytest fixtures for test DB
Mock: Twilio client, FCM, WhatsApp API (never call real services in tests)
```
