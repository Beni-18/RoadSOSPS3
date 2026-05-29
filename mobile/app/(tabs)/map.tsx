import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, StyleSheet, Pressable, Linking, ActivityIndicator, Platform,
} from 'react-native';
import MapView, { Marker, Callout, Region } from 'react-native-maps';
import { useServicesStore } from '../../src/store';
import { api } from '../../src/services/api';
import * as Location from 'expo-location';

const SERVICE_ICONS: Record<string, string> = {
  hospital: '🏥', police: '🚔', ambulance: '🚑', fire: '🚒',
  towing: '🚜', puncture: '🔧', fuel: '⛽', other: '📍',
};

const MARKER_COLORS: Record<string, string> = {
  hospital: '#EF4444', police: '#3B82F6', ambulance: '#F97316',
  fire: '#DC2626', towing: '#A855F7', puncture: '#6B7280',
  fuel: '#22C55E', other: '#94A3B8',
};

const DEFAULT_REGION: Region = {
  latitude: 20.5937,  // India center
  longitude: 78.9629,
  latitudeDelta: 10,
  longitudeDelta: 10,
};

export default function MapScreen() {
  const mapRef = useRef<MapView>(null);
  const { cachedServices, setCachedServices } = useServicesStore();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setError('Location permission denied. Enable it in Settings.');
          setLoading(false);
          return;
        }

        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLocation(loc);
        setRegion({
          latitude: loc.lat,
          longitude: loc.lng,
          latitudeDelta: 0.08,
          longitudeDelta: 0.08,
        });

        if (cachedServices.length === 0) {
          try {
            const r = await api.services.nearby(loc.lat, loc.lng);
            setCachedServices(r.services);
          } catch {
            // Services fetch failed — will show map without markers
          }
        }
      } catch {
        setError('Could not determine your location.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#DC2626" size="large" />
        <Text style={styles.loadingText}>Getting your location…</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorIcon}>📡</Text>
        <Text style={styles.errorText}>{error}</Text>
        {location && (
          <Pressable
            style={styles.fallbackButton}
            onPress={() => Linking.openURL(
              `https://www.google.com/maps/search/emergency+services/@${location.lat},${location.lng},14z`
            )}
          >
            <Text style={styles.fallbackButtonText}>🗺️ Open in Google Maps →</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        region={region}
        onRegionChangeComplete={setRegion}
        showsUserLocation
        showsMyLocationButton
        showsCompass
        mapType="standard"
      >
        {cachedServices.map(service => (
          <Marker
            key={service.id}
            coordinate={{ latitude: service.lat, longitude: service.lng }}
            title={service.name}
            description={service.type?.toUpperCase()}
            pinColor={MARKER_COLORS[service.type] || MARKER_COLORS.other}
          >
            <Callout tooltip={false}>
              <View style={styles.callout}>
                <Text style={styles.calloutTitle}>
                  {SERVICE_ICONS[service.type] || '📍'} {service.name}
                </Text>
                <Text style={styles.calloutType}>{service.type?.toUpperCase()}</Text>
                {service.distance_km != null && (
                  <Text style={styles.calloutDistance}>
                    {service.distance_km.toFixed(1)} km away
                  </Text>
                )}
                {service.eta_minutes != null && (
                  <Text style={styles.calloutETA}>~{service.eta_minutes} min ETA</Text>
                )}
                {service.phone && (
                  <Text style={styles.calloutPhone}>📞 {service.phone}</Text>
                )}
                {service.address && (
                  <Text style={styles.calloutAddress}>{service.address}</Text>
                )}
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>

      {/* Floating overlay controls */}
      <View style={styles.overlay}>
        <Text style={styles.overlayTitle}>
          {cachedServices.length} service{cachedServices.length !== 1 ? 's' : ''} nearby
        </Text>
      </View>

      {/* Fallback Google Maps button */}
      {location && (
        <Pressable
          style={styles.googleMapsButton}
          onPress={() => Linking.openURL(
            `https://www.google.com/maps/search/emergency+services/@${location.lat},${location.lng},14z`
          )}
        >
          <Text style={styles.googleMapsText}>🗺️ Open in Google Maps →</Text>
        </Pressable>
      )}

      {/* Emergency quick-dial bar */}
      <View style={styles.emergencyBar}>
        {[
          { label: '🚑 108', number: '108' },
          { label: '🚔 100', number: '100' },
          { label: '🚒 101', number: '101' },
          { label: '🆘 112', number: '112' },
        ].map(e => (
          <Pressable
            key={e.number}
            style={styles.emergencyChip}
            onPress={() => Linking.openURL(`tel:${e.number}`)}
          >
            <Text style={styles.emergencyChipText}>{e.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  map: { flex: 1 },
  center: {
    flex: 1, backgroundColor: '#0F172A',
    alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12,
  },
  loadingText: { color: '#94A3B8', fontSize: 15, marginTop: 8 },
  errorIcon: { fontSize: 48 },
  errorText: { color: '#94A3B8', fontSize: 15, textAlign: 'center', lineHeight: 22 },
  fallbackButton: {
    backgroundColor: '#1D4ED8', borderRadius: 14, paddingHorizontal: 20, paddingVertical: 14, marginTop: 8,
  },
  fallbackButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },

  // Callout styles
  callout: { minWidth: 180, padding: 8, gap: 2 },
  calloutTitle: { fontWeight: '700', fontSize: 14, color: '#0F172A' },
  calloutType: { fontSize: 10, color: '#64748B', letterSpacing: 1 },
  calloutDistance: { fontSize: 12, color: '#059669', fontWeight: '600' },
  calloutETA: { fontSize: 12, color: '#D97706', fontWeight: '600' },
  calloutPhone: { fontSize: 12, color: '#3B82F6' },
  calloutAddress: { fontSize: 11, color: '#94A3B8', marginTop: 2 },

  // Overlay
  overlay: {
    position: 'absolute', top: Platform.OS === 'ios' ? 60 : 16,
    left: 16, right: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.85)', borderRadius: 14,
    padding: 12, alignItems: 'center',
  },
  overlayTitle: { color: '#F1F5F9', fontWeight: '700', fontSize: 14 },

  // Google Maps button
  googleMapsButton: {
    position: 'absolute', bottom: 100,
    left: 16, right: 16,
    backgroundColor: '#1D4ED8', borderRadius: 14,
    padding: 14, alignItems: 'center',
  },
  googleMapsText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },

  // Emergency bar
  emergencyBar: {
    position: 'absolute', bottom: 40,
    left: 16, right: 16,
    flexDirection: 'row', gap: 8, justifyContent: 'space-between',
  },
  emergencyChip: {
    flex: 1, backgroundColor: 'rgba(30, 41, 59, 0.92)',
    borderRadius: 12, padding: 10, alignItems: 'center',
    borderWidth: 1, borderColor: '#334155',
  },
  emergencyChipText: { color: '#F1F5F9', fontWeight: '700', fontSize: 13 },
});
