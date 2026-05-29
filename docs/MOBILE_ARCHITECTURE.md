# MOBILE ARCHITECTURE
## RoadSOS | React Native Deep Dive — Sensors, Battery, OEM & Background
*Version 1.0 | May 2026*

> **⚠️ ACTUAL STACK NOTE (updated 2026-05-28):**
> The code samples below reference some planned libraries that differ from the actual implementation.
> - **Expo SDK 54** (not 52) — `expo-router v6` is used, not React Navigation
> - **react-native-reanimated v4** (not v3 as implied in some sections)
> - `react-native-fast-tflite` is **NOT installed** — rule-based crash detection is active (see DECISIONS.md DL-ML-01)
> - `drizzle-orm` is listed in package.json but `db.ts` is currently a stub — AsyncStorage is the active offline layer (see DECISIONS.md DL-DB-01)
> The architecture patterns, battery optimization strategies, and OEM behavior descriptions remain fully valid.

---

## 1. The Hardest Mobile Problem

**Android OEM background kill.** Xiaomi, Oppo, Vivo, Realme — which together account for ~65% of India's smartphone market — have aggressive proprietary battery optimizers that kill background processes regardless of foreground service declarations.

This is not a code bug. It is a deliberate OEM design decision. It is RoadSOS's single most dangerous mobile technical risk. It must be solved in Week 2 of development, not discovered in Week 10.

---

## 2. Sensor Architecture

### Accelerometer + Gyroscope
```typescript
import { Accelerometer, Gyroscope } from 'expo-sensors';

class SensorPipeline {
  private accelBuffer: CircularBuffer<AccelSample>;
  private gyroBuffer: CircularBuffer<GyroSample>;
  private accelSub: Subscription;
  private gyroSub: Subscription;

  startSampling() {
    Accelerometer.setUpdateInterval(20);  // 50Hz = 20ms interval
    Gyroscope.setUpdateInterval(20);

    this.accelSub = Accelerometer.addListener(({ x, y, z }) => {
      this.accelBuffer.push({ x, y, z, ts: Date.now() });
    });

    this.gyroSub = Gyroscope.addListener(({ x, y, z }) => {
      this.gyroBuffer.push({ x, y, z, ts: Date.now() });
    });
  }

  getWindow(): SensorWindow {
    // Return last 200 samples (4 seconds at 50Hz)
    const accel = this.accelBuffer.last(200);
    const gyro = this.gyroBuffer.last(200);
    const gpsSpeed = LocationService.getLastSpeed();

    return { accel, gyro, gpsSpeed };
  }
}
```

### GPS — Velocity Channel
```typescript
// Location updates at 1Hz (sufficient for velocity tracking)
await Location.startLocationUpdatesAsync(CRASH_DETECTION_TASK, {
  accuracy: Location.Accuracy.BestForNavigation,
  timeInterval: 1000,
  distanceInterval: 0,
  showsBackgroundLocationIndicator: true,  // iOS: show blue bar
  foregroundService: {
    notificationTitle: 'RoadSOS Monitoring',
    notificationBody: 'Crash detection active',
    notificationColor: '#E53E3E',
    killServiceOnDestroy: false,  // Keep alive even after app destroy
  },
});
```

### Sensor Availability Fallback
```typescript
async function checkSensorAvailability() {
  const hasAccel = await Accelerometer.isAvailableAsync();
  const hasGyro = await Gyroscope.isAvailableAsync();

  if (!hasAccel) {
    // Fallback: GPS-only crash detection (lower accuracy)
    log.warn('accelerometer_unavailable', { device: getDeviceModel() });
    useFallbackDetection = true;
  }

  if (!hasGyro) {
    // Acceptable: gyro not critical, just impacts directional classification
    useGyroFeatures = false;
  }
}
```

---

## 3. Background Service — Android Deep Dive

### Foreground Service Setup (Required for reliability)
```typescript
// expo-task-manager registration
TaskManager.defineTask(CRASH_DETECTION_TASK, taskExecutor);

// Must be registered with foreground service config
await Location.startLocationUpdatesAsync(CRASH_DETECTION_TASK, {
  foregroundService: {
    notificationTitle: 'RoadSOS Active',
    notificationBody: 'Monitoring for road emergencies',
    notificationColor: '#DC2626',
    // DO NOT set notificationBody to empty string — some OEMs kill silent services
  },
});
```

