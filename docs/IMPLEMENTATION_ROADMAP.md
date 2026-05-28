# IMPLEMENTATION ROADMAP
## RoadSOS | 90-Day Build Plan
*Version 1.0 | May 2026*

---

## Guiding Principle

**Ship the riskiest thing first.** The riskiest assumption is: "We can reliably detect a crash on a cheap Android phone with < 0.5 false positives per 1,000 hours." Prove this in Week 3, not Week 10.

---

## Phase 0: Environment Setup (Days 1–3)

```
Day 1: Repository setup
[ ] Monorepo: /mobile, /backend, /pwa, /ml, /docs
[ ] GitHub + branch strategy (main, develop, feature/*)
[ ] .env.example files for all services
[ ] Docker Compose running locally (PostgreSQL + Redis)

Day 2: Mobile scaffold
[ ] Expo bare workflow initialized (TypeScript, strict)
[ ] React Navigation setup
[ ] Zustand stores scaffolded
[ ] expo-sqlite + Drizzle schema created
[ ] Background task skeleton (expo-task-manager)

Day 3: Backend scaffold
[ ] FastAPI project structure created
[ ] SQLAlchemy models + Alembic migrations
[ ] JWT auth endpoints (OTP flow)
[ ] Health check endpoint
[ ] Render + Neon connected, migration running
```

---

## Phase 1: Sensor Pipeline (Weeks 1–3)

**Goal:** App stays alive in background on a Xiaomi Redmi 10, logging clean IMU + GPS data for 4+ hours.

```
Week 1:
[ ] Accelerometer + Gyroscope reader (react-native-sensors)
[ ] GPS location updates (expo-location, high accuracy)
[ ] Sliding window buffer (200 samples, 50Hz)
[ ] Raw sensor visualization screen (dev tool)
[ ] Background service registration + foreground notification

Week 2:
[ ] OEM battery killer handling guide in onboarding
    (Xiaomi: MIUI → Battery → App → No restrictions)
    (Oppo: Settings → Battery → App Power → Don't optimize)
    (Vivo: Settings → Battery → High Background Power)
[ ] iOS background location (significant change API)
[ ] Duty cycle: full polling when speed > 5 km/h, minimal when parked
[ ] Sensor data logging to SQLite (for offline debug)

Week 3:
[ ] 4-hour background stability test (real device, real roads)
[ ] Battery drain measurement: document % per hour
[ ] GPS dead zone handling: cache last known location
[ ] Session start/end detection (trip detection)
```

**Success signal:** App running for 4 hours on Redmi 10 without being killed. Battery drain < 3%/hr. Clean IMU data logged.

---

## Phase 2: Crash Detection (Weeks 3–6)

**Goal:** TFLite model integrated. < 2 false positives in 8 hours of city driving. Detects controlled hard impact.

```
Week 3:
[ ] TFLite model training (synthetic + NHTSA data) in Python/Colab
[ ] Feature extractor implemented (delta-v, RMS, stillness score)
[ ] Model exported to TFLite INT8 (target: < 1MB)

Week 4:
[ ] TFLite integrated into React Native (react-native-fast-tflite)
[ ] CrashClassifier class wrapping model
[ ] Threshold constants defined (0.35 / 0.60 / 0.85)
[ ] Pre-filter: reject if GPS speed < 5 km/h

Week 5:
[ ] Countdown screen UI built (full-screen modal, large cancel)
[ ] Countdown UX: orange → red animation, haptic, sound
[ ] Voice cancel (Vosk, Hindi + Tamil + English)
[ ] Cancel flow: log negative label

Week 6:
[ ] False-positive testing: 50 phone drops, speed bumps, potholes
[ ] Threshold calibration based on test results
[ ] Stability testing: 8 hours driving, count false alerts
[ ] Controlled crash simulation: table drop from 1m, hard floor
```

**Success signal:** < 2 false positives in 8 hours city driving. Table drop on hard floor: score > 0.75.

---

## Phase 3: Dispatch & Services (Weeks 5–8)

**Goal:** Full detect → confirm → dispatch → notify working end-to-end. Offline included.

