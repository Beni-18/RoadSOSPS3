import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/services/api';
import { C } from '../../src/theme';

const TIER_COLORS: Record<string, string> = {
  critical: C.red, probable: '#F97316', possible: '#F59E0B', noise: C.textDim,
};

export default function HistoryScreen() {
  const [incidents, setIncidents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.incidents.list()
      .then(r => setIncidents(r.incidents))
      .catch(() => setIncidents([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Incident History</Text>

      {loading && (
        <View style={styles.center}>
          <ActivityIndicator color={C.red} />
        </View>
      )}

      {!loading && incidents.length === 0 && (
        <View style={styles.center}>
          <Ionicons name="document-text-outline" size={48} color={C.textDim} />
          <Text style={styles.emptyText}>No incidents yet</Text>
          <Text style={styles.emptySub}>Your emergency history will appear here</Text>
        </View>
      )}

      {incidents.map(incident => (
        <View key={incident.id} style={styles.card}>
          <View style={styles.cardTop}>
            <View style={[styles.tierBadge, { backgroundColor: TIER_COLORS[incident.severity_tier] || C.textDim }]}>
              <Text style={styles.tierText}>{incident.severity_tier?.toUpperCase()}</Text>
            </View>
            <Text style={[styles.status, { color: incident.status === 'active' ? C.red : C.green }]}>
              {incident.status?.toUpperCase()}
            </Text>
          </View>
          <Text style={styles.incidentId} numberOfLines={1}>{incident.id}</Text>
          <Text style={styles.dateText}>
            {incident.created_at ? new Date(incident.created_at).toLocaleString() : '—'}
          </Text>
          {incident.lat && (
            <View style={styles.locationRow}>
              <Ionicons name="location" size={13} color={C.textSub} />
              <Text style={styles.locationText}>
                {incident.lat.toFixed(4)}, {incident.lng?.toFixed(4)}
              </Text>
            </View>
          )}
          <View style={styles.cardFooter}>
            <View style={styles.metaRow}>
              <Ionicons name="people" size={12} color={C.textDim} />
              <Text style={styles.metaText}>{incident.contacts_notified || 0} notified</Text>
            </View>
            <Text style={styles.metaText}>Score: {((incident.severity_score || 0) * 100).toFixed(0)}%</Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12, paddingBottom: 80 },
  title: { color: C.text, fontSize: 22, fontWeight: '800', marginBottom: 4 },
  center: { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText: { color: C.text, fontSize: 16, fontWeight: '600' },
  emptySub: { color: C.textSub, fontSize: 13 },
  card: { backgroundColor: C.surface, borderRadius: 16, padding: 16, gap: 6, borderWidth: 1, borderColor: C.border },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  tierBadge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  tierText: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  status: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  incidentId: { color: C.textSub, fontFamily: 'monospace', fontSize: 12 },
  dateText: { color: C.textDim, fontSize: 12 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locationText: { color: C.textSub, fontSize: 13 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 1, borderTopColor: C.border, marginTop: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { color: C.textDim, fontSize: 12 },
});