### OEM Battery Killer Handling

#### Xiaomi (MIUI 14)
```
Settings → Apps → RoadSOS → Battery saver → No restrictions
Settings → Apps → RoadSOS → Other permissions → 
  → "Run in background": Allow
  → "Autostart": Enable
Settings → Battery & Performance → App battery saver → RoadSOS → No restrictions
```

#### Oppo (ColorOS 14)
```
Settings → Battery → App Power → RoadSOS → Allow background activity
Settings → Apps → RoadSOS → App Management → Allow autostart
```

#### Vivo (Funtouch OS 14)
```
Settings → Battery → High background power → Add RoadSOS
Settings → Permission → Background app permission → RoadSOS → Allow
```

#### Samsung (One UI 6)
```
Settings → Battery → Background usage limits → Remove RoadSOS from restrictions
Settings → Apps → RoadSOS → Battery → Unrestricted
```

### Onboarding OEM Guide
```typescript
// Show OEM-specific instructions during onboarding
import DeviceInfo from 'react-native-device-info';

async function showBatteryOptimizationGuide() {
  const brand = (await DeviceInfo.getBrand()).toLowerCase();
  const guideKey = {
    xiaomi: 'GUIDE_XIAOMI',
    redmi: 'GUIDE_XIAOMI',
    oppo: 'GUIDE_OPPO',
    vivo: 'GUIDE_VIVO',
    realme: 'GUIDE_OPPO',
    samsung: 'GUIDE_SAMSUNG',
  }[brand] || 'GUIDE_GENERIC';

  navigation.navigate('BatteryOptimizationGuide', { brand: guideKey });
}
```

### Service Heartbeat + Watchdog
```typescript
// Every 30 seconds, write a heartbeat to SQLite
// If heartbeat gap > 2 minutes, service was killed → notify user
async function updateHeartbeat() {
  await db.execute(
    `UPDATE app_state SET last_heartbeat = ? WHERE key = 'crash_detection'`,
    [Date.now()]
  );
}

// On app foreground: check if service was killed
async function checkServiceHealth() {
  const state = await db.get('SELECT last_heartbeat FROM app_state WHERE key = ?', ['crash_detection']);
  const gapMinutes = (Date.now() - state.last_heartbeat) / 60000;

  if (gapMinutes > 2 && userPreference.monitoringEnabled) {
    showSystemNotification({
      title: 'RoadSOS was stopped',
      body: 'Tap to restart crash detection',
      action: 'restart_monitoring',
    });
  }
}
```

---

## 4. Battery Optimization

### Duty Cycle Implementation
```typescript
class DutyCycleManager {
  private currentMode: 'active' | 'parked' | 'charging';

  update(gpsSpeed: number, isCharging: boolean) {
    if (isCharging) {
      // Plugged in: full sampling, no battery concern
      this.setMode('charging');
    } else if (gpsSpeed > 5) {
      // Vehicle moving: full 50Hz sampling
      this.setMode('active');
    } else {
      // Parked: minimal polling (5Hz, GPS every 30s)
      this.setMode('parked');
    }
  }

  setMode(mode: typeof this.currentMode) {
    if (this.currentMode === mode) return;
    this.currentMode = mode;

    switch (mode) {
      case 'active':
        Accelerometer.setUpdateInterval(20);   // 50Hz
        Gyroscope.setUpdateInterval(20);
        Location.setUpdateInterval(1000);       // 1Hz GPS
        break;
      case 'parked':
        Accelerometer.setUpdateInterval(200);  // 5Hz
        Gyroscope.setUpdateInterval(200);
        Location.setUpdateInterval(30000);     // Every 30s
        break;
      case 'charging':
        Accelerometer.setUpdateInterval(20);
        Gyroscope.setUpdateInterval(20);
        Location.setUpdateInterval(1000);
        break;
    }
  }
}
```

### Battery Drain Measurements (Target Benchmarks)

| Mode | Sensor sampling | Battery drain/hour |
|---|---|---|
| Active driving (50Hz) | Full | < 3% |
| Parked (5Hz) | Minimal | < 0.5% |
| Charging | Full | ~0% net |
| Background sleep | None | ~0.1% |

---

## 5. iOS Background Execution Constraints

iOS restricts background execution more aggressively than Android.

