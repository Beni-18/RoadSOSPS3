import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Alert,
  Linking,
  AppState,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCrashStore, useSOSStore, useProfileStore, useServicesStore } from '../../src/store';
import { startCrashMonitoring, stopCrashMonitoring } from '../../src/services/SensorPipeline';
import { OfflineQueue } from '../../src/services/DispatchEngine';
import { api } from '../../src/services/api';

export default function HomeScreen() {
  const router = useRouter();
  const { isMonitoring, countdownActive, severity, currentScore } = useCrashStore();
  const { activeIncident, offlineQueueCount } = useSOSStore();
  const { user, emergencyContacts, medicalProfile } = useProfileStore();
  // HIGH-12: isOnline is in useServicesStore, NOT useSOSStore
  const { cachedServices, isOnline } = useServicesStore();

  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbyServices, setNearbyServices] = useState<any[]>([]);
  const appState = useRef(AppState.currentState);

  // Navigate to countdown when crash detected
  useEffect(() => {
    if (countdownActive) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      router.push('/sos/countdown');
    }
  }, [countdownActive]);

  // Navigate to confirmed if active incident exists
  useEffect(() => {
    if (activeIncident && activeIncident.status === 'active') {
      // Already showing confirmed screen via router
    }
  }, [activeIncident]);

  // Start monitoring on mount
  useEffect(() => {
    if (!isMonitoring) {
      startCrashMonitoring().then((started) => {
        if (!started) {
          Alert.alert(
            'Permissions Required',
            'RoadSOS needs location and sensor access to detect crashes. Please enable in Settings.',
            [
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
              { text: 'Later' },
            ]
          );
        }
      });
    }

    // Check offline queue on mount
    OfflineQueue.getQueueCount().then(count => {
      useSOSStore.getState().setOfflineQueueCount(count);
    });

    return () => {
      // Keep monitoring in background — don't stop on unmount
    };
  }, []);

  // Sync offline queue when app comes to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && appState.current !== 'active') {
        OfflineQueue.processQueue();
      }
      appState.current = state;
    });
    return () => sub.remove();
  }, []);

  const handleManualSOS = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

    if (emergencyContacts.length === 0) {
      Alert.alert(
        'No Emergency Contacts',
        'Add at least one emergency contact before triggering SOS.',
        [
          { text: 'Add Contact', onPress: () => router.push('/profile/contacts') },
          { text: 'Cancel' },
        ]
      );
      return;
    }

    // Trigger with manual SOS at maximum severity
    useCrashStore.getState().onCrashDetected(0.95);
  }, [emergencyContacts]);

  const isSetupComplete = emergencyContacts.length > 0 && medicalProfile?.blood_group;
  const onlineIndicator = isOnline ? '🟢' : '🔴';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Offline Queue Banner */}
      {offlineQueueCount > 0 && (
        <Pressable
          style={styles.queueBanner}
          onPress={() => OfflineQueue.processQueue()}
        >
          <Text style={styles.queueBannerText}>
            ⏳ {offlineQueueCount} SOS pending sync — tap to retry
          </Text>
        </Pressable>
      )}

      {/* Setup Warning */}
      {!isSetupComplete && (
        <Pressable
          style={styles.warningCard}
          onPress={() => router.push('/profile')}
        >
          <Text style={styles.warningIcon}>⚠️</Text>
          <View style={styles.warningContent}>
            <Text style={styles.warningTitle}>Complete Setup</Text>
            <Text style={styles.warningText}>
              Add contacts + blood group for full emergency response
            </Text>
          </View>
          <Text style={styles.warningArrow}>›</Text>
        </Pressable>
      )}

      {/* Monitoring Status Card */}
      <View style={[styles.statusCard, isMonitoring ? styles.statusCardActive : styles.statusCardInactive]}>
        <View style={styles.statusHeader}>
          <Text style={styles.statusIcon}>{isMonitoring ? '🛡️' : '⏸️'}</Text>
          <View>
            <Text style={styles.statusTitle}>
              {isMonitoring ? 'Monitoring Active' : 'Monitoring Paused'}
            </Text>
            <Text style={styles.statusSub}>
              {isMonitoring
                ? 'Crash detection running • 50Hz sensors'
                : 'Tap to enable crash detection'}
            </Text>
          </View>
          <View style={[styles.statusDot, isMonitoring && styles.statusDotActive]} />
        </View>

        {/* Score bar */}
        {isMonitoring && (
          <View style={styles.scoreBar}>
            <Text style={styles.scoreLabel}>Impact Score</Text>
            <View style={styles.scoreTrack}>
              <View style={[styles.scoreFill, {
                width: `${Math.min(currentScore * 100, 100)}%`,
                backgroundColor: currentScore > 0.6 ? '#EF4444' : currentScore > 0.3 ? '#F59E0B' : '#22C55E',
              }]} />
            </View>
            <Text style={styles.scoreValue}>{(currentScore * 100).toFixed(0)}%</Text>
          </View>
        )}

        <Pressable
          style={[styles.toggleButton, isMonitoring && styles.toggleButtonActive]}
          onPress={() => isMonitoring ? stopCrashMonitoring() : startCrashMonitoring()}
        >
          <Text style={styles.toggleButtonText}>
            {isMonitoring ? 'Pause Monitoring' : 'Start Monitoring'}
          </Text>
        </Pressable>
      </View>

      {/* MANUAL SOS BUTTON — the hero element */}
      <Pressable
        style={({ pressed }) => [styles.sosButton, pressed && styles.sosButtonPressed]}
        onPress={handleManualSOS}
        onLongPress={handleManualSOS}
        accessibilityLabel="Trigger emergency SOS"
        accessibilityRole="button"
      >
        <Text style={styles.sosIcon}>🆘</Text>
        <Text style={styles.sosTitle}>EMERGENCY SOS</Text>
        <Text style={styles.sosSub}>Tap to trigger emergency dispatch</Text>
      </Pressable>

      {/* Quick Info Row */}
      <View style={styles.infoRow}>
        <View style={styles.infoCell}>
          <Text style={styles.infoCellValue}>
            {emergencyContacts.length}
          </Text>
          <Text style={styles.infoCellLabel}>Contacts</Text>
        </View>
        <View style={styles.infoCell}>
          <Text style={styles.infoCellValue}>
            {medicalProfile?.blood_group || '—'}
          </Text>
          <Text style={styles.infoCellLabel}>Blood Group</Text>
        </View>
        <View style={styles.infoCell}>
          <Text style={styles.infoCellValue}>
            {onlineIndicator}
          </Text>
          <Text style={styles.infoCellLabel}>
            {isOnline ? 'Online' : 'Offline'}
          </Text>
        </View>
      </View>

      {/* Nearby Services */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Nearby Emergency Services</Text>
        {cachedServices.slice(0, 3).map(service => (
          <Pressable
            key={service.id}
            style={styles.serviceCard}
            onPress={() => service.phone && Linking.openURL(`tel:${service.phone}`)}
          >
            <Text style={styles.serviceIcon}>
              {service.type === 'hospital' ? '🏥' :
               service.type === 'police' ? '🚔' : '🚑'}
            </Text>
            <View style={styles.serviceInfo}>
              <Text style={styles.serviceName}>{service.name}</Text>
              <Text style={styles.serviceDistance}>
                {service.eta_minutes
                  ? `~${service.eta_minutes} min`
                  : service.distance_km
                    ? `${service.distance_km.toFixed(1)} km`
                    : 'Distance unknown'}
              </Text>
            </View>
            {service.phone && (
              <Text style={styles.servicePhone}>📞</Text>
            )}
          </Pressable>
        ))}
        {cachedServices.length === 0 && (
          <Pressable
            style={styles.fetchServicesButton}
            onPress={() => router.push('/services')}
          >
            <Text style={styles.fetchServicesText}>Load Nearby Services →</Text>
          </Pressable>
        )}
        <Pressable onPress={() => router.push('/services')} style={styles.viewAllLink}>
          <Text style={styles.viewAllLinkText}>View All Services on Map →</Text>
        </Pressable>
      </View>

      {/* Demo Score Simulator (dev tool) */}
      {__DEV__ && (
        <View style={styles.devCard}>
          <Text style={styles.devTitle}>🔧 Dev: Simulate Crash</Text>
          <View style={styles.devButtons}>
            {[0.4, 0.7, 0.9].map(score => (
              <Pressable
                key={score}
                style={styles.devButton}
                onPress={() => useCrashStore.getState().onCrashDetected(score)}
              >
                <Text style={styles.devButtonText}>Score: {score}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 16, gap: 12, paddingBottom: 100 },
  queueBanner: {
    backgroundColor: '#7C3AED', borderRadius: 12, padding: 12, alignItems: 'center',
  },
  queueBannerText: { color: '#E9D5FF', fontWeight: '600', fontSize: 13 },
  warningCard: {
    backgroundColor: '#1C1917', borderRadius: 16, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: '#F59E0B',
  },
  warningIcon: { fontSize: 24 },
  warningContent: { flex: 1 },
  warningTitle: { color: '#FCD34D', fontWeight: '700', fontSize: 14 },
  warningText: { color: '#92400E', fontSize: 12, marginTop: 2 },
  warningArrow: { color: '#F59E0B', fontSize: 20, fontWeight: '700' },
  statusCard: { borderRadius: 20, padding: 20, gap: 12 },
  statusCardActive: { backgroundColor: '#0F2A1F' },
  statusCardInactive: { backgroundColor: '#1E1E1E' },
  statusHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statusIcon: { fontSize: 32 },
  statusTitle: { color: '#F1F5F9', fontWeight: '700', fontSize: 16 },
  statusSub: { color: '#64748B', fontSize: 12, marginTop: 2 },
  statusDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#374151', marginLeft: 'auto' },
  statusDotActive: { backgroundColor: '#22C55E' },
  scoreBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  scoreLabel: { color: '#64748B', fontSize: 12, width: 80 },
  scoreTrack: { flex: 1, height: 6, backgroundColor: '#1E293B', borderRadius: 3, overflow: 'hidden' },
  scoreFill: { height: '100%', borderRadius: 3 },
  scoreValue: { color: '#94A3B8', fontSize: 12, width: 30 },
  toggleButton: { backgroundColor: '#1E293B', borderRadius: 12, padding: 12, alignItems: 'center' },
  toggleButtonActive: { backgroundColor: '#164E2A' },
  toggleButtonText: { color: '#94A3B8', fontWeight: '600', fontSize: 14 },
  sosButton: {
    backgroundColor: '#DC2626', borderRadius: 24, padding: 28,
    alignItems: 'center', gap: 4,
    shadowColor: '#DC2626', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5, shadowRadius: 16, elevation: 12,
  },
  sosButtonPressed: { backgroundColor: '#991B1B', transform: [{ scale: 0.97 }] },
  sosIcon: { fontSize: 40 },
  sosTitle: { color: '#FFFFFF', fontWeight: '900', fontSize: 24, letterSpacing: 1 },
  sosSub: { color: '#FCA5A5', fontSize: 13 },
  infoRow: { flexDirection: 'row', gap: 12 },
  infoCell: {
    flex: 1, backgroundColor: '#1E293B', borderRadius: 16, padding: 16,
    alignItems: 'center', gap: 4,
  },
  infoCellValue: { color: '#F1F5F9', fontWeight: '800', fontSize: 22 },
  infoCellLabel: { color: '#64748B', fontSize: 11, letterSpacing: 0.5 },
  section: { gap: 8 },
  sectionTitle: { color: '#94A3B8', fontSize: 13, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },
  serviceCard: {
    backgroundColor: '#1E293B', borderRadius: 14, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  serviceIcon: { fontSize: 24 },
  serviceInfo: { flex: 1 },
  serviceName: { color: '#F1F5F9', fontWeight: '600', fontSize: 15 },
  serviceDistance: { color: '#4ADE80', fontSize: 13, marginTop: 2 },
  servicePhone: { fontSize: 20 },
  fetchServicesButton: { backgroundColor: '#1D4ED8', borderRadius: 12, padding: 14, alignItems: 'center' },
  fetchServicesText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  viewAllLink: { alignItems: 'center', padding: 8 },
  viewAllLinkText: { color: '#60A5FA', fontSize: 13 },
  devCard: { backgroundColor: '#1A0A00', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#92400E' },
  devTitle: { color: '#F59E0B', fontWeight: '700', fontSize: 13, marginBottom: 8 },
  devButtons: { flexDirection: 'row', gap: 8 },
  devButton: { flex: 1, backgroundColor: '#78350F', borderRadius: 8, padding: 8, alignItems: 'center' },
  devButtonText: { color: '#FDE68A', fontSize: 12, fontWeight: '600' },
});
