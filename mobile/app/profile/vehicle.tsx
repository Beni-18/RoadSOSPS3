import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useProfileStore } from '../../src/store';
import { api } from '../../src/services/api';
import { C } from '../../src/theme';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

const VEHICLE_TYPES: { key: 'two_wheeler' | 'car' | 'truck' | 'bus'; label: string; desc: string; icon: IoniconsName }[] = [
  { key: 'two_wheeler', label: 'Two Wheeler', desc: 'Motorcycle / Scooter', icon: 'bicycle' },
  { key: 'car', label: 'Car', desc: 'Sedan / SUV / Hatchback', icon: 'car' },
  { key: 'truck', label: 'Truck', desc: 'Goods vehicle / Lorry', icon: 'car-sport' },
  { key: 'bus', label: 'Bus', desc: 'Passenger bus', icon: 'bus' },
];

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
      setVehicles([...vehicles, {
        id: resp.id || `local-${Date.now()}`,
        type: vehicleType,
        make: make.trim() || undefined,
        model: model.trim() || undefined,
        registration_no: regNo.trim() || undefined,
        qr_code: resp.qr_code || `qr-${Date.now()}`,
      }]);
      Alert.alert('Vehicle Added', 'Your vehicle has been registered.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch {
      setVehicles([...vehicles, {
        id: `local-${Date.now()}`,
        type: vehicleType,
        make: make.trim() || undefined,
        model: model.trim() || undefined,
        registration_no: regNo.trim() || undefined,
        qr_code: `qr-local-${Date.now()}`,
      }]);
      Alert.alert('Saved Locally', 'Will sync when connected.', [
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
            <Ionicons
              name={vt.icon}
              size={24}
              color={vehicleType === vt.key ? C.red : C.textSub}
            />
            <View style={styles.typeInfo}>
              <Text style={[styles.typeLabel, vehicleType === vt.key && { color: C.text }]}>
                {vt.label}
              </Text>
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
            placeholderTextColor={C.textDim}
          />
        </View>
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Model (optional)</Text>
          <TextInput
            style={styles.input}
            value={model}
            onChangeText={setModel}
            placeholder="Activa, Swift, Nexon..."
            placeholderTextColor={C.textDim}
          />
        </View>
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Registration Number (optional)</Text>
          <TextInput
            style={[styles.input, styles.inputMono]}
            value={regNo}
            onChangeText={text => setRegNo(text.toUpperCase())}
            placeholder="TN 56 AB 1234"
            placeholderTextColor={C.textDim}
            autoCapitalize="characters"
          />
        </View>
      </View>

      <Pressable
        style={[styles.saveButton, saving && styles.disabledButton]}
        onPress={handleSave}
        disabled={saving}
      >
        <Ionicons name="qr-code" size={18} color="#FFFFFF" />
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
  container: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12, paddingBottom: 80 },
  title: { color: C.text, fontSize: 22, fontWeight: '800' },
  subtitle: { color: C.textSub, fontSize: 13, lineHeight: 18 },

  section: {
    backgroundColor: C.surface, borderRadius: 16, padding: 16, gap: 10,
    borderWidth: 1, borderColor: C.border,
  },
  sectionLabel: { color: C.textDim, fontSize: 11, fontWeight: '700', letterSpacing: 1 },

  typeRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12,
    borderRadius: 12, borderWidth: 1.5, borderColor: C.border,
  },
  typeRowSelected: { borderColor: C.red, backgroundColor: C.redDim },
  typeInfo: { flex: 1 },
  typeLabel: { color: C.textSub, fontWeight: '600', fontSize: 15 },
  typeDesc: { color: C.textDim, fontSize: 12, marginTop: 2 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: C.borderStrong },
  radioSelected: { borderColor: C.red, backgroundColor: C.red },

  inputGroup: { gap: 6 },
  inputLabel: { color: C.textSub, fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: C.bg, borderRadius: 12, padding: 14,
    color: C.text, fontSize: 15, borderWidth: 1, borderColor: C.border,
  },
  inputMono: { fontFamily: 'monospace', letterSpacing: 2 },

  saveButton: {
    backgroundColor: C.red, borderRadius: 14, padding: 18,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  disabledButton: { opacity: 0.5 },
  saveButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },

  cancelButton: { borderRadius: 14, padding: 14, alignItems: 'center' },
  cancelText: { color: C.textDim, fontSize: 15 },
});
