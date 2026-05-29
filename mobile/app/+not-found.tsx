import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Link, useRouter } from 'expo-router';

/**
 * +not-found.tsx — Custom 404 screen for expo-router.
 * Shown when navigating to an unmatched route.
 * LOW-20 fix: This file was missing, causing generic expo-router error screen.
 */
export default function NotFoundScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Text style={styles.icon}>🗺️</Text>
      <Text style={styles.title}>Page Not Found</Text>
      <Text style={styles.subtitle}>
        This route doesn't exist in the app.
      </Text>
      <Pressable style={styles.button} onPress={() => router.replace('/')}>
        <Text style={styles.buttonText}>← Back to Home</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  icon: { fontSize: 56 },
  title: { color: '#F1F5F9', fontSize: 24, fontWeight: '800' },
  subtitle: { color: '#64748B', fontSize: 15, textAlign: 'center' },
  button: {
    backgroundColor: '#1E293B',
    borderRadius: 14, padding: 16, alignItems: 'center',
    minWidth: 200,
  },
  buttonText: { color: '#60A5FA', fontWeight: '700', fontSize: 16 },
});
