import { LogBox } from 'react-native';

// Intercept console.error and console.warn to suppress the expo-notifications error
const originalConsoleError = console.error;
console.error = (...args) => {
  const message = args.map(arg => typeof arg === 'string' ? arg : (arg instanceof Error ? arg.message : String(arg))).join(' ');
  if (message.includes('expo-notifications: Android Push notifications') || message.includes('remote notifications')) {
    // Return early to prevent the red screen error overlay
    return;
  }
  originalConsoleError(...args);
};

const originalConsoleWarn = console.warn;
console.warn = (...args) => {
  const message = args.map(arg => typeof arg === 'string' ? arg : (arg instanceof Error ? arg.message : String(arg))).join(' ');
  if (message.includes('expo-notifications: Android Push notifications') || message.includes('remote notifications')) {
    return;
  }
  originalConsoleWarn(...args);
};

// Ignore the expo-notifications warning about remote notifications removal in Expo Go (SDK 53+)
LogBox.ignoreLogs([
  'expo-notifications: Android Push notifications',
  'expo-notifications: Android Push notifications (remote notifications)',
]);

// Run the original entry point
import 'expo-router/entry';
