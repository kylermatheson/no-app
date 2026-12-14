import { create } from 'zustand';

import { BREATH } from './phases';

/**
 * A short line under the Breathe button ("312 urges processed",
 * "Back in 3 h 20 min.") that shows for a few seconds, then settles.
 */
type FlashState = { text: string | null; id: number };

export const useFlash = create<FlashState>(() => ({ text: null, id: 0 }));

let timer: ReturnType<typeof setTimeout> | null = null;

export function flash(text: string, ms: number = BREATH.flash) {
  if (timer) clearTimeout(timer);
  useFlash.setState((s) => ({ text, id: s.id + 1 }));
  timer = setTimeout(() => {
    timer = null;
    useFlash.setState({ text: null });
  }, ms);
}
