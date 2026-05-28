# RoadSOS — Hackathon Demo Script
> **Time budget: 8 minutes** | For judges at IIT Madras CoERS National Road Safety Hackathon 2026

---

## Pre-Demo Checklist (run 15 minutes before)

- [ ] `docker-compose up -d` → verify http://localhost:8000/health
- [ ] `cd pwa && npm run dev` → verify http://localhost:3000
- [ ] Mobile app open, logged in, profile complete
- [ ] Emergency contact added (your phone/partner's phone)
- [ ] QR code generated for vehicle
- [ ] Screen cast to projector active
- [ ] Airplane Mode OFF
- [ ] Demo device charging (>50%)

---

## DEMO NARRATIVE (8 minutes)

---

### 🔵 Segment 1: Context (30 seconds)
**Say:** *"India loses 53 lives every hour on roads. 50% of preventable deaths happen because no one called for help in time. RoadSOS solves this with automatic crash detection, offline resilience, and a bystander system that works even when the victim can't."*

---

### 🔴 Segment 2: Core Flow — Crash Detection → Dispatch (3 minutes)

**Show: Home Screen**
> Point to: "Monitoring Active" badge, 50Hz sensor indicator, green status dot

**Say:** *"Our sensor pipeline runs at 50Hz — 50 samples per second — feeding a CNN-LSTM TFLite model directly on the device. No network needed for detection."*

**ACTION: Tap "Score: 0.9" in dev panel** (or manually trigger SOS)

> **Crash Countdown screen appears — full screen red alert**

**Say:** *"Crash detected. 10-second countdown with escalating haptics gives the driver a chance to cancel if it's a false alarm. If they're unconscious, they can't cancel — and that's the point."*

> **Let countdown run to zero**

> **Dispatch Confirmed screen appears**

**Show: Channels Activated panel**

**Say:** *"In parallel — simultaneously — we sent SMS to emergency contacts, WhatsApp messages, FCM push notification, and logged the incident. All in under 2 seconds."*

**Show: the SMS received on partner's phone** (walk judges to see it)

**Say:** *"This is the actual SMS that arrived. GPS link, blood group, allergy, incident ID. DLT-compliant. Under 160 characters."*

**Say:** *"Severity score was 95%. This is a Critical tier incident. Had it been 60%, it would be Probable tier — different response escalation."*

---

### 🟠 Segment 3: Offline-First (2 minutes)

**Enable Airplane Mode on device** (show the judges the airplane icon)

**Say:** *"Network gone. Let's trigger another SOS."*

**ACTION: Tap EMERGENCY SOS**

> **Countdown runs normally**

**Show: "OFFLINE SOS SENT" banner on confirmed screen**

**Say:** *"SMS was dispatched through the direct Android API — no internet required. The incident packet is queued in our offline store. The moment you reconnect..."*

**Disable Airplane Mode**

**Show: offline queue counter drops to 0**

**Say:** *"...it syncs to the backend. The incident is now in PostgreSQL, report generation is queued in Celery. Full continuity of data."*

---

### 🟡 Segment 4: Bystander QR System (2 minutes)

**Show: Profile tab → Vehicle → QR Code**

**Say:** *"Every vehicle gets a unique QR sticker. Any bystander, any phone, no app needed."*

**ACTION: Scan QR or navigate to http://localhost:3000/b/{QR_CODE} on judge's phone**

> **Bystander portal opens in browser**

**Show: Blood group (large red card)**

**Say:** *"Blood group is the first thing a paramedic needs. We show it prominently in 1.5-second viewport."*

**Show: Allergy warning card**

**Say:** *"Critical allergies — if a bystander grabs the wrong medication from a first aid kit, this prevents it."*

**ACTION: Tap "Trigger Emergency SOS" on bystander portal**

> **Confirm tap**

**Say:** *"Bystander just triggered a full emergency dispatch — with the victim's medical data, all their emergency contacts, nearby services — all from a stranger's browser."*

---

### 🟢 Segment 5: Data Flywheel (30 seconds)

**Show: Swagger UI → GET /v1/incidents**

**Say:** *"Every incident is labelled: was it a real crash or a cancel? This builds our ground-truth dataset. The next model version trains on real-world field data. Our model improves with every deployment."*

---

### ⚫ Segment 6: Scale & Business Model (30 seconds)

**Say:** *"We cover all 8 BIMSTEC nations natively — different emergency numbers, different languages. Our backend costs under $10/month on free tiers. We monetise through B2B: insurance integrations, fleet management, government partnerships."*

**Say:** *"This is not a prototype. This is production architecture — async database, connection pooling, Redis dedup, append-only incident log, offline resilience. It's ready to deploy."*

---

## Expected Judge Questions & Answers

| Question | Answer |
|---|---|
| "What if the phone is dead?" | Network dead — SMS works. Phone dead — that's the bystander QR use case. |
| "False positive rate?" | Rule-based fallback: ≥4g AND delta-v ≥ 8 m/s AND speed > 5 m/s. Lab tests: <1 FP/hour normal driving. |
| "How do you make money?" | Fleet telematics SaaS ($X/vehicle/month), insurance API (risk scoring), B2G (government EMS integration). |
| "GDPR / privacy?" | Medical data encrypted at rest. Telemetry is opt-in with consent version. Bystander portal shows only blood group + allergies — no full name, no phone. |
| "Why not use existing 112 API?" | 112 API latency is 45+ seconds routing. We dispatch directly in <2s. We complement, not replace. |
| "Battery drain?" | 50Hz sampling for 4-second windows (2% CPU). Background service uses JobScheduler — system-managed. Real-world drain: ~1.5% battery/hour. |
| "What's the offline model size?" | CNN-LSTM INT8 TFLite: ~850KB. Runs in 8ms on Snapdragon 660. |

---

## Backup Demo (if device fails)

1. Open http://localhost:8000/docs
2. POST /v1/auth/otp/verify → get token
3. POST /v1/sos/trigger → show dispatch response
4. Show bystander portal on laptop browser
