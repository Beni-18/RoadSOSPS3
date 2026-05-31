import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, StyleSheet, Pressable, Linking, ActivityIndicator, Platform,
} from 'react-native';
import MapView, { Marker, Callout, Region, UrlTile, PROVIDER_DEFAULT } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useServicesStore } from '../../src/store';
import { api } from '../../src/services/api';
import * as Location from 'expo-location';
import { C } from '../../src/theme';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

const SERVICE_ICONS: Record<string, IoniconsName> = {
  hospital: 'medkit', police: 'shield', ambulance: 'medkit',
  fire: 'flame', towing: 'car', puncture: 'construct', fuel: 'flash', other: 'location',
};

const DIAL_ITEMS = [
  { label: '108', icon: 'medkit' as IoniconsName, number: '108' },
  { label: '100', icon: 'shield' as IoniconsName, number: '100' },
  { label: '101', icon: 'flame' as IoniconsName, number: '101' },
  { label: '112', icon: 'alert-circle' as IoniconsName, number: '112' },
];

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

// CARTO Voyager tiles — free, no API key, no usage policy blocks
const MAP_TILE_URL = 'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png';

export default function MapScreen() {
  const mapRef = useRef<MapView>(null);
  const { cachedServices, setCachedServices } = useServicesStore();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [servicesLoading, setServicesLoading] = useState(false);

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
          setServicesLoading(true);
          try {
            const r = await api.services.nearby(loc.lat, loc.lng);
            setCachedServices(r.services);
          } catch {
            // Services fetch failed — map still shows, just no markers
          } finally {
            setServicesLoading(false);
          }
        }
      } catch {
        setError('Could not determine your location. Check location permissions.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleRefreshServices = async () => {
    if (!location || servicesLoading) return;
    setServicesLoading(true);
    try {
      const r = await api.services.nearby(location.lat, location.lng);
      setCachedServices(r.services);
    } catch {
      // silent
    } finally {
      setServicesLoading(false);
    }
  };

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
        <Ionicons name="cloud-offline-outline" size={48} color={C.textDim} />
        <Text style={styles.errorText}>{error}</Text>
        {location && (
          <Pressable
            style={styles.fallbackButton}
            onPress={() => Linking.openURL(
              `https://www.openstreetmap.org/?mlat=${location.lat}&mlon=${location.lng}&zoom=14`
            )}
          >
            <Ionicons name="map" size={16} color="#FFFFFF" />
            <Text style={styles.fallbackButtonText}>Open in OpenStreetMap</Text>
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
        provider={PROVIDER_DEFAULT}
        mapType="none"
        region={region}
        onRegionChangeComplete={setRegion}
        showsUserLocation
        showsMyLocationButton
        showsCompass
        rotateEnabled
        zoomEnabled
        scrollEnabled
      >
        {/* CARTO Voyager tiles — free, no API key, no blocks */}
        <UrlTile
          urlTemplate={MAP_TILE_URL}
          maximumZ={19}
          flipY={false}
          zIndex={-1}
        />

        {/* Your live location marker (blue dot from showsUserLocation) */}
        {location && (
          <Marker
            coordinate={{ latitude: location.lat, longitude: location.lng }}
            title="You are here"
            pinColor="#3B82F6"
            zIndex={10}
          />
        )}

        {/* Nearby emergency services */}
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
                <Text style={styles.calloutTitle}>{service.name}</Text>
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
                  <Pressable onPress={() => Linking.openURL(`tel:${service.phone}`)}>
                    <Text style={styles.calloutPhone}>{service.phone} (tap to call)</Text>
                  </Pressable>
                )}
                {service.address && (
                  <Text style={styles.calloutAddress}>{service.address}</Text>
                )}
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>

      {/* Status overlay */}
      <View style={styles.overlay}>
        <Text style={styles.overlayTitle}>
          {servicesLoading
            ? 'Finding services...'
            : cachedServices.length > 0
              ? `${cachedServices.length} service${cachedServices.length !== 1 ? 's' : ''} nearby`
              : 'No services found nearby'}
        </Text>
        {!servicesLoading && (
          <Pressable onPress={handleRefreshServices} style={styles.refreshBtn}>
            <Ionicons name="refresh" size={14} color={C.red} />
            <Text style={styles.refreshText}>Refresh</Text>
          </Pressable>
        )}
      </View>

      {/* Emergency quick-dial bar */}
      <View style={styles.emergencyBar}>
        {DIAL_ITEMS.map(e => (
          <Pressable
            key={e.number}
            style={styles.emergencyChip}
            onPress={() => Linking.openURL(`tel:${e.number}`)}
          >
            <Ionicons name={e.icon} size={16} color={C.red} />
            <Text style={styles.emergencyChipText}>{e.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  map: { flex: 1 },
  center: {
    flex: 1, backgroundColor: C.bg,
    alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12,
  },
  loadingText: { color: C.textSub, fontSize: 15, marginTop: 8 },
  errorIcon: { fontSize: 48 },
  errorText: { color: C.textSub, fontSize: 15, textAlign: 'center', lineHeight: 22 },
  fallbackButton: {
    backgroundColor: C.red, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 14, marginTop: 8,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  fallbackButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },

  // Callout
  callout: { minWidth: 200, padding: 8, gap: 4 },
  calloutTitle: { fontWeight: '700', fontSize: 14, color: C.bg },
  calloutType: { fontSize: 10, color: C.textDim, letterSpacing: 1 },
  calloutDistance: { fontSize: 12, color: C.green, fontWeight: '600' },
  calloutETA: { fontSize: 12, color: '#F59E0B', fontWeight: '600' },
  calloutPhone: { fontSize: 12, color: C.red, textDecorationLine: 'underline' },
  calloutAddress: { fontSize: 11, color: C.textSub, marginTop: 2 },

  // Overlay
  overlay: {
    position: 'absolute', top: Platform.OS === 'ios' ? 60 : 16,
    left: 16, right: 16,
    backgroundColor: 'rgba(10,10,10,0.92)', borderRadius: 14,
    padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderColor: C.border,
  },
  overlayTitle: { color: C.text, fontWeight: '700', fontSize: 14, flex: 1 },
  refreshBtn: {
    paddingHorizontal: 10, paddingVertical: 4, backgroundColor: C.surface2, borderRadius: 8,
    flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  refreshText: { color: C.red, fontWeight: '700', fontSize: 13 },

  // Emergency bar
  emergencyBar: {
    position: 'absolute', bottom: 40,
    left: 16, right: 16,
    flexDirection: 'row', gap: 8, justifyContent: 'space-between',
  },
  emergencyChip: {
    flex: 1, backgroundColor: 'rgba(10,10,10,0.92)',
    borderRadius: 12, padding: 10, alignItems: 'center', gap: 4,
    borderWidth: 1, borderColor: C.border,
  },
  emergencyChipText: { color: C.text, fontWeight: '800', fontSize: 14 },
});
