import { Platform, PermissionsAndroid } from 'react-native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Accelerometer, Gyroscope } from 'expo-sensors';
import { useCrashStore } from '../store';
import { CrashClassifier } from './CrashClassifier';

export const CRASH_DETECTION_TASK = 'ROADSOS_CRASH_DETECTION';
export const LOCATION_TASK = 'ROADSOS_LOCATION_TASK';

// ─── CIRCULAR BUFFER ──────────────────────────────────────────────────────────
class CircularBuffer<T> {
  private buffer: T[];
  private head = 0;
  private size = 0;

  constructor(private capacity: number) {
    this.buffer = new Array(capacity);
  }

  push(item: T): void {
    this.buffer[this.head] = item;
    this.head = (this.head + 1) % this.capacity;
    if (this.size < this.capacity) this.size++;
  }

  last(n: number): T[] {
    const count = Math.min(n, this.size);
    const result: T[] = [];
    for (let i = count - 1; i >= 0; i--) {
      const idx = (this.head - 1 - i + this.capacity) % this.capacity;
      result.push(this.buffer[idx]);
    }
    return result;
  }

  get length(): number {
    return this.size;
  }
}

// ─── SENSOR PIPELINE ──────────────────────────────────────────────────────────
interface SensorSample {
  x: number; y: number; z: number; ts: number;
}

interface GPSSample {
  speed: number; ts: number; lat: number; lng: number; accuracy: number;
}

class SensorPipelineClass {
  private accelBuffer = new CircularBuffer<SensorSample>(200);
  private gyroBuffer = new CircularBuffer<SensorSample>(200);
  private gpsBuffer = new CircularBuffer<GPSSample>(10);
  private accelSub: ReturnType<typeof Accelerometer.addListener> | null = null;
  private gyroSub: ReturnType<typeof Gyroscope.addListener> | null = null;
  private inferenceInterval: ReturnType<typeof setInterval> | null = null;
  private isRunning = false;
  private lastGPS: GPSSample = { speed: 0, ts: 0, lat: 0, lng: 0, accuracy: 0 };
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  async start(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;

    // Set up foreground notification (critical for Android background survival)
    await Notifications.setNotificationChannelAsync('crash_detection', {
      name: 'Crash Detection',
      importance: Notifications.AndroidImportance.LOW,
      vibrationPattern: [0],
      lightColor: '#DC2626',
    });

    await Notifications.setNotificationChannelAsync('emergency_alerts', {
      name: 'Emergency Alerts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 500, 250, 500],
      lightColor: '#DC2626',
      bypassDnd: true,
    });

    // Start sensors at 50Hz
    Accelerometer.setUpdateInterval(20);
    Gyroscope.setUpdateInterval(20);

    this.accelSub = Accelerometer.addListener(({ x, y, z }) => {
      this.accelBuffer.push({ x, y, z, ts: Date.now() });
    });

    this.gyroSub = Gyroscope.addListener(({ x, y, z }) => {
      this.gyroBuffer.push({ x, y, z, ts: Date.now() });
    });

    // Run inference every 2 seconds
    this.inferenceInterval = setInterval(() => {
      this.runInference();
    }, 2000);

    // Heartbeat: write to storage every 30s (watchdog pattern)
    this.heartbeatInterval = setInterval(() => {
      this.writeHeartbeat();
    }, 30000);

    if (__DEV__) console.log('[SensorPipeline] Started');
  }

  stop(): void {
    this.isRunning = false;
    this.accelSub?.remove();
    this.gyroSub?.remove();
    if (this.inferenceInterval) clearInterval(this.inferenceInterval);
    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
    if (__DEV__) console.log('[SensorPipeline] Stopped');
  }

  feedGPS(lat: number, lng: number, speed: number, accuracy: number): void {
    this.lastGPS = { lat, lng, speed, accuracy, ts: Date.now() };
    this.gpsBuffer.push(this.lastGPS);
  }

  getLastLocation(): { lat: number; lng: number; accuracy: number } {
    return this.lastGPS;
  }