```
Week 5:
[ ] User onboarding screens (phone, medical, contacts, vehicle)
[ ] Medical profile stored (SQLite encrypted)
[ ] Emergency contact management

Week 6:
[ ] OSM Overpass API integration (hospital, police, ambulance, towing, puncture)
[ ] Services ranked by ETA (OSRM integration)
[ ] SQLite offline cache (100km radius, 7-day TTL)

Week 7:
[ ] SOSPacket assembly (location, severity, medical, services)
[ ] Twilio SMS dispatch
[ ] WhatsApp notification (WATI API)
[ ] FCM push notification
[ ] Offline SMS fallback (direct Android SMS API)
[ ] Offline queue (SQLite): persist, sync on reconnect

Week 8:
[ ] End-to-end test: Detect → countdown → dispatch → SMS/WhatsApp received
[ ] Offline test: same flow with airplane mode ON
[ ] Sync test: queue drains correctly on network restore
[ ] Bystander QR: generation, portal PWA, SOS trigger
```

**Success signal:** Impact → SMS received on test phone in < 45 seconds. Offline: same with airplane mode.

---

## Phase 4: Intelligence & Polish (Weeks 7–10)

**Goal:** Data flywheel live. BIMSTEC coverage. Post-incident report. Voice SOS working.

```
Week 7:
[ ] Telemetry upload pipeline (batched, consent-gated)
[ ] BIMSTEC country config packs (8 countries)
[ ] i18n strings for Tamil, Hindi, Bengali, Sinhala

Week 8:
[ ] Hazard reporting flow (one-tap)
[ ] Hazard display on map (with decay)
[ ] Lock screen widget (Android)

Week 9:
[ ] Post-incident PDF report (WeasyPrint on Celery)
[ ] Incident history screen
[ ] Report accessible from history
[ ] Voice SOS multilingual (Vosk models for 3 languages)

Week 10:
[ ] Road context classifier (highway/urban/rural/ghat)
[ ] Threshold tuning per road type
[ ] Model retrain pipeline (weekly Celery job)
```

---

## Phase 5: Hackathon Demo Prep (Weeks 9–12)

**Goal:** Demo that wins. Not a UI demo — a live functional demo.

```
Week 11:
[ ] UI polish pass: typography, color, spacing, accessibility
[ ] Dark mode
[ ] Onboarding flow polished (every screen)
[ ] Loading states, error states everywhere
[ ] Analytics events tracked (judge demo flow)

Week 12:
[ ] Demo device setup (Redmi 10 + iPhone if available)
[ ] Demo script rehearsed 5+ times
[ ] Web dashboard: live incident map for judges (shows active SOS events)
[ ] Fallback: pre-recorded demo video if device fails
[ ] All 5 evaluation criteria demonstrable in 10 minutes
```

**The demo showstopper:**
> Drop a phone on the table, mid-presentation.
> Watch the app detect it (score: probable).
> 20-second countdown starts on screen.
> Don't cancel.
> Test contact's phone buzzes: SMS + WhatsApp received.
> Show the incident ID, nearby services, report generating.
>
> **No slides needed after that.**

---

## Team Allocation

| Person | Phase 1 | Phase 2 | Phase 3 | Phase 4 |
|---|---|---|---|---|
| Lead (you) | ML training + architecture | TFLite integration + calibration | Dispatch engine | Model retrain pipeline |
| Dev 1 | Background service + sensors | Countdown UX + voice | App screens + offline queue | UI polish |
| Dev 2 | Backend scaffold + auth | Services locator API | Dispatch API + WebSocket | Analytics + reports |
| HW 1 (re-skilled) | OEM battery fix guide | Android sensor deep dive | SMS fallback implementation | Lock screen widget |
| HW 2 (re-skilled) | TFLite benchmark on devices | Feature extractor | Telemetry pipeline | BIMSTEC country packs |
| BD 1 | — | — | Fleet outreach (2 pilots) | Demo script |
| Design 1 | Screen wireframes | Countdown screen | Bystander portal PWA | UI polish + demo video |

---

## Risk Register

| Risk | Probability | Impact | Mitigation |
|---|---|---|---|
| Background service killed on Xiaomi | HIGH | CRITICAL | Dedicate Week 2 entirely to this |
| False positive rate too high | MEDIUM | CRITICAL | Calibrate thresholds on real roads Week 6 |
| Twilio SMS not DLT-registered | MEDIUM | HIGH | Register entity on Twilio India; use trial for hackathon |
| OSRM Railway instance sleeps | LOW | MEDIUM | Keep-alive ping; fallback to straight-line distance |
| Team member doesn't re-skill | MEDIUM | MEDIUM | Honest conversation in Week 1; reassign if needed |
| Demo device crashes mid-demo | LOW | HIGH | Pre-recorded backup video + second device |
