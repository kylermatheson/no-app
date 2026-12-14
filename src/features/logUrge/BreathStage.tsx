import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
  type EasingFunction,
} from 'react-native-reanimated';

import { Text } from '../../ui/components';
import { strings } from '../../ui/strings';
import { font, palette } from '../../ui/tokens';
import { BREATH, PHASES, RELEASE_AT_MS, type Ease } from './phases';
import type { SequenceState } from './sequence';
import { useHoldKeys } from './useHoldKeys';

/** Button geometry from the spec: 160 pt circle inside a 190 pt ring. */
const R = 80;
const RING_R = 95;

const EASING: Record<Ease, EasingFunction> = {
  linear: Easing.linear,
  sineInOut: Easing.inOut(Easing.sin),
  cubicOut: Easing.out(Easing.cubic),
  quadInOut: Easing.inOut(Easing.quad),
};

// The fill is the breath itself, so it plays even with Reduce Motion
// (the spec keeps the same fill and timings; only the pulse and ring go).
const NEVER = ReduceMotion.Never;

type Props = {
  breath: SequenceState & {
    press: () => void;
    release: () => void;
    activate: () => void;
  };
  /**
   * False while another screen covers Home (e.g. the intensity overlay), so
   * a focused button can't start a breath from the keyboard behind it.
   */
  enabled: boolean;
  /** Shown under the button instead of the hint for a moment (e.g. the new count). */
  notice: string | null;
  /** Home content above the button (the quote card). Fades out during a breath. */
  top?: ReactNode;
  /** Home content below the hint (slip link, grounded pill). Fades out during a breath. */
  bottom?: ReactNode;
};

/**
 * Home's stage: the Breathe button, and the flat blue fill that rises with
 * two inhales and drains with one long exhale. Text the fill covers turns
 * white: each line is drawn twice, navy on the page and white inside the
 * fill, which clips it.
 */
