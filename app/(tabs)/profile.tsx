import Constants from 'expo-constants';
import { ScrollView, View } from 'react-native';

import { useSyncState } from '../../src/sync/session';
import { Screen, Text } from '../../src/ui/components';
import { strings } from '../../src/ui/strings';
import { space } from '../../src/ui/tokens';

/** M1: sync status and About. Reminders arrive in M4. */
export default function Profile() {
  const status = useSyncState((s) => s.status);
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: space.xl }}>
        <View style={{ gap: space.sm }}>
          <Text variant="label">{strings.profile.dataTitle}</Text>
          <Text tone="textMuted">{strings.sync[status]}</Text>
        </View>
        <View style={{ gap: space.sm }}>
          <Text variant="label">{strings.profile.aboutTitle}</Text>
          <Text>{strings.profile.aboutHow}</Text>
          <Text>{strings.profile.noStreaks}</Text>
          <Text variant="caption" tone="textMuted">
            {strings.profile.version(Constants.expoConfig?.version ?? '')}
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
