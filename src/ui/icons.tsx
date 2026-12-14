import { View, type ColorValue } from 'react-native';

/**
 * Tab icons drawn from plain views, so the tab bar needs no icon font.
 * Each takes the tint the tab bar passes in.
 */
type IconProps = { color: ColorValue; size?: number };

/** Home: the Breathe button inside its ring. */
export function HomeIcon({ color, size = 24 }: IconProps) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: size * 0.45,
          height: size * 0.45,
          borderRadius: size,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/** Journey: three bars rising. */
export function JourneyIcon({ color, size = 24 }: IconProps) {
  const bar = (h: number) => (
    <View
      style={{ width: size * 0.2, height: size * h, borderRadius: 2, backgroundColor: color }}
    />
  );
  return (
    <View
      style={{
        width: size,
        height: size,
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        paddingHorizontal: size * 0.08,
      }}
    >
      {bar(0.4)}
      {bar(0.65)}
      {bar(0.95)}
    </View>
  );
}

/** Profile: a head and shoulders. */
export function ProfileIcon({ color, size = 24 }: IconProps) {
  return (
    <View
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'space-between' }}
    >
      <View
        style={{
          width: size * 0.42,
          height: size * 0.42,
          borderRadius: size,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          width: size * 0.8,
          height: size * 0.42,
          borderTopLeftRadius: size,
          borderTopRightRadius: size,
          backgroundColor: color,
        }}
      />
    </View>
  );
}
