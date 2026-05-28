# USER FLOWS
## RoadSOS | All User Journeys
*Version 1.0 | May 2026*

---

## Flow 1: First-Time Onboarding

```
App Install
    │
    ▼
Splash Screen (2s) → Language Selection
    │
    ▼
Phone Number Entry → OTP Verification
    │
    ▼
Name Entry
    │
    ▼
Medical Profile Setup
├── Blood Group (picker, required)
├── Allergies (multi-select + custom)
├── Conditions (multi-select + custom)
├── Medications (text, optional)
└── Insurance number (optional)
    │
    ▼
Emergency Contacts Setup (min 1 required)
├── Name + Phone
├── Relationship
└── WhatsApp opt-in toggle
    │
    ▼
Vehicle Registration
├── Type (two-wheeler / car / truck / bus)
├── Make + Model (optional)
└── Registration number (optional)
    │
    ▼
Permission Requests (explain before ask)
├── Location (always on) — explain why
├── Accelerometer — explain why
├── Notifications — explain why
└── Phone/SMS (for auto-dial 108) — optional
    │
    ▼
Battery Optimization Whitelist Guide
(OEM-specific: Xiaomi/Oppo/Vivo/Samsung)
    │
    ▼
Download Offline Cache
(background: nearby services for home region)
    │
    ▼
QR Code Generated → Show sticker guide
    │
    ▼
Home Dashboard (monitoring active)
```

---

## Flow 2: Automatic Crash Detection (Core Flow)

```
User Driving (app running in background)
    │
    ▼
[Background] Sensors sampling at 50Hz
    │
    ▼
IMPACT EVENT
    │
    ▼
TFLite Inference (~12ms)
    │
    ├── Score < 0.35 ──────────────────────────────► Discard (log negative)
    │
    ├── Score 0.35–0.59
    │       │
    │       ▼
    │   Manual SOS prompt (silent notification)
    │   "Did something happen? Tap to trigger SOS"
    │   [Yes, Trigger SOS] → Flow 2B
    │   [No, I'm Fine] → Log negative label
    │
    ├── Score 0.60–0.84 (Probable)
    │       │
    │       ▼
    │   FULL SCREEN TAKEOVER
    │   ⚠️ "Crash detected. SOS in 20 seconds."
    │   Large CANCEL button
    │   Voice: "Say CANCEL to stop SOS"
    │           │
    │           ├── User cancels → Log negative → Thank user → Resume
    │           └── Timeout → DISPATCH (Flow 2B)
    │
    └── Score 0.85–1.0 (Critical)
            │
            ▼
        FULL SCREEN TAKEOVER (HIGH VOLUME)
        🚨 "CRASH DETECTED. SOS in 10 seconds."
        Giant CANCEL button
        Haptic + sound alert
                │
                ├── User cancels → Log negative
                └── Timeout → DISPATCH

--- Flow 2B: Dispatch ---

    ▼
Assemble Emergency Packet
(location + severity + medical + nearby services)
    │
    ▼
Parallel Dispatch:
├── FCM push to emergency contacts (if internet)
├── WhatsApp message to emergency contacts
├── SMS to emergency contacts (always sent)
├── API call → backend dispatch engine
└── Auto-dial 108 (if critical + user preference ON)
    │
    ▼
Show Post-Dispatch Screen:
├── Services alerted list with ETAs
├── Contacts notified list
├── Bystander QR code (to show bystanders)
├── Incident ID
└── Live location sharing link (to share manually)
    │
    ▼
Background: Generate PDF report (async, 5 min)
    │
    ▼
Notification when report ready: "Incident report ready to download"
```

---

## Flow 3: Manual SOS Trigger

```
Home Screen
    │
User holds [🆘 MANUAL SOS] button (3 seconds)
    │
    ▼
Confirmation screen: "Trigger emergency SOS?"
    │
    ├── [CANCEL] → Return to home
    │
    └── [CONFIRM] → Severity picker:
            ├── Minor (vehicle issue / injury)
            ├── Moderate (injury, need help)
            └── Severe (critical emergency)
                    │
                    ▼
                → Same dispatch flow as Flow 2B
```

