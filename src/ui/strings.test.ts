import { formatDuration, strings } from './strings';

describe('formatDuration', () => {
  it.each([
    [0, '1 min'],
    [0.4, '1 min'],
    [45, '45 min'],
    [60, '1 h'],
    [200, '3 h 20 min'],
    [1440, '1 d'],
    [1440 * 2 + 250, '2 d 4 h'],
  ])('%p minutes → %p', (m, out) => expect(formatDuration(m)).toBe(out));
});

describe('copy rules', () => {
  // Values only, so key names like `noStreaks` don't count.
  const values = (o: unknown): string[] =>
    typeof o === 'string'
      ? [o]
      : o && typeof o === 'object'
        ? Object.values(o).flatMap(values)
        : [];
  const all = values(strings).join(' ').toLowerCase();

  it('uses no shame or clinical words', () => {
    for (const word of ['relapse', 'failure', 'clean', 'streak']) {
      // "no streaks" in About is the one allowed mention.
      const hits = all.split(word).length - 1;
      expect(word === 'streak' ? hits <= 1 : hits === 0).toBe(true);
    }
  });

  it('has no exclamation marks', () => expect(all.includes('!')).toBe(false));

  it('counts urges as processed', () => {
    expect(strings.breathe.processed(1)).toBe('1 urge processed');
    expect(strings.breathe.processed(312)).toBe('312 urges processed');
  });
});
