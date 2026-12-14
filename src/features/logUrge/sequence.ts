/**
 * The breath as a small state machine, free of React so it can be tested
 * with fake timers:
 *
 *   idle ──press──▶ holding ──screen full (3.4 s)──▶ breathing ──11.4 s──▶ idle (onDone)
 *                      └──release early──▶ draining ──0.8 s──▶ idle
 *
 * The urge is saved the moment the screen is full, so it counts even if the
 * app is killed during the exhale. Letting go after that changes nothing.
 */

import { BREATH, PHASE_STARTS, PHASES, RELEASE_AT_MS, TOTAL_MS } from './phases';

export type Mode = 'idle' | 'holding' | 'breathing' | 'draining';

export type SequenceState = {
  mode: Mode;
  /** Index into PHASES while holding or breathing; -1 otherwise. */
  phase: number;
  /** Which hint shows under the button while idle. */
  hint: 'idle' | 'abort';
  /** Increments on every press that starts a breath, so views restart the fill. */
  run: number;
  /** The urge logged by this breath, once the screen is full. */
  urgeId: string | null;
};

export type SequenceDeps = {
  logUrge: () => string;
  /** The urge was saved (haptic, pulse). */
  onLogged?: (urgeId: string) => void;
  /** The breath finished: time for the intensity tap. */
  onDone: (urgeId: string) => void;
  onChange: (state: SequenceState) => void;
};

export const idleState: SequenceState = {
  mode: 'idle',
  phase: -1,
  hint: 'idle',
  run: 0,
  urgeId: null,
};

const HOLD_INDEX = PHASES.findIndex((p) => p.name === 'hold');

export function createBreathSequence(deps: SequenceDeps) {
  let state: SequenceState = idleState;
  let timers: ReturnType<typeof setTimeout>[] = [];
  /** A screen-reader activation can't hold, so it runs as if held to the end. */
  let locked = false;

  const set = (next: Partial<SequenceState>) => {
    state = { ...state, ...next };
    deps.onChange(state);
  };
  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };
  const after = (ms: number, fn: () => void) => {
    timers.push(setTimeout(fn, ms));
  };

  function drain() {
    clearTimers();
    locked = false;
    set({ mode: 'draining', phase: -1, hint: 'abort', urgeId: null });
    after(BREATH.abortDrain, () => {
      set({ mode: 'idle' });
      after(BREATH.abortHint, () => set({ hint: 'idle' }));
    });
  }

  function screenFull() {
    let id: string;
    try {
      id = deps.logUrge();
    } catch (e) {
      // A failed save (e.g. a full disk) must not crash the app or count.
      console.warn('Could not save the urge', e);
      drain();
      return;
    }
    locked = false;
    set({ mode: 'breathing', phase: HOLD_INDEX, urgeId: id });
    deps.onLogged?.(id);
  }

  function finish() {
    const id = state.urgeId;
    clearTimers();
    set({ mode: 'idle', phase: -1, urgeId: null });
    if (id) deps.onDone(id);
  }

  return {
    getState: () => state,

    /** Finger down. Returns false if a breath is already under way. */
    press(opts: { locked?: boolean } = {}): boolean {
      if (state.mode !== 'idle') return false;
      clearTimers();
      locked = !!opts.locked;
      set({ mode: 'holding', phase: 0, hint: 'idle', run: state.run + 1, urgeId: null });
      PHASE_STARTS.forEach((start, i) => {
        if (i === 0) return;
        if (start === RELEASE_AT_MS) after(start, screenFull);
        else after(start, () => set({ phase: i }));
      });
      after(TOTAL_MS, finish);
      return true;
    },

    /** Finger up. Before the screen is full this cancels; after, it does nothing. */
    release(): void {
      if (state.mode === 'holding' && !locked) drain();
    },

    dispose(): void {
      clearTimers();
    },
  };
}

export type BreathSequence = ReturnType<typeof createBreathSequence>;