export function BreathStage({ breath, enabled, notice, top, bottom }: Props) {
  const { width: W, height: H } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const { mode, run, phase, hint, release } = breath;
  const { press: rawPress, activate: rawActivate } = breath;
  const press = useCallback(() => {
    if (enabled) rawPress();
  }, [enabled, rawPress]);
  const activate = useCallback(() => {
    if (enabled) rawActivate();
  }, [enabled, rawActivate]);

  const geo = useMemo(() => {
    const btnY = H * 0.56;
    const capSize = Math.max(22, Math.min(40, Math.min(W, H) * 0.065));
    const capY = Math.min(H * 0.24, btnY - R * 1.19 - capSize * 1.4);
    return { btnY, capSize, capY, hintY: btnY + RING_R + 26 };
  }, [W, H]);

  const level = useSharedValue(0); // screen fill, 0–1
  const prog = useSharedValue(0); // hold progress toward "screen full", 0–1
  const pressed = useSharedValue(0);
  const pulse = useSharedValue(0);
  const letGo = useSharedValue(0);
  const idleUi = useSharedValue(1); // home content and hint

  useEffect(() => {
    if (mode === 'holding') {
      level.value = 0;
      level.value = withSequence(
        ...PHASES.map((p) =>
          withTiming(p.fill, {
            duration: p.seconds * 1000,
            easing: EASING[p.ease],
            reduceMotion: NEVER,
          }),
        ),
      );
      prog.value = 0;
      prog.value = withTiming(1, {
        duration: RELEASE_AT_MS,
        easing: Easing.linear,
        reduceMotion: NEVER,
      });
      idleUi.value = withTiming(0, { duration: BREATH.captionFade, reduceMotion: NEVER });
    } else if (mode === 'draining') {
      cancelAnimation(level);
      level.value = withTiming(0, {
        duration: BREATH.abortDrain,
        easing: Easing.out(Easing.cubic),
        reduceMotion: NEVER,
      });
      prog.value = withTiming(0, { duration: BREATH.abortDrain, reduceMotion: NEVER });
    } else if (mode === 'breathing') {
      if (!reduceMotion) {
        pulse.value = 0;
        pulse.value = withTiming(1, { duration: BREATH.pulse, easing: Easing.linear });
        letGo.value = 0;
        letGo.value = withTiming(1, { duration: BREATH.letGoRing, easing: Easing.linear });
      }
    } else {
      level.value = withTiming(0, { duration: 100, reduceMotion: NEVER });
      prog.value = withTiming(0, { duration: 300, reduceMotion: NEVER });
      idleUi.value = withTiming(1, { duration: 500, reduceMotion: NEVER });
    }
    // `run` restarts the fill even if two breaths' modes match.
  }, [mode, run, reduceMotion, level, prog, pulse, letGo, idleUi]);

  const fillStyle = useAnimatedStyle(() => ({ height: level.value * H }));
  const idleStyle = useAnimatedStyle(() => ({ opacity: idleUi.value }));
  const dryRingStyle = useAnimatedStyle(() => ({ opacity: 0.2 + 0.8 * prog.value }));
  const wetRingStyle = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * prog.value }));
  const pulseStyle = useAnimatedStyle(() => ({
    opacity: pulse.value > 0 && pulse.value < 1 ? 0.22 * Math.sin(Math.PI * pulse.value) : 0,
  }));
  const letGoStyle = useAnimatedStyle(() => {
    const size = 2 * RING_R * (1 + letGo.value * 1.6);
    return {
      opacity: letGo.value > 0 && letGo.value < 1 ? 0.9 * (1 - letGo.value) : 0,
      width: size,
      height: size,
      borderRadius: size / 2,
      left: W / 2 - size / 2,
      top: geo.btnY - size / 2,
    };
  });
  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - BREATH.pressScale) * pressed.value }],
  }));

  const captionKey = mode === 'holding' || mode === 'breathing' ? PHASES[phase]?.caption : null;
  const caption = captionKey ? strings.breathe.captions[captionKey] : null;
  const hintText = notice ?? (hint === 'abort' ? strings.breathe.hintAbort : strings.breathe.hint);

  /** Caption, hint and ring: drawn once on the page and once inside the fill. */
  const layer = (wet: boolean) => (
    <>
      {caption ? (
        <Animated.View
          key={`${captionKey}-${run}`}
          entering={FadeIn.duration(BREATH.captionFade)}
          exiting={FadeOut.duration(BREATH.captionFade)}
          style={[styles.caption, { top: geo.capY - geo.capSize * 1.25, width: W }]}
        >
          <Text
            style={{
              fontSize: geo.capSize,
              lineHeight: geo.capSize * 1.25,
              textAlign: 'center',
              color: wet ? palette.white : palette.ink,
            }}
          >
            {caption}
          </Text>
        </Animated.View>
      ) : null}
      <Animated.View
        style={[
          styles.ring,
          { left: W / 2 - RING_R, top: geo.btnY - RING_R },
          { borderColor: wet ? palette.white : palette.oceanSoft },
          wet ? wetRingStyle : dryRingStyle,
        ]}
      />
      <Animated.View style={[styles.hint, { top: geo.hintY - 9, width: W }, idleStyle]}>
        <Text
          variant="caption"
          accessibilityLiveRegion="polite"
          style={{
            textAlign: 'center',
            letterSpacing: 1,
            color: wet ? 'rgba(255,255,255,0.8)' : 'rgba(26,43,51,0.55)',
          }}
        >
          {hintText}
        </Text>
      </Animated.View>
    </>
  );

  const buttonRef = useRef<ViewInstance>(null);
  useHoldKeys(buttonRef, press, release);

  const gesture = useMemo(
    () =>
      Gesture.Manual()
        .runOnJS(true)
        // A press within 1.25× the button's radius starts the hold.
        .hitSlop(R * 0.25)
        .onTouchesDown((_e, manager) => {
          manager.activate();
          pressed.set(withTiming(1, { duration: 80 }));
          press();
        })
        .onTouchesUp((e, manager) => {
          if (e.numberOfTouches === 0) manager.end();
        })
        .onTouchesCancelled((_e, manager) => manager.fail())
        .onFinalize(() => {
          pressed.set(withTiming(0, { duration: 120 }));
          release();
        }),
    [press, release, pressed],
  );

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Home content: hidden under the fill and faded during a breath. */}
      <Animated.View
        style={[StyleSheet.absoluteFill, idleStyle]}
        pointerEvents={mode === 'idle' ? 'box-none' : 'none'}
      >
        {top}
        <View style={{ position: 'absolute', top: geo.hintY + 28, left: 0, right: 0 }}>
          {bottom}
        </View>
      </Animated.View>

      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {layer(false)}
      </View>

      <Animated.View style={[styles.fill, fillStyle]} pointerEvents="none">
        {/* The white copy is visual only: screen readers get the page copy once. */}
        <View
          style={[styles.wet, { height: H }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          aria-hidden
        >
          {layer(true)}
        </View>
      </Animated.View>

      <Animated.View
        style={[StyleSheet.absoluteFill, styles.pulse, pulseStyle]}
        pointerEvents="none"
      />
      <Animated.View style={[styles.letGo, letGoStyle]} pointerEvents="none" />

      <GestureDetector gesture={gesture}>
        <Animated.View
          ref={buttonRef}
          accessible
          focusable
          accessibilityRole="button"
          accessibilityLabel={strings.breathe.a11yLabel}
          accessibilityHint={strings.breathe.a11yHint}
          accessibilityState={{ disabled: mode !== 'idle' }}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'activate') activate();
          }}
          style={[styles.button, { left: W / 2 - R, top: geo.btnY - R }, buttonStyle]}
        >
          <Text
            selectable={false}
            style={{ color: palette.white, fontFamily: font.family, fontSize: 26, lineHeight: 32 }}
          >
            {strings.breathe.button}
          </Text>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  caption: { position: 'absolute', left: 0, paddingHorizontal: '8%', alignItems: 'center' },
  ring: {
    position: 'absolute',
    width: RING_R * 2,
    height: RING_R * 2,
    borderRadius: RING_R,
    borderWidth: 2,
  },
  hint: { position: 'absolute', left: 0, alignItems: 'center' },
  fill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    backgroundColor: palette.ocean,
  },
  wet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  pulse: { backgroundColor: palette.white },
  letGo: { position: 'absolute', borderWidth: 2, borderColor: palette.white },
  button: {
    position: 'absolute',
    width: R * 2,
    height: R * 2,
    borderRadius: R,
    backgroundColor: palette.oceanSoft,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 4px 16px rgba(127,185,212,0.35)',
  },
});
