# RoadSOS — Deployment-Level Software Solution
### National Road Safety Hackathon 2026 | IIT Madras CoERS
**Problem Statement 1.3 · Software-Only Architecture**
*Prepared: May 2026 | Strategic depth: Hackathon-win + real-company foundation*

---

> **One-line thesis:** RoadSOS is not an app. It is an intelligent emergency dispatch operating system for roads — one that works when the network doesn't, learns from every crash it witnesses, and becomes more accurate the more roads it covers.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Problem Decomposition](#2-problem-decomposition)
3. [Architecture Overview](#3-architecture-overview)
4. [Core Feature Modules](#4-core-feature-modules)
5. [The Intelligence Layer — ML & AI Strategy](#5-the-intelligence-layer)
6. [Offline-First Architecture Deep Dive](#6-offline-first-architecture)
7. [Global Applicability Strategy](#7-global-applicability)
8. [The Data Flywheel — The Actual Moat](#8-the-data-flywheel)
9. [Tech Stack — Final Decisions](#9-tech-stack)
10. [API & Integration Architecture](#10-api--integration-architecture)
11. [Security, Privacy & Compliance](#11-security-privacy--compliance)
12. [Evaluation Criteria Mapping](#12-evaluation-criteria-mapping)
13. [90-Day Build Roadmap](#13-90-day-build-roadmap)
14. [What Makes This Genuinely Different](#14-what-makes-this-genuinely-different)
15. [Metrics That Define Success](#15-metrics-that-define-success)

---

## 1. Executive Summary

India records **~1.78 lakh road accident deaths per year** (MoRTH 2023). The median time between accident and first emergency response in tier-2/3 corridors exceeds **18 minutes** — well past the 10-minute window that defines the "golden hour" for traumatic brain injury survival.

**The core problem is not ignorance. It is information friction under stress, in exactly the conditions where information is hardest to access.**

RoadSOS eliminates that friction. It is a **software platform** — no custom hardware required — that:

1. **Detects** a crash automatically using the phone already in the victim's pocket (IMU + GPS + ML)
2. **Confirms** with a countdown to prevent false dispatches
3. **Dispatches** location, severity, and medical profile to the nearest relevant services — even with zero connectivity
4. **Guides** bystanders step-by-step until responders arrive
5. **Documents** the incident for insurance and FIR automatically
6. **Learns** from every event to become more accurate over time

The result: a measurable reduction in time-to-dispatch, accessible to anyone with a smartphone, deployable globally with no hardware dependency.

---

## 2. Problem Decomposition

### 2.1 The Five Failure Modes at an Accident Scene

| Failure | What actually happens | RoadSOS response |
|---|---|---|
| **Victim unconscious** | No one calls for help for critical minutes | Auto-detect + auto-dispatch |
| **Bystander paralysis** | People watch, unsure what to do or who to call | Bystander Activation flow + guided CPR |
| **Wrong service contacted** | Person calls 100 (police) when they need 108 (ambulance) | AI triage routes to correct service automatically |
| **Location ambiguity** | "Near the big tree on the highway" wastes 4–6 min | Plus.codes + lat/long + landmark triangulation |
| **No network** | Highway dead zones, night-time rural roads | Offline detection + cached dispatch + SMS fallback |

### 2.2 The "Golden Hour" as North Star Metric

Every design decision in RoadSOS must be evaluated against one question:
**Does this reduce time-to-first-responder-dispatch?**

Not "is it cool." Not "does it look impressive." Does it shave seconds off the dispatch time, reliably, at the worst moment, on the worst network, for the most stressed user.

This is the spine of the entire architecture.

---

## 3. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         ROADSOS PLATFORM                            │
│                                                                     │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────────────┐   │
│  │  Mobile App  │   │  PWA/Web App │   │  Bystander QR Portal │   │
│  │ (React Native│   │  (Next.js)   │   │  (Zero-install web)  │   │
│  │  iOS+Android)│   │              │   │                      │   │
│  └──────┬───────┘   └──────┬───────┘   └──────────┬───────────┘   │
│         │                  │                       │               │
│  ┌──────▼───────────────────▼───────────────────────▼───────────┐  │
│  │                    API GATEWAY (FastAPI)                      │  │
│  │            Rate limiting · Auth · Circuit breaker            │  │
│  └──────────────────────────┬───────────────────────────────────┘  │
│                             │                                       │
│  ┌──────────────────────────▼───────────────────────────────────┐  │
│  │                   CORE SERVICES                              │  │
│  │                                                              │  │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────────────────┐ │  │
│  │  │  Dispatch  │  │  Severity  │  │    Services Locator    │ │  │
│  │  │   Engine   │  │  Scorer    │  │  (OSM + Google Places) │ │  │
│  │  └────────────┘  └────────────┘  └────────────────────────┘ │  │
│  │                                                              │  │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────────────────┐ │  │
│  │  │ Telemetry  │  │  Report    │  │   Notification Hub     │ │  │
│  │  │ Pipeline   │  │ Generator  │  │  (FCM+SMS+WhatsApp)    │ │  │
│  │  └────────────┘  └────────────┘  └────────────────────────┘ │  │
│  └──────────────────────────┬───────────────────────────────────┘  │
│                             │                                       │
│  ┌──────────────────────────▼───────────────────────────────────┐  │
│  │           DATA LAYER (PostgreSQL + PostGIS + Redis)          │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │         ON-DEVICE ML LAYER (TFLite — runs offline)          │  │
│  │    Crash Classifier · Severity Estimator · Road Classifier  │  │
│  └──────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

### 3.1 Three-Layer Trust Model

**Layer 1 — On-Device (always works):**
Crash detection, severity classification, offline SOS packet, emergency contact notification via SMS. Zero dependency on internet.

**Layer 2 — Edge/Cached (works on degraded network):**
Pre-cached nearby services for current region, pre-downloaded hazard maps, offline-synced medical profile. Works with 2G or intermittent signal.

**Layer 3 — Cloud (full feature set):**
Real-time service availability, live ambulance tracking, AI dispatch routing, incident documentation, fleet dashboard, data flywheel updates.

This is not a fallback strategy. It is a **design-first offline architecture** where Layer 1 is the guaranteed promise and Layers 2–3 are enhancements.

---

## 4. Core Feature Modules

### 4.1 Module A — Crash Detection Engine (On-Device, Offline)

**What it does:** Continuously monitors phone sensors in a memory-efficient background service. Detects crash events using a trained TFLite model. Triggers the SOS countdown.

**Sensor fusion pipeline:**

```
Accelerometer (50Hz) ──┐
Gyroscope (50Hz)       ├──► Feature Extractor ──► TFLite Model ──► Event Score
GPS velocity (1Hz) ────┘         (windowed)         (on-device)
```

**Feature engineering (the non-obvious part):**
- **Delta-v magnitude** — sudden velocity change across 200ms window
- **Impact axis signature** — frontal vs. side vs. rollover pattern
- **Pre-impact context** — was the vehicle moving? At what speed? Braking pattern?
- **Post-impact stillness** — vehicle stopped suddenly, remains stationary
- **GPS fence exit** — device left road geometry abruptly

**Confidence scoring — 3 tiers:**

| Score | Tier | Action |
|---|---|---|
| 0.85–1.0 | Critical | 10-second countdown, auto-dispatch if no cancel |
| 0.60–0.84 | Probable | 20-second countdown, louder alert |
| 0.35–0.59 | Possible | Manual SOS prompt, no auto-dispatch |

**The false-positive problem — solved properly:**

The single biggest risk is users getting false alerts and uninstalling. The solution is a **3-layer confirmation stack**:
1. On-device model threshold (high precision tuned, not recall)
2. 10–20 second countdown with large CANCEL button + voice override ("CANCEL SOS")
3. Server-side duplicate suppression (if 3 events from same device within 60s, human review queue)

**Battery optimization:**
- Duty-cycled sensor sampling: aggressive when vehicle detected moving (GPS velocity > 5 km/h), minimal when parked
- Foreground service with notification on Android (required for reliable background access)
- Geofence-triggered activation near known high-risk corridors (pre-cached)
- Estimated drain: **< 3% additional battery per hour** of driving

---

### 4.2 Module B — Smart Services Locator

**What it does:** When SOS is triggered, instantly surfaces the most relevant nearby emergency services — not just the closest, but the **most reachable and most appropriate** given crash severity and service capacity.

**Service categories fetched:**

| Priority | Services |
|---|---|
| P0 (life-critical) | Trauma centres, ICU hospitals, ambulance dispatch |
| P1 (emergency) | Police stations, fire stations |
| P2 (rescue & recovery) | Vehicle rescue / towing, cranes |
| P3 (mobility recovery) | Nearest puncture shops, fuel stations, car showrooms/service |

**The routing intelligence — ETA over distance:**

Most apps sort by distance. RoadSOS sorts by **estimated time-to-arrival** using:
- Road network routing (OSRM, open-source, self-hostable)
- Time of day traffic weights (pre-cached daily patterns)
- Known road closures (synced when online)

A hospital 3km away on a congested arterial might rank below one 5km away on a bypass. This is the difference between "a map" and "a dispatch intelligence system."

**Data sources (no vendor lock-in):**

```
Primary:  OpenStreetMap Overpass API  (global, free, accurate for hospitals/police)
Secondary: Google Places API           (richer metadata, paid but limited queries)
Tertiary:  Government open data feeds  (India: data.gov.in, NHA facility registry)
Fallback:  Pre-cached offline database (SQLite, refreshed on WiFi)
```

**Offline cache strategy:**
- On app install: cache all emergency services within 100km radius of home location
- On each drive: cache services along predicted route ± 25km
- Cache TTL: 7 days for static services (hospitals), 1 day for dynamic (ambulance availability)
- Cache size: ~8MB for a full 100km radius (optimized with geometry compression)

---

### 4.3 Module C — Intelligent Dispatch Engine

**What it does:** After crash detection + confirmation, automatically assembles and routes an emergency packet to the optimal set of services — prioritized, de-duplicated, and tracked.

**The Emergency Packet (JSON schema, sent offline-first):**

```json
{
  "incident_id": "uuid-v4",
  "timestamp_utc": "2026-05-27T14:32:11Z",
  "location": {
    "lat": 11.1085,
    "lng": 77.3411,
    "plus_code": "7J4VQJFQ+MR",
    "accuracy_m": 12,
    "road_segment": "NH544 · KM marker 412"
  },
  "severity": {
    "score": 0.87,
    "tier": "critical",
    "estimated_occupants": 1,
    "vehicle_type": "two_wheeler"
  },
  "victim_profile": {
    "blood_group": "O+",
    "allergies": ["penicillin"],
    "conditions": ["diabetic"],
    "emergency_contacts": ["+91-XXXXXXXXXX"]
  },
  "dispatched_to": [
    {"type": "ambulance", "contact": "108", "eta_min": 8, "status": "notified"},
    {"type": "police", "contact": "100", "status": "notified"},
    {"type": "hospital", "name": "GH Tiruppur", "distance_km": 3.2, "status": "notified"}
  ],
  "sync_status": "queued_offline",
  "bystander_code": "QR-XXXXX"
}
```

**Dispatch channels (cascading priority):**

```
1st: Push notification + API call to dispatch system (requires internet)
2nd: WhatsApp message via Twilio/WATI API (requires 2G data)
3rd: SMS via Twilio (works on basic cellular, no data needed)
4th: Direct phone call trigger to 108/100 with pre-filled location readout
5th: Packet queued locally, dispatched on next sync
```

**Multi-contact dispatch logic:**
- Emergency contacts get SMS + WhatsApp with live location link
- Nearest hospital gets structured alert (if they have API integration)
- 108/100 gets auto-dialed with synthesized location readout (voice IVR)

---

### 4.4 Module D — Bystander Activation System

**The overlooked killer feature.** In most road accidents, the victim cannot help themselves. Bystanders are present but frozen. RoadSOS solves this with zero installation required.

**How it works:**

Every registered vehicle gets a unique **QR code** (printable sticker for windshield/helmet). Any bystander scans it with any camera app — no app install needed. They land on a PWA that:

1. Shows the driver's critical medical info (blood group, allergies, conditions)
2. Lets the bystander trigger SOS on behalf of the victim
3. Provides **step-by-step guided first aid** with illustrations (CPR, bleeding control, shock position)
4. Auto-shares bystander's GPS location to dispatch
5. Connects bystander to 108 dispatcher via in-browser WebRTC call

**Why this is differentiated:** No competitor does bystander activation via QR without app install. It turns every stickered vehicle into an emergency node that any human can activate.

---

### 4.5 Module E — Medical Profile & Digital Triage

**Pre-built user medical profile:**
- Blood group, organ donor status
- Known allergies (especially drug allergies critical for ER)
- Chronic conditions (diabetes, heart conditions, epilepsy)
- Current medications
- Emergency contacts with relationship labels
- Insurance policy number

**On-screen lock screen widget (Android/iOS):**
Shows blood group and emergency contacts on the lock screen — accessible without unlocking. First responders see it immediately.

**Auto-generated triage summary:**
When SOS triggers, a structured triage note is generated and sent to the receiving hospital's WhatsApp/email:

> *"Incoming trauma case: Male, O+, diabetic, penicillin allergy. Crash on NH544 at 14:32. ETA ~12 min. Possible high-speed collision, severity score 0.87 (critical tier)."*

---

### 4.6 Module F — Post-Incident Documentation Engine

**Automatic FIR-ready report generation:**

Within 5 minutes of incident confirmation, RoadSOS generates a structured incident report containing:
- Timestamped crash coordinates (legally admissible)
- Device sensor data log (crash signature)
- Dispatch timeline (who was notified, when)
- Photos captured before/after (if user consents)
- Nearest witness GPS (if bystander activated)

**Insurance FNOL (First Notice of Loss) integration:**
- Pre-filled insurance claim form
- Exportable PDF with all incident data
- Direct integration with major insurers via API (ACKO, Bajaj Allianz)
- Reduces claim processing from 7–14 days to same-day submission

**Why this matters for hackathon scoring:** This is "information integration" made tangible — it doesn't just fetch contacts, it creates a complete incident paper trail that has real legal and economic value.

---

### 4.7 Module G — Crowdsourced Hazard Intelligence

**What it does:** Users passively and actively contribute to a live hazard map that makes the crash detection model better and pre-warns other drivers.

**Passive data collection (with consent):**
- Sudden hard-braking events (logged, not triggered as crash)
- Pothole signatures (distinctive accelerometer pattern)
- Low-visibility zones correlated with time + weather

**Active reporting (10-second flow):**
- Tap once to report: pothole / animal on road / accident ahead / waterlogging
- Report appears on other users' maps within 60 seconds
- Decays after 2 hours unless confirmed by subsequent users (Waze-style)

**The compounding effect:**
Each reported hazard becomes a training label. A pothole that triggers false crash alerts gets labeled, and the model learns to distinguish it. Over time, the model becomes calibrated to specific road types, regions, and conditions that no competitor without this installed base can replicate.

---

### 4.8 Module H — Multilingual Voice SOS

**Voice-triggered emergency activation:**
- "Emergency" / "Help" / "SOS" in English
- "Madad" (मदद) in Hindi
- "Udavi" (உதவி) in Tamil
- "Sahayam" (സഹായം) in Malayalam
- Configurable per user

Works entirely offline using on-device speech recognition (Vosk / OpenAI Whisper Tiny variant, ~30MB model).

**Hands-free driving mode:**
When phone is mounted (detected via Bluetooth car connection or charger), auto-activates voice SOS mode. Dashboard-style UI with minimal visual distraction.

---

## 5. The Intelligence Layer

### 5.1 Crash Detection Model — Architecture

**Model type:** Lightweight CNN + LSTM hybrid for time-series sensor data
**Input:** 200-sample sliding window (4 seconds at 50Hz) of [ax, ay, az, gx, gy, gz, speed]
**Output:** [crash_probability, severity_score, impact_direction]
**Model size:** ~850KB (TFLite quantized INT8)
**Inference time:** ~12ms on mid-range Android (Qualcomm 680)

**Training data strategy (the honest answer):**

Phase 1 (pre-launch): Synthetic data + publicly available NHTSA crash databases + university driving datasets + simulated crash signatures from controlled drop tests.

Phase 2 (post-launch): Real confirmed/cancelled SOS events from users (with explicit consent). Every cancel is a negative label. Every confirmed dispatch is a positive label. Every 10,000 driving hours, the model retrains.

**Transfer learning approach:**
Start with a base model trained on NHTSA data. Fine-tune on Indian road conditions using:
- Road surface roughness signatures (potholes, speed breakers)
- Indian vehicle types (two-wheelers behave differently from sedans)
- Traffic density patterns (frequent hard-braking in city ≠ crash)

### 5.2 Adaptive Severity Scoring

Beyond binary crash/no-crash, RoadSOS estimates crash severity to route appropriately:

| Severity | Signals | Dispatch profile |
|---|---|---|
| **Low** | Low delta-v, short impact duration | Emergency contacts + nearest clinic |
| **Moderate** | Medium delta-v, prolonged impact | Emergency contacts + police + nearby hospital |
| **High** | High delta-v, rollover signature | All channels + trauma centre + 108 auto-dial |
| **Critical** | Extreme delta-v + no phone movement post-impact | All channels + nearest ICU + blood bank alert |

### 5.3 Road Context Classifier

A secondary on-device model classifies the **road type** from GPS + motion patterns:
- Highway (high speed, straight segments)
- Urban arterial (frequent stops, high density)
- Rural (irregular surface, low speed)
- Ghat/mountain (sharp turns, gradient changes)

This context shifts the crash detection thresholds. A 2G deceleration on a highway is more likely a crash than the same on a city road.

### 5.4 AI Dispatch Recommender (Cloud)

When online, the cloud layer adds a recommendation layer:
- Checks real-time ambulance availability from 108 integrated systems
- Suggests nearest hospital with trauma capability vs. nearest hospital by distance
- Flags if nearest facility is currently at capacity (future: ICU bed availability API)
- Ranks towing services by response time history (crowd-sourced ratings)

---

## 6. Offline-First Architecture

### 6.1 The Offline Guarantee

The system makes one absolute promise: **even at zero bars, a crash will be detected and an SOS will be sent to emergency contacts via SMS within 30 seconds of impact.**

Everything else is progressive enhancement.

### 6.2 Local Database Schema (SQLite on device)

```sql
-- Cached emergency services (refreshed on WiFi)
CREATE TABLE services_cache (
    id TEXT PRIMARY KEY,
    name TEXT,
    type TEXT,              -- hospital | police | ambulance | towing | puncture
    lat REAL, lng REAL,
    phone TEXT,
    distance_km REAL,
    last_verified TIMESTAMP,
    country_code TEXT
);

-- Offline SOS queue (dispatched on reconnect)
CREATE TABLE sos_queue (
    incident_id TEXT PRIMARY KEY,
    payload JSON,
    created_at TIMESTAMP,
    sync_status TEXT,       -- queued | sent | confirmed
    retry_count INTEGER
);

-- User medical profile (encrypted at rest)
CREATE TABLE medical_profile (
    user_id TEXT,
    blood_group TEXT,
    allergies JSON,
    conditions JSON,
    medications JSON,
    insurance_number TEXT,
    emergency_contacts JSON
);

-- Hazard map cache (pre-downloaded for route)
CREATE TABLE hazard_cache (
    hazard_id TEXT,
    type TEXT,
    lat REAL, lng REAL,
    severity INTEGER,
    expires_at TIMESTAMP
);
```

### 6.3 Sync Engine

**Background sync protocol:**
1. App detects network availability (even 2G edge)
2. Processes offline SOS queue in FIFO order
3. Uploads telemetry batches (driving events for ML training)
4. Downloads service cache updates for current region
5. Downloads updated ML model if new version available (delta update, not full download)

**Conflict resolution:**
- SOS events are append-only (no updates, ever)
- Service cache uses server-timestamp-wins strategy
- Medical profile uses device-timestamp-wins (user is authoritative)

### 6.4 SMS as the Last Resort

When no data at all is available:

```
SMS format (160 chars):
"ROADSOS EMERGENCY: [Name]. Crash at [Plus.Code]. 
Blood:[BG]. Call 108. Location: maps.google.com/?q=[lat],[lng]"
```

Sent to all emergency contacts simultaneously. No internet required. Works on any carrier.

---

## 7. Global Applicability

### 7.1 The Right Strategy for "Global"

Global does not mean "works in 195 countries on day one." It means the **architecture is globally adaptable** with per-country configuration, not per-country rewrites.

**Country configuration layer:**

```json
{
  "country": "IN",
  "emergency_numbers": {
    "ambulance": "108",
    "police": "100",
    "fire": "101",
    "unified": "112"
  },
  "language_codes": ["hi", "ta", "te", "mr", "bn", "en"],
  "geocoding_provider": "osm",
  "data_sources": [
    {"name": "NHA Facility Registry", "type": "hospital"},
    {"name": "data.gov.in", "type": "police_station"}
  ],
  "address_format": "landmark_first",
  "road_types": ["NH", "SH", "MDR", "ODR"],
  "regulatory": {
    "data_residency": "IN",
    "pdp_compliant": true
  }
}
```

**BIMSTEC regional support (directly relevant to this hackathon):**

The hackathon is specifically a BIMSTEC event. RoadSOS ships with pre-configured country packs for all 8 member states:

| Country | Ambulance | Police | Data source |
|---|---|---|---|
| India | 108 / 112 | 100 | NHA Registry, data.gov.in |
| Bangladesh | 999 | 999 | OSM + DGHS facility data |
| Myanmar | 192 | 199 | OSM (primary) |
| Sri Lanka | 1990 | 119 | MOH facility registry |
| Thailand | 1669 | 191 | NHSO facility data |
| Nepal | 102 | 100 | OSM + DoHS data |
| Bhutan | 112 | 113 | OSM |
| Maldives | 102 | 119 | OSM |

**OpenStreetMap as the global backbone:**

OSM has near-complete coverage of hospitals, police stations, and emergency facilities globally. It is free, open-source, updateable by the community, and has an Overpass API for real-time queries. This is why OpenStreetMap is the right foundation — not Google Maps (expensive at scale) and not a proprietary database.

### 7.2 Localization Architecture

**i18n implementation:**
- React Native i18next for UI strings
- All text keys externalized (no hard-coded strings)
- RTL layout support (for future Arabic/Urdu markets)
- Date/time format localized per region
- Number format (Indian numbering system vs. international)

**Voice SOS localization:**
On-device Vosk models available for 20+ languages, each ~30–50MB. Downloaded on demand based on device locale.

---

## 8. The Data Flywheel

### 8.1 Why This Is the Moat (Not the Model)

The crash detection model itself is replicable. TFLite is public. The architecture is published. Any team with data-science skills can build a similar classifier.

**The moat is the proprietary dataset that only RoadSOS users generate:**

- Real confirmed crash events (rare, irreplaceable)
- Real cancelled alerts (labeled negatives — equally valuable)
- Road surface signatures by GPS segment (pothole vs. crash)
- Regional driving patterns (Indian two-wheeler behavior ≠ German sedan)
- Time-of-day + weather crash correlation
- Bystander confirmation (ground truth that the device detected correctly)

**The compounding advantage:**
Every 10,000 users adds ~500,000 driving hours of labeled data per year. Each model retrain improves precision and recall. The moat deepens continuously. A new entrant cannot buy this dataset — they must earn it with time and users.

### 8.2 Ethical Data Collection

Data collection is **opt-in, transparent, and granular:**

- Users see exactly what is collected (sensor data during detection events)
- Location data is fuzzy-anonymized (snapped to road segment, not precise coordinate) before upload
- No background location tracking when not driving
- Users can delete their data at any time
- Telemetry data is never sold — it only improves RoadSOS models

This is not just ethical — it is strategically correct. A safety app that violates privacy would be rightly destroyed in the press.

### 8.3 Data Pipeline Architecture

```
Device events ──► Kafka/AWS SQS ──► Feature Pipeline ──► Model Training (weekly)
                                         │
                                         ▼
                              Anonymization layer
                                         │
                                         ▼
                              PostgreSQL time-series store
                                         │
                                         ▼
                              Analytics dashboard (internal)
```

---

## 9. Tech Stack — Final Decisions

*Every choice below is justified by the constraint: small team, deployment-grade quality, no resume-driven complexity.*

### 9.1 Mobile App

| Layer | Choice | Justification |
|---|---|---|
| Framework | **React Native (Expo SDK 52)** | Cross-platform, large ecosystem, OTA updates |
| Background services | **expo-task-manager + headless JS** | Reliable background sensor access |
| On-device ML | **TensorFlow Lite (react-native-fast-tflite)** | Runs on device, no cloud dependency |
| Local database | **expo-sqlite (SQLite)** | Offline-first, zero server dependency |
| Maps | **react-native-maps + MapLibre** | Open source, works with OSM tiles |
| State management | **Zustand** | Lightweight, no boilerplate |
| Offline sync | **react-query + custom sync queue** | Smart caching + background sync |

### 9.2 Backend

| Layer | Choice | Justification |
|---|---|---|
| API framework | **FastAPI (Python)** | Async, fast, great type system, ML-friendly |
| Database | **PostgreSQL + PostGIS** | Single DB for everything; PostGIS for geo queries |
| Cache / queue | **Redis** | Session cache + SOS queue processing |
| Message queue | **AWS SQS or self-hosted RabbitMQ** | Async dispatch without blocking API |
| Geo routing | **OSRM (self-hosted)** | Open source, fast, no per-query cost |
| Background jobs | **Celery + Redis** | ML retraining, report generation |
| Deployment | **Docker + Render or Railway** | Simple, no DevOps overhead |

### 9.3 ML / AI

| Component | Choice | Justification |
|---|---|---|
| Training framework | **TensorFlow / Keras** | TFLite export path is native |
| On-device inference | **TFLite INT8 quantized** | <1MB model, <15ms inference |
| Feature store | **PostgreSQL time-series** | No separate infra needed at this scale |
| Voice recognition | **Vosk (offline)** | 50MB model, fully offline, 20+ languages |
| NLP (reports) | **Claude API (Haiku)** | Auto-generate incident summaries |

### 9.4 Notifications

| Channel | Library/Service | Coverage |
|---|---|---|
| Push notification | **Firebase FCM** | All Android/iOS |
| SMS | **Twilio** | Global, 150+ countries |
| WhatsApp | **Twilio WATI or Meta Cloud API** | India-specific priority |
| Voice call | **Twilio Programmable Voice** | Auto-dial 108/emergency services |
| In-app real-time | **WebSockets (FastAPI)** | Live incident tracking |

### 9.5 Progressive Web App (Bystander Portal)

| Layer | Choice |
|---|---|
| Framework | **Next.js 15 (App Router)** |
| Hosting | **Vercel** |
| Maps | **MapLibre GL JS + OSM tiles** |
| QR generation | **qrcode.react** |
| Video/voice | **WebRTC (native browser)** |

---

## 10. API & Integration Architecture

### 10.1 Core API Endpoints

```
POST /api/v1/sos/trigger          — Create incident from device
POST /api/v1/sos/{id}/confirm     — Confirm after countdown
POST /api/v1/sos/{id}/cancel      — Cancel false positive
GET  /api/v1/services/nearby      — Fetch nearby emergency services
GET  /api/v1/services/cache       — Download offline cache for region
POST /api/v1/telemetry/events     — Upload driving events (batch)
GET  /api/v1/hazards              — Get active hazards on route
POST /api/v1/hazards/report       — Report a new hazard
GET  /api/v1/incidents/{id}/report — Get post-incident PDF report
POST /api/v1/bystander/activate   — Bystander triggers SOS via QR
GET  /api/v1/profile/qr           — Get vehicle QR code (SVG)
```

### 10.2 External API Integrations

| API | Purpose | Fallback |
|---|---|---|
| OpenStreetMap Overpass | Service location | Pre-cached SQLite |
| Google Places API | Service metadata (rating, hours) | OSM only |
| Twilio (SMS/Voice) | Emergency notifications | Direct call only |
| Meta WhatsApp Cloud API | High-priority India notifications | SMS fallback |
| Google Geocoding | Address from lat/lng | Nominatim (OSM) |
| OpenWeatherMap | Weather context for ML model | Device sensor (barometer) |
| OSRM (self-hosted) | Route-based ETA | Straight-line distance |
| Anthropic Claude API | Report summarization | Template-based text |

### 10.3 Government / Institutional Integrations (Phase 2)

| System | Value |
|---|---|
| 108 Dispatch (NHA) | Direct ambulance dispatch via API |
| iRAD (Integrated Road Accident Database) | Auto-report accidents to MoRTH |
| VAHAN (vehicle registry) | Cross-check vehicle QR ownership |
| DigiLocker | Pull driving license / insurance digitally |
| Hospital ABDM (Ayushman Bharat) | Pre-notify receiving hospital with patient health record |

---

## 11. Security, Privacy & Compliance

### 11.1 Data Security

- **AES-256 encryption at rest** for all medical profile data (on-device SQLite encrypted via SQLCipher)
- **TLS 1.3 in transit** — no exception
- **JWT with refresh tokens** — access tokens expire in 15 minutes
- **Medical data never stored on server** — only on device + opt-in encrypted cloud backup
- **Incident location data anonymized** before adding to shared hazard maps

### 11.2 Privacy Design

- Medical profile is **never visible to unverified parties** — bystanders see only blood group + allergies (pre-authorized)
- All telemetry is **aggregate and de-identified** before model training
- Users can **fully delete their account + data** within 72 hours (DPDP Act compliance)
- No third-party advertising SDKs. None.

### 11.3 India Compliance

| Regulation | Compliance approach |
|---|---|
| DPDP Act 2023 | Explicit consent per data type; right to erasure |
| IT Act 2000 | End-to-end encryption for health data |
| TRAI regulations | SMS dispatch via registered business entity |
| ABDM / NHA | Optional integration via HealthID |

---

## 12. Evaluation Criteria Mapping

| Criterion | RoadSOS Implementation | Strength |
|---|---|---|
| **Reliability & data accuracy** | TFLite on-device model + 3-layer confirmation prevents false positives; OSM + government data sources for services | ★★★★★ |
| **Number of contacts fetched** | P0–P3 service categories; BIMSTEC country pack; OSM global coverage; avg 15–40 services per crash scene | ★★★★★ |
| **Offline functionality** | Full crash detection + SMS dispatch + cached services works at 0 bars. Not a degraded mode — it's the default | ★★★★★ |
| **Innovation & additional features** | Bystander QR, voice SOS in 8 languages, auto FIR report, insurance FNOL, crowdsourced hazard map, lock screen widget | ★★★★★ |
| **Information integration across countries** | BIMSTEC country config packs, OSM global backbone, i18n for 20+ languages, country-specific emergency numbers | ★★★★★ |

---

## 13. 90-Day Build Roadmap

### Phase 1 — Weeks 1–3: The Foundation
**Goal:** Sensor pipeline running reliably on a cheap Android device

- [ ] React Native project setup (Expo SDK 52, bare workflow)
- [ ] Background service with foreground notification (Android)
- [ ] Accelerometer + gyroscope + GPS data capture pipeline
- [ ] Raw sensor data visualization screen (debug tool)
- [ ] SQLite schema implemented + seeded
- [ ] Basic user onboarding + medical profile form

**Success signal:** App running in background on Xiaomi Redmi 10 (₹8,000 phone) for 4 hours without being killed, logging clean sensor data.

### Phase 2 — Weeks 3–6: The Intelligence
**Goal:** Crash detection model integrated and working

- [ ] Training pipeline on synthetic + NHTSA data
- [ ] TFLite model exported + integrated into app
- [ ] Countdown + cancel UX built (accessibility-first: huge cancel button)
- [ ] Voice SOS (Vosk model, Hindi + Tamil + English)
- [ ] Threshold calibration (test with phone drops, hard braking, road bumps)

**Success signal:** < 2 false positives per 8 hours of city driving; detects hard impact on table drop test.

### Phase 3 — Weeks 5–8: The Dispatch
**Goal:** Full detect → confirm → dispatch → notify loop working

- [ ] OSM Overpass API integration for service lookup
- [ ] Offline cache system (download + SQLite store + TTL)
- [ ] Twilio SMS dispatch (single API key, international-ready)
- [ ] WhatsApp notification via WATI
- [ ] Emergency packet JSON assembled + sent
- [ ] Bystander QR code generation + web portal (PWA)

**Success signal:** Crash detected → 15-second countdown → cancel not pressed → SMS + WhatsApp sent to test contacts with correct location → 5 nearby hospitals fetched with ETAs. End-to-end under 30 seconds total.

### Phase 4 — Weeks 7–10: The Intelligence Layer
**Goal:** Data flywheel live + global coverage demonstrated

- [ ] Telemetry upload pipeline (batched, with consent toggle)
- [ ] BIMSTEC country config packs (8 countries)
- [ ] Hazard reporting + map display
- [ ] Post-incident PDF report generation
- [ ] Lock screen widget (Android first)

**Success signal:** App demonstrates working dispatch in India + Bangladesh + Sri Lanka using OSM data. Incident report PDF generated automatically.

### Phase 5 — Weeks 9–12: The Presentation Layer
**Goal:** Hackathon demo that is unforgettable

- [ ] Polished UI (not "developer UI") — dark mode, color-coded severity
- [ ] Web dashboard for real-time incident monitoring (judges can see live)
- [ ] Demo script with a controlled crash simulation (phone drop on table)
- [ ] All 5 evaluation criteria visibly demonstrable in 10-minute demo

**Demo showstopper moment:** Drop a phone on the table mid-presentation. Watch the app detect it, start the 10-second countdown, and dispatch a live SMS to a test contact within 20 seconds. No slides needed after that.

---

## 14. What Makes This Genuinely Different

*Most competing solutions will be: "We built a map that shows hospitals and has an SOS button."*

RoadSOS is different in five ways that cannot be quickly replicated:

### Differentiation 1: Automatic Detection vs. Button Press
Every other app requires the victim to press a button. RoadSOS detects crashes automatically. A victim who is unconscious cannot press a button. This is the core insight. This is the whole company.

### Differentiation 2: Offline-First Is the Default, Not the Fallback
Other apps "support offline mode." RoadSOS was designed offline-first: the primary flow (detect → confirm → SMS dispatch) runs without internet. The internet is an enhancement. This inverts the usual assumption and works in exactly the conditions where crashes are most deadly.

### Differentiation 3: Bystander Activation via QR
No competitor lets bystanders access victim medical data and trigger SOS without installing anything. A QR sticker on a helmet or windshield turns every vehicle into a first-responder node. This is deployable at zero marginal cost.

### Differentiation 4: Severity Intelligence, Not Binary SOS
Other apps send the same alert regardless of whether it's a minor fender-bender or a highway rollover. RoadSOS classifies severity and routes appropriately — minor crash goes to emergency contacts and a clinic; critical crash auto-dials 108 and pre-notifies the nearest trauma ICU.

### Differentiation 5: The Data Flywheel
Every confirmed and cancelled SOS event creates a labeled training example. This dataset — real-world crash signatures from Indian roads, Indian vehicles, Indian driving conditions — is impossible to replicate without the installed base. The model improves with use. Competitors without users cannot match it.

---

## 15. Metrics That Define Success

These three numbers, measured honestly, determine whether RoadSOS has a future beyond the hackathon:

### Metric 1: False-Positive Rate
**Definition:** Number of SOS alerts triggered per 1,000 driving hours that were NOT confirmed crashes.
**Target:** < 0.5 per 1,000 hours (i.e., less than 1 false alert per 2,000 hours of use)
**Why it matters:** A false positive that dispatches emergency services gets you blacklisted. A false positive that just alarms the user gets you uninstalled.

### Metric 2: Detection Recall
**Definition:** Percentage of real crash events that were detected and triggered SOS.
**Target:** > 92% on high-severity crashes (delta-v > 15 m/s)
**Why it matters:** Missing a real crash is catastrophic. This is the moral foundation of the product.

### Metric 3: Time-to-Dispatch
**Definition:** Elapsed time from crash impact to emergency contact receiving first notification.
**Target:** < 45 seconds (including 10-second countdown)
**Why it matters:** This is the golden-hour north star. Put this number on every slide.

---

## Closing Note

The vision of RoadSOS is not to build a better emergency app.

It is to build the **operating system for road emergency response in South Asia** — a platform that any ambulance service, any insurance company, any fleet operator, any government can plug into and immediately reduce response time.

The hackathon is the validation of the concept. The real company is built on the data flywheel that no one else has, the offline guarantee that no one else makes, and the bystander network that compounds with every QR sticker placed on every vehicle in South Asia.

**The golden hour is not a statistic. It is someone's father, mother, or child.**

Build for them.

---

*Report version: 1.0 | May 2026*
*Architecture designed for the National Road Safety Hackathon 2026 — IIT Madras CoERS (BIMSTEC)*
*Software-only solution, deployment-grade architecture, no proprietary hardware required*
