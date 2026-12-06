import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import migrations from '../drizzle/migrations';
import { db } from '../src/db/client';
import { startSync } from '../src/sync/runner';
import { Screen, Text } from '../src/ui/components';

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);

  // Sync starts only once the local database is ready.
  useEffect(() => (success ? startSync() : undefined), [success]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="auto" />
        {error ? (
          <Screen>
            <Text variant="title">Something went wrong opening your data.</Text>
            <Text tone="textMuted">{error.message}</Text>
          </Screen>
        ) : success ? (
          <Stack screenOptions={{ headerShown: false }} />
        ) : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
