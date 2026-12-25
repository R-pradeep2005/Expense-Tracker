import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme';

const TABS = [
  { name: 'index', title: 'Trans.', icon: 'book-outline' },
  { name: 'stats', title: 'Stats', icon: 'bar-chart-outline' },
  { name: 'categories', title: 'Categories', icon: 'grid-outline' },
  { name: 'more', title: 'More', icon: 'ellipsis-horizontal' },
] as const;

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.sunken, borderTopColor: colors.border, height: 62 + bottom, paddingTop: 4 },
        tabBarLabelStyle: { fontSize: 12 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{ title, tabBarIcon: ({ focused, size }) => <Ionicons name={icon} size={size} color={focused ? colors.accent : colors.muted} /> }}
        />
      ))}
    </Tabs>
  );
}
