import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, Linking, ActivityIndicator,
} from 'react-native';
import { useServicesStore } from '../src/store';
import { api } from '../src/services/api';
import * as Location from 'expo-location';

const SERVICE_ICONS: Record<string, string> = {
  hospital: '🏥', police: '🚔', ambulance: '🚑', fire: '🚒',
  towing: '🚛', puncture: '🔧', fuel: '⛽', other: '📍',
};

const SERVICE_COLORS: Record<string, string> = {
  hospital: '#DC2626', police: '#1D4ED8', ambulance: '#DC2626',
  fire: '#EA580C', towing: '#7C3AED', puncture: '#0891B2', fuel: '#16A34A',
};

/**
 * services.tsx — Full nearby emergency services list screen.
 * Referenced from home screen's "View All Services on Map →" link.
 */
export default function ServicesScreen() {
  const { cachedServices, setCachedServices } = useServicesStore();
  const [loading, setLoading] = useState(false);
  const [locationError, setLocationError] = useState(false);
  const [filterType, setFilterType] = useState<string | null>(null);

  useEffect(() => {
    if (cachedServices.length > 0) return;

    setLoading(true);
    Location.getCurrentPositionAsync({}).then(pos => {
      api.services.nearby(pos.coords.latitude, pos.coords.longitude)
        .then(r => setCachedServices(r.services))
        .catch(() => {})
        .finally(() => setLoading(false));
    }).catch(() => {
      setLocationError(true);
      setLoading(false);
    });
  }, []);

  const serviceTypes = [...new Set(cachedServices.map(s => s.type))];
  const filtered = filterType
    ? cachedServices.filter(s => s.type === filterType)
    : cachedServices;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>All Nearby Services</Text>

      {/* Filter chips */}
      {serviceTypes.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
          <Pressable
            style={[styles.chip, !filterType && styles.chipActive]}
            onPress={() => setFilterType(null)}
          >
            <Text style={[styles.chipText, !filterType && styles.chipTextActive]}>All</Text>
          </Pressable>
          {serviceTypes.map(type => (
            <Pressable
              key={type}
              style={[styles.chip, filterType === type && styles.chipActive]}
              onPress={() => setFilterType(type)}
            >
              <Text style={[styles.chipText, filterType === type && styles.chipTextActive]}>
                {SERVICE_ICONS[type] || '📍'} {type}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {loading && (
        <View style={styles.center}>
          <ActivityIndicator color="#DC2626" size="large" />
          <Text style={styles.loadingText}>Finding nearby emergency services...</Text>
        </View>
      )}

      {locationError && !loading && (
        <View style={styles.center}>
          <Text style={styles.errorIcon}>📡</Text>
          <Text style={styles.errorText}>Could not get your location</Text>
          <Text style={styles.errorSub}>Enable location permissions to see nearby services</Text>
        </View>
      )}

      {!loading && !locationError && filtered.length === 0 && (
        <View style={styles.center}>
          <Text style={styles.errorIcon}>🔍</Text>
          <Text style={styles.errorText}>No services found</Text>
          <Text style={styles.errorSub}>Try expanding your search radius in Settings</Text>
        </View>
      )}

      {filtered.map(service => (
        <Pressable
          key={service.id}
          style={styles.serviceCard}
          onPress={() => service.phone && Linking.openURL(`tel:${service.phone}`)}
        >
          <View style={[styles.serviceIconBadge, { backgroundColor: SERVICE_COLORS[service.type] || '#334155' }]}>
            <Text style={styles.serviceIcon}>{SERVICE_ICONS[service.type] || '📍'}</Text>
          </View>
          <View style={styles.serviceInfo}>
            <Text style={styles.serviceName}>{service.name}</Text>
            <Text style={styles.serviceType}>{service.type?.toUpperCase()}</Text>
            {service.address && <Text style={styles.serviceAddress}>{service.address}</Text>}
          </View>
          <View style={styles.serviceRight}>
            {service.eta_minutes && (
              <Text style={styles.serviceETA}>~{service.eta_minutes}m</Text>
            )}
            {service.distance_km && (
              <Text style={styles.serviceDist}>{service.distance_km.toFixed(1)} km</Text>
            )}
            {service.phone ? (
              <Text style={styles.callChip}>📞 Call</Text>
            ) : null}
          </View>
        </Pressable>
      ))}

      {/* Emergency numbers section */}
      <View style={styles.emergencySection}>
        <Text style={styles.sectionTitle}>EMERGENCY NUMBERS</Text>
        {[
          { label: 'Ambulance', number: '108', icon: '🚑' },
          { label: 'Police', number: '100', icon: '🚔' },
          { label: 'Fire Brigade', number: '101', icon: '🚒' },
          { label: 'Unified Emergency', number: '112', icon: '🆘' },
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
  title: { color: '#F1F5F9', fontSize: 22, fontWeight: '800' },
  filterRow: { flexDirection: 'row', marginBottom: 4 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginRight: 8,
    backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#334155',
  },
  chipActive: { backgroundColor: '#DC2626', borderColor: '#DC2626' },
  chipText: { color: '#94A3B8', fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF' },
  center: { alignItems: 'center', padding: 40, gap: 8 },
  loadingText: { color: '#94A3B8', fontSize: 14, marginTop: 8 },
  errorIcon: { fontSize: 48 },
  errorText: { color: '#94A3B8', fontSize: 16, fontWeight: '600' },
  errorSub: { color: '#475569', fontSize: 13, textAlign: 'center' },
  serviceCard: {
    backgroundColor: '#1E293B', borderRadius: 16, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  serviceIconBadge: {
    width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
  },
  serviceIcon: { fontSize: 22 },
  serviceInfo: { flex: 1 },
  serviceName: { color: '#F1F5F9', fontWeight: '600', fontSize: 15 },
  serviceType: { color: '#475569', fontSize: 10, letterSpacing: 1, marginTop: 2 },
  serviceAddress: { color: '#64748B', fontSize: 12, marginTop: 2 },
  serviceRight: { alignItems: 'flex-end', gap: 4 },
  serviceETA: { color: '#4ADE80', fontWeight: '700', fontSize: 14 },
  serviceDist: { color: '#94A3B8', fontSize: 12 },
  callChip: {
    backgroundColor: '#164E63', borderRadius: 8, paddingHorizontal: 8,
    paddingVertical: 4, color: '#67E8F9', fontSize: 12, fontWeight: '600',
  },
  emergencySection: {
    backgroundColor: '#1E293B', borderRadius: 16, padding: 16, gap: 4, marginTop: 8,
  },
  sectionTitle: {
    color: '#94A3B8', fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 8,
  },
  emergencyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#0F172A',
  },
  emergencyIcon: { fontSize: 22, width: 30 },
  emergencyLabel: { flex: 1, color: '#E2E8F0', fontWeight: '600', fontSize: 15 },
  emergencyNumber: { color: '#60A5FA', fontWeight: '800', fontSize: 20 },
});
