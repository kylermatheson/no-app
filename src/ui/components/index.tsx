import type { ReactNode } from 'react';
import {
  Pressable,
  Text as RNText,
  View,
  type PressableProps,
  type TextProps as RNTextProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColors } from '../theme';
import { font, radius, space, type, type ColorToken, type TypeToken } from '../tokens';

// ── Text ───────────────────────────────────────────────────────────────────

type TextProps = RNTextProps & { variant?: TypeToken; tone?: ColorToken };

export function Text({ variant = 'body', tone = 'text', style, ...rest }: TextProps) {
  const c = useColors();
  return (
    <RNText style={[type[variant], { color: c[tone], fontFamily: font.family }, style]} {...rest} />
  );
}

// ── Screen ─────────────────────────────────────────────────────────────────

export function Screen({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
      <View style={{ flex: 1, padding: space.lg }}>{children}</View>
    </SafeAreaView>
  );
}

// ── Button ─────────────────────────────────────────────────────────────────

type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  kind?: 'primary' | 'quiet';
};

export function Button({ label, kind = 'primary', style, ...rest }: ButtonProps) {
  const c = useColors();
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      style={(state) => [
        {
          paddingVertical: space.sm + 4,
          paddingHorizontal: space.lg,
          borderRadius: radius.pill,
          alignItems: 'center',
          backgroundColor: primary ? c.accent : 'transparent',
          borderWidth: primary ? 0 : 1,
          borderColor: c.border,
          opacity: state.pressed ? 0.7 : 1,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
    >
      <Text variant="label" tone={primary ? 'onAccent' : 'text'}>
        {label}
      </Text>
    </Pressable>
  );
}

// ── Scale (1–10) ───────────────────────────────────────────────────────────

type ScaleProps = {
  onPick: (value: number) => void;
  lowLabel?: string;
  highLabel?: string;
  /** Height of the tallest target; the shortest is 44 pt, the minimum touch target. */
  maxHeight?: number;
};

const MIN_TARGET = 44;

/** Ten targets that get taller from 1 to 10. One tap picks a value. */
export function Scale({ onPick, lowLabel, highLabel, maxHeight = 88 }: ScaleProps) {
  const c = useColors();
  const values = Array.from({ length: 10 }, (_, i) => i + 1);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.xs }}>
        {values.map((n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`${n} of 10`}
            hitSlop={4}
            onPress={() => onPick(n)}
            style={({ pressed }) => ({
              flex: 1,
              height: MIN_TARGET + (maxHeight - MIN_TARGET) * ((n - 1) / 9),
              borderRadius: radius.sm,
              backgroundColor: pressed ? c.accent : c.accentSoft,
              justifyContent: 'flex-end',
              alignItems: 'center',
              paddingBottom: space.xs,
            })}
          >
            <Text variant="caption" tone="onAccent">
              {n}
            </Text>
          </Pressable>
        ))}
      </View>
      {(lowLabel || highLabel) && (
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xs }}
        >
          <Text variant="caption" tone="textMuted">
            {lowLabel}
          </Text>
          <Text variant="caption" tone="textMuted">
            {highLabel}
          </Text>
        </View>
      )}
    </View>
  );
}
