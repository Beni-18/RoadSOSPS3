# RoadSOS 🚨

**Offline-First AI Emergency Dispatch Platform**
*National Road Safety Hackathon 2026 — IIT Madras CoERS*

---

## 🎯 North Star Metric
> **Time-from-impact to first-responder-dispatch < 45 seconds**

## 🏆 Five Core Differentiators

| # | Differentiator | Detail | Status |
|---|---|---|---|
| 1 | **Auto Crash Detection** | On-device rule-based physics classifier with CNN-LSTM TFLite model planned | ✅ |
| 2 | **Offline-First** | AsyncStorage offline queue with retry + expo-sms fallback | ✅ |
| 3 | **Bystander QR** | QR code on vehicle → scan → medical info + SOS trigger | ✅ |
| 4 | **Severity Intelligence** | Physics-based severity scoring with tiered dispatch | ✅ |
| 5 | **Data Flywheel** | Celery task exports training labels from resolved incidents | ⏳ Partial — automated retraining loop not yet implemented |

---

## 📱 What It Does

1. **Crash Detection** — 50Hz IMU sensor pipeline with rule-based physics classifier detects crashes automatically in the background (CNN-LSTM TFLite model deferred to Phase 2)
2. **Smart Countdown** — 10–20 second countdown with haptic escalation and voice cancel
3. **Parallel Dispatch** — SMS + WhatsApp + FCM + emergency services simultaneously
4. **Offline First** — expo-sms offline fallback when no connectivity. Packet queued → syncs on reconnect
5. **Bystander Portal** — QR sticker on vehicle → any phone → medical info + SOS trigger
6. **BIMSTEC Coverage** — 8 countries: India, Bangladesh, Sri Lanka, Nepal, Myanmar, Thailand, Bhutan, Maldives

---

## 🔧 Tech Stack

| Layer | Technology |
|---|---|
| Mobile | React Native + Expo SDK 54 (bare) + TypeScript |
| Navigation | expo-router v6 (file-based routing) |
| State | Zustand |
| Local DB | AsyncStorage (expo-sqlite + Drizzle ORM planned for Phase 2) |
| ML (Device) | Rule-based physics classifier (TFLite model deferred — see DECISIONS.md DL-ML-01) |
| Backend | FastAPI 0.115 + Python 3.12 |
| Database | PostgreSQL 16 + PostGIS 3.4 |
| Cache/Queue | Redis 7 |
| Maps | OpenStreetMap + Overpass API (OSRM graceful degradation) |
| SMS | Twilio (offline: expo-sms fallback) |
| Push | Firebase FCM |
| Web Dashboard | React 19 + Vite + TailwindCSS + react-router-dom |
| Infrastructure | Docker + Docker Compose |

---

## 📂 Project Structure

```
/roadsos
├── /mobile          # React Native app (Expo SDK 54, expo-router v6)
├── /backend         # FastAPI backend
├── /web             # React + Vite web dashboard (bystander portal + fleet management)
├── /ml              # ML pipeline + training scripts
├── /infra           # Docker configs
├── /pwa             # ⚠️ DEPRECATED — superseded by /web
├── /pwa_archived_DO_NOT_USE  # ⚠️ DEPRECATED — original minimal Next.js PWA
├── docker-compose.yml
├── .env.example     # Required — copy to .env before docker-compose up
├── QUICKSTART.md    # Run in 5 minutes
├── DEMO_SCRIPT.md   # Step-by-step demo
└── README.md        # This file
```

> **Note:** Both `/pwa` and `/pwa_archived_DO_NOT_USE` are deprecated and inactive. **Only `/web` is the active web frontend.** See DECISIONS.md DL-WEB-01 and DL-NAV-01 for context.

---

## 💰 Infrastructure Cost

| Service | Provider | Monthly Cost |
|---|---|---|
| Backend API | Render (free) | $0 |
| Database | Neon (free) | $0 |
| Redis | Upstash (free) | $0 |
| Web Dashboard | Vercel (free) | $0 |
| SMS | Twilio trial | $0–$5 |
| **TOTAL** | | **$0–$5/month** |

---

## 👥 Team

7-person cross-functional team: Lead (ML + Architecture), Mobile, Backend, Native Android, Data/ML, Business, Design

---

> See [QUICKSTART.md](./QUICKSTART.md) to run in < 5 minutes.
> See [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) for the hackathon demo walkthrough.
