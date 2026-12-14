/**
 * The four metrics. Pure functions over raw events: nothing here touches the
 * database or React, and nothing is ever stored. Deleted rows are ignored.
 */

const DAY_MS = 86_400_000;

type Deletable = { deletedAt?: string | null };
export type UrgeEvent = Deletable & { loggedAt: string; intensity: number | null };
export type SlipEvent = Deletable & {
  id: string;
  loggedAt: string;
  recoveredAt: string | null;
};
export type LifeRatingEvent = Deletable & { weekStart: string; rating: number };

const live = <T extends Deletable>(rows: readonly T[]): T[] => rows.filter((r) => !r.deletedAt);
const ms = (iso: string) => Date.parse(iso);

export function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

// ── Metric 1: urges handled ────────────────────────────────────────────────

/** Lifetime count. Only ever goes up (deletes aside). */
export function urgesHandled(urges: readonly UrgeEvent[]): number {
  return live(urges).length;
}

// ── Metric 2: intensity ────────────────────────────────────────────────────

export type IntensityWindow = {
  /** Mean intensity of rated urges in the window, or null if none were rated. */
  average: number | null;
  /** Urges in the window that have a rating. */
  rated: number;
  /** All urges in the window. Shown as "Based on {rated} of {total} urges". */
  total: number;
};

/** Mean intensity over the `days` ending at `now` (inclusive of `now`). */
export function intensityWindow(
  urges: readonly UrgeEvent[],
  now: Date,
  days: number,
): IntensityWindow {
  const end = now.getTime();
  const start = end - days * DAY_MS;
  const inWindow = live(urges).filter((u) => {
    const t = ms(u.loggedAt);
    return t > start && t <= end;
  });
  const ratings = inWindow
    .map((u) => u.intensity)
    .filter((n): n is number => typeof n === 'number');
  return { average: mean(ratings), rated: ratings.length, total: inWindow.length };
}

/**
 * One point per day for the last `days` days, each the rolling mean over
 * `windowDays`. Points with no rated urges in their window are null so the
 * chart shows a gap instead of a fake zero.
 */
export function intensityRollingSeries(
  urges: readonly UrgeEvent[],
  now: Date,
  days: number,
  windowDays: number,
): { date: string; average: number | null }[] {
  const out: { date: string; average: number | null }[] = [];
  const endOfToday = endOfUtcDay(now);
  for (let i = days - 1; i >= 0; i--) {
    const dayEnd = new Date(endOfToday - i * DAY_MS);
    out.push({
      date: dayEnd.toISOString().slice(0, 10),
      average: intensityWindow(urges, dayEnd, windowDays).average,
    });
  }
  return out;
}

// ── Metric 3: recovery time ────────────────────────────────────────────────

export type Recovery = { slipId: string; loggedAt: string; minutes: number };

/** Duration from slip to recovery, for every closed recovery clock. */
export function recoveryDurations(slips: readonly SlipEvent[]): Recovery[] {
  return live(slips)
    .filter((s): s is SlipEvent & { recoveredAt: string } => !!s.recoveredAt)
    .map((s) => ({
      slipId: s.id,
      loggedAt: s.loggedAt,
      minutes: Math.max(0, (ms(s.recoveredAt) - ms(s.loggedAt)) / 60_000),
    }))
    .sort((a, b) => ms(a.loggedAt) - ms(b.loggedAt));
}

/** The slip whose recovery clock is still open, if any (newest first). */
export function openRecovery<T extends SlipEvent>(slips: readonly T[]): T | null {
  const open = live(slips)
    .filter((s) => !s.recoveredAt)
    .sort((a, b) => ms(b.loggedAt) - ms(a.loggedAt));
  return open[0] ?? null;
}

/**
 * Minutes since the newest open slip, i.e. the recovery time that tapping
 * "I'm grounded" at `now` would record. Null when no clock is open.
 */
export function openRecoveryMinutes(slips: readonly SlipEvent[], now: Date): number | null {
  const open = openRecovery(slips);
  if (!open) return null;
  return Math.max(0, (now.getTime() - ms(open.loggedAt)) / 60_000);
}

/**
 * Median recovery time per 4-week period, oldest first, ending at `now`.
 * Periods with no closed slips are null.
 */
export function recoveryMedianByPeriod(
  slips: readonly SlipEvent[],
  now: Date,
  periods: number,
  periodWeeks = 4,
): { periodEnd: string; medianMinutes: number | null; count: number }[] {
  const recoveries = recoveryDurations(slips);
  const len = periodWeeks * 7 * DAY_MS;
  const end = now.getTime();
  const out = [];
  for (let i = periods - 1; i >= 0; i--) {
    const pEnd = end - i * len;
    const pStart = pEnd - len;
    const inPeriod = recoveries.filter((r) => {
      const t = ms(r.loggedAt);
      return t > pStart && t <= pEnd;
    });
    out.push({
      periodEnd: new Date(pEnd).toISOString(),
      medianMinutes: median(inPeriod.map((r) => r.minutes)),
      count: inPeriod.length,
    });
  }
  return out;
}

// ── Metric 4: life rating ──────────────────────────────────────────────────

/** One rating per week, oldest first. If a week somehow has two, the last wins. */
export function lifeRatingSeries(
  ratings: readonly LifeRatingEvent[],
): { weekStart: string; rating: number }[] {
  const byWeek = new Map<string, number>();
  for (const r of live(ratings)) byWeek.set(r.weekStart, r.rating);
  return [...byWeek.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, rating]) => ({ weekStart, rating }));
}

/** Rolling mean of the last `window` weekly ratings, aligned to each week. */
export function lifeRatingTrend(
  ratings: readonly LifeRatingEvent[],
  window = 4,
): { weekStart: string; rating: number; average: number }[] {
  const series = lifeRatingSeries(ratings);
  return series.map((point, i) => {
    const slice = series.slice(Math.max(0, i - window + 1), i + 1).map((p) => p.rating);
    return { ...point, average: mean(slice)! };
  });
}

/** Latest rating and whether the 4-week average is rising, flat or falling. */
export function lifeRatingHeadline(
  ratings: readonly LifeRatingEvent[],
  window = 4,
): { latest: number; direction: 'up' | 'down' | 'flat' } | null {
  const trend = lifeRatingTrend(ratings, window);
  const last = trend.at(-1);
  if (!last) return null;
  const prev = trend.at(-2);
  if (!prev) return { latest: last.rating, direction: 'flat' };
  const delta = last.average - prev.average;
  const direction = Math.abs(delta) < 0.05 ? 'flat' : delta > 0 ? 'up' : 'down';
  return { latest: last.rating, direction };
}

// ── Helpers ────────────────────────────────────────────────────────────────

function endOfUtcDay(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999);
}

/**
 * The start of the week containing `date`, as YYYY-MM-DD in local time.
 * `startDay` is 0 for Sunday … 6 for Saturday (the user's reminder day).
 */
export function weekStartFor(date: Date, startDay = 0): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const back = (d.getDay() - startDay + 7) % 7;
  d.setDate(d.getDate() - back);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
