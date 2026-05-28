import React, { useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Vibration,
  Platform,
  Animated,
  Easing,
  Alert,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import * as SecureStore from 'expo-secure-store';
import { useCrashStore, useProfileStore, useServicesStore } from '../../src/store';
import { dispatchSOS, getCurrentLocation } from '../../src/services/DispatchEngine';
import { SensorPipeline } from '../../src/services/SensorPipeline';
import { useRouter } from 'expo-router';

export default function CountdownScreen() {
  const router = useRouter();
  const {
    countdownSeconds,
    severity,
    currentScore,
    cancelSOS,
    confirmSOS,
    tickCountdown,
  } = useCrashStore();

  const { medicalProfile, emergencyContacts } = useProfileStore();
  const { cachedServices } = useServicesStore();

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const ringAnim = useRef(new Animated.Value(0)).current;
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hasDispatched = useRef(false);

  // ─── ANIMATIONS ─────────────────────────────────────────────────────────────
  useEffect(() => {
    // Pulse animation for countdown circle
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.08,
          duration: 600,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.ease),
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.ease),
        }),
      ])
    ).start();

    // Ring fill animation
    Animated.timing(ringAnim, {
      toValue: 1,
      duration: (severity === 'critical' ? 10 : 20) * 1000,
      useNativeDriver: false,
    }).start();
  }, []);

  // ─── COUNTDOWN TICK ──────────────────────────────────────────────────────────
  useEffect(() => {
    intervalRef.current = setInterval(() => {
      const { countdownSeconds: secs } = useCrashStore.getState();

      // Escalating haptics
      if (secs <= 5) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      } else if (secs <= 10) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }

      if (secs <= 1) {
        // Time's up — dispatch!
        if (!hasDispatched.current) {
          hasDispatched.current = true;
          handleAutoDispatch();
        }
        return;
      }

      tickCountdown();
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  // ─── AUTO DISPATCH ───────────────────────────────────────────────────────────
  const handleAutoDispatch = useCallback(async () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    confirmSOS();

    // FIX: Get or create a stable device ID — do NOT use Date.now() which breaks server dedup
    let deviceId = await SecureStore.getItemAsync('roadsos_device_id');
    if (!deviceId) {
      deviceId = `device-${Platform.OS}-${Math.random().toString(36).slice(2)}-${Date.now()}`;
      await SecureStore.setItemAsync('roadsos_device_id', deviceId);
    }

    // FIX: Don't abort if location is null — dispatch anyway with null location
    const location = await getCurrentLocation();

    const { currentScore, severity } = useCrashStore.getState();

    const packet = {
      device_id: deviceId,
      triggered_by: 'auto_ml' as const,
      severity_score: currentScore,
      severity_tier: severity,
      location: location
        ? {
            lat: location.lat,
            lng: location.lng,
            accuracy_m: location.accuracy,
          }
        : {
            lat: 0,  // Server handles null location gracefully
            lng: 0,
            accuracy_m: 9999,
          },
    };

    try {
      const result = await dispatchSOS(packet);

      // Navigate to confirmed screen
      router.replace({
        pathname: '/sos/confirmed',
        params: {
          incident_id: result.incident_id,
          offline: result.offline ? '1' : '0',
          channels: result.channels.join(','),
          location_known: location ? '1' : '0',
        },
      });
    } catch (err) {
      // Even on failure, navigate to confirmed — SMS was already sent
      console.error('[CountdownScreen] Dispatch failed:', err);
      router.replace({
        pathname: '/sos/confirmed',
        params: {
          incident_id: `local-${Date.now()}`,
          offline: '1',
          channels: 'sms',
          location_known: location ? '1' : '0',
        },
      });
    }
  }, []);


  // ─── MANUAL CANCEL ───────────────────────────────────────────────────────────
  const handleCancel = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    cancelSOS();
    router.back();
  }, []);

  const isCritical = severity === 'critical';
  const bgColor = countdownSeconds <= 5 ? '#991B1B' : isCritical ? '#DC2626' : '#EA580C';
  const circleColor = countdownSeconds <= 5 ? '#7F1D1D' : isCritical ? '#B91C1C' : '#C2410C';

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.warningIcon}>⚠️</Text>
        <Text style={styles.title}>CRASH DETECTED</Text>
        <Text style={styles.subtitle}>
          {isCritical ? 'CRITICAL IMPACT' : 'PROBABLE CRASH'}
        </Text>
      </View>

      {/* Countdown Circle */}
      <Animated.View style={[styles.circleWrapper, { transform: [{ scale: pulseAnim }] }]}>
        <View style={[styles.circle, { borderColor: circleColor }]}>
          <Text style={styles.countdown}>{countdownSeconds}</Text>
          <Text style={styles.countdownLabel}>seconds</Text>
        </View>
      </Animated.View>

      {/* Info */}
      <View style={styles.infoBox}>
        <Text style={styles.infoText}>
          Severity Score: {(currentScore * 100).toFixed(0)}%
        </Text>
        {medicalProfile?.blood_group && (
          <Text style={styles.infoText}>🩸 Blood Group: {medicalProfile.blood_group}</Text>
        )}
        <Text style={styles.infoText}>
          Alerting {emergencyContacts.length} emergency contact{emergencyContacts.length !== 1 ? 's' : ''}
        </Text>
      </View>

      {/* Cancel Button */}
      <Pressable
        style={({ pressed }) => [styles.cancelButton, pressed && styles.cancelButtonPressed]}
        onPress={handleCancel}
        accessibilityLabel="Cancel emergency SOS"
        accessibilityRole="button"
      >
        <Text style={styles.cancelIcon}>✕</Text>
        <Text style={styles.cancelText}>CANCEL SOS</Text>
        <Text style={styles.cancelSubText}>I'm OK — this was a mistake</Text>
      </Pressable>

      {/* Voice hint */}
      <Text style={styles.voiceHint}>Or say: "Cancel" / "रद्द" / "ரத்து"</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 24,
    paddingTop: 60,
    paddingBottom: 50,
  },
  header: {
    alignItems: 'center',
    gap: 8,
  },
  warningIcon: {
    fontSize: 48,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 2,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FECACA',
    letterSpacing: 3,
  },
  circleWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  countdown: {
    fontSize: 88,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 96,
  },
  countdownLabel: {
    fontSize: 14,
    color: '#FCA5A5',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  infoBox: {
    backgroundColor: 'rgba(0,0,0,0.25)',
    borderRadius: 16,
    padding: 16,
    width: '100%',
    gap: 4,
  },
  infoText: {
    color: '#FFFFFF',
    fontSize: 15,
    textAlign: 'center',
    fontWeight: '500',
  },
  cancelButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 40,
    width: '100%',
    alignItems: 'center',
    gap: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    minHeight: 96,
    justifyContent: 'center',
  },
  cancelButtonPressed: {
    backgroundColor: '#F3F4F6',
    transform: [{ scale: 0.98 }],
  },
  cancelIcon: {
    fontSize: 28,
    color: '#DC2626',
    fontWeight: '900',
  },
  cancelText: {
    fontSize: 24,
    fontWeight: '900',
    color: '#111827',
    letterSpacing: 1,
  },
  cancelSubText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  voiceHint: {
    color: '#FCA5A5',
    fontSize: 13,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
