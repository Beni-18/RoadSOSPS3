# PRD — Product Requirements Document
## RoadSOS | Emergency Dispatch Platform
*Version 1.0 | May 2026*

---

## 1. Problem Statement

In road accidents, the critical "golden hour" — the window immediately after impact when timely medical response saves lives — is routinely lost due to:

- Victims being unconscious and unable to call for help
- Bystanders being unsure who to call or what to do
- Location ambiguity delaying dispatch ("near the big tree")
- Network dead zones on highways and rural roads
- Fragmented emergency numbers across countries

**India records ~1.78 lakh road accident deaths per year (MoRTH 2023).** Median response time in tier-2/3 corridors exceeds 18 minutes. The platform target is < 45 seconds to first dispatch.

---

## 2. Product Vision

> RoadSOS is the emergency operating system for roads — one that works when the network doesn't, learns from every crash it sees, and turns every bystander into a first responder.

---

## 3. User Personas

### Persona 1 — The Driver (Primary)
- **Name:** Arjun, 28, delivery executive, rides 80km/day on NH highways
- **Device:** Xiaomi Redmi 10 (₹8,000), Android 12, intermittent 4G
- **Pain point:** If he crashes alone at night on a highway, no one will know
- **Need:** App that runs silently in the background, detects crash automatically, alerts his family
- **Tech comfort:** Moderate — uses WhatsApp, Google Maps, Paytm

### Persona 2 — The Bystander (Critical)
- **Name:** Meena, 45, homemaker, witnesses accident on state highway
- **Device:** Any smartphone with camera
- **Pain point:** Wants to help but doesn't know who to call or what medical info the victim needs
- **Need:** Scan a sticker on the vehicle, get victim's blood group, trigger SOS, get guided first aid — without installing any app

### Persona 3 — The Family Member (Notification Target)
- **Name:** Priya, 52, Arjun's mother
- **Device:** Basic Android, WhatsApp user
- **Need:** Receive instant location + severity alert when son is in an accident

### Persona 4 — Fleet Manager (B2B Customer)
- **Name:** Rajan, 38, logistics operations manager, manages 120 delivery vehicles
- **Pain point:** Accidents happen, he finds out 30 minutes later from drivers. Insurance claims take 2 weeks.
- **Need:** Real-time incident alerts, auto-documentation, instant insurance FNOL

### Persona 5 — Emergency Responder (Integration Target)
- **Name:** 108 Dispatch Operator
- **Need:** Receive structured incident data (location, severity, medical info) instead of panicked calls

---

## 4. Scope

### In Scope (MVP)
- [x] On-device automatic crash detection (TFLite)
- [x] Confirmation countdown with cancel flow
- [x] Offline SOS packet + SMS dispatch
- [x] Nearby emergency services lookup (OSM)
- [x] Emergency contact auto-notify (SMS + WhatsApp)
- [x] Bystander QR activation portal (PWA, no install)
- [x] Medical profile (blood group, allergies, conditions)
- [x] Multilingual voice SOS trigger
- [x] Post-incident PDF report
- [x] BIMSTEC country support (8 countries)

### Out of Scope (MVP) — Phase 2+
- [ ] Hardware OBD-II integration
- [ ] Satellite SOS
- [ ] LoRa/Bluetooth mesh
- [ ] Live ambulance tracking
- [ ] Hospital bed availability API
- [ ] Insurance portal integration
- [ ] Fleet dashboard (build only when first fleet pilot signed)

---

## 5. Functional Requirements

### FR-01: Crash Detection
- System SHALL detect crash events using accelerometer + gyroscope + GPS fusion
- System SHALL run detection model offline, on-device
- System SHALL classify severity into 3 tiers: probable, high, critical
- System SHALL maintain false-positive rate < 0.5 per 1,000 driving hours
- System SHALL detect crashes with > 92% recall on high-severity events

### FR-02: Confirmation Flow
- System SHALL trigger a 10-second countdown on critical events
- System SHALL trigger a 20-second countdown on probable events
- System SHALL allow cancellation via large button press OR voice command
- System SHALL NOT auto-dispatch if user cancels within countdown
- System SHALL proceed to dispatch if no cancel within countdown period

