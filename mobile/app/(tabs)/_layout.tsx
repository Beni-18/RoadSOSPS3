import { Tabs } from 'expo-router';
import { View, Text, StyleSheet } from 'react-native';
import { useCrashStore } from '../../src/store';

function TabIcon({ icon, label, focused }: { icon: string; label: string; focused: boolean }) {
  return (
    <View style={styles.tabIcon}>
      <Text style={[styles.icon, focused && styles.iconFocused]}>{icon}</Text>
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
          backgroundColor: '#0F172A',
          borderTopColor: '#1E293B',
          borderTopWidth: 1,
          height: 70,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarShowLabel: false,
        headerStyle: { backgroundColor: '#0F172A' },
        headerTintColor: '#F1F5F9',
        headerTitleStyle: { fontWeight: '800', fontSize: 18 },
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
            <TabIcon icon="🛡️" label="Home" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Nearby Services',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="🗺️" label="Map" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Incident History',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="📋" label="History" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Emergency Profile',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="👤" label="Profile" focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabIcon: { alignItems: 'center', gap: 2 },
  icon: { fontSize: 22, opacity: 0.5 },
  iconFocused: { opacity: 1 },
  label: { color: '#475569', fontSize: 10, fontWeight: '600' },
  labelFocused: { color: '#60A5FA' },
  monitoringBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#1E293B', borderRadius: 8, paddingHorizontal: 8,
    paddingVertical: 4, marginRight: 12,
  },
  monitoringDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#374151' },
  monitoringDotActive: { backgroundColor: '#22C55E' },
  monitoringText: { color: '#94A3B8', fontSize: 11, fontWeight: '600' },
});
