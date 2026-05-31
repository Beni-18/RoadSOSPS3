import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Share, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSOSStore, useProfileStore } from '../../src/store';
import { C } from '../../src/theme';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

const CHANNEL_ICONS: Record<string, IoniconsName> = {
  sms: 'phone-portrait',
  whatsapp: 'logo-whatsapp',
  fcm: 'notifications',
  api: 'globe',
  voice: 'call',
  offline_queued: 'time',
};

const SERVICE_TYPE_ICONS: Record<string, IoniconsName> = {
  hospital: 'medkit', police: 'shield', ambulance: 'medkit', fire: 'flame', other: 'location',
};

export default function SOSConfirmedScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ incident_id: string; offline: string; channels: string }>();

  const { activeIncident } = useSOSStore();
  const { medicalProfile, emergencyContacts, vehicles } = useProfileStore();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [reportStatus, setReportStatus] = useState<'generating' | 'ready'>('generating');

  const isOffline = params.offline === '1';
  const channels = params.channels?.split(',') || [];
  const qrUrl = vehicles?.[0]?.qr_code
    ? `https://sos.roadsos.app/b/${vehicles[0].qr_code}`
    : null;

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    const timer = setInterval(() => setElapsedSeconds(s => s + 1), 1000);
    const reportTimer = setTimeout(() => setReportStatus('ready'), 15000);
    return () => { clearInterval(timer); clearTimeout(reportTimer); };
  }, []);

  const handleShare = async () => {
    if (!activeIncident) return;
    const msg = `I may be in an emergency. Track: ${qrUrl || 'N/A'}\nLocation: https://maps.google.com/?q=${activeIncident.lat},${activeIncident.lng}`;
    await Share.share({ message: msg });
  };

  const handleResolve = () => {
    useSOSStore.getState().resolveIncident();
    router.replace('/');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Status Banner */}
      <View style={[styles.banner, isOffline ? styles.bannerOffline : styles.bannerOnline]}>
        <Ionicons
          name={isOffline ? 'cloud-offline' : 'checkmark-circle'}
          size={32}
          color={isOffline ? C.red : C.green}
        />
        <View style={{ flex: 1 }}>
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
        <Text style={styles.cardLabel}>INCIDENT ID</Text>
        <Text style={styles.incidentId} numberOfLines={1}>{params.incident_id}</Text>
        <View style={styles.elapsedRow}>
          <Ionicons name="time" size={13} color={C.textDim} />
          <Text style={styles.elapsed}>{elapsedSeconds}s elapsed</Text>
        </View>
      </View>

      {/* Channels Activated */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Notifications Sent</Text>
        {channels.map(ch => (
          <View key={ch} style={styles.channelRow}>
            <Ionicons name={CHANNEL_ICONS[ch] || 'paper-plane'} size={18} color={C.textSub} />
            <Text style={styles.channelLabel}>{ch.replace('_', ' ').toUpperCase()}</Text>
            <Ionicons name="checkmark" size={16} color={C.green} />
          </View>
        ))}
      </View>

      {/* Emergency Contacts */}
      {emergencyContacts.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Contacts Notified</Text>
          {emergencyContacts.map(c => (
            <View key={c.id} style={styles.contactRow}>
              <Text style={styles.contactName}>{c.name}</Text>
              <View style={styles.smsSentRow}>
                <Ionicons name="phone-portrait" size={13} color={C.green} />
                <Text style={styles.contactStatus}>SMS sent</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Services Dispatched */}
      {(activeIncident?.dispatched_to?.length ?? 0) > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Services Dispatched</Text>
          {activeIncident!.dispatched_to.map((s, i) => (
            <View key={i} style={styles.serviceRow}>
              <Ionicons
                name={SERVICE_TYPE_ICONS[s.type] || 'location'}
                size={16}
                color={C.textSub}
              />
              <Text style={styles.serviceType}>{s.name}</Text>
              {s.eta_minutes && (
                <Text style={styles.serviceETA}>~{s.eta_minutes} min</Text>
              )}
            </View>
          ))}
        </View>
      )}

      {/* Medical Info */}
      {medicalProfile && (
        <View style={[styles.card, styles.medicalCard]}>
          <Text style={styles.cardTitle}>Medical Info for Responders</Text>
          <View style={styles.medRow}>
            <Ionicons name="water" size={14} color={C.red} />
            <Text style={styles.medicalItem}>
              Blood Group: <Text style={styles.medicalValue}>{medicalProfile.blood_group || 'Unknown'}</Text>
            </Text>
          </View>
          {medicalProfile.allergies?.length > 0 && (
            <View style={styles.medRow}>
              <Ionicons name="warning" size={14} color={C.red} />
              <Text style={styles.medicalItem}>
                Allergies: <Text style={styles.medicalValue}>{medicalProfile.allergies.join(', ')}</Text>
              </Text>
            </View>
          )}
          {medicalProfile.conditions?.length > 0 && (
            <View style={styles.medRow}>
              <Ionicons name="medkit" size={14} color={C.red} />
              <Text style={styles.medicalItem}>
                Conditions: <Text style={styles.medicalValue}>{medicalProfile.conditions.join(', ')}</Text>
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Bystander QR */}
      {qrUrl && (
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="people" size={16} color={C.textSub} />
            <Text style={styles.cardTitle}>Show to Bystanders</Text>
          </View>
          <Text style={styles.qrUrl}>{qrUrl}</Text>
          <Pressable style={styles.shareButton} onPress={handleShare}>
            <Ionicons name="share-social" size={16} color={C.text} />
            <Text style={styles.shareButtonText}>Share Location & QR</Text>
          </Pressable>
        </View>
      )}

      {/* Report */}
      <View style={styles.card}>
        <View style={styles.cardTitleRow}>
          <Ionicons name="document-text" size={16} color={C.textSub} />
          <Text style={styles.cardTitle}>Incident Report</Text>
        </View>
        <Text style={styles.reportStatus}>
          {reportStatus === 'generating'
            ? 'Generating report...'
            : 'Report ready — check History tab'}
        </Text>
      </View>

      {/* Call Button */}
      <Pressable style={styles.callButton} onPress={() => Linking.openURL('tel:108')}>
        <Ionicons name="call" size={22} color="#FFFFFF" />
        <Text style={styles.callButtonText}>Call 108 Now</Text>
      </Pressable>

      <Pressable style={styles.resolveButton} onPress={handleResolve}>
        <Ionicons name="checkmark-circle" size={20} color={C.green} />
        <Text style={styles.resolveButtonText}>Services Arrived — Resolve</Text>
      </Pressable>

      {isOffline && (
        <View style={styles.offlineBanner}>
          <Ionicons name="time" size={14} color={C.textSub} />
          <Text style={styles.offlineBannerText}>
            Queued for full sync when internet reconnects. SMS was sent immediately.
          </Text>
        </View>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },

  banner: {
    borderRadius: 16, padding: 16, flexDirection: 'row', gap: 12, alignItems: 'center',
    borderWidth: 1,
  },
  bannerOnline: { backgroundColor: C.surface, borderColor: C.green },
  bannerOffline: { backgroundColor: C.surface, borderColor: C.red },
  bannerTitle: { color: C.text, fontWeight: '900', fontSize: 15, letterSpacing: 0.5 },
  bannerSub: { color: C.textSub, fontSize: 12, marginTop: 2 },

  card: {
    backgroundColor: C.surface, borderRadius: 16, padding: 16, gap: 8,
    borderWidth: 1, borderColor: C.border,
  },
  cardLabel: { color: C.textDim, fontSize: 11, letterSpacing: 1 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { color: C.text, fontWeight: '700', fontSize: 15 },

  incidentId: { color: C.red, fontFamily: 'monospace', fontSize: 14, fontWeight: '700' },
  elapsedRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  elapsed: { color: C.textDim, fontSize: 13 },

  channelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  channelLabel: { flex: 1, color: C.textSub, fontSize: 14, fontWeight: '600' },

  contactRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  contactName: { flex: 1, color: C.text, fontWeight: '600', fontSize: 15 },
  smsSentRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  contactStatus: { color: C.green, fontSize: 13 },

  serviceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  serviceType: { flex: 1, color: C.text, fontSize: 14, fontWeight: '600' },
  serviceETA: { color: '#F59E0B', fontSize: 13, fontWeight: '600' },

  medicalCard: { borderColor: 'rgba(229,57,53,0.3)' },
  medRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  medicalItem: { color: C.textSub, fontSize: 14, flex: 1 },
  medicalValue: { color: C.red, fontWeight: '700' },

  qrUrl: { color: C.textSub, fontSize: 12, fontFamily: 'monospace' },
  shareButton: {
    backgroundColor: C.surface2, borderRadius: 12, padding: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4,
  },
  shareButtonText: { color: C.text, fontWeight: '700', fontSize: 14 },

  reportStatus: { color: C.textSub, fontSize: 14 },

  callButton: {
    backgroundColor: C.sosBg, borderRadius: 16, padding: 18,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  callButtonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 18 },

  resolveButton: {
    borderRadius: 16, padding: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderColor: C.green, backgroundColor: C.surface,
  },
  resolveButtonText: { color: C.green, fontWeight: '700', fontSize: 16 },

  offlineBanner: {
    backgroundColor: C.surface, borderRadius: 12, padding: 14,
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    borderWidth: 1, borderColor: C.border,
  },
  offlineBannerText: { color: C.textSub, fontSize: 13, flex: 1, lineHeight: 20 },
});
