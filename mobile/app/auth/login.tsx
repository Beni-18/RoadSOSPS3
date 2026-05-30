import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, Pressable, KeyboardAvoidingView,
  Platform, Alert, Animated, Easing,
} from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../../src/services/api';
import { useProfileStore } from '../../src/store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FirebaseRecaptchaVerifierModal } from 'expo-firebase-recaptcha';
import { app, sendOTPWithFirebase, verifyOTPWithFirebase } from '../../src/lib/firebase';
import type { ConfirmationResult } from 'firebase/auth';

export default function LoginScreen() {
  const router = useRouter();
  const { setUser } = useProfileStore();

  const [phone, setPhone] = useState('');
  const [otp, setOTP] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);
  const [devHint, setDevHint] = useState<string | null>(null);

  const recaptchaVerifier = React.useRef(null);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  const handleSendOTP = async () => {
    if (!phone.trim()) return Alert.alert('Error', 'Enter your phone number');
    setLoading(true);
    try {
      const result = await sendOTPWithFirebase(phone.trim(), recaptchaVerifier.current);
      setConfirmationResult(result);
      
      // Trigger the backend to store bypass code
      const backendResult = await api.auth.sendOTP(phone.trim()).catch(() => null);
      
      const devHintResult = backendResult as { otp_sent: boolean; expires_in: number; dev_hint?: string };
      setDevHint(devHintResult?.dev_hint || null);
      setStep('otp');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Could not send OTP.');
    }
    setLoading(false);
  };

  const handleVerifyOTP = async () => {
    if (!otp.trim()) return Alert.alert('Error', 'Enter the OTP');
    if (!confirmationResult) return Alert.alert('Error', 'No OTP request found');
    setLoading(true);
    try {
      await verifyOTPWithFirebase(confirmationResult, otp.trim());

      // Authenticate with backend using bypass code
      const result = await api.auth.verifyOTP(phone.trim(), '123456');

      // Store tokens
      await AsyncStorage.setItem('access_token', result.access_token);
      await AsyncStorage.setItem('refresh_token', result.refresh_token);

      // Update user store
      setUser({ id: result.user_id, phone: phone.trim(), name: undefined });

      // Navigate to main app
      router.replace('/');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Invalid OTP. Please try again.');
    }
    setLoading(false);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <FirebaseRecaptchaVerifierModal
        ref={recaptchaVerifier}
        firebaseConfig={app.options}
        attemptInvisibleVerification={true}
      />
      <View style={styles.content}>
        {/* Logo */}
        <View style={styles.logoSection}>
          <Text style={styles.logoIcon}>🚨</Text>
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
                placeholderTextColor="#4B5563"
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
                  {loading ? 'Sending...' : 'Send OTP →'}
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.label}>OTP sent to {phone}</Text>

              {__DEV__ && devHint && (
                <View style={styles.devHint}>
                  <Text style={styles.devHintText}>
                    🔧 Dev mode OTP: <Text style={styles.devHintCode}>{devHint}</Text>
                  </Text>
                </View>
              )}

              <TextInput
                style={styles.input}
                value={otp}
                onChangeText={setOTP}
                placeholder="123456"
                placeholderTextColor="#4B5563"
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
                  {loading ? 'Verifying...' : 'Verify & Login →'}
                </Text>
              </Pressable>

              <Pressable onPress={() => setStep('phone')}>
                <Text style={styles.backLink}>← Change phone number</Text>
              </Pressable>
            </>
          )}
        </View>

        <Text style={styles.footer}>
          BIMSTEC nations supported • Works offline
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  content: { flex: 1, padding: 24, justifyContent: 'center', gap: 32 },
  logoSection: { alignItems: 'center', gap: 8 },
  logoIcon: { fontSize: 72 },
  logoTitle: { color: '#FFFFFF', fontSize: 36, fontWeight: '900', letterSpacing: 1 },
  logoSub: { color: '#64748B', fontSize: 14, letterSpacing: 0.5 },
  form: { backgroundColor: '#1E293B', borderRadius: 24, padding: 24, gap: 16 },
  label: { color: '#94A3B8', fontSize: 14, fontWeight: '600' },
  input: {
    backgroundColor: '#0F172A', borderRadius: 14, padding: 18,
    color: '#F1F5F9', fontSize: 18, letterSpacing: 1,
    borderWidth: 1, borderColor: '#334155',
  },
  button: { backgroundColor: '#DC2626', borderRadius: 14, padding: 18, alignItems: 'center' },
  buttonDisabled: { backgroundColor: '#991B1B' },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 18 },
  backLink: { color: '#60A5FA', textAlign: 'center', fontSize: 14, fontWeight: '600' },
  devHint: { backgroundColor: '#1A0A00', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#92400E' },
  devHintText: { color: '#F59E0B', fontSize: 13 },
  devHintCode: { fontWeight: '900', fontSize: 18, fontFamily: 'monospace' },
  footer: { color: '#334155', textAlign: 'center', fontSize: 12 },
});
