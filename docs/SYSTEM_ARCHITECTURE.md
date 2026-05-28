# SYSTEM ARCHITECTURE
## RoadSOS | Full System Design
*Version 1.0 | May 2026*

---

## 1. Architecture Philosophy

**Three rules that govern every decision:**

1. **Offline is the default.** The primary flow (detect → confirm → dispatch) must work at zero bars. Internet enhances but never gates life-safety function.
2. **One database.** PostgreSQL + PostGIS handles everything. No dual-DB complexity on a pre-revenue product.
3. **Moat is the data flywheel.** Every system decision should feed labeled crash data back into the ML model.

---

## 2. System Layers

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          CLIENT LAYER                                   │
│                                                                         │
│  ┌─────────────────┐  ┌─────────────────┐  ┌──────────────────────┐   │
│  │  Mobile App     │  │  PWA Bystander  │  │  Web Fleet Dashboard │   │
│  │  React Native   │  │  Portal Next.js │  │  (Phase 2 only)      │   │
│  │  iOS + Android  │  │  Zero-install   │  │                      │   │
│  └────────┬────────┘  └────────┬────────┘  └──────────┬───────────┘   │
│           │                   │                       │               │
│  ┌────────▼───────────────────▼───────────────────────▼───────────┐   │
│  │              ON-DEVICE INTELLIGENCE LAYER                      │   │
│  │   TFLite Crash Model · Vosk Voice SOS · SQLite Cache          │   │
│  │   Background Service · Offline Sync Queue · SMS Fallback      │   │
│  └────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
                                    │ HTTPS / WebSocket
┌─────────────────────────────────────────────────────────────────────────┐
│                          API GATEWAY LAYER                              │
│              FastAPI · JWT Auth · Rate Limiting · Circuit Breaker       │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
┌─────────────────────────────────────────────────────────────────────────┐
│                          CORE SERVICES LAYER                            │
│                                                                         │
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────────────────┐  │
│  │   Dispatch    │  │   Severity    │  │    Services Locator       │  │
│  │   Engine      │  │   Scorer      │  │  OSM + Places + Cache     │  │
│  └───────────────┘  └───────────────┘  └───────────────────────────┘  │
│                                                                         │
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────────────────┐  │
│  │  Notification │  │   Incident    │  │    Telemetry              │  │
│  │     Hub       │  │  Report Gen   │  │    Pipeline               │  │
│  └───────────────┘  └───────────────┘  └───────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
┌─────────────────────────────────────────────────────────────────────────┐
│                          DATA LAYER                                     │
│         PostgreSQL + PostGIS · Redis (cache/queue) · S3 (reports)      │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
┌─────────────────────────────────────────────────────────────────────────┐
│                       ASYNC WORKERS LAYER                               │
│            Celery + Redis · ML Retraining · Report Generation          │
│            Hazard Map Decay · Service Cache Refresh · Analytics        │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Three-Tier Reliability Model

### Tier 1 — On-Device (Always Works, Zero Network)
| Capability | How |
|---|---|
| Crash detection | TFLite model, IMU + GPS |
| Confirmation countdown | Local timer + UI |
| SMS dispatch to contacts | Direct Android SMS API |
| Nearby services display | SQLite offline cache |
| Medical profile access | Encrypted SQLite |
| Lock screen widget | Android/iOS widget API |

### Tier 2 — Edge (Degraded Network: 2G/SMS)
| Capability | How |
|---|---|
| WhatsApp notification | Twilio WATI over low-bandwidth HTTP |
| Emergency packet sync | Background sync queue |
| Hazard map update | Delta sync on reconnect |
| Voice SOS | Vosk on-device (no cloud) |

### Tier 3 — Cloud (Full Features, 4G+)
| Capability | How |
|---|---|
| Real-time ETA routing | OSRM API |
| Live incident tracking | WebSocket push |
| AI dispatch recommendation | FastAPI ML service |
| Incident report generation | PDF microservice |
| Data flywheel update | Telemetry → model retrain |

---

## 4. Data Flow — Crash Event

