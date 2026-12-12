/** Durations for the hold and bloom sequence, in milliseconds. */
export const TIMING = {
  HOLD: 1500,
  BLOOM: 1000,
  DWELL: 1500,
  RECEDE: 900,
} as const;

export type Phase = "IDLE" | "HOLDING" | "BLOOM" | "DWELL" | "CELEBRATE" | "RECEDE";

export const TRIGGERS = ["Stress", "Boredom", "Loneliness", "Late night"] as const;
