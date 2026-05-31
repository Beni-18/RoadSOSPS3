import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, Linking, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useServicesStore } from '../src/store';
import { api } from '../src/services/api';
import * as Location from 'expo-location';
import { C } from '../src/theme';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

const SERVICE_ICONS: Record<string, IoniconsName> = {
  hospital: 'medkit', police: 'shield', ambulance: 'medkit',
  fire: 'flame', towing: 'car', puncture: 'construct', fuel: 'flash', other: 'location',
};

const EMERGENCY_NUMBERS = [
  { label: 'Ambulance', number: '108', icon: 'medkit' as IoniconsName },
  { label: 'Police', number: '100', icon: 'shield' as IoniconsName },
  { label: 'Fire Brigade', number: '101', icon: 'flame' as IoniconsName },
  { label: 'Unified Emergency', number: '112', icon: 'alert-circle' as IoniconsName },
];

export default function ServicesScreen() {
  const { cachedServices, setCachedServices } = useServicesStore();
  const [loading, setLoading] = useState(false);
  const [locationError, setLocationError] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string | null>(null);

  const fetchServices = async () => {
    setLoading(true);
    setLocationError(false);
    setApiError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setLocationError(true); return; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      try {
        const r = await api.services.nearby(pos.coords.latitude, pos.coords.longitude);
        setCachedServices(r.services ?? []);
      } catch {
        setApiError('Could not reach server.\nMake sure your phone is on the same WiFi as your computer.');
      }
    } catch {
      setLocationError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (cachedServices.length > 0) return;
    fetchServices();
  }, []);

  const serviceTypes = [...new Set(cachedServices.map(s => s.type))];
  const filtered = filterType ? cachedServices.filter(s => s.type === filterType) : cachedServices;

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
              <Ionicons
                name={SERVICE_ICONS[type] || 'location'}
                size={12}
                color={filterType === type ? '#FFFFFF' : C.textSub}
              />
              <Text style={[styles.chipText, filterType === type && styles.chipTextActive]}>
                {type}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {loading && (
        <View style={styles.center}>
          <ActivityIndicator color={C.red} size="large" />
          <Text style={styles.loadingText}>Finding nearby emergency services...</Text>
        </View>
      )}

      {!loading && locationError && (
        <View style={styles.center}>
          <Ionicons name="location-outline" size={48} color={C.textDim} />
          <Text style={styles.errorText}>Location permission required</Text>
          <Text style={styles.errorSub}>Enable location in phone Settings, then retry</Text>
          <Pressable style={styles.retryBtn} onPress={fetchServices}>
            <Ionicons name="refresh" size={16} color="#FFFFFF" />
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      )}

      {!loading && !locationError && apiError && (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={48} color={C.textDim} />
          <Text style={styles.errorText}>Could not load services</Text>
          <Text style={styles.errorSub}>{apiError}</Text>
          <Pressable style={styles.retryBtn} onPress={fetchServices}>
            <Ionicons name="refresh" size={16} color="#FFFFFF" />
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      )}

      {!loading && !locationError && !apiError && filtered.length === 0 && cachedServices.length === 0 && (
        <View style={styles.center}>
          <Ionicons name="search-outline" size={48} color={C.textDim} />
          <Text style={styles.errorText}>No services found nearby</Text>
          <Pressable style={styles.retryBtn} onPress={fetchServices}>
            <Ionicons name="refresh" size={16} color="#FFFFFF" />
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      )}

      {filtered.map(service => (
        <Pressable
          key={service.id}
          style={styles.serviceCard}
          onPress={() => service.phone && Linking.openURL(`tel:${service.phone}`)}
        >
          <View style={styles.serviceIconBadge}>
            <Ionicons
              name={SERVICE_ICONS[service.type] || 'location'}
              size={22}
              color={C.red}
            />
          </View>
          <View style={styles.serviceInfo}>
            <Text style={styles.serviceName}>{service.name}</Text>
            <Text style={styles.serviceTypeLabel}>{service.type?.toUpperCase()}</Text>
            {service.address && <Text style={styles.serviceAddress}>{service.address}</Text>}
          </View>
          <View style={styles.serviceRight}>
            {service.eta_minutes && (
              <Text style={styles.serviceETA}>~{service.eta_minutes}m</Text>
            )}
            {service.distance_km && (
              <Text style={styles.serviceDist}>{service.distance_km.toFixed(1)} km</Text>
            )}
            {service.phone && (
              <View style={styles.callChip}>
                <Ionicons name="call" size={12} color={C.red} />
                <Text style={styles.callChipText}>Call</Text>
              </View>
            )}
          </View>
        </Pressable>
      ))}

      {/* Emergency numbers — always shown */}
      <View style={styles.emergencySection}>
        <Text style={styles.sectionTitle}>EMERGENCY NUMBERS</Text>
        {EMERGENCY_NUMBERS.map(e => (
          <Pressable
            key={e.number}
            style={styles.emergencyRow}
            onPress={() => Linking.openURL(`tel:${e.number}`)}
          >
            <Ionicons name={e.icon} size={22} color={C.red} style={styles.emergencyIcon} />
            <Text style={styles.emergencyLabel}>{e.label}</Text>
            <Text style={styles.emergencyNumber}>{e.number}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 10, paddingBottom: 80 },
  title: { color: C.text, fontSize: 22, fontWeight: '800' },

  filterRow: { flexDirection: 'row', marginBottom: 4 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginRight: 8,
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border,
  },
  chipActive: { backgroundColor: C.red, borderColor: C.red },
  chipText: { color: C.textSub, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF' },

  center: { alignItems: 'center', padding: 40, gap: 8 },
  loadingText: { color: C.textSub, fontSize: 14, marginTop: 8 },
  errorText: { color: C.text, fontSize: 16, fontWeight: '600' },
  errorSub: { color: C.textDim, fontSize: 13, textAlign: 'center', lineHeight: 20 },
  retryBtn: {
    marginTop: 8, backgroundColor: C.red, borderRadius: 12,
    paddingHorizontal: 24, paddingVertical: 12,
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  retryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },

  serviceCard: {
    backgroundColor: C.surface, borderRadius: 16, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: C.border,
  },
  serviceIconBadge: {
    width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.surface2,
  },
  serviceInfo: { flex: 1 },
  serviceName: { color: C.text, fontWeight: '600', fontSize: 15 },
  serviceTypeLabel: { color: C.textDim, fontSize: 10, letterSpacing: 1, marginTop: 2 },
  serviceAddress: { color: C.textDim, fontSize: 12, marginTop: 2 },
  serviceRight: { alignItems: 'flex-end', gap: 4 },
  serviceETA: { color: C.green, fontWeight: '700', fontSize: 14 },
  serviceDist: { color: C.textSub, fontSize: 12 },
  callChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: C.redDim, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4,
  },
  callChipText: { color: C.red, fontSize: 12, fontWeight: '600' },

  emergencySection: {
    backgroundColor: C.surface, borderRadius: 16, padding: 16, gap: 4, marginTop: 8,
    borderWidth: 1, borderColor: C.border,
  },
  sectionTitle: { color: C.textDim, fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  emergencyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  emergencyIcon: { width: 30 },
  emergencyLabel: { flex: 1, color: C.text, fontWeight: '600', fontSize: 15 },
  emergencyNumber: { color: C.red, fontWeight: '800', fontSize: 20 },
});
