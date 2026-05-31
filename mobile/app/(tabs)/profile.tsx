import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  Pressable, Alert, Switch, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useProfileStore } from '../../src/store';
import { api } from '../../src/services/api';
import { useRouter } from 'expo-router';
import { C } from '../../src/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const {
    medicalProfile, emergencyContacts, vehicles,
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
      Alert.alert('Saved', 'Medical profile updated successfully');
    } catch {
      Alert.alert('Saved Locally', 'Will sync when connected');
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
        name: contact.name, phone: contact.phone, whatsapp_enabled: contact.whatsapp_enabled,
      });
      setEmergencyContacts([...emergencyContacts, { ...contact, id: resp.id || contact.id }]);
    } catch {
      setEmergencyContacts([...emergencyContacts, contact]);
      Alert.alert('Saved Locally', 'Contact saved. Will sync when connected.');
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

        {/* Blood Group */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>BLOOD GROUP</Text>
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
          <Text style={styles.sectionTitle}>MEDICAL INFORMATION</Text>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Allergies (comma-separated)</Text>
            <TextInput
              style={styles.input}
              value={allergies}
              onChangeText={setAllergies}
              placeholder="Penicillin, Aspirin..."
              placeholderTextColor={C.textDim}
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Medical Conditions</Text>
            <TextInput
              style={styles.input}
              value={conditions}
              onChangeText={setConditions}
              placeholder="Diabetes, Hypertension..."
              placeholderTextColor={C.textDim}
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Current Medications</Text>
            <TextInput
              style={styles.input}
              value={medications}
              onChangeText={setMedications}
              placeholder="Metformin, Aspirin..."
              placeholderTextColor={C.textDim}
            />
          </View>
          <Pressable
            style={[styles.saveButton, saving && styles.disabledButton]}
            onPress={handleSaveMedical}
            disabled={saving}
          >
            <Text style={styles.saveButtonText}>{saving ? 'Saving...' : 'Save Medical Profile'}</Text>
          </Pressable>
        </View>

        {/* Emergency Contacts */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>EMERGENCY CONTACTS</Text>

          {emergencyContacts.length === 0 && (
            <View style={styles.emptyState}>
              <Ionicons name="person-remove-outline" size={40} color={C.textDim} />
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
                  <View style={styles.waRow}>
                    <Ionicons name="logo-whatsapp" size={12} color={C.green} />
                    <Text style={styles.contactWA}>WhatsApp alerts enabled</Text>
                  </View>
                )}
              </View>
              <Pressable onPress={() => handleDeleteContact(contact.id)} style={styles.deleteButton}>
                <Ionicons name="trash-outline" size={18} color={C.red} />
              </Pressable>
            </View>
          ))}

          {/* Add Contact Form */}
          <View style={styles.addContactForm}>
            <Text style={styles.addContactTitle}>Add Contact</Text>
            <TextInput
              style={styles.input}
              value={newContactName}
              onChangeText={setNewContactName}
              placeholder="Name"
              placeholderTextColor={C.textDim}
            />
            <TextInput
              style={styles.input}
              value={newContactPhone}
              onChangeText={setNewContactPhone}
              placeholder="+91 98765 43210"
              placeholderTextColor={C.textDim}
              keyboardType="phone-pad"
            />
            <View style={styles.toggleRow}>
              <Ionicons name="logo-whatsapp" size={16} color={C.textSub} />
              <Text style={styles.toggleLabel}>WhatsApp notifications</Text>
              <Switch
                value={newContactWA}
                onValueChange={setNewContactWA}
                trackColor={{ false: C.surface2, true: C.red }}
                thumbColor={C.white}
              />
            </View>
            <Pressable
              style={[styles.addButton, addingContact && styles.disabledButton]}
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
          <Text style={styles.sectionTitle}>VEHICLE & QR CODE</Text>
          {vehicles.length > 0 ? (
            vehicles.map(v => (
              <View key={v.id} style={styles.vehicleCard}>
                <View style={styles.vehicleRow}>
                  <Ionicons
                    name={v.type === 'two_wheeler' ? 'bicycle' : 'car'}
                    size={20}
                    color={C.textSub}
                  />
                  <Text style={styles.vehicleText}>{v.make} {v.model}</Text>
                </View>
                <Text style={styles.vehicleReg}>{v.registration_no}</Text>
                <Pressable
                  style={styles.qrButton}
                  onPress={() => router.push({ pathname: '/profile/qr', params: { vehicle_id: v.id } })}
                >
                  <Ionicons name="qr-code" size={14} color={C.red} />
                  <Text style={styles.qrButtonText}>View QR Code</Text>
                  <Ionicons name="chevron-forward" size={14} color={C.red} />
                </Pressable>
              </View>
            ))
          ) : (
            <Pressable style={styles.addVehicleButton} onPress={() => router.push('/profile/vehicle')}>
              <Ionicons name="add-circle-outline" size={20} color={C.red} />
              <Text style={styles.addVehicleText}>Add Vehicle</Text>
            </Pressable>
          )}
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12, paddingBottom: 100 },

  section: {
    backgroundColor: C.surface, borderRadius: 20, padding: 16, gap: 12,
    borderWidth: 1, borderColor: C.border,
  },
  sectionTitle: { color: C.textDim, fontSize: 11, fontWeight: '700', letterSpacing: 1 },

  bloodGroupGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bgChip: {
    width: 60, height: 40, borderRadius: 10, borderWidth: 1.5,
    borderColor: C.borderStrong, alignItems: 'center', justifyContent: 'center',
  },
  bgChipSelected: { backgroundColor: C.red, borderColor: C.red },
  bgChipText: { color: C.textSub, fontWeight: '700', fontSize: 15 },
  bgChipTextSelected: { color: '#FFFFFF' },

  inputGroup: { gap: 6 },
  inputLabel: { color: C.textSub, fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: C.bg, borderRadius: 12, padding: 14,
    color: C.text, fontSize: 15, borderWidth: 1, borderColor: C.border,
  },

  saveButton: { backgroundColor: C.red, borderRadius: 14, padding: 16, alignItems: 'center' },
  disabledButton: { opacity: 0.5 },
  saveButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },

  emptyState: { alignItems: 'center', gap: 8, padding: 16 },
  emptyStateText: { color: C.textDim, fontSize: 14, textAlign: 'center', lineHeight: 20 },

  contactCard: {
    backgroundColor: C.bg, borderRadius: 14, padding: 14,
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: C.border,
  },
  contactInfo: { flex: 1, gap: 2 },
  contactName: { color: C.text, fontWeight: '700', fontSize: 16 },
  contactPhone: { color: C.textSub, fontSize: 14 },
  waRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  contactWA: { color: C.green, fontSize: 12 },
  deleteButton: { padding: 8 },

  addContactForm: { gap: 10 },
  addContactTitle: { color: C.text, fontWeight: '700', fontSize: 15 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toggleLabel: { flex: 1, color: C.textSub, fontSize: 14 },

  addButton: { backgroundColor: C.red, borderRadius: 14, padding: 14, alignItems: 'center' },
  addButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },

  vehicleCard: {
    backgroundColor: C.bg, borderRadius: 14, padding: 14, gap: 6,
    borderWidth: 1, borderColor: C.border,
  },
  vehicleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vehicleText: { color: C.text, fontWeight: '600', fontSize: 15 },
  vehicleReg: { color: C.textSub, fontSize: 13, marginLeft: 28 },
  qrButton: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  qrButtonText: { color: C.red, fontWeight: '600', fontSize: 14 },

  addVehicleButton: {
    backgroundColor: C.bg, borderRadius: 14, padding: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderStyle: 'dashed', borderColor: C.borderStrong,
  },
  addVehicleText: { color: C.red, fontWeight: '700', fontSize: 15 },
});
