import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, TextInput, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useProfileStore } from '../../src/store';
import { api } from '../../src/services/api';

const VEHICLE_TYPES = [
  { key: 'two_wheeler', label: '🏍️ Two Wheeler', desc: 'Motorcycle / Scooter' },
  { key: 'car', label: '🚗 Car', desc: 'Sedan / SUV / Hatchback' },
  { key: 'truck', label: '🚛 Truck', desc: 'Goods vehicle / Lorry' },
  { key: 'bus', label: '🚌 Bus', desc: 'Passenger bus' },
] as const;

/**
 * profile/vehicle.tsx — Add a new vehicle screen.
 * Registers vehicle with the backend and stores QR code locally.
 */
export default function AddVehicleScreen() {
  const router = useRouter();
  const { vehicles, setVehicles } = useProfileStore();

  const [vehicleType, setVehicleType] = useState<'two_wheeler' | 'car' | 'truck' | 'bus'>('car');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [regNo, setRegNo] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const vehicleData = {
      type: vehicleType,
      make: make.trim() || undefined,
      model: model.trim() || undefined,
      registration_no: regNo.trim() || undefined,
    };

    try {
      const resp = await api.profile.addVehicle(vehicleData);
      const newVehicle = {
        id: resp.id || `local-${Date.now()}`,
        type: vehicleType,
        make: make.trim() || undefined,
        model: model.trim() || undefined,
        registration_no: regNo.trim() || undefined,
        qr_code: resp.qr_code || `qr-${Date.now()}`,
      };
      setVehicles([...vehicles, newVehicle]);
      Alert.alert('✅ Vehicle Added', 'Your vehicle has been registered.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch {
      // Save locally if offline
      const newVehicle = {
        id: `local-${Date.now()}`,
        type: vehicleType,
        make: make.trim() || undefined,
        model: model.trim() || undefined,
        registration_no: regNo.trim() || undefined,
        qr_code: `qr-local-${Date.now()}`,
      };
      setVehicles([...vehicles, newVehicle]);
      Alert.alert('⚠️ Saved Locally', 'Will sync when connected.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    }
    setSaving(false);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Add Vehicle</Text>
      <Text style={styles.subtitle}>
        Register your vehicle to generate a bystander QR code for emergency access.
      </Text>

      {/* Vehicle Type */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>VEHICLE TYPE</Text>
        {VEHICLE_TYPES.map(vt => (
          <Pressable
            key={vt.key}
            style={[styles.typeRow, vehicleType === vt.key && styles.typeRowSelected]}
            onPress={() => setVehicleType(vt.key)}
          >
            <Text style={styles.typeIcon}>{vt.label.split(' ')[0]}</Text>
            <View style={styles.typeInfo}>
              <Text style={styles.typeLabel}>{vt.label.split(' ').slice(1).join(' ')}</Text>
              <Text style={styles.typeDesc}>{vt.desc}</Text>
            </View>
            <View style={[styles.radio, vehicleType === vt.key && styles.radioSelected]} />
          </Pressable>
        ))}
      </View>

      {/* Details */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>VEHICLE DETAILS</Text>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Make (optional)</Text>
          <TextInput
            style={styles.input}
            value={make}
            onChangeText={setMake}
            placeholder="Honda, Maruti, Tata..."
            placeholderTextColor="#4B5563"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Model (optional)</Text>
          <TextInput
            style={styles.input}
            value={model}
            onChangeText={setModel}
            placeholder="Activa, Swift, Nexon..."
            placeholderTextColor="#4B5563"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Registration Number (optional)</Text>
          <TextInput
            style={[styles.input, styles.inputMono]}
            value={regNo}
            onChangeText={text => setRegNo(text.toUpperCase())}
            placeholder="TN 56 AB 1234"
            placeholderTextColor="#4B5563"
            autoCapitalize="characters"
          />
        </View>
      </View>

      <Pressable
        style={[styles.saveButton, saving && styles.saveButtonDisabled]}
        onPress={handleSave}
        disabled={saving}
      >
        <Text style={styles.saveButtonText}>
          {saving ? 'Registering...' : 'Register Vehicle & Generate QR'}
        </Text>
      </Pressable>

      <Pressable style={styles.cancelButton} onPress={() => router.back()}>
        <Text style={styles.cancelText}>Cancel</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 16, gap: 12, paddingBottom: 80 },
  title: { color: '#F1F5F9', fontSize: 22, fontWeight: '800' },
  subtitle: { color: '#64748B', fontSize: 13, lineHeight: 18 },
  section: { backgroundColor: '#1E293B', borderRadius: 16, padding: 16, gap: 10 },
  sectionLabel: { color: '#94A3B8', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  typeRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12,
    borderRadius: 12, borderWidth: 1.5, borderColor: '#334155',
  },
  typeRowSelected: { borderColor: '#DC2626', backgroundColor: '#1C0A0A' },
  typeIcon: { fontSize: 24 },
  typeInfo: { flex: 1 },
  typeLabel: { color: '#F1F5F9', fontWeight: '600', fontSize: 15 },
  typeDesc: { color: '#64748B', fontSize: 12 },
  radio: {
    width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#334155',
  },
  radioSelected: { borderColor: '#DC2626', backgroundColor: '#DC2626' },
  inputGroup: { gap: 6 },
  inputLabel: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: '#0F172A', borderRadius: 12, padding: 14,
    color: '#F1F5F9', fontSize: 15, borderWidth: 1, borderColor: '#334155',
  },
  inputMono: { fontFamily: 'monospace', letterSpacing: 2 },
  saveButton: { backgroundColor: '#DC2626', borderRadius: 14, padding: 18, alignItems: 'center' },
  saveButtonDisabled: { backgroundColor: '#991B1B' },
  saveButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  cancelButton: { borderRadius: 14, padding: 14, alignItems: 'center' },
  cancelText: { color: '#64748B', fontSize: 15 },
});
