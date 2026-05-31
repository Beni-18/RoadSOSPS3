import { Tabs } from 'expo-router';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCrashStore } from '../../src/store';
import { C } from '../../src/theme';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

function TabIcon({ icon, label, focused }: { icon: IoniconsName; label: string; focused: boolean }) {
  return (
    <View style={styles.tabIcon}>
      <Ionicons
        name={icon}
        size={22}
        color={focused ? C.red : C.textDim}
      />
      <Text style={[styles.label, focused && styles.labelFocused]}>{label}</Text>
    </View>
  );
}

export default function TabLayout() {
  const { isMonitoring } = useCrashStore();

  return (
    <Tabs
      screenOptions={{
        tabBarStyle: {
          backgroundColor: C.surface,
          borderTopColor: C.border,
          borderTopWidth: 1,
          height: 70,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarShowLabel: false,
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.text,
        headerTitleStyle: { fontWeight: '800', fontSize: 18, color: C.text },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'RoadSOS',
          headerRight: () => (
            <View style={styles.monitoringBadge}>
              <View style={[styles.monitoringDot, isMonitoring && styles.monitoringDotActive]} />
              <Text style={styles.monitoringText}>
                {isMonitoring ? 'Monitoring' : 'Paused'}
              </Text>
            </View>
          ),
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="shield-checkmark" label="Home" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Nearby Services',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="map" label="Map" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Incident History',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="document-text" label="History" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Emergency Profile',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="person" label="Profile" focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabIcon: { alignItems: 'center', gap: 2 },
  label: { color: C.textDim, fontSize: 10, fontWeight: '600' },
  labelFocused: { color: C.red },
  monitoringBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderWidth: 1, borderColor: C.border,
    borderRadius: 8, paddingHorizontal: 8,
    paddingVertical: 4, marginRight: 12,
  },
  monitoringDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.textDim },
  monitoringDotActive: { backgroundColor: C.green },
  monitoringText: { color: C.textSub, fontSize: 11, fontWeight: '600' },
});