### FR-03: Services Lookup
- System SHALL fetch P0–P3 emergency services within 25km radius
- System SHALL cache services for current region offline (SQLite)
- System SHALL rank services by ETA, not raw distance
- System SHALL support 8 BIMSTEC country emergency profiles
- System SHALL pull data from OSM Overpass API (primary) + Google Places (secondary)

### FR-04: Dispatch
- System SHALL send emergency packet via internet if available
- System SHALL fall back to WhatsApp → SMS → queued sync if no internet
- System SHALL auto-dial 108 on critical events (with user confirmation preference setting)
- System SHALL notify all emergency contacts with live location link
- System SHALL generate bystander QR code for each registered user

### FR-05: Medical Profile
- System SHALL store blood group, allergies, conditions, medications, insurance
- System SHALL encrypt medical data at rest (SQLCipher AES-256)
- System SHALL display blood group + emergency contacts on lock screen widget
- System SHALL include medical summary in all dispatched emergency packets

### FR-06: Bystander Portal
- System SHALL generate unique QR code per vehicle/user
- Portal SHALL work in any browser with no app install
- Portal SHALL display pre-authorized medical summary
- Portal SHALL enable bystander to trigger SOS on behalf of victim
- Portal SHALL provide step-by-step guided first aid (CPR, bleeding control)

### FR-07: Documentation
- System SHALL generate a timestamped incident report within 5 minutes of confirmation
- Report SHALL include: crash coordinates, sensor log, dispatch timeline, service responses
- Report SHALL be exportable as PDF
- Report SHALL be usable for FIR filing and insurance FNOL

---

## 6. Non-Functional Requirements

### NFR-01: Performance
- Crash detection inference: < 15ms on mid-range Android (Qualcomm 680)
- Nearby services fetch: < 2 seconds on 4G
- Offline services fetch: < 200ms (from local SQLite)
- SMS dispatch: < 5 seconds from decision to sent
- End-to-end (impact to contact notified): < 45 seconds

### NFR-02: Reliability
- Background service uptime: > 99.5% during active driving (phone unlocked/mounted)
- Offline SOS queue durability: survives app crash, phone reboot
- SMS dispatch success rate: > 98% (Twilio SLA)

### NFR-03: Battery
- Additional battery drain during active driving: < 3% per hour
- Sensor duty cycle: aggressive when moving (GPS > 5 km/h), minimal when parked

### NFR-04: Privacy
- Medical data: encrypted at rest, never transmitted without explicit user action
- Telemetry: opt-in only, anonymized before server upload
- DPDP Act 2023 compliance: right to erasure, explicit consent per data type

### NFR-05: Accessibility
- Voice SOS: 8 Indian languages + English
- UI: WCAG 2.1 AA contrast, large touch targets (min 48x48dp)
- Lock screen widget: visible without device unlock

---

## 7. Success Metrics

| Metric | Target | Measurement |
|---|---|---|
| Time-to-dispatch | < 45 seconds | Server-side timestamp delta |
| False-positive rate | < 0.5 per 1,000 hrs | Cancelled SOS / total driving hours |
| Detection recall | > 92% (high-severity) | Confirmed events / known crashes in test |
| App retention (D30) | > 60% | Analytics |
| Emergency contacts notified | 100% of triggered SOS | Dispatch confirmation receipts |
| Offline SOS success | 100% queue drain on reconnect | Sync engine logs |

---

## 8. Constraints

- **No proprietary hardware** — phone-only MVP
- **No paid APIs for core functionality** — OSM, FCM, and Twilio free tier cover MVP
- **Team of 7** — scope must be achievable; no "boil the ocean"
- **Hackathon deadline** — demo must work end-to-end in 10 minutes
- **India-first** — optimize for Xiaomi/Oppo/Vivo OEM battery killers, 2G/4G, Indian road signatures

---

## 9. Open Questions

1. Should auto-dial to 108 be on by default or opt-in? (recommendation: opt-in with prominent onboarding prompt)
2. How do we handle multiple simultaneous passengers? (initial: treat as single victim, Phase 2: occupant count estimation)
3. Should bystander QR be static (per user) or dynamic (per trip)? (recommendation: static for simplicity, rotating for security Phase 2)
4. What is the minimum Android version to support? (recommendation: Android 8+ covers 95% of Indian market)
