import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator, Share } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useProfileStore } from '../../src/store';
import { api } from '../../src/services/api';

/**
 * profile/qr.tsx — Vehicle QR code display screen.
 * Shows the bystander QR code for a specific vehicle.
 */
export default function VehicleQRScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ vehicle_id: string }>();
  const { vehicles } = useProfileStore();
  const vehicle = vehicles.find(v => v.id === params.vehicle_id) || vehicles[0];

  const [qrData, setQrData] = useState<{ qr_svg: string; qr_url: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!vehicle?.id) {
      setLoading(false);
      return;
    }
    api.profile.getQR(vehicle.id)
      .then(data => setQrData(data))
      .catch(() => setQrData(null))
      .finally(() => setLoading(false));
  }, [vehicle?.id]);

  const bystanderUrl = vehicle?.qr_code
    ? `https://sos.roadsos.app/b/${vehicle.qr_code}`
    : null;

  const handleShare = async () => {
    if (!bystanderUrl) return;
    await Share.share({
      message: `🚗 Scan to access emergency info for this vehicle: ${bystanderUrl}`,
      url: bystanderUrl,
    });
  };

  if (!vehicle) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>No vehicle found. Add a vehicle from your profile.</Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backText}>← Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>
        {vehicle.type === 'two_wheeler' ? '🏍️' : '🚗'} {vehicle.make || ''} {vehicle.model || ''}
      </Text>
      {vehicle.registration_no && (
        <Text style={styles.regNo}>{vehicle.registration_no}</Text>
      )}

      <View style={styles.qrCard}>
        {loading ? (
          <ActivityIndicator color="#DC2626" size="large" />
        ) : qrData ? (
          <>
            <Text style={styles.qrLabel}>BYSTANDER QR CODE</Text>
            <Text style={styles.qrUrl}>{bystanderUrl}</Text>
          </>
        ) : (
          <Text style={styles.qrFallback}>
            QR generation requires an active server connection.{'\n'}
            Code: {vehicle.qr_code}
          </Text>
        )}
      </View>

      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>What this QR does</Text>
        <Text style={styles.infoText}>
          Anyone who scans this QR can see your emergency contacts, blood group, and critical allergies — without needing the app.
          They can also trigger an SOS on your behalf.
        </Text>
      </View>

      {bystanderUrl && (
        <Pressable style={styles.shareButton} onPress={handleShare}>
          <Text style={styles.shareButtonText}>Share QR Link ↗</Text>
        </Pressable>
      )}

      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backText}>← Back to Profile</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 16, gap: 12, paddingBottom: 80 },
  center: { flex: 1, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  title: { color: '#F1F5F9', fontSize: 20, fontWeight: '800' },
  regNo: { color: '#94A3B8', fontSize: 14 },
  qrCard: {
    backgroundColor: '#1E293B', borderRadius: 20, padding: 28,
    alignItems: 'center', gap: 12, minHeight: 200, justifyContent: 'center',
    borderWidth: 1, borderColor: '#334155',
  },
  qrLabel: { color: '#94A3B8', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  qrUrl: { color: '#60A5FA', fontSize: 13, fontFamily: 'monospace', textAlign: 'center' },
  qrFallback: { color: '#64748B', fontSize: 14, textAlign: 'center', lineHeight: 22 },
  infoBox: { backgroundColor: '#1E293B', borderRadius: 14, padding: 16, gap: 8 },
  infoTitle: { color: '#F1F5F9', fontWeight: '700', fontSize: 15 },
  infoText: { color: '#94A3B8', fontSize: 13, lineHeight: 20 },
  shareButton: { backgroundColor: '#1D4ED8', borderRadius: 14, padding: 14, alignItems: 'center' },
  shareButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  backButton: { backgroundColor: '#1E293B', borderRadius: 14, padding: 14, alignItems: 'center' },
  backText: { color: '#60A5FA', fontWeight: '600', fontSize: 15 },
  errorText: { color: '#94A3B8', fontSize: 15, textAlign: 'center', lineHeight: 22 },
});
