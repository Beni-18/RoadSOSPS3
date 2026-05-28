# AGENT WORKFLOW
## RoadSOS | AI-Assisted Development Guide (Antigravity 2.0)
*Version 1.0 | May 2026*

---

## 1. What Antigravity Can Build Autonomously

Feed these docs to Antigravity 2.0 in order. Each section lists the exact prompt to use and what output to expect.

### Tier 1: Antigravity Builds Completely (High Confidence)
```
✅ Backend FastAPI scaffold (all routers, models, schemas)
✅ Database schema + Alembic migrations
✅ Auth system (OTP + JWT)
✅ REST API endpoints with Pydantic validation
✅ SQLite schema + Drizzle ORM setup
✅ React Native screens (all UI screens)
✅ Navigation structure
✅ Zustand stores
✅ Twilio SMS/WhatsApp integration
✅ FCM push notification setup
✅ OSM Overpass API integration
✅ PDF report generation (WeasyPrint)
✅ Bystander PWA (Next.js)
✅ QR code generation
✅ Docker Compose setup
✅ CI/CD GitHub Actions workflow
✅ i18n setup (react-i18next)
```

### Tier 2: Antigravity Scaffolds, Human Tunes (Medium Confidence)
```
⚠️ TFLite model integration (scaffold yes, calibration no)
⚠️ Background service (scaffold yes, OEM fixes no)
⚠️ Offline sync queue (scaffold yes, edge cases no)
⚠️ OSRM routing integration (scaffold yes, tuning no)
⚠️ Crash feature extractor (scaffold yes, physics accuracy no)
```

### Tier 3: Human Must Do (Low Agent Confidence)
```
❌ TFLite model training (requires ML judgment, data)
❌ False-positive calibration (requires real road testing)
❌ Android OEM battery whitelist handling (OEM-specific)
❌ Twilio India DLT registration (manual regulatory process)
❌ Production crash testing (requires physical tests)
```

---

## 2. Recommended Agent Prompt Sequence

### Step 1: Backend Scaffold
```
AGENT PROMPT:

You are a senior Python/FastAPI engineer. Build the complete backend for RoadSOS,
an emergency dispatch platform.

Use these files as specification:
- BACKEND_ARCHITECTURE.md (structure, services, tech stack)
- DATABASE_DESIGN.md (all PostgreSQL tables)
- API_CONTRACTS.md (all endpoints with request/response schemas)

Requirements:
- FastAPI 0.115 with async/await throughout
- SQLAlchemy 2.0 async ORM
- Alembic migrations for all tables
- Pydantic v2 schemas matching API_CONTRACTS.md exactly
- pytest test files for every router
- Docker Compose with PostgreSQL+PostGIS, Redis
- requirements.txt with pinned versions
- .env.example with all required environment variables

Output the complete file tree with all file contents.
Start with: main.py, config.py, then routers/, then models/, then schemas/
```

---

### Step 2: Mobile App Scaffold
```
AGENT PROMPT:

You are a senior React Native engineer. Build the complete mobile app scaffold
for RoadSOS using Expo SDK 52 bare workflow with TypeScript.

Use these files as specification:
- FRONTEND_ARCHITECTURE.md (full file structure, components, hooks)
- APP_FLOW.md (screen states, navigation structure)
- USER_FLOWS.md (flows 1–9 for screen content)

Requirements:
- TypeScript strict mode
- React Navigation v6 with tab + stack + modal navigators
- Zustand stores matching FRONTEND_ARCHITECTURE.md exactly
- expo-sqlite + Drizzle ORM with schema from DATABASE_DESIGN.md (SQLite section)
- TanStack Query for API calls
- i18next setup with en.json, hi.json, ta.json stub files
- All screens from APP_FLOW.md with placeholder content
- Background task skeleton (expo-task-manager) with foreground notification

Do NOT implement TFLite or Vosk yet (separate step).
Output complete file tree with all file contents.
```

---

### Step 3: Crash Detection Scaffold
```
AGENT PROMPT:

You are a senior mobile ML engineer. Implement the crash detection pipeline
for RoadSOS React Native app.

Specification: AI_ARCHITECTURE.md (sections 2–6)
App structure: Already built per FRONTEND_ARCHITECTURE.md

Tasks:
1. Implement FeatureExtractor.ts from AI_ARCHITECTURE.md section 4
   - Sliding window (200 samples, 50Hz)
   - Extract: delta_v, peak_accel, RMS, stillness score, impact axis
   - TypeScript with full type annotations

2. Implement CrashClassifier.ts wrapper for TFLite
   - Use react-native-fast-tflite
   - Load model from assets/models/crash_detector.tflite
   - Return { score: number, tier: 'noise'|'possible'|'probable'|'critical' }
   - Pre-warm model on app launch

3. Implement SensorPipeline.ts
   - Subscribe to accelerometer + gyroscope at 50Hz
   - Feed GPS velocity from expo-location
   - Maintain circular buffer of 200 samples
   - Call FeatureExtractor every 2 seconds (50% overlap)
   - Call CrashClassifier with extracted features
   - Pre-filter: skip if GPS speed < 5 km/h

4. Wire into BackgroundTask.ts and crashStore.ts

Include unit tests for FeatureExtractor with mock sensor data.
```

