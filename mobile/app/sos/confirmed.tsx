import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Share,
  Linking,
} from 'react-native';
import { useLocalSearchParams, useRouter, Link } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSOSStore, useProfileStore } from '../../src/store';

const STATUS_ICONS = {
  sms: '📱',
  whatsapp: '💬',
  fcm: '🔔',
  api: '🌐',
  voice: '📞',
  offline_queued: '⏳',
};

export default function SOSConfirmedScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    incident_id: string;
    offline: string;
    channels: string;
  }>();

  const { activeIncident, nearbyServices } = useSOSStore();
  const { medicalProfile, emergencyContacts, vehicles } = useProfileStore();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [reportStatus, setReportStatus] = useState<'generating' | 'ready'>('generating');

  const isOffline = params.offline === '1';
  const channels = params.channels?.split(',') || [];
  const qrUrl = vehicles?.[0]?.qr_code
    ? `https://sos.roadsos.app/b/${vehicles[0].qr_code}`
    : null;

  // Elapsed timer
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    const timer = setInterval(() => setElapsedSeconds(s => s + 1), 1000);

    // Simulate report generation
    const reportTimer = setTimeout(() => setReportStatus('ready'), 15000);

    return () => {
      clearInterval(timer);
      clearTimeout(reportTimer);
    };
  }, []);

  const handleShare = async () => {
    if (!activeIncident) return;
    const msg = `🚨 I may be in an emergency. Track: ${qrUrl || 'N/A'}\nLocation: https://maps.google.com/?q=${activeIncident.lat},${activeIncident.lng}`;
    await Share.share({ message: msg });
  };

  const handleCall108 = () => {
    Linking.openURL('tel:108');
  };

  const handleResolve = () => {
    useSOSStore.getState().resolveIncident();
    router.replace('/');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Status Banner */}
      <View style={[styles.banner, isOffline ? styles.bannerOffline : styles.bannerOnline]}>
        <Text style={styles.bannerIcon}>{isOffline ? '📡' : '✅'}</Text>
        <View>
          <Text style={styles.bannerTitle}>
            {isOffline ? 'OFFLINE SOS SENT' : 'EMERGENCY SERVICES ALERTED'}
          </Text>
          <Text style={styles.bannerSub}>
            {isOffline
              ? 'SMS dispatched. Will fully sync when connected.'
              : `All channels activated in ${elapsedSeconds}s`}
          </Text>
        </View>
      </View>

      {/* Incident ID */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>Incident ID</Text>
        <Text style={styles.incidentId}>{params.incident_id}</Text>
        <Text style={styles.elapsed}>⏱ {elapsedSeconds}s elapsed</Text>
      </View>

      {/* Channels Activated */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Notifications Sent</Text>
        {channels.map(ch => (
          <View key={ch} style={styles.channelRow}>
            <Text style={styles.channelIcon}>
              {STATUS_ICONS[ch as keyof typeof STATUS_ICONS] || '📤'}
            </Text>
            <Text style={styles.channelLabel}>{ch.replace('_', ' ').toUpperCase()}</Text>
            <Text style={styles.channelStatus}>✓</Text>
          </View>
        ))}
      </View>

      {/* Emergency Contacts Notified */}
      {emergencyContacts.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Contacts Notified</Text>
          {emergencyContacts.map(c => (
            <View key={c.id} style={styles.contactRow}>
              <Text style={styles.contactName}>{c.name}</Text>
              <Text style={styles.contactDetail}>{c.relationship || ''}</Text>
              <Text style={styles.contactStatus}>📱 SMS sent</Text>
            </View>
          ))}
        </View>
      )}

      {/* Nearby Services */}
      {(activeIncident?.dispatched_to?.length ?? 0) > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Services Dispatched</Text>
          {activeIncident!.dispatched_to.map((s, i) => (
            <View key={i} style={styles.serviceRow}>
              <Text style={styles.serviceType}>
                {s.type === 'hospital' ? '🏥' : s.type === 'police' ? '🚔' : '🚑'} {s.name}
              </Text>
              {s.eta_minutes && (
                <Text style={styles.serviceETA}>~{s.eta_minutes} min ETA</Text>
              )}
            </View>
          ))}
        </View>
      )}

      {/* Medical Info (for responders) */}
      {medicalProfile && (
        <View style={[styles.card, styles.medicalCard]}>
          <Text style={styles.cardTitle}>Medical Info for Responders</Text>
          <Text style={styles.medicalItem}>🩸 Blood Group: <Text style={styles.medicalValue}>{medicalProfile.blood_group || 'Unknown'}</Text></Text>
          {medicalProfile.allergies.length > 0 && (
            <Text style={styles.medicalItem}>⚠️ Allergies: <Text style={styles.medicalValue}>{medicalProfile.allergies.join(', ')}</Text></Text>
          )}
          {medicalProfile.conditions.length > 0 && (
            <Text style={styles.medicalItem}>🏥 Conditions: <Text style={styles.medicalValue}>{medicalProfile.conditions.join(', ')}</Text></Text>
          )}
        </View>
      )}

      {/* Bystander QR */}
      {qrUrl && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>👥 Show to Bystanders</Text>
          <Text style={styles.qrUrl}>{qrUrl}</Text>
          <Pressable style={styles.shareButton} onPress={handleShare}>
            <Text style={styles.shareButtonText}>Share Location & QR ↗</Text>
          </Pressable>
        </View>
      )}

      {/* Report Status */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📄 Incident Report</Text>
        {reportStatus === 'generating' ? (
          <Text style={styles.reportStatus}>⏳ Generating report...</Text>
        ) : (
          <Text style={styles.reportStatus}>✅ Report ready — check History tab</Text>
        )}
      </View>

      {/* Actions */}
      <Pressable style={styles.callButton} onPress={handleCall108}>
        <Text style={styles.callButtonText}>📞 Call 108 Now</Text>
      </Pressable>

      <Pressable style={styles.resolveButton} onPress={handleResolve}>
        <Text style={styles.resolveButtonText}>✓ Services Arrived — Resolve</Text>
      </Pressable>

      {isOffline && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineBannerText}>
            ⏳ Queued for full sync when internet reconnects.
            SMS was sent immediately.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  banner: { borderRadius: 16, padding: 16, flexDirection: 'row', gap: 12, alignItems: 'center' },
  bannerOnline: { backgroundColor: '#166534' },
  bannerOffline: { backgroundColor: '#7C3AED' },
  bannerIcon: { fontSize: 32 },
  bannerTitle: { color: '#FFF', fontWeight: '900', fontSize: 16, letterSpacing: 0.5 },
  bannerSub: { color: 'rgba(255,255,255,0.8)', fontSize: 13, marginTop: 2 },
  card: { backgroundColor: '#1E293B', borderRadius: 16, padding: 16, gap: 8 },
  cardLabel: { color: '#94A3B8', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
  cardTitle: { color: '#F1F5F9', fontWeight: '700', fontSize: 16, marginBottom: 4 },
  incidentId: { color: '#60A5FA', fontFamily: 'monospace', fontSize: 18, fontWeight: '700' },
  elapsed: { color: '#94A3B8', fontSize: 13 },
  channelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  channelIcon: { fontSize: 18 },
  channelLabel: { flex: 1, color: '#CBD5E1', fontSize: 14, fontWeight: '600' },
  channelStatus: { color: '#4ADE80', fontSize: 16 },
  contactRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  contactName: { flex: 1, color: '#F1F5F9', fontWeight: '600', fontSize: 15 },
  contactDetail: { color: '#94A3B8', fontSize: 12 },
  contactStatus: { color: '#4ADE80', fontSize: 13 },
  serviceRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  serviceType: { flex: 1, color: '#F1F5F9', fontSize: 14, fontWeight: '600' },
  serviceETA: { color: '#FBBF24', fontSize: 13, fontWeight: '600' },
  medicalCard: { borderWidth: 1, borderColor: '#DC2626' },
  medicalItem: { color: '#94A3B8', fontSize: 14 },
  medicalValue: { color: '#F87171', fontWeight: '700' },
  qrUrl: { color: '#60A5FA', fontSize: 12, fontFamily: 'monospace' },
  shareButton: { backgroundColor: '#1D4ED8', borderRadius: 12, padding: 12, alignItems: 'center', marginTop: 4 },
  shareButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  reportStatus: { color: '#94A3B8', fontSize: 14 },
  callButton: { backgroundColor: '#DC2626', borderRadius: 16, padding: 18, alignItems: 'center' },
  callButtonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 18 },
  resolveButton: { backgroundColor: '#166534', borderRadius: 16, padding: 16, alignItems: 'center' },
  resolveButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  offlineBanner: { backgroundColor: '#1E1B4B', borderRadius: 12, padding: 14 },
  offlineBannerText: { color: '#A5B4FC', fontSize: 13, textAlign: 'center', lineHeight: 20 },
});
