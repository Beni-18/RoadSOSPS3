import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useProfileStore } from '../../src/store';
import { api } from '../../src/services/api';

/**
 * profile/contacts.tsx — Emergency Contacts management screen.
 * Stub screen — full implementation moved from profile tab for better UX.
 */
export default function ContactsScreen() {
  const router = useRouter();
  const { emergencyContacts, setEmergencyContacts } = useProfileStore();

  const handleDelete = (id: string) => {
    Alert.alert('Delete Contact', 'Remove this emergency contact?', [
      { text: 'Cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          setEmergencyContacts(emergencyContacts.filter(c => c.id !== id));
          try { await api.profile.deleteContact(id); } catch {}
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Emergency Contacts</Text>
      <Text style={styles.subtitle}>
        These contacts will be notified immediately during an SOS event via SMS and WhatsApp.
      </Text>

      {emergencyContacts.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>📵</Text>
          <Text style={styles.emptyText}>No emergency contacts yet</Text>
          <Text style={styles.emptySub}>
            Go to Profile tab to add emergency contacts.
          </Text>
        </View>
      ) : (
        emergencyContacts.map(contact => (
          <View key={contact.id} style={styles.contactCard}>
            <View style={styles.contactInfo}>
              <Text style={styles.contactName}>{contact.name}</Text>
              <Text style={styles.contactPhone}>{contact.phone}</Text>
              {contact.relationship && (
                <Text style={styles.contactRel}>{contact.relationship}</Text>
              )}
              {contact.whatsapp_enabled && (
                <Text style={styles.contactWA}>💬 WhatsApp alerts enabled</Text>
              )}
            </View>
            <Pressable onPress={() => handleDelete(contact.id)} style={styles.deleteButton}>
              <Text style={styles.deleteText}>✕</Text>
            </Pressable>
          </View>
        ))
      )}

      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backButtonText}>← Back to Profile</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 16, gap: 12, paddingBottom: 80 },
  title: { color: '#F1F5F9', fontSize: 22, fontWeight: '800' },
  subtitle: { color: '#64748B', fontSize: 13, lineHeight: 18 },
  emptyState: { alignItems: 'center', padding: 40, gap: 8 },
  emptyIcon: { fontSize: 48 },
  emptyText: { color: '#94A3B8', fontSize: 16, fontWeight: '600' },
  emptySub: { color: '#475569', fontSize: 13, textAlign: 'center' },
  contactCard: {
    backgroundColor: '#1E293B', borderRadius: 16, padding: 16,
    flexDirection: 'row', alignItems: 'center',
  },
  contactInfo: { flex: 1 },
  contactName: { color: '#F1F5F9', fontWeight: '700', fontSize: 16 },
  contactPhone: { color: '#94A3B8', fontSize: 14, marginTop: 2 },
  contactRel: { color: '#60A5FA', fontSize: 12, marginTop: 2 },
  contactWA: { color: '#4ADE80', fontSize: 12, marginTop: 4 },
  deleteButton: { padding: 10 },
  deleteText: { color: '#F87171', fontSize: 20, fontWeight: '700' },
  backButton: {
    backgroundColor: '#1E293B', borderRadius: 14, padding: 14, alignItems: 'center', marginTop: 8,
  },
  backButtonText: { color: '#60A5FA', fontWeight: '600', fontSize: 15 },
});
