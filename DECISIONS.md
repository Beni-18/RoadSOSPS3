# DECISIONS LOG
## RoadSOS | Architectural Decision Records

---

## DL-WEB-01: Replaced minimal Next.js PWA with full React dashboard
**Date:** 2026-05-28
**Status:** Implemented

### Context
The `/pwa` folder contained only a 3-screen Next.js 15 bystander portal (no auth, no driver dashboard, no fleet management). This was insufficient for the production platform.

### Decision
- Archived `/pwa` → `/pwa_archived_DO_NOT_USE` (git history preserved)
- Created `/web` as the canonical web frontend: Vite + React 18 + TypeScript + TailwindCSS
- Bystander portal logic preserved as public route `/b/:code` in the new app
- New app serves three audiences: PUBLIC (bystander), DRIVER (authenticated), FLEET_MANAGER (authenticated)

### Consequences
- Single web frontend: `/web` is the only active web app
- All CI/CD, docker-compose, and deployment references updated to `/web`
- Old Next.js PWA dependencies no longer needed

---

## DL-WEB-02: Mock data for new backend endpoints
**Date:** 2026-05-28
**Status:** Implemented

### Context
Five new endpoints required by the dashboard don't exist yet in the backend:
- `GET /analytics/personal`
- `GET/PUT /profile/settings`
- `GET /fleet/dashboard`
- `GET /fleet/incidents`
- `GET /fleet/analytics`

### Decision
Frontend uses `VITE_USE_MOCK_DATA=true` flag to serve realistic mock data for these endpoints. All mock data is clearly labeled and co-located with the API module. Backend team can implement the real endpoints without blocking frontend development.

### Consequences
- Dashboard is fully functional immediately
- Backend endpoints documented in `API_CONTRACTS.md` for implementation
- Mock flag must be set to `false` before production deployment

---

## DL-WEB-03: Fleet/RBAC model
**Date:** 2026-05-28
**Status:** Proposed (logged in OPEN_QUESTIONS.md)

### Context
The database schema and API contracts don't define a `FLEET_MANAGER` role or `fleet_id` relationship.

### Decision
Proposed model:
- JWT payload includes `role: "DRIVER" | "FLEET_MANAGER"` and optional `fleet_id: uuid`
- Fleet managers are associated with a fleet via a `fleets` table (to be added to schema)
- Fleet endpoints enforce role check + scope data to `fleet_id`
- Frontend reads `role` from JWT and applies route guards

### Consequences
- Backend must add `fleets` table and role-based auth checks
- Frontend fleet pages are built against mock data until backend implements the model

---

## DL-ML-01: TFLite deferred — Rule-based crash detection is the active path
**Date:** 2026-05-28
**Status:** Deferred (demo)

### Context
`react-native-fast-tflite` is referenced in `CrashClassifier.ts` but the package is not in `package.json`. Even if added, the bundled model at `assets/models/crash_detector_v1.tflite` is an 8-byte placeholder stub (real INT8 TFLite model should be ~850KB per `AI_ARCHITECTURE.md`).

### Decision
- `react-native-fast-tflite` will NOT be added to `package.json` for the hackathon demo.
- The **rule-based fallback** in `CrashClassifier.ruleBasedScore()` is the active crash detection path.
- The rule-based classifier uses: peak acceleration, delta-V, and post-impact stillness scoring — sufficient for demo.
- TFLite integration + real model training is deferred to post-hackathon Phase 2.

### Why this is OK for demo
- The rule-based classifier produces the same 0–1 score format.
- All thresholds (0.35/0.60/0.85) are applied identically.
- The countdown → dispatch flow works end-to-end.
- The fallback path is transparent to users.

### Post-hackathon implementation plan
1. Run `ml/quick_model.py` to train on synthetic data
2. Export INT8 TFLite via TF Lite Converter
3. Add `react-native-fast-tflite` to package.json
4. Replace `assets/models/crash_detector_v1.tflite` stub
5. Test on mid-range Android (Qualcomm 680 or equivalent)

### Consequences
- Core ML differentiator is non-functional for demo
- Rule-based detection will have higher false positive rate
- Logged at DEBUG level only (no production noise)

---

## DL-ML-02: Plus.Code (Open Location Code) deferred
**Date:** 2026-05-28
**Status:** Deferred (low priority)

### Context
`DispatchEngine.ts` line 180 has `plus_code: undefined` with comment about requiring an additional library. Plus.Code is specified in docs as a location fallback for voice communication of crash location.

### Decision
Plus.Code generation is deferred. The SOS packet always includes `lat`/`lng` coordinates (primary location), which are sufficient for:
- SMS Google Maps link
- API dispatch
- Responder routing

Plus.Code adds value for voice dictation scenarios (e.g., "Call me at 87G8+3J"). Will implement post-hackathon using the `open-location-code` npm package (~6KB, no native dependencies).

