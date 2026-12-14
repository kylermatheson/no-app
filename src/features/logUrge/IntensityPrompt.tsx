import { Pressable, View } from 'react-native';

import { Scale, Text } from '../../ui/components';
import { strings } from '../../ui/strings';
import { space } from '../../ui/tokens';

type Props = {
  onPick: (value: number) => void;
  onSkip: () => void;
};

/** The 1–10 intensity row shown after every breath, with Skip. No timeout. */
export function IntensityPrompt({ onPick, onSkip }: Props) {
  return (
    <View style={{ gap: space.lg, width: '100%', maxWidth: 520 }}>
      <Text variant="title" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
        {strings.intensity.prompt}
      </Text>
      <Scale onPick={onPick} lowLabel={strings.intensity.low} highLabel={strings.intensity.high} />
      <Pressable
        accessibilityRole="button"
        onPress={onSkip}
        hitSlop={8}
        style={({ pressed }) => ({
          alignSelf: 'center',
          minHeight: 44,
          justifyContent: 'center',
          paddingHorizontal: space.lg,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text tone="textMuted">{strings.intensity.skip}</Text>
      </Pressable>
    </View>
  );
}
