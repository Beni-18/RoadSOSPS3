# FRONTEND ARCHITECTURE
## RoadSOS | React Native Mobile App
*Version 1.0 | May 2026*

> **⚠️ ACTUAL STACK NOTE (updated 2026-05-28):**
> The table below describes the PLANNED stack. The ACTUAL implemented stack differs:
> - **Expo SDK 54** (not 52)
> - **React 19.1** (not 18)
> - **expo-router v6 (file-based routing)** (not React Navigation v6)
> - **react-native-reanimated v4** (not v3)
> Trust `mobile/package.json` and the `mobile/app/` directory structure for actual implementation.
> The rest of this document's architectural patterns remain valid — only the SDK/library versions and navigation library differ.

---

## 1. Technology Decisions

| Layer | Choice | Reason |
|---|---|---|
| Framework | React Native (Expo SDK 54, bare workflow) | Cross-platform, large ecosystem, OTA updates |
| Language | TypeScript (strict mode) | Type safety critical for safety-critical app |
| Navigation | expo-router v6 (file-based routing) | Built on React Navigation, file-based, deep links |
| State | Zustand | Lightweight, no boilerplate, works with offline-first |
| Local DB | expo-sqlite + Drizzle ORM | Type-safe SQLite queries |
| Networking | TanStack Query (React Query) | Smart caching + background sync |
| Maps | react-native-maps + MapLibre GL | OSM tiles, no Google Maps dependency |
| ML | react-native-fast-tflite | TFLite bindings, runs on UI thread bypass |
| Voice | react-native-vosk | On-device STT, 20+ languages, fully offline |
| Animations | React Native Reanimated v4 | Crash countdown animation, 60fps |
| Forms | React Hook Form + Zod | Medical profile forms with validation |
| Icons | Lucide React Native | Consistent icon set |
| i18n | i18next + react-i18next | 20+ language support |

---

## 2. Project Structure

```
/src
├── app/                    # Navigation root (Expo Router)
│   ├── (auth)/
│   │   ├── onboarding.tsx
│   │   ├── medical-profile.tsx
│   │   └── emergency-contacts.tsx
│   ├── (main)/
│   │   ├── home.tsx            # Dashboard / driving mode
│   │   ├── sos/
│   │   │   ├── countdown.tsx   # Crash detected - countdown screen
│   │   │   ├── confirmed.tsx   # Post-dispatch status
│   │   │   └── manual.tsx      # Manual SOS trigger
│   │   ├── services/
│   │   │   ├── nearby.tsx      # Emergency services map
│   │   │   └── detail.tsx      # Single service detail
│   │   ├── profile/
│   │   │   ├── medical.tsx
│   │   │   ├── contacts.tsx
│   │   │   └── qr-code.tsx
│   │   ├── history.tsx         # Past incidents
│   │   └── settings.tsx
│   └── bystander/
│       └── [code].tsx          # Deep link for QR scan
│
├── components/
│   ├── crash/
│   │   ├── CountdownTimer.tsx
│   │   ├── SeverityBadge.tsx
│   │   └── CancelButton.tsx
│   ├── services/
│   │   ├── ServiceCard.tsx
│   │   ├── ServicesMap.tsx
│   │   └── ETABadge.tsx
│   ├── profile/
│   │   ├── BloodGroupPicker.tsx
│   │   └── EmergencyContactItem.tsx
│   └── ui/
│       ├── SafeAreaContainer.tsx
│       ├── LoadingOverlay.tsx
│       └── OfflineBanner.tsx
│
├── services/
│   ├── crashDetection/
│   │   ├── SensorPipeline.ts       # IMU + GPS data collection
│   │   ├── CrashClassifier.ts      # TFLite model wrapper
│   │   ├── FeatureExtractor.ts     # Window-based feature eng
│   │   └── BackgroundTask.ts       # expo-task-manager setup
│   ├── dispatch/
│   │   ├── DispatchEngine.ts       # Orchestrates all channels
│   │   ├── SOSPacket.ts            # Packet assembly
│   │   ├── SMSFallback.ts          # Direct SMS (no internet)
│   │   └── OfflineQueue.ts         # SQLite-backed retry queue
│   ├── location/
│   │   ├── LocationService.ts      # GPS + plus codes
│   │   └── GeoCache.ts             # Route-based pre-caching
│   ├── services-locator/
│   │   ├── OSMProvider.ts          # Overpass API queries
│   │   ├── PlacesProvider.ts       # Google Places fallback
│   │   └── ServicesCache.ts        # SQLite offline cache
│   └── notifications/
│       ├── PushNotification.ts     # FCM setup
│       └── WhatsAppNotify.ts       # WATI API calls
│
├── store/
│   ├── crashStore.ts           # Crash detection state
│   ├── sosStore.ts             # Active SOS state
│   ├── profileStore.ts         # User + medical profile
│   ├── servicesStore.ts        # Nearby services cache
│   └── settingsStore.ts        # App preferences
│
├── db/
│   ├── schema.ts               # Drizzle schema definitions
│   ├── migrations/             # SQLite migrations
│   └── queries/                # Typed query helpers
│
├── hooks/
│   ├── useCrashDetection.ts
│   ├── useNearbyServices.ts
│   ├── useOfflineSync.ts
│   ├── useVoiceSOS.ts
│   └── useLocationWatch.ts
│
├── utils/
│   ├── plusCodes.ts
│   ├── severityClassifier.ts
│   ├── emergencyNumbers.ts     # Country config lookup
│   └── formatting.ts
│
├── constants/
│   ├── countries.ts            # BIMSTEC country packs
│   ├── services.ts             # Service type definitions
│   └── thresholds.ts           # ML model thresholds
│
└── i18n/
    ├── en.json
    ├── hi.json
    ├── ta.json
    ├── te.json
    ├── bn.json
    ├── si.json
    └── th.json
```

