# RoadSOS — Documentation Hub
### National Road Safety Hackathon 2026 | IIT Madras CoERS | BIMSTEC
**Software-Only | Offline-First | AI-Powered Emergency Dispatch Platform**

---

## What Is RoadSOS?

RoadSOS is an intelligent emergency dispatch operating system for roads. It automatically detects crashes using on-device ML, confirms with a countdown UX, and dispatches location + severity + medical info to the nearest relevant services — even with zero connectivity.

> **Core thesis:** A victim who is unconscious cannot press a button. Every competing solution requires button press. RoadSOS does not.

---

## North Star Metric

**Time-to-first-responder-dispatch from crash impact.**
Every design decision is evaluated against this single number.

Target: **< 45 seconds** (including 10-second confirmation countdown)
Current benchmark (manual SOS apps): **3–7 minutes average**

---

## Documentation Map

| File | Purpose | Read when |
|---|---|---|
| `PRD.md` | Product requirements, personas, success metrics | Planning features |
| `SYSTEM_ARCHITECTURE.md` | Full system design, layers, data flow | Understanding the whole |
| `FRONTEND_ARCHITECTURE.md` | React Native app structure, screens, state | Building the app |
| `BACKEND_ARCHITECTURE.md` | FastAPI services, business logic, dispatch engine | Building the API |
| `DATABASE_DESIGN.md` | PostgreSQL + SQLite schemas, indexes, migrations | Setting up data |
| `API_CONTRACTS.md` | All REST endpoints, request/response schemas | Integration work |
| `USER_FLOWS.md` | Every user journey with decision trees | UX design |
| `APP_FLOW.md` | Screen-by-screen navigation and state transitions | App development |
| `AI_ARCHITECTURE.md` | TFLite model, training pipeline, data flywheel | ML development |
| `DEVOPS.md` | Docker, CI/CD, deployment, monitoring | Infrastructure |
| `TESTING.md` | Unit, integration, E2E, crash simulation tests | QA |
| `IMPLEMENTATION_ROADMAP.md` | 90-day week-by-week build plan | Project management |
| `AGENT_WORKFLOW.md` | AI-agent (Antigravity) scaffolding instructions | AI-assisted dev |
| `PROMPTS.md` | Reusable LLM prompts for every component | AI-assisted dev |
| `MONETIZATION.md` | Revenue model, B2B fleet, insurance, pricing | Business strategy |
| `SCALABILITY.md` | Scaling architecture, bottlenecks, sharding | Growth planning |
| `REALTIME_SYSTEMS.md` | WebSockets, live tracking, push events | Real-time features |
| `ANALYTICS.md` | Event tracking, dashboards, KPIs | Data & insights |
| `NOTIFICATION_SYSTEM.md` | SMS, WhatsApp, push, voice call cascade | Alerts |
| `MOBILE_ARCHITECTURE.md` | Background services, sensors, battery, OEM quirks | Mobile depth |

---

## Tech Stack (TL;DR)

```
Mobile:    React Native (Expo SDK 54, expo-router v6) + Rule-based crash detection + AsyncStorage
Backend:   FastAPI + PostgreSQL/PostGIS + Redis + Celery
Maps:      OpenStreetMap + MapLibre + Overpass API (OSRM graceful degradation)
Notify:    FCM + Twilio SMS + expo-sms offline fallback
ML:        Rule-based physics classifier active; TensorFlow/Keras → TFLite planned Phase 2
Web:       React 19 + Vite + TailwindCSS
Hosting:   Render (backend) + Vercel (web) + Railway (jobs)
Cost:      $0 for MVP / hackathon prototype
```

---

## The 5 Differentiators

1. **Auto-detection** — no button press needed; victim can be unconscious
2. **Offline-first** — detect + confirm + SMS dispatch at 0 bars, by design
3. **Bystander QR** — any person scans sticker, activates SOS without installing app
4. **Severity intelligence** — routes minor crash vs. critical rollover differently
5. **Data flywheel** — every confirmed/cancelled SOS trains the model; moat compounds

---

## Evaluation Criteria Coverage

| Criterion | Coverage | Score |
|---|---|---|
| Reliability & data accuracy | TFLite on-device + 3-layer confirmation + OSM data | ★★★★★ |
| Number of contacts fetched | P0–P3 categories, 15–40 per scene, BIMSTEC-wide | ★★★★★ |
| Offline functionality | Full detect→dispatch at 0 bars, not degraded mode | ★★★★★ |
| Innovation & additional features | QR bystander, voice SOS, FIR auto-report, hazard map | ★★★★★ |
| Information integration across countries | 8 BIMSTEC country packs, OSM global, 20+ languages | ★★★★★ |

---

*Version: 1.0 | May 2026*
*Architecture: Software-only, no proprietary hardware required*