---

## Flow 4: Bystander QR Activation

```
Bystander sees accident
    │
    ▼
Sees QR sticker on vehicle/helmet
    │
    ▼
Opens phone camera → scans QR
    │
    ▼
Browser opens (no app install)
https://sos.roadsos.app/b/QR-XXXXX
    │
    ▼
Bystander Portal loads:
┌─────────────────────────────┐
│ 🚨 Emergency Info           │
│ Arjun (Driver)              │
│ Blood Group: O+             │
│ ⚠️ Allergy: Penicillin      │
│ Condition: Diabetic         │
│                             │
│ [📞 Call 108 Now]           │
│ [🆘 Trigger SOS]            │
│ [🩺 First Aid Guide]        │
└─────────────────────────────┘
    │
    ├── "Call 108 Now" → Opens dialer with 108
    │
    ├── "Trigger SOS" →
    │       Bystander location captured
    │       Description field (optional)
    │       [CONFIRM] → SOS triggered as bystander
    │       Dispatch flow runs (Flow 2B)
    │
    └── "First Aid Guide" →
            Step-by-step illustrated guide:
            1. Ensure scene safety
            2. Check responsiveness
            3. Recovery position guide
            4. CPR instructions (with animation)
            5. Bleeding control
            6. Shock management
```

---

## Flow 5: Offline Event — Sync on Reconnect

```
Crash detected (zero network)
    │
    ▼
SMS sent directly via Android SMS API ✅
(doesn't need internet)
    │
    ▼
Emergency packet saved to SQLite offline queue
    │
    ▼
App shows: "SOS sent via SMS. Will sync full report when connected."
    │
    ▼
Network becomes available (minutes / hours later)
    │
    ▼
Background sync task fires:
├── POST /sos/sync with queued packets
├── Full dispatch runs (WhatsApp, push, backend)
├── PDF report generated
└── Incident appears in history
```

---

## Flow 6: Hazard Reporting

```
User driving
    │
    ▼
Notices hazard (pothole / animal / accident ahead)
    │
    ▼
Taps hazard icon in app (always visible in top bar)
    │
    ▼
Quick picker (tap once):
[🕳️ Pothole] [🐄 Animal] [⚠️ Accident] [💧 Water] [🚧 Other]
    │
    ▼
Auto-location captured
    │
    ▼
Report sent → Appears on other users' maps within 60s
    │
    ▼
Decays after 2 hours unless confirmed by 3+ users
```

---

## Flow 7: Post-Incident Report Access

```
Incident resolved
    │
    ▼ (5 minutes later)
Push notification: "Your incident report is ready"
    │
    ▼
History screen → Tap incident
    │
    ▼
Report screen:
├── Crash timeline (map + timestamps)
├── Services dispatched + response times
├── Contacts notified
├── Sensor data summary
├── [📄 Download PDF]
├── [📧 Email to Insurance]
└── [📋 Copy FIR Data]
```

---

## Flow 8: Lock Screen Emergency Access (No Unlock Needed)

```
First responder arrives at scene
    │
    ▼
Victim's phone on lock screen
    │
    ▼
Lock screen widget visible:
┌─────────────────────────┐
│ 🩸 Blood Group: O+      │
│ ⚠️ Allergy: Penicillin  │
│ 📞 Emergency: +91-XXXX  │
│ RoadSOS                 │
└─────────────────────────┘
    │
    ▼
Responder sees critical info immediately without unlocking
```

---

## Flow 9: Settings & Preferences

Key user-configurable settings:

| Setting | Default | Explanation |
|---|---|---|
| Auto-detect crashes | ON | Core feature |
| Sensitivity level | Medium | High (sensitive) → more alerts; Low → fewer |
| Auto-dial 108 on critical | OFF (opt-in) | Must be explicitly enabled by user |
| SOS countdown duration | 15s | Configurable 10–30s |
| Voice SOS language | Auto (device locale) | Manually overridable |
| Telemetry sharing | OFF (opt-in) | Drives ML improvement |
| Lock screen widget | ON | Shows blood group |
| Offline cache region | Auto (home location) | Manually set region |