---

## 3. Screen Designs

### Home Screen (Driving Mode)
```
┌────────────────────────────────┐
│  🟢 RoadSOS Active             │
│  Monitoring · 87 km today      │
│                                │
│  ┌──────────────────────────┐  │
│  │  📍 Your Location         │  │
│  │  NH544, Tiruppur         │  │
│  │  Last GPS: 2s ago        │  │
│  └──────────────────────────┘  │
│                                │
│  ┌──────┐  ┌──────┐  ┌──────┐ │
│  │ 🏥   │  │ 🚔   │  │ 🚑   │ │
│  │ 2.1km│  │ 3.4km│  │ 4.2km│ │
│  └──────┘  └──────┘  └──────┘ │
│                                │
│  ┌──────────────────────────┐  │
│  │     🆘 MANUAL SOS        │  │
│  │   (Hold 3 seconds)       │  │
│  └──────────────────────────┘  │
│                                │
│  ⚠️ 2 hazards reported ahead   │
└────────────────────────────────┘
```

### Crash Countdown Screen
```
┌────────────────────────────────┐
│                                │
│     ⚠️ CRASH DETECTED          │
│                                │
│        ┌──────────┐            │
│        │          │            │
│        │    10    │  ← Timer   │
│        │          │            │
│        └──────────┘            │
│                                │
│  Severity: CRITICAL            │
│  Location: NH544 KM-412        │
│                                │
│  ┌──────────────────────────┐  │
│  │                          │  │
│  │     ✕  CANCEL SOS        │  │
│  │   (Large, easy to tap)   │  │
│  │                          │  │
│  └──────────────────────────┘  │
│                                │
│  Or say: "CANCEL" / "ரத்து"   │
└────────────────────────────────┘
```

### Post-Dispatch Confirmed Screen
```
┌────────────────────────────────┐
│  ✅ EMERGENCY SERVICES ALERTED │
│                                │
│  ┌──────────────────────────┐  │
│  │ 🏥 GH Tiruppur · 3.2km   │  │
│  │    Notified · ETA ~8 min │  │
│  │                          │  │
│  │ 🚔 Tiruppur North PS     │  │
│  │    Notified              │  │
│  │                          │  │
│  │ 📞 108 · Auto-dialing... │  │
│  └──────────────────────────┘  │
│                                │
│  📲 Priya (Mother) notified    │
│  📲 Ravi (Friend) notified     │
│                                │
│  ┌──────────────────────────┐  │
│  │  📄 Incident #INC-20456  │  │
│  │  Report generating...    │  │
│  └──────────────────────────┘  │
│                                │
│  Share QR with bystanders ↗    │
└────────────────────────────────┘
```

