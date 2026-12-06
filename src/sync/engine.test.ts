/** @jest-environment node */
import { createRepo } from '../data/repo';
import { outbox } from '../db/schema';
import { testClock, testDb, testIds } from '../test/db';
import { sync, type PulledRow, type Remote, type RemoteRow } from './engine';

/** A fake Supabase: one table map per synced table, stamping server_updated_at. */
function fakeRemote() {
  const tables: Record<string, Map<string, PulledRow>> = {
    urges: new Map(),
    slips: new Map(),
    life_ratings: new Map(),
  };
  let serverTick = Date.parse('2026-12-06T00:00:00Z');
  const stamp = () => new Date((serverTick += 1000)).toISOString().replace('Z', '+00:00');
  let failNext = false;

  const remote: Remote = {
    async upsert(table, rows) {
      if (failNext) {
        failNext = false;
        throw new Error('network down');
      }
      for (const r of rows) {
        // Mirrors the sync_guard trigger: an older edit never overwrites a newer one.
        const existing = tables[table]!.get(r.id);
        if (existing && Date.parse(r.updated_at) < Date.parse(existing.updated_at)) continue;
        tables[table]!.set(r.id, { ...r, server_updated_at: stamp() });
      }
    },
    async pullSince(table, since) {
      return [...tables[table]!.values()]
        .filter((r) => !since || Date.parse(r.server_updated_at) > Date.parse(since))
        .sort((a, b) => Date.parse(a.server_updated_at) - Date.parse(b.server_updated_at));
    },
  };
  return {
    remote,
    tables,
    failOnce: () => (failNext = true),
    /** Simulate another device writing directly to the server. */
    serverWrite: (table: string, row: RemoteRow) =>
      tables[table]!.set(row.id, { ...row, server_updated_at: stamp() }),
  };
}

function device(userId: string | null = null) {
  const db = testDb();
  const clock = testClock();
  const repo = createRepo(db, { now: clock.now, uuid: testIds(), getUserId: () => userId });
  return { db, clock, repo, pending: () => db.select().from(outbox).all().length };
}

describe('sync', () => {
  it('pushes local writes, claims rows made before sign-in, and clears the outbox', async () => {
    const server = fakeRemote();
    const phone = device(null); // offline first launch: no user yet
    const id = phone.repo.logUrge();
    phone.repo.rateUrge(id, 6);

    const result = await sync(phone.db, server.remote, 'user-1');

    expect(result.pushed).toBe(1);
    expect(phone.pending()).toBe(0);
    expect(server.tables.urges!.get(id)).toMatchObject({ user_id: 'user-1', intensity: 6 });
    expect(phone.repo.urges().all()[0]!.userId).toBe('user-1');
  });

  it('keeps the outbox when a push fails, then succeeds on retry', async () => {
    const server = fakeRemote();
    const phone = device('user-1');
    phone.repo.logUrge();
    server.failOnce();

    await expect(sync(phone.db, server.remote, 'user-1')).rejects.toThrow('network down');
    expect(phone.pending()).toBe(1);
    expect(phone.db.select().from(outbox).all()[0]!.attempts).toBe(1);

    await sync(phone.db, server.remote, 'user-1');
    expect(phone.pending()).toBe(0);
    expect(server.tables.urges!.size).toBe(1);
  });

  it('pulls rows written on another device, and only new ones next time', async () => {
    const server = fakeRemote();
    const phone = device('user-1');
    server.serverWrite('urges', {
      id: 'other-1',
      user_id: 'user-1',
      created_at: '2026-12-05T10:00:00+00:00',
      updated_at: '2026-12-05T10:00:00+00:00',
      deleted_at: null,
      logged_at: '2026-12-05T10:00:00+00:00',
      intensity: 4,
      note: null,
    });

    expect((await sync(phone.db, server.remote, 'user-1')).pulled).toBe(1);
    const pulled = phone.repo.urges().all()[0]!;
    expect(pulled).toMatchObject({ id: 'other-1', intensity: 4 });
    expect(pulled.loggedAt).toBe('2026-12-05T10:00:00.000Z'); // normalized ISO
    expect((await sync(phone.db, server.remote, 'user-1')).pulled).toBe(0);
  });

  it('newest updated_at wins a conflict', async () => {
    const server = fakeRemote();
    const phone = device('user-1');
    const id = phone.repo.logUrge();
    await sync(phone.db, server.remote, 'user-1');

    // Another device edits later than this phone's pending edit.
    phone.repo.rateUrge(id, 3); // local edit at 12:00
    server.serverWrite('urges', {
      ...server.tables.urges!.get(id)!,
      intensity: 9,
      updated_at: '2026-12-06T13:00:00+00:00',
    });

    // The stale push is ignored by the server; the pull then brings the
    // newer row down. Both sides end on the newest edit.
    await sync(phone.db, server.remote, 'user-1');
    expect(server.tables.urges!.get(id)!.intensity).toBe(9);
    expect(phone.repo.urges().all()[0]!.intensity).toBe(9);
    expect(phone.pending()).toBe(0);
  });
});
