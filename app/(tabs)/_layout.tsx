import { Tabs } from 'expo-router';

import { HomeIcon, JourneyIcon, ProfileIcon } from '../../src/ui/icons';
import { strings } from '../../src/ui/strings';
import { tabBarStyle, useColors } from '../../src/ui/theme';
import { font } from '../../src/ui/tokens';

export default function TabLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.textMuted,
        tabBarLabelStyle: { fontFamily: font.family },
        tabBarStyle: tabBarStyle(c),
        sceneStyle: { backgroundColor: c.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: strings.tabs.home,
          tabBarIcon: ({ color }) => <HomeIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="journey"
        options={{
          title: strings.tabs.journey,
          tabBarIcon: ({ color }) => <JourneyIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: strings.tabs.profile,
          tabBarIcon: ({ color }) => <ProfileIcon color={color} />,
        }}
      />
    </Tabs>
  );
}