```
[Impact]
   │
   ▼
[Sensor Buffer: 200-sample window @50Hz]
   │
   ▼
[TFLite Inference: ~12ms]
   │
   ├── Score < 0.35 → Discard (noise / pothole)
   ├── Score 0.35–0.59 → Manual SOS prompt
   ├── Score 0.60–0.84 → 20s countdown
   └── Score 0.85–1.0 → 10s countdown
                │
                ├── [CANCEL pressed] → Log negative label → End
                │
                └── [Timeout / No cancel]
                         │
                         ▼
                  [Assemble Emergency Packet]
                  - GPS coordinates + Plus.Code
                  - Severity score + tier
                  - Medical profile summary
                  - Nearest services (from cache)
                  - Bystander QR code URL
                         │
                         ▼
                  [Dispatch Cascade]
                  1. API call (if internet) → Cloud dispatch
                  2. WhatsApp (if 2G) → Contact notification
                  3. SMS (if basic cellular) → Contact + 108
                  4. Queue (if no signal) → Sync on reconnect
                         │
                         ▼
                  [Telemetry Upload (background, on WiFi)]
                  → Labeled training example → Model retrain
```

---

## 5. Component Responsibilities

### Mobile App
- Sensor pipeline management (background service)
- On-device ML inference (TFLite)
- Local database (SQLite) read/write
- Offline SOS queue management
- UI: all screens, state management, navigation
- Voice SOS (Vosk integration)
- Lock screen widget

### FastAPI Backend
- REST API for all mobile + PWA requests
- Dispatch engine (service ranking, ETA calculation)
- Incident report generation (async)
- Telemetry ingestion + preprocessing
- Bystander portal data serving
- WebSocket server for real-time tracking

### PostgreSQL + PostGIS
- User accounts + medical profiles
- Incident records (append-only)
- Emergency services master database
- Hazard map (crowd-sourced, with TTL)
- Telemetry events (time-series)
- Dispatch logs

### Redis
- Session tokens
- Rate limiting counters
- SOS dispatch deduplication (60s window)
- Celery task queue
- WebSocket presence

### Celery Workers
- Async PDF report generation
- ML model retraining (weekly)
- Service cache refresh (daily)
- Hazard decay (2-hour TTL enforcement)
- Analytics aggregation

### PWA (Bystander Portal)
- QR scan landing page
- Medical summary display
- SOS trigger form
- Step-by-step first aid guide
- WebRTC connection to 108 (Phase 2)

---

## 6. External Dependencies & Fallbacks

| Service | Purpose | Fallback |
|---|---|---|
| OSM Overpass API | Live service lookup | SQLite offline cache |
| Google Places API | Service metadata | OSM-only data |
| Twilio SMS | Emergency SMS dispatch | Direct Android SMS API |
| Twilio Voice | Auto-dial 108 | Manual call prompt |
| WhatsApp Cloud API | High-priority notify | SMS fallback |
| FCM | Push notifications | In-app alert only |
| OSRM (self-hosted) | ETA routing | Straight-line distance estimate |
| OpenWeatherMap | Weather context for ML | Device barometer sensor |
| Anthropic Claude API | Report text generation | Template-based text |
| Vercel | PWA hosting | Netlify / Cloudflare Pages |
| Render | Backend hosting | Railway / Fly.io |

---

## 7. Deployment Topology (Production)

```
Internet
   │
   ├── Vercel (PWA + Bystander Portal)
   │
   ├── Render (FastAPI backend)
   │       ├── API server (auto-scaled)
   │       ├── Celery workers (2x background)
   │       └── Redis (managed)
   │
   ├── Supabase or Neon (PostgreSQL + PostGIS)
   │
   ├── AWS S3 / Cloudflare R2 (PDF reports, TFLite model updates)
   │
   └── OSRM (self-hosted on Railway or Fly.io free tier)
```

**Estimated monthly cost at hackathon/MVP scale: $0–$12/month**
(Render free tier + Vercel free + Neon free + Twilio trial credits)

---

## 8. Known Architectural Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Android background service killed | Silent crash detection failure | Foreground service + notification; OEM whitelist guide in onboarding |
| OSM data stale for new hospitals | Wrong service dispatched | Government open data feed integration; user-submitted corrections |
| Redis single point of failure | Dispatch queue lost | Redis persistence (AOF) + SOS queue also stored in PostgreSQL |
| Celery worker crash during report gen | Report never generated | Dead letter queue + retry with exponential backoff |
| TFLite model bloat in app bundle | Slow initial install | Delta OTA model updates via CDN; base model < 1MB |
| GPS inaccuracy indoors / tunnels | Wrong dispatch location | Last known good GPS + Plus.Code + cell tower triangulation |
