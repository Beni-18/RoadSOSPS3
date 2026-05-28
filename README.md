# RoadSOS 🚨

**Offline-First AI Emergency Dispatch Platform**
*National Road Safety Hackathon 2026 — IIT Madras CoERS*

---

## 🎯 North Star Metric
> **Time-from-impact to first-responder-dispatch < 45 seconds**

## 🏆 Five Core Differentiators

| # | Differentiator | Status |
|---|---|---|
| 1 | **Auto Crash Detection** — Sensor ML, no button press required | ✅ |
| 2 | **Offline-First** — Core SOS works with zero connectivity | ✅ |
| 3 | **Bystander QR** — Any stranger scans → full emergency response | ✅ |
| 4 | **Severity Intelligence** — ML-scored, tier-routed dispatch | ✅ |
| 5 | **Data Flywheel** — Every event trains the model | ✅ |

---

## 📱 What It Does

1. **Crash Detection** — 50Hz IMU sensor pipeline with CNN-LSTM TFLite model detects crashes automatically in the background
2. **Smart Countdown** — 10–20 second countdown with haptic escalation and voice cancel
3. **Parallel Dispatch** — SMS + WhatsApp + FCM + emergency services simultaneously
4. **Offline First** — Direct Android SMS API when offline. Packet queued → syncs on reconnect
5. **Bystander Portal** — QR sticker on vehicle → any phone → medical info + SOS trigger
6. **BIMSTEC Coverage** — 8 countries: India, Bangladesh, Sri Lanka, Nepal, Myanmar, Thailand, Bhutan, Maldives

---

## 🔧 Tech Stack

| Layer | Technology |
|---|---|
| Mobile | React Native + Expo SDK 52 (bare) + TypeScript |
| State | Zustand |
| Local DB | expo-sqlite |
| ML (Device) | CNN-LSTM TFLite INT8 (~850KB) |
| Backend | FastAPI 0.115 + Python 3.12 |
| Database | PostgreSQL 16 + PostGIS 3.4 |
| Cache/Queue | Redis 7 |
| Maps | OpenStreetMap + Overpass API + OSRM |
| SMS | Twilio (offline: Android SMS API) |
| Push | Firebase FCM |
| Bystander PWA | Next.js 15 App Router |
| Infrastructure | Docker + Docker Compose |

---

## 📂 Project Structure

```
/roadsos
├── /mobile          # React Native app (Expo SDK 52 bare)
├── /backend         # FastAPI backend
├── /pwa             # Next.js bystander portal
├── /ml              # ML pipeline + TFLite model
├── /infra           # Docker configs
├── docker-compose.yml
├── QUICKSTART.md    # Run in 5 minutes
├── DEMO_SCRIPT.md   # Step-by-step demo
└── README.md        # This file
```

---

## 💰 Infrastructure Cost

| Service | Provider | Monthly Cost |
|---|---|---|
| Backend API | Render (free) | $0 |
| Database | Neon (free) | $0 |
| Redis | Upstash (free) | $0 |
| Bystander PWA | Vercel (free) | $0 |
| OSRM | Railway ($5 credit) | $0–$5 |
| SMS | Twilio trial | $0–$5 |
| **TOTAL** | | **$0–$10/month** |

---

## 👥 Team

7-person cross-functional team: Lead (ML + Architecture), Mobile, Backend, Native Android, Data/ML, Business, Design

---

> See [QUICKSTART.md](./QUICKSTART.md) to run in < 5 minutes.
> See [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) for the hackathon demo walkthrough.
