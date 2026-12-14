import { BREATH, breathAt, PHASES, RELEASE_AT_MS, TOTAL_MS } from './phases';
import { createBreathSequence, type SequenceState } from './sequence';

function setup() {
  let n = 0;
  const logUrge = jest.fn(() => `urge-${++n}`);
  const onLogged = jest.fn();
  const onDone = jest.fn();
  const states: SequenceState[] = [];
  const seq = createBreathSequence({ logUrge, onLogged, onDone, onChange: (s) => states.push(s) });
  return { seq, logUrge, onLogged, onDone, states };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('breath phases', () => {
  it('match the spec: screen full at 3.4 s, whole breath 11.4 s', () => {
    expect(RELEASE_AT_MS).toBe(3400);
    expect(TOTAL_MS).toBe(11400);
    expect(PHASES.map((p) => p.seconds)).toEqual([2.4, 0.2, 0.8, 0.4, 6.8, 0.8]);
  });

  it('fills to 80% on the first inhale, 100% on the second, then drains to 0', () => {
    expect(breathAt(0).fill).toBe(0);
    expect(breathAt(2400).fill).toBeCloseTo(0.8);
    expect(breathAt(2500).fill).toBeCloseTo(0.8); // pause: no fall
    expect(breathAt(3400).fill).toBeCloseTo(1);
    expect(breathAt(3800).fill).toBeCloseTo(1);
    expect(breathAt(3800 + 3400).fill).toBeCloseTo(0.5);
    expect(breathAt(10600).fill).toBeCloseTo(0);
    expect(breathAt(TOTAL_MS + 1).fill).toBe(0);
  });

  it('names the phase at a given time', () => {
    expect(breathAt(100).phase.name).toBe('inhale1');
    expect(breathAt(2450).phase.name).toBe('pause');
    expect(breathAt(3000).phase.name).toBe('inhale2');
    expect(breathAt(3500).phase.name).toBe('hold');
    expect(breathAt(5000).phase.name).toBe('exhale');
    expect(breathAt(11000).phase.name).toBe('rest');
  });
});

describe('breath sequence', () => {
  it('holding until the screen is full logs exactly one urge', () => {
    const { seq, logUrge, onLogged } = setup();
    seq.press();
    jest.advanceTimersByTime(RELEASE_AT_MS - 1);
    expect(logUrge).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(logUrge).toHaveBeenCalledTimes(1);
    expect(onLogged).toHaveBeenCalledWith('urge-1');
    expect(seq.getState()).toMatchObject({ mode: 'breathing', urgeId: 'urge-1' });
  });

  it('releasing at 3.3 s logs nothing and drains back in 0.8 s', () => {
    const { seq, logUrge } = setup();
    seq.press();
    jest.advanceTimersByTime(3300);
    seq.release();
    expect(seq.getState()).toMatchObject({ mode: 'draining', hint: 'abort' });
    jest.advanceTimersByTime(BREATH.abortDrain);
    expect(seq.getState()).toMatchObject({ mode: 'idle', hint: 'abort' });
    jest.advanceTimersByTime(BREATH.abortHint);
    expect(seq.getState().hint).toBe('idle');
    jest.advanceTimersByTime(TOTAL_MS);
    expect(logUrge).not.toHaveBeenCalled();
  });

  it('letting go after the screen is full does not cut the exhale short', () => {
    const { seq, onDone } = setup();
    seq.press();
    jest.advanceTimersByTime(RELEASE_AT_MS + 10);
    seq.release();
    expect(seq.getState().mode).toBe('breathing');
    jest.advanceTimersByTime(TOTAL_MS - RELEASE_AT_MS - 11);
    expect(onDone).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(onDone).toHaveBeenCalledWith('urge-1');
    expect(seq.getState()).toMatchObject({ mode: 'idle', urgeId: null });
  });

  it('steps through every phase in order', () => {
    const { seq, states } = setup();
    seq.press();
    jest.advanceTimersByTime(TOTAL_MS);
    const phases = states.map((s) => s.phase).filter((p, i, a) => p !== a[i - 1]);
    expect(phases).toEqual([0, 1, 2, 3, 4, 5, -1]);
  });

  it('a second press cannot start until the breath is over', () => {
    const { seq, logUrge } = setup();
    expect(seq.press()).toBe(true);
    jest.advanceTimersByTime(5000);
    expect(seq.press()).toBe(false);
    jest.advanceTimersByTime(TOTAL_MS);
    expect(logUrge).toHaveBeenCalledTimes(1);
    expect(seq.press()).toBe(true);
  });

  it('cannot start a new press while draining', () => {
    const { seq } = setup();
    seq.press();
    seq.release();
    expect(seq.press()).toBe(false);
    jest.advanceTimersByTime(BREATH.abortDrain);
    expect(seq.press()).toBe(true);
    expect(seq.getState().hint).toBe('idle');
  });

  it('a screen-reader activation runs the whole breath without holding', () => {
    const { seq, logUrge, onDone } = setup();
    seq.press({ locked: true });
    seq.release();
    jest.advanceTimersByTime(TOTAL_MS);
    expect(logUrge).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('a failed save logs nothing, drains, and does not crash', () => {
    const { seq, logUrge, onLogged, onDone } = setup();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    logUrge.mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    seq.press();
    jest.advanceTimersByTime(TOTAL_MS);
    expect(onLogged).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    expect(seq.getState().mode).toBe('idle');
    warn.mockRestore();
  });
});
