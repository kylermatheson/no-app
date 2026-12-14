/** @jest-environment node */
import { outbox } from '../db/schema';
import { testClock, testDb, testIds } from '../test/db';
import { createRepo, ValidationError } from './repo';

function setup() {
  const db = testDb();
  const clock = testClock();
  const repo = createRepo(db, { now: clock.now, uuid: testIds(), getUserId: () => 'user-1' });
  const queued = () =>
    db
      .select()
      .from(outbox)
      .all()
      .map((e) => `${e.tableName}:${e.rowId}`);
  return { db, clock, repo, queued };
}

describe('logUrge / rateUrge', () => {
  it('saves an unrated urge and queues it for sync', () => {
    const { repo, queued } = setup();
    const id = repo.logUrge();
    const [urge] = repo.urges().all();
    expect(urge).toMatchObject({ id, intensity: null, userId: 'user-1' });
    expect(queued()).toEqual([`urges:${id}`]);
  });

  it('rates, re-rates and clears intensity without duplicate outbox entries', () => {
    const { repo, queued } = setup();
    const id = repo.logUrge();
    repo.rateUrge(id, 7);
    expect(repo.urges().all()[0]!.intensity).toBe(7);
    repo.rateUrge(id, null);
    expect(repo.urges().all()[0]!.intensity).toBeNull();
    expect(queued()).toEqual([`urges:${id}`]);
  });

  it('rejects ratings outside 1–10', () => {
    const { repo } = setup();
    const id = repo.logUrge();
    expect(() => repo.rateUrge(id, 0)).toThrow(ValidationError);
    expect(() => repo.rateUrge(id, 11)).toThrow(ValidationError);
    expect(() => repo.rateUrge(id, 5.5)).toThrow(ValidationError);
  });
});

describe('slips and the recovery clock', () => {
  it('a slip opens a clock that the next urge closes', () => {
    const { repo, clock } = setup();
    const slipId = repo.logSlip();
    clock.advance(180);
    repo.logUrge();
    const slip = repo
      .slips()
      .all()
      .find((s) => s.id === slipId)!;
    expect(slip.recoveredBy).toBe('next_urge');
    expect(Date.parse(slip.recoveredAt!) - Date.parse(slip.loggedAt)).toBe(180 * 60_000);
  });

  it('"I\'m grounded" closes the clock first', () => {
    const { repo, clock } = setup();
    repo.logSlip();
    clock.advance(60);
    expect(repo.markGrounded()).toBe(1);
    clock.advance(60);
    repo.logUrge();
    expect(repo.slips().all()[0]!.recoveredBy).toBe('grounded');
  });

  it('back-to-back slips stay open and close together', () => {
    const { repo, clock } = setup();
    repo.logSlip();
    clock.advance(30);
    repo.logSlip();
    clock.advance(30);
    expect(repo.markGrounded()).toBe(2);
    expect(
      repo
        .slips()
        .all()
        .every((s) => s.recoveredBy === 'grounded'),
    ).toBe(true);
  });

  it('grounded with no open clock does nothing', () => {
    const { repo } = setup();
    expect(repo.markGrounded()).toBe(0);
  });
});

describe('saveLifeRating', () => {
  it('keeps one rating per week; a second save replaces the first', () => {
    const { repo } = setup();
    const a = repo.saveLifeRating('2026-12-06', 5);
    const b = repo.saveLifeRating('2026-12-06', 7, 'better week');
    expect(b).toBe(a);
    const rows = repo.lifeRatings().all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ rating: 7, note: 'better week' });
  });

  it('rejects ratings outside 1–10', () => {
    const { repo } = setup();
    expect(() => repo.saveLifeRating('2026-12-06', 0)).toThrow(ValidationError);
  });
});

describe('remove', () => {
  it('soft-deletes so the delete syncs, and hides the row from reads', () => {
    const { repo, queued } = setup();
    const id = repo.logUrge();
    repo.remove('urges', id);
    expect(repo.urges().all()).toHaveLength(0);
    expect(queued()).toEqual([`urges:${id}`]);
  });
});
