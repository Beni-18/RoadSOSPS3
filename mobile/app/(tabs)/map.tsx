import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Linking } from 'react-native';
import { useServicesStore, useProfileStore } from '../../src/store';
import { api } from '../../src/services/api';
import * as Location from 'expo-location';

export default function MapScreen() {
  const { cachedServices, setCachedServices } = useServicesStore();
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    Location.getCurrentPositionAsync({}).then(pos => {
      const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setLocation(loc);

      if (cachedServices.length === 0) {
        setLoading(true);
        api.services.nearby(loc.lat, loc.lng)
          .then(r => setCachedServices(r.services))
          .catch(() => {})
          .finally(() => setLoading(false));
      }
    }).catch(() => {});
  }, []);

  const SERVICE_ICONS: Record<string, string> = {
    hospital: '🏥', police: '🚔', ambulance: '🚑', fire: '🚒',
    pharmacy: '💊', fuel: '⛽', other: '📍',
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Nearby Emergency Services</Text>

      {location && (
        <Pressable
          style={styles.openMapButton}
          onPress={() => Linking.openURL(
            `https://www.google.com/maps/search/emergency+services/@${location.lat},${location.lng},14z`
          )}
        >
          <Text style={styles.openMapText}>🗺️ Open in Google Maps →</Text>
        </Pressable>
      )}

      {loading && <Text style={styles.loadingText}>Finding nearby services...</Text>}

      {cachedServices.length === 0 && !loading && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>📡</Text>
          <Text style={styles.emptyText}>No cached services</Text>
          <Text style={styles.emptySub}>Enable location to load nearby emergency services</Text>
        </View>
      )}

      {cachedServices.map(service => (
        <Pressable
          key={service.id}
          style={styles.serviceCard}
          onPress={() => service.phone && Linking.openURL(`tel:${service.phone}`)}
        >
          <Text style={styles.serviceIcon}>
            {SERVICE_ICONS[service.type] || '📍'}
          </Text>
          <View style={styles.serviceInfo}>
            <Text style={styles.serviceName}>{service.name}</Text>
            <Text style={styles.serviceType}>{service.type?.toUpperCase()}</Text>
            {service.address && (
              <Text style={styles.serviceAddress}>{service.address}</Text>
            )}
          </View>
          <View style={styles.serviceRight}>
            {service.eta_minutes && (
              <Text style={styles.serviceETA}>~{service.eta_minutes}m</Text>
            )}
            {service.distance_km && (
              <Text style={styles.serviceDist}>{service.distance_km.toFixed(1)} km</Text>
            )}
            {service.phone && (
              <Text style={styles.callIcon}>📞</Text>
            )}
          </View>
        </Pressable>
      ))}

      {/* Emergency numbers quick-dial */}
      <View style={styles.emergencySection}>
        <Text style={styles.sectionTitle}>EMERGENCY NUMBERS</Text>
        {[
          { label: 'Ambulance', number: '108', icon: '🚑' },
          { label: 'Police', number: '100', icon: '🚔' },
          { label: 'Fire', number: '101', icon: '🚒' },
          { label: 'All Emergency', number: '112', icon: '🆘' },
        ].map(e => (
          <Pressable
            key={e.number}
            style={styles.emergencyRow}
            onPress={() => Linking.openURL(`tel:${e.number}`)}
          >
            <Text style={styles.emergencyIcon}>{e.icon}</Text>
            <Text style={styles.emergencyLabel}>{e.label}</Text>
            <Text style={styles.emergencyNumber}>{e.number}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 16, gap: 10, paddingBottom: 80 },
  title: { color: '#F1F5F9', fontSize: 20, fontWeight: '800', marginBottom: 4 },
  openMapButton: { backgroundColor: '#1D4ED8', borderRadius: 14, padding: 14, alignItems: 'center', marginBottom: 8 },
  openMapText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  loadingText: { color: '#94A3B8', textAlign: 'center', padding: 20 },
  emptyState: { alignItems: 'center', padding: 32, gap: 8 },
  emptyIcon: { fontSize: 48 },
  emptyText: { color: '#94A3B8', fontSize: 16, fontWeight: '600' },
  emptySub: { color: '#475569', fontSize: 13, textAlign: 'center' },
  serviceCard: {
    backgroundColor: '#1E293B', borderRadius: 14, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  serviceIcon: { fontSize: 28 },
  serviceInfo: { flex: 1 },
  serviceName: { color: '#F1F5F9', fontWeight: '600', fontSize: 15 },
  serviceType: { color: '#475569', fontSize: 10, letterSpacing: 1, marginTop: 2 },
  serviceAddress: { color: '#64748B', fontSize: 12, marginTop: 2 },
  serviceRight: { alignItems: 'flex-end', gap: 4 },
  serviceETA: { color: '#4ADE80', fontWeight: '700', fontSize: 14 },
  serviceDist: { color: '#94A3B8', fontSize: 12 },
  callIcon: { fontSize: 18 },
  emergencySection: { backgroundColor: '#1E293B', borderRadius: 16, padding: 16, gap: 4, marginTop: 8 },
  sectionTitle: { color: '#94A3B8', fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  emergencyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#0F172A' },
  emergencyIcon: { fontSize: 22, width: 30 },
  emergencyLabel: { flex: 1, color: '#E2E8F0', fontWeight: '600', fontSize: 15 },
  emergencyNumber: { color: '#60A5FA', fontWeight: '800', fontSize: 20 },
});
