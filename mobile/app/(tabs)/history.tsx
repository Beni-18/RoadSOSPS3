import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Linking } from 'react-native';
import { useSOSStore, useProfileStore } from '../../src/store';
import { api } from '../../src/services/api';

export default function HistoryScreen() {
  const [incidents, setIncidents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.incidents.list()
      .then(r => setIncidents(r.incidents))
      .catch(() => setIncidents([]))
      .finally(() => setLoading(false));
  }, []);

  const TIER_COLORS: Record<string, string> = {
    critical: '#DC2626',
    probable: '#EA580C',
    possible: '#D97706',
    noise: '#64748B',
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Incident History</Text>

      {loading && (
        <Text style={styles.empty}>Loading...</Text>
      )}

      {!loading && incidents.length === 0 && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.empty}>No incidents yet</Text>
          <Text style={styles.emptySub}>Your emergency history will appear here</Text>
        </View>
      )}

      {incidents.map(incident => (
        <View key={incident.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.tierBadge, { backgroundColor: TIER_COLORS[incident.severity_tier] || '#64748B' }]}>
              <Text style={styles.tierText}>{incident.severity_tier?.toUpperCase()}</Text>
            </View>
            <Text style={styles.incidentId}>{incident.id}</Text>
            <Text style={[styles.status, { color: incident.status === 'active' ? '#EF4444' : '#4ADE80' }]}>
              {incident.status}
            </Text>
          </View>
          <Text style={styles.dateText}>
            {incident.created_at ? new Date(incident.created_at).toLocaleString() : 'Unknown time'}
          </Text>
          <Text style={styles.locationText}>
            📍 {incident.lat?.toFixed(4)}, {incident.lng?.toFixed(4)}
          </Text>
          <View style={styles.cardFooter}>
            <Text style={styles.contactsNotified}>
              👥 {incident.contacts_notified || 0} notified
            </Text>
            <Text style={styles.score}>
              Score: {((incident.severity_score || 0) * 100).toFixed(0)}%
            </Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 16, gap: 12, paddingBottom: 80 },
  title: { color: '#F1F5F9', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  emptyState: { alignItems: 'center', padding: 40, gap: 8 },
  emptyIcon: { fontSize: 48 },
  empty: { color: '#94A3B8', fontSize: 15, textAlign: 'center' },
  emptySub: { color: '#475569', fontSize: 13, textAlign: 'center' },
  card: { backgroundColor: '#1E293B', borderRadius: 16, padding: 16, gap: 6 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  tierBadge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  tierText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  incidentId: { flex: 1, color: '#60A5FA', fontFamily: 'monospace', fontSize: 14 },
  status: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  dateText: { color: '#64748B', fontSize: 12 },
  locationText: { color: '#94A3B8', fontSize: 13 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  contactsNotified: { color: '#94A3B8', fontSize: 12 },
  score: { color: '#94A3B8', fontSize: 12 },
});
