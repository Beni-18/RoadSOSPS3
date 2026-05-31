import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useProfileStore } from '../../src/store';
import { api } from '../../src/services/api';
import { C } from '../../src/theme';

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
          <Ionicons name="person-remove-outline" size={48} color={C.textDim} />
          <Text style={styles.emptyText}>No emergency contacts yet</Text>
          <Text style={styles.emptySub}>Go to Profile tab to add emergency contacts.</Text>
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
                <View style={styles.waRow}>
                  <Ionicons name="logo-whatsapp" size={12} color={C.green} />
                  <Text style={styles.contactWA}>WhatsApp alerts enabled</Text>
                </View>
              )}
            </View>
            <Pressable onPress={() => handleDelete(contact.id)} style={styles.deleteButton}>
              <Ionicons name="trash-outline" size={20} color={C.red} />
            </Pressable>
          </View>
        ))
      )}

      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={16} color={C.red} />
        <Text style={styles.backButtonText}>Back to Profile</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12, paddingBottom: 80 },
  title: { color: C.text, fontSize: 22, fontWeight: '800' },
  subtitle: { color: C.textSub, fontSize: 13, lineHeight: 18 },

  emptyState: { alignItems: 'center', padding: 40, gap: 8 },
  emptyText: { color: C.textSub, fontSize: 16, fontWeight: '600' },
  emptySub: { color: C.textDim, fontSize: 13, textAlign: 'center' },

  contactCard: {
    backgroundColor: C.surface, borderRadius: 16, padding: 16,
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: C.border,
  },
  contactInfo: { flex: 1, gap: 2 },
  contactName: { color: C.text, fontWeight: '700', fontSize: 16 },
  contactPhone: { color: C.textSub, fontSize: 14 },
  contactRel: { color: C.red, fontSize: 12 },
  waRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  contactWA: { color: C.green, fontSize: 12 },
  deleteButton: { padding: 10 },

  backButton: {
    backgroundColor: C.surface, borderRadius: 14, padding: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 8, borderWidth: 1, borderColor: C.border,
  },
  backButtonText: { color: C.red, fontWeight: '600', fontSize: 15 },
});
