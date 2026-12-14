import { View } from 'react-native';

import { useUrges } from '../../src/data';
import { urgesHandled } from '../../src/metrics';
import { Screen, Text } from '../../src/ui/components';
import { strings } from '../../src/ui/strings';
import { useColors } from '../../src/ui/theme';
import { radius, space } from '../../src/ui/tokens';

/** M1: the lifetime card. This week and the charts arrive in M3. */
export default function Journey() {
  const c = useColors();
  const count = urgesHandled(useUrges());
  return (
    <Screen>
      <View
        style={{
          padding: space.lg,
          borderRadius: radius.lg,
          backgroundColor: c.surface,
          alignItems: 'center',
          gap: space.xs,
        }}
      >
        {count > 0 ? (
          <>
            <Text variant="display">{count}</Text>
            <Text tone="textMuted">{strings.journey.lifetime(count)}</Text>
          </>
        ) : (
          <Text tone="textMuted" style={{ textAlign: 'center' }}>
            {strings.journey.lifetimeEmpty}
          </Text>
        )}
      </View>
    </Screen>
  );
}
