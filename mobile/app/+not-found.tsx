import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { C } from '../src/theme';

export default function NotFoundScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Ionicons name="map-outline" size={56} color={C.textDim} />
      <Text style={styles.title}>Page Not Found</Text>
      <Text style={styles.subtitle}>This route doesn't exist in the app.</Text>
      <Pressable style={styles.button} onPress={() => router.replace('/')}>
        <Ionicons name="arrow-back" size={16} color={C.red} />
        <Text style={styles.buttonText}>Back to Home</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: C.bg,
    alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16,
  },
  title: { color: C.text, fontSize: 24, fontWeight: '800' },
  subtitle: { color: C.textSub, fontSize: 15, textAlign: 'center' },
  button: {
    backgroundColor: C.surface, borderRadius: 14, padding: 16,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    minWidth: 200, justifyContent: 'center',
    borderWidth: 1, borderColor: C.border,
  },
  buttonText: { color: C.red, fontWeight: '700', fontSize: 16 },
});
