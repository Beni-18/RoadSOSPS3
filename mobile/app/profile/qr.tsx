import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator, Share,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useProfileStore } from '../../src/store';
import { api } from '../../src/services/api';
import QRCode from 'react-native-qrcode-svg';

const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000';

/**
 * profile/qr.tsx — Vehicle QR code display screen.
 * Renders a real QR code for the bystander URL using react-native-qrcode-svg.
 */
export default function VehicleQRScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ vehicle_id: string }>();
  const { vehicles } = useProfileStore();
  const vehicle = vehicles.find(v => v.id === params.vehicle_id) || vehicles[0];

  const [loading, setLoading] = useState(true);
  const [serverReachable, setServerReachable] = useState(false);

  useEffect(() => {
    if (!vehicle?.id) {
      setLoading(false);
      return;
    }
    // Verify server connectivity (optional — QR renders offline too)
    api.profile.getQR(vehicle.id)
      .then(() => setServerReachable(true))
      .catch(() => setServerReachable(false))
      .finally(() => setLoading(false));
  }, [vehicle?.id]);

  const bystanderUrl = vehicle?.qr_code
    ? `${API_BASE}/bystander/${vehicle.qr_code}`
    : null;

  const handleShare = async () => {
    if (!bystanderUrl) return;
    try {
      await Share.share({
        message: `Scan to access emergency info for this vehicle: ${bystanderUrl}`,
        url: bystanderUrl,
      });
    } catch {
      // User cancelled or share failed
    }
  };

  if (!vehicle) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>
          No vehicle found. Add a vehicle from your profile.
        </Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backText}>← Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Vehicle header */}
      <Text style={styles.title}>
        {vehicle.make || ''} {vehicle.model || (vehicle.type === 'two_wheeler' ? 'Two Wheeler' : 'Car')}
      </Text>
      {vehicle.registration_no && (
        <Text style={styles.regNo}>{vehicle.registration_no}</Text>
      )}

      {/* QR Code card */}
      <View style={styles.qrCard}>
        {loading ? (
          <ActivityIndicator color="#DC2626" size="large" />
        ) : bystanderUrl ? (
          <>
            <Text style={styles.qrLabel}>BYSTANDER QR CODE</Text>
            <View style={styles.qrBackground}>
              <QRCode
                value={bystanderUrl}
                size={220}
                color="#0F172A"
                backgroundColor="#FFFFFF"
                ecl="M"
              />
            </View>
            <Text style={styles.qrUrlLabel}>Scan or visit:</Text>
            <Text style={styles.qrUrl} selectable>{bystanderUrl}</Text>
          </>
        ) : (
          <Text style={styles.qrFallback}>
            No QR code available.{'\n'}
            Add a vehicle with a QR code from your profile.
          </Text>
        )}
      </View>

      {/* Info box */}
      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>What this QR does</Text>
        <Text style={styles.infoText}>
          Anyone who scans this QR can see your emergency contacts, blood group,
          and critical allergies — without needing the app.
          They can also trigger an SOS on your behalf.
        </Text>
      </View>

      {/* Share button */}
      {bystanderUrl && (
        <Pressable style={styles.shareButton} onPress={handleShare}>
          <Text style={styles.shareButtonText}>📤 Share QR Link</Text>
        </Pressable>
      )}

      {/* Back button */}
      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backText}>← Back to Profile</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 16, gap: 12, paddingBottom: 80, alignItems: 'center' },
  center: {
    flex: 1, backgroundColor: '#0F172A',
    alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16,
  },
  title: { color: '#F1F5F9', fontSize: 20, fontWeight: '800', textAlign: 'center' },
  regNo: { color: '#94A3B8', fontSize: 14, textAlign: 'center' },

  // QR card
  qrCard: {
    backgroundColor: '#1E293B', borderRadius: 20, padding: 28,
    alignItems: 'center', gap: 14, width: '100%',
    minHeight: 320, justifyContent: 'center',
    borderWidth: 1, borderColor: '#334155',
  },
  qrLabel: {
    color: '#94A3B8', fontSize: 11, fontWeight: '700', letterSpacing: 1,
  },
  qrBackground: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16,
    alignItems: 'center', justifyContent: 'center',
    // Subtle shadow for the white QR background
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 8,
  },
  qrUrlLabel: {
    color: '#64748B', fontSize: 12, marginTop: 4,
  },
  qrUrl: {
    color: '#60A5FA', fontSize: 12, fontFamily: 'monospace',
    textAlign: 'center', lineHeight: 18,
  },
  qrFallback: {
    color: '#64748B', fontSize: 14, textAlign: 'center', lineHeight: 22,
  },

  // Info
  infoBox: {
    backgroundColor: '#1E293B', borderRadius: 14, padding: 16, gap: 8, width: '100%',
  },
  infoTitle: { color: '#F1F5F9', fontWeight: '700', fontSize: 15 },
  infoText: { color: '#94A3B8', fontSize: 13, lineHeight: 20 },

  // Buttons
  shareButton: {
    backgroundColor: '#1D4ED8', borderRadius: 14, padding: 14,
    alignItems: 'center', width: '100%',
  },
  shareButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  backButton: {
    backgroundColor: '#1E293B', borderRadius: 14, padding: 14,
    alignItems: 'center', width: '100%',
  },
  backText: { color: '#60A5FA', fontWeight: '600', fontSize: 15 },
  errorText: {
    color: '#94A3B8', fontSize: 15, textAlign: 'center', lineHeight: 22,
  },
});