---

### Step 4: Dispatch Engine
```
AGENT PROMPT:

You are a senior backend engineer. Implement the complete dispatch engine
for RoadSOS FastAPI backend.

Specification: BACKEND_ARCHITECTURE.md sections 3–5

Tasks:
1. dispatch_engine.py — full implementation of DispatchEngine class
   - Deduplication via Redis (60s window)
   - Services ranking by ETA via OSRM
   - Parallel dispatch (asyncio.gather)
   - Incident persistence (append-only)
   - Celery task queuing for report generation

2. services_locator.py — OSM Overpass + OSRM ETA
   - Overpass queries for all service types
   - ETA via OSRM /route/v1/driving endpoint
   - Fallback: straight-line distance if OSRM unavailable
   - Cache results in Redis (1 hour TTL)

3. notification_hub.py — all dispatch channels
   - Twilio SMS: format from NOTIFICATION_SYSTEM.md
   - WhatsApp via Twilio WATI
   - FCM push
   - Auto-dial via Twilio Voice (TwiML)

Include integration tests with mocked Twilio + OSRM.
```

---

### Step 5: Bystander Portal (PWA)
```
AGENT PROMPT:

You are a senior Next.js engineer. Build the bystander portal PWA for RoadSOS.

Specification:
- USER_FLOWS.md: Flow 4 (Bystander QR Activation)
- API_CONTRACTS.md: Section 5 (Bystander endpoints)
- APP_FLOW.md: Bystander Portal screen states

Requirements:
- Next.js 15 App Router
- Single page: /b/[code]
- Fetch victim info from GET /v1/bystander/{code}
- Display: blood group, allergies (prominent), conditions
- 3 action buttons: Call 108, Trigger SOS, First Aid Guide
- Trigger SOS: POST /v1/bystander/{code}/sos
- First Aid guide: embedded accordion (CPR steps, bleeding control)
- Works offline after first load (service worker)
- Mobile-optimized, high contrast (outdoor sunlight)
- < 200KB initial load
- No authentication required

Tailwind CSS. No external UI library.
```

---

## 3. Agent Context Files to Always Include

When prompting any AI agent for RoadSOS work, always include:

```
CONTEXT FILES (always send):
1. README.md           ← Project overview
2. PRD.md              ← What we're building and why
3. SYSTEM_ARCHITECTURE.md ← How everything connects

TASK-SPECIFIC FILES:
Backend work:      + BACKEND_ARCHITECTURE.md + DATABASE_DESIGN.md + API_CONTRACTS.md
Frontend work:     + FRONTEND_ARCHITECTURE.md + APP_FLOW.md + USER_FLOWS.md
ML work:           + AI_ARCHITECTURE.md
DevOps work:       + DEVOPS.md
Notifications:     + NOTIFICATION_SYSTEM.md
Real-time:         + REALTIME_SYSTEMS.md
```

---

## 4. Agent Output Validation Checklist

After Antigravity generates code, verify:

```
Backend:
[ ] All endpoints from API_CONTRACTS.md are implemented
[ ] Pydantic models match request/response schemas exactly
[ ] Alembic migrations match DATABASE_DESIGN.md tables
[ ] Async/await used throughout (no sync DB calls)
[ ] Error handlers return correct HTTP status codes
[ ] All env vars referenced in config.py

Mobile:
[ ] Navigation matches APP_FLOW.md structure
[ ] All Zustand stores have correct TypeScript interfaces
[ ] SQLite schema matches DATABASE_DESIGN.md (SQLite section)
[ ] Background task registered correctly
[ ] All screens from APP_FLOW.md exist (even if placeholder)

General:
[ ] No hardcoded secrets in any file
[ ] TypeScript strict mode: zero 'any' types
[ ] Tests exist for all critical paths
[ ] README instructions allow fresh setup in < 5 commands
```

---

## 5. Known Agent Failure Modes

| Failure | Why it happens | How to handle |
|---|---|---|
| Agent hallucinates API endpoint names | No ground truth | Always provide API_CONTRACTS.md as spec |
| Agent uses wrong DB schema | Ambiguous instructions | Always provide DATABASE_DESIGN.md explicitly |
| Agent installs wrong library versions | Outdated training data | Specify exact versions in prompt: "Use FastAPI 0.115, SQLAlchemy 2.0" |
| Agent skips error handling | Optimizing for happy path | Add to prompt: "Every function must have try/catch and log errors" |
| Agent uses sync SQLAlchemy in async FastAPI | Common mistake | Explicitly state: "Use async SQLAlchemy 2.0 with AsyncSession only" |
| Agent doesn't implement offline queue | Complex feature | Break into sub-task; provide OfflineQueue.ts code from FRONTEND_ARCHITECTURE.md |
| TFLite integration broken | Rapidly changing library | Provide exact import example from react-native-fast-tflite README |
