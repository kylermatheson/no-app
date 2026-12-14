import {
  intensityRollingSeries,
  intensityWindow,
  lifeRatingHeadline,
  lifeRatingSeries,
  lifeRatingTrend,
  median,
  openRecovery,
  openRecoveryMinutes,
  recoveryDurations,
  recoveryMedianByPeriod,
  urgesHandled,
  weekStartFor,
} from './index';

const NOW = new Date('2026-12-06T20:00:00Z');
const daysAgo = (n: number, h = 0) =>
  new Date(NOW.getTime() - n * 86_400_000 - h * 3_600_000).toISOString();

describe('urgesHandled', () => {
  it('is 0 with no data', () => expect(urgesHandled([])).toBe(0));
  it('counts every live urge, rated or not', () => {
    expect(
      urgesHandled([
        { loggedAt: daysAgo(1), intensity: 5 },
        { loggedAt: daysAgo(2), intensity: null },
        { loggedAt: daysAgo(3), intensity: 7, deletedAt: daysAgo(0) },
      ]),
    ).toBe(2);
  });
});

describe('intensityWindow', () => {
  it('returns null average and zero counts with no data', () => {
    expect(intensityWindow([], NOW, 7)).toEqual({ average: null, rated: 0, total: 0 });
  });
  it('averages only rated urges, but counts all urges in the window', () => {
    const w = intensityWindow(
      [
        { loggedAt: daysAgo(1), intensity: 8 },
        { loggedAt: daysAgo(2), intensity: 4 },
        { loggedAt: daysAgo(3), intensity: null },
        { loggedAt: daysAgo(10), intensity: 10 }, // outside 7 days
      ],
      NOW,
      7,
    );
    expect(w).toEqual({ average: 6, rated: 2, total: 3 });
  });
  it('is null when every urge in the window is unrated', () => {
    expect(intensityWindow([{ loggedAt: daysAgo(1), intensity: null }], NOW, 7).average).toBeNull();
  });
});

describe('intensityRollingSeries', () => {
  it('returns one point per day with gaps as null', () => {
    const series = intensityRollingSeries([{ loggedAt: daysAgo(0), intensity: 6 }], NOW, 3, 1);
    expect(series).toHaveLength(3);
    expect(series.at(-1)).toEqual({ date: '2026-12-06', average: 6 });
    expect(series[0]!.average).toBeNull();
  });
});

describe('recovery', () => {
  const slips = [
    { id: 'a', loggedAt: daysAgo(20), recoveredAt: daysAgo(17) }, // 3 days
    { id: 'b', loggedAt: daysAgo(5, 3), recoveredAt: daysAgo(5) }, // 3 hours
    { id: 'c', loggedAt: daysAgo(1), recoveredAt: null }, // open
    { id: 'd', loggedAt: daysAgo(2), recoveredAt: daysAgo(1), deletedAt: daysAgo(0) },
  ];

  it('measures closed clocks only, oldest first', () => {
    expect(recoveryDurations(slips).map((r) => [r.slipId, r.minutes])).toEqual([
      ['a', 3 * 24 * 60],
      ['b', 180],
    ]);
  });

  it('finds the open clock', () => {
    expect(openRecovery(slips)?.id).toBe('c');
    expect(openRecovery([])).toBeNull();
  });

  it('measures the open clock up to now', () => {
    expect(openRecoveryMinutes(slips, NOW)).toBe(24 * 60);
    expect(openRecoveryMinutes([], NOW)).toBeNull();
    expect(openRecoveryMinutes([{ id: 'x', loggedAt: daysAgo(-1), recoveredAt: null }], NOW)).toBe(
      0,
    );
  });

  it('takes the median per 4-week period', () => {
    const periods = recoveryMedianByPeriod(slips, NOW, 2);
    expect(periods).toHaveLength(2);
    expect(periods[1]).toMatchObject({ count: 2, medianMinutes: (4320 + 180) / 2 });
    expect(periods[0]).toMatchObject({ count: 0, medianMinutes: null });
  });

  it('never returns a negative duration', () => {
    const r = recoveryDurations([{ id: 'x', loggedAt: daysAgo(1), recoveredAt: daysAgo(2) }]);
    expect(r[0]!.minutes).toBe(0);
  });
});

describe('life rating', () => {
  const ratings = [
    { weekStart: '2026-11-08', rating: 4 },
    { weekStart: '2026-11-15', rating: 5 },
    { weekStart: '2026-11-22', rating: 5 },
    { weekStart: '2026-11-29', rating: 6 },
    { weekStart: '2026-12-06', rating: 8 },
  ];

  it('sorts by week and keeps the last entry for a repeated week', () => {
    const s = lifeRatingSeries(
      [...ratings].reverse().concat({ weekStart: '2026-12-06', rating: 9 }),
    );
    expect(s.map((p) => p.weekStart)).toEqual(ratings.map((r) => r.weekStart));
    expect(s.at(-1)!.rating).toBe(9);
  });

  it('computes a 4-week rolling mean', () => {
    const t = lifeRatingTrend(ratings);
    expect(t[0]!.average).toBe(4);
    expect(t.at(-1)!.average).toBe((5 + 5 + 6 + 8) / 4);
  });

  it('reports the latest rating and its direction', () => {
    expect(lifeRatingHeadline(ratings)).toEqual({ latest: 8, direction: 'up' });
    expect(lifeRatingHeadline([{ weekStart: '2026-12-06', rating: 7 }])).toEqual({
      latest: 7,
      direction: 'flat',
    });
    expect(lifeRatingHeadline([])).toBeNull();
  });
});

describe('helpers', () => {
  it('median handles empty, odd and even', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });

  it('weekStartFor finds the start of the week for a given start day', () => {
    const wed = new Date(2026, 11, 9); // Wed 9 Dec 2026
    expect(weekStartFor(wed, 0)).toBe('2026-12-06'); // Sunday
    expect(weekStartFor(wed, 1)).toBe('2026-12-07'); // Monday
    expect(weekStartFor(new Date(2026, 11, 6), 0)).toBe('2026-12-06');
  });
});
