import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, Pressable, KeyboardAvoidingView,
  Platform, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { api } from '../../src/services/api';
import { useProfileStore } from '../../src/store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { C } from '../../src/theme';

export default function LoginScreen() {
  const router = useRouter();
  const { setUser } = useProfileStore();

  const [phone, setPhone] = useState('');
  const [otp, setOTP] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);
  const [devHint, setDevHint] = useState<string | null>(null);

  const handleSendOTP = async () => {
    const trimmed = phone.trim();
    if (!trimmed) return Alert.alert('Error', 'Enter your phone number');
    setLoading(true);
    try {
      const result = await api.auth.sendOTP(trimmed) as any;
      setDevHint(result?.dev_hint || null);
      setStep('otp');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Could not send OTP. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    const trimmed = otp.trim();
    if (!trimmed) return Alert.alert('Error', 'Enter the OTP');
    setLoading(true);
    try {
      const result = await api.auth.verifyOTP(phone.trim(), trimmed);
      await AsyncStorage.setItem('access_token', result.access_token);
      await AsyncStorage.setItem('refresh_token', result.refresh_token);
      setUser({ id: result.user_id, phone: phone.trim(), name: undefined });
      router.replace('/');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Invalid OTP. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.content}>

        {/* Logo */}
        <View style={styles.logoSection}>
          <View style={styles.logoIconWrap}>
            <Ionicons name="alert-circle" size={64} color="#FFFFFF" />
          </View>
          <Text style={styles.logoTitle}>RoadSOS</Text>
          <Text style={styles.logoSub}>Emergency Dispatch Platform</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          {step === 'phone' ? (
            <>
              <Text style={styles.label}>Phone Number</Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                placeholder="+91 98765 43210"
                placeholderTextColor={C.textDim}
                keyboardType="phone-pad"
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleSendOTP}
              />
              <Pressable
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleSendOTP}
                disabled={loading}
              >
                <Text style={styles.buttonText}>
                  {loading ? 'Sending...' : 'Send OTP'}
                </Text>
                {!loading && <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.label}>OTP sent to {phone}</Text>

              {__DEV__ && (
                <View style={styles.devHint}>
                  <Ionicons name="construct" size={13} color={C.textSub} />
                  <Text style={styles.devHintText}>
                    Dev bypass: <Text style={styles.devHintCode}>{devHint || '123456'}</Text>
                  </Text>
                </View>
              )}

              <TextInput
                style={styles.input}
                value={otp}
                onChangeText={setOTP}
                placeholder="123456"
                placeholderTextColor={C.textDim}
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleVerifyOTP}
              />

              <Pressable
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleVerifyOTP}
                disabled={loading}
              >
                <Text style={styles.buttonText}>
                  {loading ? 'Verifying...' : 'Verify & Login'}
                </Text>
                {!loading && <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
              </Pressable>

              <Pressable style={styles.backRow} onPress={() => { setStep('phone'); setOTP(''); }}>
                <Ionicons name="arrow-back" size={14} color={C.red} />
                <Text style={styles.backLink}>Change phone number</Text>
              </Pressable>
            </>
          )}
        </View>

        <Text style={styles.footer}>BIMSTEC nations supported • Works offline</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  content: { flex: 1, padding: 24, justifyContent: 'center', gap: 32 },

  logoSection: { alignItems: 'center', gap: 12 },
  logoIconWrap: {
    width: 96, height: 96, borderRadius: 24,
    backgroundColor: C.sosBg, alignItems: 'center', justifyContent: 'center',
    shadowColor: C.sosGlow, shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5, shadowRadius: 20, elevation: 12,
  },
  logoTitle: { color: C.text, fontSize: 36, fontWeight: '900', letterSpacing: 1 },
  logoSub: { color: C.textDim, fontSize: 14, letterSpacing: 0.5 },

  form: {
    backgroundColor: C.surface, borderRadius: 24, padding: 24, gap: 16,
    borderWidth: 1, borderColor: C.border,
  },
  label: { color: C.textSub, fontSize: 14, fontWeight: '600' },
  input: {
    backgroundColor: C.bg, borderRadius: 14, padding: 18,
    color: C.text, fontSize: 18, letterSpacing: 1,
    borderWidth: 1, borderColor: C.border,
  },
  button: {
    backgroundColor: C.sosBg, borderRadius: 14, padding: 18,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 18 },

  backRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  backLink: { color: C.red, fontSize: 14, fontWeight: '600' },

  devHint: {
    backgroundColor: C.surface2, borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: C.borderStrong,
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  devHintText: { color: C.textSub, fontSize: 13 },
  devHintCode: { color: C.text, fontWeight: '900', fontSize: 18 },

  footer: { color: C.textDim, textAlign: 'center', fontSize: 12 },
});
