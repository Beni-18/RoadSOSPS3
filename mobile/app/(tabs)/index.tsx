import React, { useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView,
  Alert, Linking, AppState,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCrashStore, useSOSStore, useProfileStore, useServicesStore } from '../../src/store';
import { startCrashMonitoring, stopCrashMonitoring } from '../../src/services/SensorPipeline';
import { OfflineQueue } from '../../src/services/DispatchEngine';
import { C } from '../../src/theme';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

const SERVICE_ICONS: Record<string, IoniconsName> = {
  hospital: 'medkit', police: 'shield', ambulance: 'medkit',
  fire: 'flame', pharmacy: 'medical', other: 'location',
};

const DIAL_ITEMS = [
  { label: '108', sublabel: 'Ambulance', icon: 'medkit' as IoniconsName, num: '108' },
  { label: '100', sublabel: 'Police', icon: 'shield' as IoniconsName, num: '100' },
  { label: '101', sublabel: 'Fire', icon: 'flame' as IoniconsName, num: '101' },
  { label: '112', sublabel: 'Emergency', icon: 'alert-circle' as IoniconsName, num: '112' },
];

export default function HomeScreen() {
  const router = useRouter();
  const { isMonitoring, countdownActive, currentScore } = useCrashStore();
  const { offlineQueueCount } = useSOSStore();
  const { emergencyContacts, medicalProfile } = useProfileStore();
  const { cachedServices, isOnline } = useServicesStore();
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    if (countdownActive) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      router.push('/sos/countdown');
    }
  }, [countdownActive]);

  useEffect(() => {
    if (!isMonitoring) {
      startCrashMonitoring().then((started) => {
        if (!started) {
          Alert.alert(
            'Permissions Required',
            'RoadSOS needs location and sensor access to detect crashes.',
            [
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
              { text: 'Later' },
            ]
          );
        }
      });
    }
    OfflineQueue.getQueueCount().then(count => {
      useSOSStore.getState().setOfflineQueueCount(count);
    });
  }, []);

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
    useCrashStore.getState().onCrashDetected(0.95);
  }, [emergencyContacts]);

  const isSetupComplete = emergencyContacts.length > 0 && medicalProfile?.blood_group;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Offline Queue Banner */}
      {offlineQueueCount > 0 && (
        <Pressable style={styles.queueBanner} onPress={() => OfflineQueue.processQueue()}>
          <Ionicons name="time" size={16} color={C.text} />
          <Text style={styles.queueBannerText}>
            {offlineQueueCount} SOS pending sync — tap to retry
          </Text>
        </Pressable>
      )}

      {/* Setup Warning */}
      {!isSetupComplete && (
        <Pressable style={styles.warningCard} onPress={() => router.push('/profile')}>
          <Ionicons name="warning" size={16} color={C.red} style={{ marginRight: 8 }} />
          <Text style={styles.warningText}>
            Add contacts + blood group for full emergency response
          </Text>
          <Ionicons name="chevron-forward" size={20} color={C.red} />
        </Pressable>
      )}

      {/* Status Bar */}
      <View style={styles.statusRow}>
        <View style={styles.statusPill}>
          <View style={[styles.statusDot, isMonitoring && styles.statusDotActive]} />
          <Text style={styles.statusText}>{isMonitoring ? 'Monitoring' : 'Paused'}</Text>
        </View>
        <View style={styles.statusPill}>
          <View style={[styles.statusDot, isOnline && styles.statusDotActive]} />
          <Text style={styles.statusText}>{isOnline ? 'Online' : 'Offline'}</Text>
        </View>
        {isMonitoring && (
          <View style={styles.scorePill}>
            <Text style={styles.scoreText}>Impact {(currentScore * 100).toFixed(0)}%</Text>
            <View style={styles.scoreTrack}>
              <View style={[styles.scoreFill, {
                width: `${Math.min(currentScore * 100, 100)}%`,
                backgroundColor: currentScore > 0.6 ? C.red : currentScore > 0.3 ? '#F59E0B' : C.green,
              }]} />
            </View>
          </View>
        )}
      </View>

      {/* ── HERO SOS BUTTON ── */}
      <Pressable
        style={({ pressed }) => [styles.sosButton, pressed && styles.sosButtonPressed]}
        onPress={handleManualSOS}
        accessibilityLabel="Trigger emergency SOS"
        accessibilityRole="button"
      >
        <Ionicons name="alert-circle" size={52} color="#FFFFFF" />
        <Text style={styles.sosTitle}>EMERGENCY SOS</Text>
        <Text style={styles.sosSub}>Tap to trigger emergency dispatch</Text>
      </Pressable>

      {/* Quick Stats */}
      <View style={styles.statsRow}>
        <Pressable style={styles.statCell} onPress={() => router.push('/profile/contacts')}>
          <Text style={styles.statValue}>{emergencyContacts.length}</Text>
          <Text style={styles.statLabel}>Contacts</Text>
        </Pressable>
        <View style={styles.statDivider} />
        <View style={styles.statCell}>
          <Text style={styles.statValue}>{medicalProfile?.blood_group || '—'}</Text>
          <Text style={styles.statLabel}>Blood Group</Text>
        </View>
        <View style={styles.statDivider} />
        <Pressable
          style={styles.statCell}
          onPress={() => isMonitoring ? stopCrashMonitoring() : startCrashMonitoring()}
        >
          <Text style={[styles.statValue, { color: isMonitoring ? C.green : C.textSub }]}>
            {isMonitoring ? 'ON' : 'OFF'}
          </Text>
          <Text style={styles.statLabel}>Detector</Text>
        </Pressable>
      </View>

      {/* Nearby Services */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>NEARBY SERVICES</Text>
          <Pressable onPress={() => router.push('/services')} style={styles.sectionLinkRow}>
            <Text style={styles.sectionLink}>See all</Text>
            <Ionicons name="chevron-forward" size={14} color={C.red} />
          </Pressable>
        </View>

        {cachedServices.length === 0 ? (
          <Pressable style={styles.loadServicesCard} onPress={() => router.push('/services')}>
            <Text style={styles.loadServicesText}>Find nearby hospitals, police & more</Text>
            <Ionicons name="chevron-forward" size={16} color={C.textSub} />
          </Pressable>
        ) : (
          cachedServices.slice(0, 3).map(service => (
            <Pressable
              key={service.id}
              style={styles.serviceRow}
              onPress={() => service.phone && Linking.openURL(`tel:${service.phone}`)}
            >
              <Ionicons
                name={SERVICE_ICONS[service.type] || 'location'}
                size={22}
                color={C.red}
              />
              <View style={styles.serviceInfo}>
                <Text style={styles.serviceName} numberOfLines={1}>{service.name}</Text>
                <Text style={styles.serviceDist}>
                  {service.eta_minutes
                    ? `~${service.eta_minutes} min away`
                    : service.distance_km
                      ? `${service.distance_km.toFixed(1)} km`
                      : ''}
                </Text>
              </View>
              {service.phone && <Ionicons name="call" size={18} color={C.textSub} />}
            </Pressable>
          ))
        )}
      </View>

      {/* Emergency Quick Dial */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>EMERGENCY DIAL</Text>
        <View style={styles.dialRow}>
          {DIAL_ITEMS.map(e => (
            <Pressable
              key={e.num}
              style={styles.dialChip}
              onPress={() => Linking.openURL(`tel:${e.num}`)}
            >
              <Ionicons name={e.icon} size={18} color={C.red} />
              <Text style={styles.dialNumber}>{e.label}</Text>
              <Text style={styles.dialLabel}>{e.sublabel}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Dev Panel */}
      {__DEV__ && (
        <View style={styles.devCard}>
          <View style={styles.devTitleRow}>
            <Ionicons name="construct" size={14} color={C.textSub} />
            <Text style={styles.devTitle}>Simulate Crash</Text>
          </View>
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
  container: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 14, paddingBottom: 100 },

  queueBanner: {
    backgroundColor: C.redDim, borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: C.red, flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  queueBannerText: { color: C.text, fontWeight: '600', fontSize: 13, flex: 1 },

  warningCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.surface, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: 'rgba(229,57,53,0.3)',
  },
  warningText: { flex: 1, color: C.textSub, fontSize: 13 },

  // Status row
  statusRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  statusPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.surface, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1, borderColor: C.border,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.textDim },
  statusDotActive: { backgroundColor: C.green },
  statusText: { color: C.textSub, fontSize: 12, fontWeight: '600' },
  scorePill: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: C.surface, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1, borderColor: C.border,
  },
  scoreText: { color: C.textSub, fontSize: 12, fontWeight: '600' },
  scoreTrack: { flex: 1, height: 4, backgroundColor: C.surface2, borderRadius: 2, overflow: 'hidden' },
  scoreFill: { height: '100%', borderRadius: 2 },

  // SOS Button
  sosButton: {
    backgroundColor: C.sosBg,
    borderRadius: 24, paddingVertical: 36, paddingHorizontal: 24,
    alignItems: 'center', gap: 6,
    shadowColor: C.sosGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6, shadowRadius: 24, elevation: 16,
  },
  sosButtonPressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  sosTitle: { color: '#FFFFFF', fontWeight: '900', fontSize: 26, letterSpacing: 2 },
  sosSub: { color: 'rgba(255,255,255,0.7)', fontSize: 13 },

  // Stats
  statsRow: {
    flexDirection: 'row', backgroundColor: C.surface,
    borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden',
  },
  statCell: { flex: 1, alignItems: 'center', paddingVertical: 18, gap: 4 },
  statDivider: { width: 1, backgroundColor: C.border },
  statValue: { color: C.text, fontWeight: '800', fontSize: 20 },
  statLabel: { color: C.textDim, fontSize: 10, fontWeight: '600', letterSpacing: 0.5 },

  // Section
  section: { gap: 8 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: C.textDim, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  sectionLinkRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sectionLink: { color: C.red, fontSize: 12, fontWeight: '600' },

  loadServicesCard: {
    backgroundColor: C.surface, borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: C.border,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  loadServicesText: { color: C.textSub, fontSize: 14 },

  serviceRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: C.surface, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: C.border,
  },
  serviceInfo: { flex: 1 },
  serviceName: { color: C.text, fontWeight: '600', fontSize: 14 },
  serviceDist: { color: C.textDim, fontSize: 12, marginTop: 2 },

  // Dial
  dialRow: { flexDirection: 'row', gap: 8 },
  dialChip: {
    flex: 1, backgroundColor: C.surface, borderRadius: 12,
    paddingVertical: 12, alignItems: 'center', gap: 4,
    borderWidth: 1, borderColor: C.border,
  },
  dialNumber: { color: C.text, fontWeight: '800', fontSize: 15 },
  dialLabel: { color: C.textDim, fontSize: 10, fontWeight: '600' },

  // Dev
  devCard: {
    backgroundColor: C.surface, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: 'rgba(229,57,53,0.2)',
  },
  devTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  devTitle: { color: C.textSub, fontWeight: '700', fontSize: 12 },
  devButtons: { flexDirection: 'row', gap: 8 },
  devButton: {
    flex: 1, backgroundColor: C.redDim, borderRadius: 8,
    padding: 8, alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(229,57,53,0.3)',
  },
  devButtonText: { color: C.text, fontSize: 12, fontWeight: '600' },
});
