# APP FLOW
## RoadSOS | Screen Navigation & State Transitions
*Version 1.0 | May 2026*

---

## 1. Navigation Structure

```
App Root
├── (Auth Stack)              ← Unauthenticated
│   ├── /splash
│   ├── /onboarding
│   ├── /language-select
│   ├── /phone-entry
│   ├── /otp-verify
│   ├── /medical-setup
│   ├── /contacts-setup
│   └── /vehicle-setup
│
├── (Main Tab Navigator)      ← Authenticated
│   ├── Tab: Home             /home
│   ├── Tab: Services         /services
│   ├── Tab: History          /history
│   └── Tab: Profile          /profile
│
├── (Modal Stack)             ← Overlays main tabs
│   ├── /sos/countdown        ← Crash detected
│   ├── /sos/confirmed        ← Post-dispatch
│   ├── /sos/manual           ← Manual SOS
│   ├── /sos/report/[id]      ← Incident report
│   └── /hazard/report        ← Quick hazard report
│
└── (Bystander Deep Link)     ← No auth
    └── /bystander/[code]
```

---

## 2. Screen State Map

### Home Screen (`/home`)

**States:**
```
IDLE → No trip in progress
MONITORING → Vehicle moving, sensors active
CRASH_CANDIDATE → Score 0.35–0.59, quiet alert
SOS_ACTIVE → Incident in progress, redirects to /sos/confirmed
OFFLINE → No internet, offline banner shown
```

**Components rendered per state:**

| State | Top Bar | Body | Bottom Action |
|---|---|---|---|
| IDLE | 🔴 Inactive | Setup prompt | Enable monitoring |
| MONITORING | 🟢 Active · X km | Location + nearby 3 services | Manual SOS (hold) |
| CRASH_CANDIDATE | 🟡 Alert | Quiet prompt notification | Yes/No |
| SOS_ACTIVE | 🚨 Emergency | Incident card | View dispatch |
| OFFLINE | ⚫ Offline | Cached services | Manual SOS |

---

### SOS Countdown Screen (`/sos/countdown`)

**Presented as full-screen modal. Prevents all back navigation.**

```typescript
interface CountdownState {
  secondsRemaining: number;    // 10 or 20
  severityTier: string;        // critical | probable
  location: LocationSummary;
  cancelPressed: boolean;
}

// Auto-progresses to /sos/confirmed when secondsRemaining === 0
// Back button DISABLED during countdown
// Hardware volume button → increases alert volume
// Voice input active for "cancel" keyword
```

**Visual states:**
```
≥ 10s: Orange ring animation, large CANCEL button
5–9s:  Red ring animation, countdown pulses
< 5s:  Red flash, haptic burst, full-volume alarm
0s:    Auto-dispatch → navigate to /sos/confirmed
```

---

### SOS Confirmed Screen (`/sos/confirmed`)

**States:**
```
DISPATCHING   → Sending to all channels
DISPATCHED    → All channels attempted
PARTIAL       → Some channels failed
REPORT_READY  → PDF generated
```

```typescript
interface DispatchStatus {
  channel: 'sms' | 'whatsapp' | 'fcm' | 'api' | 'voice';
  recipient: string;
  status: 'sending' | 'sent' | 'delivered' | 'failed';
  timestamp: Date;
}
```

---

### Nearby Services Screen (`/services`)

**States:**
```
LOADING       → Fetching from API or SQLite
LOADED        → Services list + map view
OFFLINE_CACHE → Using SQLite cache (banner shown)
EMPTY         → No services found in radius
ERROR         → API failed + no cache
```

**Map interaction:**
- Default: map centered on user, service pins color-coded by type
- Tap pin: bottom sheet with service details + phone/call button
- List/Map toggle in header
- Filter bar: [All] [Hospital] [Police] [Ambulance] [Towing]

---

### Bystander Portal (`/bystander/[code]`) — PWA

**States:**
```
LOADING       → Fetching victim profile from QR code
LOADED        → Medical info displayed
SOS_TRIGGERED → Bystander confirmed SOS
EXPIRED       → QR code token expired (>24h old incident)
ERROR         → Invalid QR code
```

**PWA requirements:**
- Works offline after first load (service worker caches guide content)
- No app install prompt shown
- Accessible on 2G (< 200KB initial load)
- High contrast for outdoor sunlight visibility

---

## 3. Global App State Machine

```
[FRESH_INSTALL]
    │
    ▼ Onboarding completed
[SETUP_COMPLETE]
    │
    ▼ Permissions granted + background service started
[MONITORING_ACTIVE]
    │
    ├── GPS velocity < 5 km/h for 5min → [PARKED] (reduced polling)
    │       │
    │       └── GPS velocity > 5 km/h → [MONITORING_ACTIVE]
    │
    ├── Crash score > threshold → [CRASH_CANDIDATE]
    │       │
    │       ├── Score < 0.60 → Manual prompt → [MONITORING_ACTIVE]
    │       │
    │       └── Score ≥ 0.60 → [COUNTDOWN_ACTIVE]
    │               │
    │               ├── User cancels → [MONITORING_ACTIVE] (log negative)
    │               │
    │               └── Timeout → [SOS_DISPATCHING]
    │                       │
    │                       └── Dispatch complete → [SOS_ACTIVE]
    │                               │
    │                               └── User resolves → [MONITORING_ACTIVE]
    │
    └── Network lost → [OFFLINE_MODE]
            │
            └── Network restored → [SYNCING] → [MONITORING_ACTIVE]
```

---

## 4. Deep Links

| Deep link | Destination | Auth required |
|---|---|---|
| `roadsos://sos/confirm` | Countdown screen | Yes |
| `roadsos://incident/{id}` | Incident detail | Yes |
| `roadsos://qr/{code}` | Bystander portal | No |
| `https://sos.roadsos.app/b/{code}` | Bystander PWA | No |
| `roadsos://share/{incident_id}` | Shared incident (family) | No |

---

## 5. Push Notification Actions

Notifications are actionable without opening app:

| Notification type | Actions available |
|---|---|
| Crash detected | [CANCEL SOS] [I'M OK] |
| Incident dispatched | [VIEW STATUS] |
| Report ready | [DOWNLOAD] [SHARE] |
| Hazard ahead | [NOTED] [VIEW MAP] |
| Contact notified | (informational only) |

---

## 6. Error States & Recovery

| Error | User-facing message | Recovery action |
|---|---|---|
| No location permission | "RoadSOS needs location to detect crashes" | [Open Settings] |
| Background killed | System notification: "RoadSOS was stopped. Tap to restart." | Tap → restart service |
| No contacts set up | "Add emergency contacts to enable SOS" | [Add Contact] |
| Cache expired (>7 days) | "Service data is outdated. Connect WiFi to update." | Auto-refresh on WiFi |
| SMS failed | "SMS delivery failed. Check contacts." | Retry button |
| OTP expired | "Code expired. Request new OTP." | [Resend] |
