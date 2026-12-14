import { router, useIsFocused, useNavigation } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { repo, useSlips } from '../../src/data';
import { dailyQuote } from '../../src/features/home/quote';
import { BreathStage } from '../../src/features/logUrge/BreathStage';
import { flash, useFlash } from '../../src/features/logUrge/flash';
import { useBreath } from '../../src/features/logUrge/useBreath';
import { openRecovery, openRecoveryMinutes } from '../../src/metrics';
import { Text } from '../../src/ui/components';
import { strings } from '../../src/ui/strings';
import { tabBarStyle, useColors } from '../../src/ui/theme';
import { radius, space } from '../../src/ui/tokens';

export default function Home() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const focused = useIsFocused();
  const slips = useSlips();
  const notice = useFlash((s) => s.text);

  const onDone = useCallback((id: string) => {
    router.push({ pathname: '/intensity', params: { id } });
  }, []);
  const breath = useBreath(onDone);

  // The breath covers the whole screen, tab bar included.
  const breathing = breath.mode !== 'idle';
  useEffect(() => {
    navigation.setOptions({ tabBarStyle: breathing ? { display: 'none' } : tabBarStyle(c) });
  }, [navigation, breathing, c]);

  const open = openRecovery(slips);

  const grounded = () => {
    const minutes = openRecoveryMinutes(slips, new Date());
    repo.markGrounded();
    if (minutes !== null) flash(strings.grounded.backIn(minutes));
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <BreathStage
        breath={breath}
        enabled={focused}
        notice={notice}
        top={
          <View
            style={{
              marginTop: insets.top + space.lg,
              marginHorizontal: space.lg,
              padding: space.lg,
              borderRadius: radius.lg,
              backgroundColor: c.surface,
            }}
          >
            <Text style={{ textAlign: 'center', fontStyle: 'italic' }}>
              {dailyQuote(new Date())}
            </Text>
          </View>
        }
        bottom={
          <View style={{ alignItems: 'center' }}>
            {open ? (
              <Pressable
                accessibilityRole="button"
                onPress={grounded}
                style={({ pressed }) => ({
                  paddingVertical: space.sm,
                  paddingHorizontal: space.lg,
                  minHeight: 44,
                  justifyContent: 'center',
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: c.accentSoft,
                  backgroundColor: c.surface,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Text variant="label">{strings.grounded.pill}</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/slip')}
                hitSlop={8}
                style={({ pressed }) => ({
                  minHeight: 44,
                  justifyContent: 'center',
                  paddingHorizontal: space.md,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text variant="caption" tone="textMuted">
                  {strings.slip.link}
                </Text>
              </Pressable>
            )}
          </View>
        }
      />
    </View>
  );
}
