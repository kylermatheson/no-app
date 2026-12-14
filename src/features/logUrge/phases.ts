/**
 * The breath: a physiological sigh. Two inhales fill the screen, one long
 * exhale drains it. Ported from the "Physiological sigh" prototype; the
 * spec (App spec: v2 screens) wins wherever the two disagree.
 *
 * This is the one place breath timing lives. The Reanimated animation, the
 * sequence timers and the captions all read from here, on iOS and web.
 */

export type Ease = 'linear' | 'sineInOut' | 'cubicOut' | 'quadInOut';
export type CaptionKey = 'inhale1' | 'inhale2' | 'exhale' | null;

export type Phase = {
  name: 'inhale1' | 'pause' | 'inhale2' | 'hold' | 'exhale' | 'rest';
  /** Seconds. */
  seconds: number;
  /** Screen fill at the end of the phase, 0–1. */
  fill: number;
  ease: Ease;
  caption: CaptionKey;
};

export const PHASES: readonly Phase[] = [
  { name: 'inhale1', seconds: 2.4, fill: 0.8, ease: 'sineInOut', caption: 'inhale1' },
  { name: 'pause', seconds: 0.2, fill: 0.8, ease: 'linear', caption: 'inhale1' },
  { name: 'inhale2', seconds: 0.8, fill: 1, ease: 'cubicOut', caption: 'inhale2' },
  { name: 'hold', seconds: 0.4, fill: 1, ease: 'linear', caption: 'inhale2' },
  { name: 'exhale', seconds: 6.8, fill: 0, ease: 'quadInOut', caption: 'exhale' },
  { name: 'rest', seconds: 0.8, fill: 0, ease: 'linear', caption: null },
];

/** Other breath timings, in ms. */
export const BREATH = {
  /** The fill drains back this fast after an early release. */
  abortDrain: 800,
  /** How long "hold until the screen is full" stays before the hint resets. */
  abortHint: 2400,
  /** Caption crossfade. */
  captionFade: 300,
  /** The white pulse when the screen is full. */
  pulse: 1250,
  /** The ring that opens outward when the screen is full. */
  letGoRing: 1650,
  /** How long "{n} urges processed" or "Back in …" shows on Home. */
  flash: 3000,
  /** Button scale while pressed. */
  pressScale: 0.93,
} as const;

const ms = (s: number) => Math.round(s * 1000);

/** Start of each phase, in ms from the start of the breath. */
export const PHASE_STARTS: readonly number[] = PHASES.reduce<number[]>(
  (acc, p, i) => [...acc, i === 0 ? 0 : acc[i - 1]! + ms(PHASES[i - 1]!.seconds)],
  [],
);

/** The whole breath, in ms (11.4 s). */
export const TOTAL_MS = PHASE_STARTS.at(-1)! + ms(PHASES.at(-1)!.seconds);

/**
 * The screen is full at the start of Hold (3.4 s). Releasing before this
 * cancels; reaching it logs the urge.
 */
export const RELEASE_AT_MS = PHASE_STARTS[PHASES.findIndex((p) => p.name === 'hold')]!;

export const EASE: Record<Ease, (t: number) => number> = {
  linear: (t) => t,
  sineInOut: (t) => 0.5 - Math.cos(Math.PI * t) / 2,
  cubicOut: (t) => 1 - (1 - t) ** 3,
  quadInOut: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
};

/** The phase at `t` ms into the breath, and the screen fill there. */
export function breathAt(t: number): { phase: Phase; index: number; fill: number } {
  let from = 0;
  for (let i = 0; i < PHASES.length; i++) {
    const p = PHASES[i]!;
    const start = PHASE_STARTS[i]!;
    const dur = ms(p.seconds);
    if (t < start + dur) {
      const k = Math.max(0, (t - start) / dur);
      return { phase: p, index: i, fill: from + (p.fill - from) * EASE[p.ease](k) };
    }
    from = p.fill;
  }
  const last = PHASES.length - 1;
  return { phase: PHASES[last]!, index: last, fill: 0 };
}
