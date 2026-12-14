import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { repo, useUrges } from '../src/data';
import { flash } from '../src/features/logUrge/flash';
import { IntensityPrompt } from '../src/features/logUrge/IntensityPrompt';
import { urgesHandled } from '../src/metrics';
import { strings } from '../src/ui/strings';
import { useColors } from '../src/ui/theme';
import { space } from '../src/ui/tokens';

const ignore = () => {};

/** Shown right after the exhale ends. One tap rates the urge; Skip leaves it unrated. */
export default function Intensity() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const count = urgesHandled(useUrges());

  const close = () => {
    flash(strings.breathe.processed(count));
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const pick = (n: number) => {
    if (id) repo.rateUrge(id, n);
    Haptics.selectionAsync().catch(ignore);
    close();
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: c.background,
        alignItems: 'center',
        justifyContent: 'center',
        padding: space.lg,
      }}
    >
      <IntensityPrompt onPick={pick} onSkip={close} />
    </View>
  );
}