### Consequences
- SOS packets have `plus_code: undefined` in demo
- SMS messages use Google Maps link (lat/lng) instead of Plus.Code
- No impact on core dispatch functionality

---

## DL-DB-01: expo-sqlite + Drizzle ORM deferred — AsyncStorage queue is the active path
**Date:** 2026-05-28
**Status:** Deferred

### Context
`db.ts` is a stub (no-op). The planned Drizzle ORM layer per `DATABASE_DESIGN.md` (SQLite tables: services_cache, sos_queue, medical_profile, hazard_cache, driving_sessions) is not implemented.

### Decision
- The offline SOS queue in `DispatchEngine.OfflineQueue` uses **AsyncStorage** directly (not the db stub). This is functional and crash-tested.
- User profile (medical, contacts, vehicles) persists via **AsyncStorage** in the Zustand store.
- The db stub is kept to avoid import errors. No code paths call the stub's methods at runtime.
- Full Drizzle implementation is deferred to post-hackathon Phase 2 (see HUMAN_TODOS.md).

### Consequences
- Offline SOS queue: ✅ functional (AsyncStorage)
- Medical profile persistence: ✅ functional (AsyncStorage via store)
- Services cache: ✅ functional (in-memory Zustand + AsyncStorage)
- Hazard cache: ❌ not persisted (fresh on each app launch)
- Driving sessions / telemetry batch: ❌ not implemented

---

## DL-NAV-01: pwa/ directory is inactive (superseded by /web)
**Date:** 2026-05-28
**Status:** Clarification

### Context
`DECISIONS.md` DL-WEB-01 archived `pwa/` to `pwa_archived_DO_NOT_USE` and established `/web` as canonical. However both `pwa/` AND `pwa_archived_DO_NOT_USE/` exist in the repo root, causing confusion.

### Clarification
- `pwa_archived_DO_NOT_USE/` = the ORIGINAL PWA (minimal 3-screen Next.js app)
- `pwa/` = a NEWER portal attempt that was also superseded by `/web`
- Both are inactive. **Only `/web` is the active frontend.**
- Both are kept in git history. No code from either is built or deployed.

---

## DL-REMEDIATION-01: Documentation Remediation Sprint
**Date:** 2026-05-29
**Status:** Implemented

### Context
A comprehensive audit revealed that project documentation had significant drift from reality. Docs claimed features, versions, and infrastructure that did not match the actual codebase. This undermined developer trust and onboarding accuracy.

### Issues Addressed

| ID | Category | Issue |
|---|---|---|
| L-01 | QUICKSTART.md | Referenced `cd pwa && npm run dev` — should be `cd web && npm run dev` |
| L-02 | README.md | Five Core Differentiators table overclaimed (ML-scored severity, data flywheel ✅) |
| L-03 | docs/*.md | Multiple docs referenced Expo SDK 52 — actual is SDK 54 |
| L-04 | DEVOPS.md | docker-compose section showed OSRM service and PWA — neither exist |
| L-09 | web/README.md | Default Vite boilerplate README, not project-specific |
| L-10 | ARCHITECTURE_OVERVIEW.md | Claimed "PostgreSQL TDE encryption" — not implemented |
| F-01 | README.md | Claimed "CNN-LSTM TFLite INT8 (~850KB)" — model is 8-byte stub |
| F-02 | README.md | Claimed "Direct Android SMS API" — actual is expo-sms |
| F-03 | ARCHITECTURE_OVERVIEW.md | ML pipeline showed TFLite as active, rule-based as fallback — reality is inverted |

### Decision
- All documentation updated to match verified codebase state
- Differentiators table now uses honest status indicators (✅ for real, ⏳ for partial)
- Tech stack references updated to Expo SDK 54, React 19, expo-router v6
- ML descriptions clarify rule-based as active, TFLite as deferred Phase 2
- Security section no longer claims PostgreSQL TDE
- DevOps docs match actual `docker-compose.yml` (5 services, no OSRM, env var guards)
- QUICKSTART.md routes developers to correct directories and ports
- web/README.md replaced with project-specific documentation

### Files Modified
- `README.md` — complete rewrite
- `QUICKSTART.md` — pwa→web, ports, env vars
- `ARCHITECTURE_OVERVIEW.md` — ML, security, SMS, web dashboard
- `docs/FRONTEND_ARCHITECTURE.md` — SDK versions in table
- `docs/MOBILE_ARCHITECTURE.md` — (note already present from prior sprint)
- `docs/README.md` — tech stack TL;DR
- `docs/DEVOPS.md` — complete rewrite matching real docker-compose
- `web/README.md` — replaced boilerplate with project docs
- `DECISIONS.md` — this entry
- `BUG_REPORT.md` — updated with remediation sprint results

### Consequences
- Documentation now accurately represents the project
- New developers can onboard without encountering misleading claims
- Honest status tracking enables better sprint planning

