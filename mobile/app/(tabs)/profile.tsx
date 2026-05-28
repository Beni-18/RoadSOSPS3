import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  Pressable, Alert, Switch, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useProfileStore } from '../../src/store';
import { api } from '../../src/services/api';
import { useRouter } from 'expo-router';

export default function ProfileScreen() {
  const router = useRouter();
  const {
    user, medicalProfile, emergencyContacts, vehicles,
    setMedicalProfile, setEmergencyContacts,
  } = useProfileStore();

  const [bloodGroup, setBloodGroup] = useState(medicalProfile?.blood_group || '');
  const [allergies, setAllergies] = useState(medicalProfile?.allergies?.join(', ') || '');
  const [conditions, setConditions] = useState(medicalProfile?.conditions?.join(', ') || '');
  const [medications, setMedications] = useState(medicalProfile?.medications?.join(', ') || '');
  const [saving, setSaving] = useState(false);

  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactWA, setNewContactWA] = useState(true);
  const [addingContact, setAddingContact] = useState(false);

  const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

  const handleSaveMedical = async () => {
    setSaving(true);
    const profile = {
      blood_group: bloodGroup || undefined,
      allergies: allergies ? allergies.split(',').map(s => s.trim()).filter(Boolean) : [],
      conditions: conditions ? conditions.split(',').map(s => s.trim()).filter(Boolean) : [],
      medications: medications ? medications.split(',').map(s => s.trim()).filter(Boolean) : [],
    };

    setMedicalProfile(profile);

    try {
      await api.profile.updateMedical(profile);
      Alert.alert('✅ Saved', 'Medical profile updated successfully');
    } catch {
      Alert.alert('⚠️ Saved Locally', 'Will sync when connected');
    }
    setSaving(false);
  };

  const handleAddContact = async () => {
    if (!newContactName.trim() || !newContactPhone.trim()) {
      Alert.alert('Error', 'Name and phone are required');
      return;
    }

    setAddingContact(true);
    const contact = {
      id: `local-${Date.now()}`,
      name: newContactName.trim(),
      phone: newContactPhone.trim(),
      whatsapp_enabled: newContactWA,
      relationship: '',
    };

    try {
      const resp = await api.profile.addContact({
        name: contact.name,
        phone: contact.phone,
        whatsapp_enabled: contact.whatsapp_enabled,
      });
      setEmergencyContacts([...emergencyContacts, { ...contact, id: resp.id || contact.id }]);
    } catch {
      setEmergencyContacts([...emergencyContacts, contact]);
      Alert.alert('⚠️ Saved Locally', 'Contact saved. Will sync when connected.');
    }

    setNewContactName('');
    setNewContactPhone('');
    setNewContactWA(true);
    setAddingContact(false);
  };

  const handleDeleteContact = (id: string) => {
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
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.pageTitle}>🏥 Emergency Profile</Text>

        {/* Blood Group */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Blood Group</Text>
          <View style={styles.bloodGroupGrid}>
            {BLOOD_GROUPS.map(bg => (
              <Pressable
                key={bg}
                style={[styles.bgChip, bloodGroup === bg && styles.bgChipSelected]}
                onPress={() => setBloodGroup(bg)}
              >
                <Text style={[styles.bgChipText, bloodGroup === bg && styles.bgChipTextSelected]}>
                  {bg}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Medical Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Medical Information</Text>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Allergies (comma-separated)</Text>
            <TextInput
              style={styles.input}
              value={allergies}
              onChangeText={setAllergies}
              placeholder="Penicillin, Aspirin..."
              placeholderTextColor="#4B5563"
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Medical Conditions</Text>
            <TextInput
              style={styles.input}
              value={conditions}
              onChangeText={setConditions}
              placeholder="Diabetes, Hypertension..."
              placeholderTextColor="#4B5563"
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Current Medications</Text>
            <TextInput
              style={styles.input}
              value={medications}
              onChangeText={setMedications}
              placeholder="Metformin, Aspirin..."
              placeholderTextColor="#4B5563"
            />
          </View>
          <Pressable
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            onPress={handleSaveMedical}
            disabled={saving}
          >
            <Text style={styles.saveButtonText}>{saving ? 'Saving...' : 'Save Medical Profile'}</Text>
          </Pressable>
        </View>

        {/* Emergency Contacts */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Emergency Contacts</Text>

          {emergencyContacts.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateIcon}>📵</Text>
              <Text style={styles.emptyStateText}>
                Add at least one emergency contact. They'll be notified instantly during an SOS.
              </Text>
            </View>
          )}

          {emergencyContacts.map(contact => (
            <View key={contact.id} style={styles.contactCard}>
              <View style={styles.contactInfo}>
                <Text style={styles.contactName}>{contact.name}</Text>
                <Text style={styles.contactPhone}>{contact.phone}</Text>
                {contact.whatsapp_enabled && (
                  <Text style={styles.contactWA}>💬 WhatsApp alerts enabled</Text>
                )}
              </View>
              <Pressable onPress={() => handleDeleteContact(contact.id)} style={styles.deleteButton}>
                <Text style={styles.deleteButtonText}>✕</Text>
              </Pressable>
            </View>
          ))}

          {/* Add Contact Form */}
          <View style={styles.addContactForm}>
            <Text style={styles.addContactTitle}>+ Add Contact</Text>
            <TextInput
              style={styles.input}
              value={newContactName}
              onChangeText={setNewContactName}
              placeholder="Name"
              placeholderTextColor="#4B5563"
            />
            <TextInput
              style={styles.input}
              value={newContactPhone}
              onChangeText={setNewContactPhone}
              placeholder="+91 98765 43210"
              placeholderTextColor="#4B5563"
              keyboardType="phone-pad"
            />
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>💬 WhatsApp notifications</Text>
              <Switch
                value={newContactWA}
                onValueChange={setNewContactWA}
                trackColor={{ false: '#374151', true: '#16A34A' }}
                thumbColor={newContactWA ? '#FFFFFF' : '#9CA3AF'}
              />
            </View>
            <Pressable
              style={[styles.addButton, addingContact && styles.addButtonDisabled]}
              onPress={handleAddContact}
              disabled={addingContact}
            >
              <Text style={styles.addButtonText}>
                {addingContact ? 'Adding...' : 'Add Emergency Contact'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Vehicle Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Vehicle & QR Code</Text>
          {vehicles.length > 0 ? (
            vehicles.map(v => (
              <View key={v.id} style={styles.vehicleCard}>
                <Text style={styles.vehicleText}>
                  {v.type === 'two_wheeler' ? '🏍️' : '🚗'} {v.make} {v.model}
                </Text>
                <Text style={styles.vehicleReg}>{v.registration_no}</Text>
                <Pressable
                  style={styles.qrButton}
                  onPress={() => router.push({ pathname: '/profile/qr', params: { vehicle_id: v.id } })}
                >
                  <Text style={styles.qrButtonText}>View QR Code →</Text>
                </Pressable>
              </View>
            ))
          ) : (
            <Pressable style={styles.addVehicleButton} onPress={() => router.push('/profile/vehicle')}>
              <Text style={styles.addVehicleText}>+ Add Vehicle</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 16, gap: 16, paddingBottom: 100 },
  pageTitle: { color: '#F1F5F9', fontSize: 22, fontWeight: '800', marginBottom: 4 },
  section: { backgroundColor: '#1E293B', borderRadius: 20, padding: 16, gap: 12 },
  sectionTitle: { color: '#94A3B8', fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  bloodGroupGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bgChip: {
    width: 60, height: 40, borderRadius: 10, borderWidth: 1.5,
    borderColor: '#334155', alignItems: 'center', justifyContent: 'center',
  },
  bgChipSelected: { backgroundColor: '#DC2626', borderColor: '#DC2626' },
  bgChipText: { color: '#64748B', fontWeight: '700', fontSize: 15 },
  bgChipTextSelected: { color: '#FFFFFF' },
  inputGroup: { gap: 6 },
  inputLabel: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: '#0F172A', borderRadius: 12, padding: 14,
    color: '#F1F5F9', fontSize: 15, borderWidth: 1, borderColor: '#334155',
  },
  saveButton: { backgroundColor: '#1D4ED8', borderRadius: 14, padding: 16, alignItems: 'center' },
  saveButtonDisabled: { backgroundColor: '#1E3A8A' },
  saveButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  emptyState: { alignItems: 'center', gap: 8, padding: 16 },
  emptyStateIcon: { fontSize: 40 },
  emptyStateText: { color: '#64748B', fontSize: 14, textAlign: 'center', lineHeight: 20 },
  contactCard: { backgroundColor: '#0F172A', borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center' },
  contactInfo: { flex: 1 },
  contactName: { color: '#F1F5F9', fontWeight: '700', fontSize: 16 },
  contactPhone: { color: '#94A3B8', fontSize: 14, marginTop: 2 },
  contactWA: { color: '#4ADE80', fontSize: 12, marginTop: 4 },
  deleteButton: { padding: 8 },
  deleteButtonText: { color: '#F87171', fontSize: 18, fontWeight: '700' },
  addContactForm: { gap: 10 },
  addContactTitle: { color: '#F1F5F9', fontWeight: '700', fontSize: 15 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggleLabel: { color: '#94A3B8', fontSize: 14 },
  addButton: { backgroundColor: '#15803D', borderRadius: 14, padding: 14, alignItems: 'center' },
  addButtonDisabled: { backgroundColor: '#14532D' },
  addButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  vehicleCard: { backgroundColor: '#0F172A', borderRadius: 14, padding: 14, gap: 4 },
  vehicleText: { color: '#F1F5F9', fontWeight: '600', fontSize: 15 },
  vehicleReg: { color: '#94A3B8', fontSize: 13 },
  qrButton: { marginTop: 8 },
  qrButtonText: { color: '#60A5FA', fontWeight: '600', fontSize: 14 },
  addVehicleButton: { backgroundColor: '#0F172A', borderRadius: 14, padding: 16, alignItems: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: '#334155' },
  addVehicleText: { color: '#60A5FA', fontWeight: '700', fontSize: 15 },
});
