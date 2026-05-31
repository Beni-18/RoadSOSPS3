import React, { useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, Pressable, Platform, Animated, Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as SecureStore from 'expo-secure-store';
import { useCrashStore, useProfileStore } from '../../src/store';
import { dispatchSOS, getCurrentLocation } from '../../src/services/DispatchEngine';
import { useRouter } from 'expo-router';
import { C } from '../../src/theme';

export default function CountdownScreen() {
  const router = useRouter();
  const { countdownSeconds, severity, currentScore, cancelSOS, confirmSOS, tickCountdown } = useCrashStore();
  const { medicalProfile, emergencyContacts } = useProfileStore();

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hasDispatched = useRef(false);

  // ─── PULSE ANIMATION ────────────────────────────────────────────────────────
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.06, duration: 700, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
      ])
    ).start();
  }, []);

  // ─── COUNTDOWN TICK ──────────────────────────────────────────────────────────
  useEffect(() => {
    intervalRef.current = setInterval(() => {
      const { countdownSeconds: secs } = useCrashStore.getState();
      if (secs <= 5) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      else if (secs <= 10) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (secs <= 1) {
        if (!hasDispatched.current) { hasDispatched.current = true; handleAutoDispatch(); }
        return;
      }
      tickCountdown();
    }, 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, []);

  // ─── AUTO DISPATCH ───────────────────────────────────────────────────────────
  const handleAutoDispatch = useCallback(async () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    confirmSOS();

    let deviceId = await SecureStore.getItemAsync('roadsos_device_id');
    if (!deviceId) {
      deviceId = `device-${Platform.OS}-${Math.random().toString(36).slice(2)}-${Date.now()}`;
      await SecureStore.setItemAsync('roadsos_device_id', deviceId);
    }

    const location = await getCurrentLocation();
    const { currentScore, severity } = useCrashStore.getState();

    const packet = {
      device_id: deviceId,
      triggered_by: 'auto_ml' as const,
      severity_score: currentScore,
      severity_tier: severity,
      location: location
        ? { lat: location.lat, lng: location.lng, accuracy_m: location.accuracy }
        : { lat: 0, lng: 0, accuracy_m: 9999 },
    };

    try {
      const result = await dispatchSOS(packet);
      router.replace({
        pathname: '/sos/confirmed',
        params: {
          incident_id: result.incident_id,
          offline: result.offline ? '1' : '0',
          channels: result.channels.join(','),
          location_known: location ? '1' : '0',
        },
      });
    } catch {
      router.replace({
        pathname: '/sos/confirmed',
        params: { incident_id: `local-${Date.now()}`, offline: '1', channels: 'sms', location_known: location ? '1' : '0' },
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
  const isUrgent = countdownSeconds <= 5;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="warning" size={48} color="#FFFFFF" />
        <Text style={styles.title}>CRASH DETECTED</Text>
        <Text style={styles.subtitle}>
          {isCritical ? 'CRITICAL IMPACT' : 'PROBABLE CRASH'}
        </Text>
      </View>

      {/* Countdown Circle */}
      <Animated.View style={[styles.circleWrapper, { transform: [{ scale: pulseAnim }] }]}>
        <View style={[styles.circle, isUrgent && styles.circleUrgent]}>
          <Text style={styles.countdown}>{countdownSeconds}</Text>
          <Text style={styles.countdownLabel}>SECONDS</Text>
        </View>
      </Animated.View>

      {/* Info */}
      <View style={styles.infoBox}>
        <Text style={styles.infoText}>Severity: {(currentScore * 100).toFixed(0)}%</Text>
        {medicalProfile?.blood_group && (
          <View style={styles.infoRow}>
            <Ionicons name="water" size={14} color="rgba(255,255,255,0.7)" />
            <Text style={styles.infoText}>Blood Group: {medicalProfile.blood_group}</Text>
          </View>
        )}
        <View style={styles.infoRow}>
          <Ionicons name="people" size={14} color="rgba(255,255,255,0.7)" />
          <Text style={styles.infoText}>
            Alerting {emergencyContacts.length} emergency contact{emergencyContacts.length !== 1 ? 's' : ''}
          </Text>
        </View>
      </View>

      {/* Cancel Button */}
      <Pressable
        style={({ pressed }) => [styles.cancelButton, pressed && styles.cancelButtonPressed]}
        onPress={handleCancel}
        accessibilityLabel="Cancel emergency SOS"
        accessibilityRole="button"
      >
        <Ionicons name="close-circle" size={32} color={C.sosBg} />
        <Text style={styles.cancelText}>CANCEL SOS</Text>
        <Text style={styles.cancelSubText}>I'm OK — this was a mistake</Text>
      </Pressable>

      <Text style={styles.voiceHint}>Or say: "Cancel" / "रद्द" / "ரத்து"</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: C.sosBg,
    alignItems: 'center', justifyContent: 'space-between',
    padding: 24, paddingTop: 60, paddingBottom: 50,
  },
  header: { alignItems: 'center', gap: 8 },
  title: { fontSize: 32, fontWeight: '900', color: '#FFFFFF', letterSpacing: 2, textAlign: 'center' },
  subtitle: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.7)', letterSpacing: 3 },

  circleWrapper: { alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: 200, height: 200, borderRadius: 100,
    borderWidth: 4, borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  circleUrgent: { borderColor: '#FFFFFF', borderWidth: 6 },
  countdown: { fontSize: 88, fontWeight: '900', color: '#FFFFFF', lineHeight: 96 },
  countdownLabel: { fontSize: 11, color: 'rgba(255,255,255,0.6)', letterSpacing: 3 },

  infoBox: {
    backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 16,
    padding: 16, width: '100%', gap: 8,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
  infoText: { color: '#FFFFFF', fontSize: 15, textAlign: 'center', fontWeight: '500' },

  cancelButton: {
    backgroundColor: '#FFFFFF', borderRadius: 20,
    paddingVertical: 20, paddingHorizontal: 40,
    width: '100%', alignItems: 'center', gap: 4,
    minHeight: 96, justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 8,
  },
  cancelButtonPressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  cancelText: { fontSize: 24, fontWeight: '900', color: C.bg, letterSpacing: 1 },
  cancelSubText: { fontSize: 13, color: C.textSub, fontWeight: '500' },

  voiceHint: { color: 'rgba(255,255,255,0.5)', fontSize: 13, textAlign: 'center', fontStyle: 'italic' },
});