---

## 4. State Management

### Crash Detection State (Zustand)
```typescript
interface CrashStore {
  isMonitoring: boolean;
  currentScore: number;
  detectedAt: Date | null;
  severity: 'none' | 'possible' | 'probable' | 'critical';
  countdownActive: boolean;
  countdownSeconds: number;

  startMonitoring: () => void;
  stopMonitoring: () => void;
  onCrashDetected: (score: number) => void;
  cancelSOS: () => void;
  confirmSOS: () => void;
}
```

### SOS Active State (Zustand)
```typescript
interface SOSStore {
  activeIncident: Incident | null;
  dispatchStatus: DispatchStatus[];
  nearbyServices: EmergencyService[];
  isSynced: boolean;

  triggerSOS: (packet: SOSPacket) => Promise<void>;
  updateDispatchStatus: (channel: string, status: string) => void;
  resolveIncident: () => void;
}
```

---

## 5. Background Service Architecture

```typescript
// BackgroundTask.ts
import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';

const CRASH_DETECTION_TASK = 'CRASH_DETECTION_BG';

TaskManager.defineTask(CRASH_DETECTION_TASK, async ({ data, error }) => {
  if (error) return;

  const { locations } = data as { locations: Location.LocationObject[] };

  // Feed location into sensor pipeline
  SensorPipeline.feedGPS(locations);

  // Check if crash score threshold crossed
  const score = await CrashClassifier.getLatestScore();
  if (score >= THRESHOLDS.PROBABLE) {
    await triggerCrashAlert(score);
  }
});

// Registration (on app startup)
await Location.startLocationUpdatesAsync(CRASH_DETECTION_TASK, {
  accuracy: Location.Accuracy.High,
  timeInterval: 1000,
  distanceInterval: 0,
  foregroundService: {
    notificationTitle: 'RoadSOS Active',
    notificationBody: 'Monitoring for emergencies',
    notificationColor: '#E53E3E',
  },
});
```

---

## 6. Offline Sync Architecture

```typescript
// OfflineQueue.ts
class OfflineQueue {
  async enqueue(packet: SOSPacket): Promise<void> {
    await db.insert(sosQueue).values({
      incidentId: packet.incidentId,
      payload: JSON.stringify(packet),
      createdAt: new Date(),
      syncStatus: 'queued',
      retryCount: 0,
    });
    // Always attempt SMS immediately (no internet needed)
    await SMSFallback.send(packet);
  }

  async processQueue(): Promise<void> {
    const pending = await db.select().from(sosQueue)
      .where(eq(sosQueue.syncStatus, 'queued'))
      .orderBy(asc(sosQueue.createdAt));

    for (const item of pending) {
      try {
        await api.sos.sync(JSON.parse(item.payload));
        await db.update(sosQueue)
          .set({ syncStatus: 'sent' })
          .where(eq(sosQueue.incidentId, item.incidentId));
      } catch (err) {
        await db.update(sosQueue)
          .set({ retryCount: item.retryCount + 1 })
          .where(eq(sosQueue.incidentId, item.incidentId));
      }
    }
  }
}
```

---

## 7. Known Drawbacks & Mitigations

| Drawback | Root Cause | Mitigation |
|---|---|---|
| Android background kill (Xiaomi/Oppo/Vivo) | OEM battery optimizers | Foreground service + onboarding battery whitelist guide |
| iOS background location restriction | Apple 15-min background limit | Significant location change API + always-on prompts |
| TFLite cold start latency (~200ms first run) | Model loading time | Pre-warm model on app launch |
| SQLite performance on large caches | No indexes on geo queries | Index on lat/lng + type; Rtree extension |
| React Native bridge bottleneck for sensors | JS thread overhead | JSI (React Native's new arch) for sensor reads |
| App bundle size (Vosk models ~50MB each) | Large STT models | Lazy-download per locale after onboarding |
