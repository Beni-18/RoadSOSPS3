import { useEffect, useState } from 'react';
import { LogBox } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useProfileStore } from '../src/store';
import { ErrorBoundary } from '../src/components/ErrorBoundary';

// Suppress the Expo Go push notification warning on Android SDK 53+
LogBox.ignoreLogs([
  'expo-notifications: Android Push notifications',
]);

SplashScreen.preventAutoHideAsync();


export default function RootLayout() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    async function prepare() {
      await useProfileStore.getState().loadFromStorage();
      setIsReady(true);
      await SplashScreen.hideAsync();
    }
    prepare();
  }, []);

  if (!isReady) return null;

  return (
    <ErrorBoundary>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="light" backgroundColor="#0F172A" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: '#0F172A' },
            headerTintColor: '#F1F5F9',
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: '#0F172A' },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="sos/countdown"
            options={{
              headerShown: false,
              presentation: 'fullScreenModal',
              animation: 'fade',
              gestureEnabled: false, // Can't swipe dismiss during SOS
            }}
          />
          <Stack.Screen
            name="sos/confirmed"
            options={{
              title: 'Emergency Dispatched',
              gestureEnabled: false,
            }}
          />
          <Stack.Screen name="auth/login" options={{ headerShown: false }} />
          <Stack.Screen name="profile/contacts" options={{ title: 'Emergency Contacts' }} />
          <Stack.Screen name="profile/qr" options={{ title: 'Vehicle QR Code' }} />
          <Stack.Screen name="profile/vehicle" options={{ title: 'Add Vehicle' }} />
          <Stack.Screen name="services" options={{ title: 'Nearby Services' }} />
          <Stack.Screen name="+not-found" />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