  private async runInference(): Promise<void> {
    const accelSamples = this.accelBuffer.last(200);
    const gyroSamples = this.gyroBuffer.last(200);

    // Need at least 50 samples to have meaningful window
    if (accelSamples.length < 50) return;

    // Pre-filter: skip if GPS speed < 5 km/h (parked)
    const speedKmh = (this.lastGPS.speed || 0) * 3.6;
    if (speedKmh < 5 && this.lastGPS.ts > 0) return;

    // Build [N, 7] window
    const len = Math.min(accelSamples.length, gyroSamples.length, 200);
    const window: number[][] = [];
    for (let i = 0; i < len; i++) {
      const a = accelSamples[i];
      const g = gyroSamples[i] || { x: 0, y: 0, z: 0 };
      window.push([
        a.x * 9.81, a.y * 9.81, a.z * 9.81, // Convert to m/s²
        g.x, g.y, g.z,
        this.lastGPS.speed || 0,
      ]);
    }

    try {
      const score = await CrashClassifier.predict(window);
      const { onCrashDetected, countdownActive } = useCrashStore.getState();

      if (!countdownActive && score >= 0.35) {
        if (__DEV__) console.log(`[CrashDetector] Score: ${score.toFixed(3)}`);
        onCrashDetected(score);
      }
    } catch (err) {
      // Inference failed — use rule-based fallback
      this.ruleBasedDetection(accelSamples);
    }
  }

  // Rule-based fallback if TFLite unavailable
  private ruleBasedDetection(accelSamples: SensorSample[]): void {
    if (accelSamples.length < 20) return;

    const magnitudes = accelSamples.map(s =>
      Math.sqrt(s.x * s.x + s.y * s.y + s.z * s.z) * 9.81
    );
    const maxMag = Math.max(...magnitudes);
    const avgMag = magnitudes.reduce((a, b) => a + b, 0) / magnitudes.length;

    // Simple threshold: peak > 25 m/s² and avg > baseline
    if (maxMag > 25 && avgMag > 1.5) {
      const score = Math.min(maxMag / 50, 1.0);
      const { onCrashDetected, countdownActive } = useCrashStore.getState();
      if (!countdownActive) {
        onCrashDetected(score);
      }
    }
  }

  private async writeHeartbeat(): Promise<void> {
    try {
      // Fix CONFIRMED-05: AsyncStorage is a DEFAULT export — use .default not destructuring
      const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
      await AsyncStorage.setItem('crash_detection_heartbeat', Date.now().toString());
    } catch (_) {}
  }

  get running(): boolean {
    return this.isRunning;
  }
}

export const SensorPipeline = new SensorPipelineClass();

// ─── LOCATION BACKGROUND TASK ─────────────────────────────────────────────────
TaskManager.defineTask(LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    console.error('[LocationTask] Error:', error);
    return;
  }
  if (data) {
    const { locations } = data as { locations: Location.LocationObject[] };
    const latest = locations[locations.length - 1];
    if (latest) {
      SensorPipeline.feedGPS(
        latest.coords.latitude,
        latest.coords.longitude,
        latest.coords.speed || 0,
        latest.coords.accuracy || 0,
      );
    }
  }
});

// ─── START BACKGROUND MONITORING ─────────────────────────────────────────────
export async function startCrashMonitoring(): Promise<boolean> {
  try {
    const { status: locStatus } = await Location.requestForegroundPermissionsAsync();
    if (locStatus !== 'granted') return false;

    const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();

    // Start location updates (keeps app alive in background)
    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Location.Accuracy.BestForNavigation,
      timeInterval: 1000,
      distanceInterval: 0,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: '🛡️ RoadSOS Active',
        notificationBody: 'Monitoring for road emergencies',
        notificationColor: '#DC2626',
        killServiceOnDestroy: false,
      },
      activityType: Location.ActivityType.AutomotiveNavigation,
    });

    // Start sensor pipeline
    await SensorPipeline.start();

    useCrashStore.getState().startMonitoring();
    return true;
  } catch (err) {
    console.error('[startCrashMonitoring] Error:', err);
    return false;
  }
}

export async function stopCrashMonitoring(): Promise<void> {
  try {
    const isRunning = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
    if (isRunning) {
      await Location.stopLocationUpdatesAsync(LOCATION_TASK);
    }
  } catch (_) {}

  SensorPipeline.stop();
  useCrashStore.getState().stopMonitoring();
}

// SensorWindow type is defined in ./types — re-exported here for convenience
export type { SensorWindow } from './types';
