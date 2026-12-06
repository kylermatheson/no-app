import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { View } from 'react-native';

import { repo } from '../src/data';
import { lifeRatingHeadline, urgesHandled } from '../src/metrics';
import { useSyncState } from '../src/sync/session';
import { Screen, Text } from '../src/ui/components';
import { strings } from '../src/ui/strings';
import { space } from '../src/ui/tokens';

/**
 * Placeholder home for M0: proves the data layer, live queries and metrics
 * are wired end to end. The hold-to-log interaction arrives in M1 (NO-36).
 */
export default function Home() {
  const { data: urges } = useLiveQuery(repo.urges());
  const { data: ratings } = useLiveQuery(repo.lifeRatings());
  const status = useSyncState((s) => s.status);

  const count = urgesHandled(urges);
  const headline = lifeRatingHeadline(ratings);

  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.md }}>
        <Text variant="caption" tone="textMuted">
          {headline ? `Life this week: ${headline.latest}/10` : strings.home.lifeRatingEmpty}
        </Text>
        <Text variant="display">{count}</Text>
        <Text tone="textMuted">{strings.home.urgesHandled(count)}</Text>
      </View>
      <Text variant="caption" tone="textMuted" style={{ textAlign: 'center' }}>
        {status === 'offline' ? strings.sync.offline : strings.home.holdHint}
      </Text>
    </Screen>
  );
}