### Significant Location Changes API
```typescript
// iOS fallback: triggers when device moves ~500m
// Less accurate than continuous GPS but keeps app alive
await Location.startLocationUpdatesAsync(CRASH_DETECTION_TASK, {
  accuracy: Location.Accuracy.Balanced,
  deferredUpdatesInterval: 0,
  deferredUpdatesDistance: 0,
  pausesUpdatesAutomatically: false,
  // This prevents iOS from killing location updates
  activityType: Location.ActivityType.AutomotiveNavigation,
});
```

### iOS Limitations & Workarounds

| Limitation | Workaround |
|---|---|
| 10-minute background execution limit | Location updates bypass this limit |
| No autostart on boot | Significant-change API wakes app | 
| Silent notifications kill background | Use FCM high-priority (bypasses) |
| Critical Alerts require Apple approval | Apply via Apple entitlement request |
| Accelerometer stops in background | Use location updates to wake, then sample IMU burst |

---

## 6. Offline Data Architecture (Device)

### SQLite Setup with Drizzle ORM
```typescript
// db/index.ts
import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as SQLite from 'expo-sqlite';
import * as schema from './schema';

const expo = SQLite.openDatabase('roadsos.db');
export const db = drizzle(expo, { schema });

// Run migrations on startup
export async function initDatabase() {
  await migrate(db, migrations);
}
```

### Encrypted Medical Data
```typescript
// Use SQLCipher via expo-sqlite-sqlcipher (or AES encrypt JSON at app layer)
import * as SecureStore from 'expo-secure-store';
import CryptoJS from 'crypto-js';

const MEDICAL_KEY = 'medical_encryption_key';

async function saveMedicalProfile(profile: MedicalProfile) {
  let key = await SecureStore.getItemAsync(MEDICAL_KEY);
  if (!key) {
    key = generateRandomKey();
    await SecureStore.setItemAsync(MEDICAL_KEY, key);
  }

  const encrypted = CryptoJS.AES.encrypt(JSON.stringify(profile), key).toString();
  await db.insert(medicalProfileTable).values({ userId: profile.userId, data: encrypted });
}

async function getMedicalProfile(userId: string): Promise<MedicalProfile> {
  const key = await SecureStore.getItemAsync(MEDICAL_KEY);
  const row = await db.select().from(medicalProfileTable).where(eq(userId));
  const decrypted = CryptoJS.AES.decrypt(row.data, key).toString(CryptoJS.enc.Utf8);
  return JSON.parse(decrypted);
}
```

---

## 7. Lock Screen Widget

### Android (Expo Widget / react-native-android-widget)
```typescript
// Lock screen shows blood group + emergency contact
// User can see this without unlocking
export function EmergencyWidget() {
  return (
    <FlexWidget style={{ backgroundColor: '#1a1a1a', padding: 8, borderRadius: 12 }}>
      <TextWidget style={{ color: '#FF4444', fontSize: 16, fontWeight: 'bold' }}>
        🩸 Blood Group: {bloodGroup}
      </TextWidget>
      <TextWidget style={{ color: '#fff', fontSize: 12 }}>
        ⚠️ Allergy: {topAllergy}
      </TextWidget>
      <TextWidget style={{ color: '#aaa', fontSize: 10 }}>
        📞 Emergency: {maskedPhone}
      </TextWidget>
    </FlexWidget>
  );
}
```

### iOS (Live Activities / WidgetKit — Phase 2)
iOS widgets require separate Swift extension. Implement via Expo config plugin in Phase 2.

---

## 8. Known Mobile Drawbacks & Mitigations

| Drawback | Root Cause | Mitigation |
|---|---|---|
| MIUI kills background on Xiaomi (65% of India) | Aggressive OEM battery optimizer | Onboarding guide + watchdog notification |
| iOS 15-min background limit | Apple policy | Use Location activity type to bypass; significant change API |
| Expo bare vs. managed modules conflict | Bare workflow complexity | Use bare from Day 1; never start with managed |
| react-native-fast-tflite build issues | Native module complexity | Pin to tested version; document build steps |
| Vosk model 50MB per language | Large ASR models | Lazy-download by locale after onboarding |
| SQLite VACUUM needed periodically | Fragmentation over time | Schedule VACUUM on app update or WiFi-idle |
| Phone orientation changes sensor axes | Rotation matrix varies | Use magnitude features (rotation-invariant) |
| App update breaks offline cache schema | SQLite migration needed | Alembic-equivalent for SQLite via Drizzle migrations |
