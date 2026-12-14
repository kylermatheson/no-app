import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useDataReady } from '../src/data';
import { Screen, Text } from '../src/ui/components';

export default function RootLayout() {
  // Phone: opens SQLite, then starts sync. Web: signs in and loads from Supabase.
  const { ready, error } = useDataReady();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="auto" />
        {error ? (
          <Screen>
            <Text variant="title">Something went wrong opening your data.</Text>
            <Text tone="textMuted">{error.message}</Text>
          </Screen>
        ) : ready ? (
          <Stack screenOptions={{ headerShown: false }} />
        ) : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
