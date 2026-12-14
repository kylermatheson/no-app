/** @jest-environment node */
import type { SyncedTable } from '../db/schema';
import type { PulledRow, Remote, RemoteRow } from '../sync/engine';
import { testClock, testIds } from '../test/db';
import { ValidationError } from './validation';
import { createWebRepo, liveSlips, liveUrges, PAGE_SIZE } from './webRepo';

/** An in-memory Supabase: upserts by id and stamps server_updated_at. */
function fakeRemote() {
  const tables: Record<SyncedTable, Map<string, PulledRow>> = {
    urges: new Map(),
    slips: new Map(),
    life_ratings: new Map(),
  };
  let tick = 0;
  const stamp = () => new Date(Date.UTC(2026, 0, 1) + ++tick).toISOString();
  let failing = false;
  const remote: Remote = {
    async upsert(table, rows: RemoteRow[]) {
      if (failing) throw new Error('offline');
      for (const r of rows) tables[table].set(r.id, { ...r, server_updated_at: stamp() });
    },
    async pullSince(table, since) {
      if (failing) throw new Error('offline');
      return [...tables[table].values()]
        .filter((r) => !since || r.server_updated_at > since)
        .sort((a, b) => a.server_updated_at.localeCompare(b.server_updated_at))
        .slice(0, PAGE_SIZE);
    },
  };
  return {
    remote,
    tables,
    setFailing: (f: boolean) => {
      failing = f;
    },
    /** A change made on another device. */
    serverWrite: (table: SyncedTable, row: RemoteRow) => {
      tables[table].set(row.id, { ...row, server_updated_at: stamp() });
    },
  };
}

function memoryStorage() {
  let value: string | null = null;
  return { load: () => value, save: (v: string) => void (value = v) };
}

function setup(opts: { userId?: string | null; storage?: ReturnType<typeof memoryStorage> } = {}) {
  const server = fakeRemote();
  const clock = testClock();
  let userId = opts.userId === undefined ? 'user-1' : opts.userId;
  const repo = createWebRepo({
    remote: server.remote,
    uuid: testIds(),
    now: clock.now,
    getUserId: () => userId,
    storage: opts.storage,
  });
  const rows = () => repo.store.getState().rows;
  return {
    server,
    clock,
    repo,
    rows,
    signIn: (id: string) => {
      userId = id;
    },
  };
}

describe('writes', () => {
  it('shows an urge immediately and saves it to Supabase on flush', async () => {
    const { repo, rows, server } = setup();
    const id = repo.logUrge();
    expect(liveUrges(rows().urges)).toMatchObject([{ id, intensity: null }]);
    expect(repo.pendingCount()).toBe(1);

    expect(await repo.flush()).toBe(1);
    expect(repo.pendingCount()).toBe(0);
    expect(server.tables.urges.get(id)).toMatchObject({ id, user_id: 'user-1', intensity: null });
  });

  it('rates and clears intensity, and rejects scores outside 1–10', () => {
    const { repo, rows } = setup();
    const id = repo.logUrge();
    repo.rateUrge(id, 7);
    expect(rows().urges[0]!.intensity).toBe(7);
    repo.rateUrge(id, null);
    expect(rows().urges[0]!.intensity).toBeNull();
    expect(() => repo.rateUrge(id, 11)).toThrow(ValidationError);
    expect(repo.pendingCount()).toBe(1);
  });

  it('closes open recovery clocks on the next urge or on grounded', () => {
    const { repo, rows, clock } = setup();
    const a = repo.logSlip();
    clock.advance(30);
    repo.logUrge();
    expect(rows().slips.find((s) => s.id === a)).toMatchObject({ recoveredBy: 'next_urge' });

    const b = repo.logSlip();
    const c = repo.logSlip();
    clock.advance(10);
    expect(repo.markGrounded()).toBe(2);
    for (const id of [b, c]) {
      expect(rows().slips.find((s) => s.id === id)).toMatchObject({ recoveredBy: 'grounded' });
    }
    expect(repo.markGrounded()).toBe(0);
  });

  it('keeps one life rating per week', () => {
    const { repo, rows } = setup();
    const first = repo.saveLifeRating('2026-12-06', 5);
    const second = repo.saveLifeRating('2026-12-06', 8, 'better');
    expect(second).toBe(first);
    expect(rows().life_ratings).toMatchObject([{ rating: 8, note: 'better' }]);
  });

  it('soft-deletes so the delete reaches Supabase', async () => {
    const { repo, rows, server } = setup();
    const id = repo.logUrge();
    repo.remove('urges', id);
    expect(liveUrges(rows().urges)).toEqual([]);
    await repo.flush();
    expect(server.tables.urges.get(id)!.deleted_at).not.toBeNull();
  });
});

describe('flush', () => {
  it('waits for sign-in, then claims rows for the user', async () => {
    const { repo, server, signIn } = setup({ userId: null });
    const id = repo.logUrge();
    expect(await repo.flush()).toBe(0);
    signIn('user-9');
    await repo.flush();
    expect(server.tables.urges.get(id)!.user_id).toBe('user-9');
  });

  it('keeps writes pending when Supabase fails', async () => {
    const { repo, server } = setup();
    repo.logUrge();
    server.setFailing(true);
    await expect(repo.flush()).rejects.toThrow('offline');
    expect(repo.pendingCount()).toBe(1);
    server.setFailing(false);
    await repo.flush();
    expect(repo.pendingCount()).toBe(0);
  });

  it('keeps unsaved writes across a reload', async () => {
    const storage = memoryStorage();
    const first = setup({ storage });
    first.server.setFailing(true);
    const id = first.repo.logUrge();

    const second = setup({ storage });
    expect(second.repo.pendingCount()).toBe(1);
    expect(second.rows().urges.map((u) => u.id)).toEqual([id]);
    await second.repo.flush();
    expect(second.server.tables.urges.has(id)).toBe(true);
  });
});

describe('load', () => {
  it('reads rows written on other devices', async () => {
    const { repo, rows, server } = setup();
    server.serverWrite('slips', {
      id: 'phone-slip',
      user_id: 'user-1',
      created_at: '2026-12-05T10:00:00+00:00',
      updated_at: '2026-12-05T10:00:00+00:00',
      deleted_at: null,
      logged_at: '2026-12-05T10:00:00+00:00',
      recovered_at: null,
      recovered_by: null,
      note: null,
    });
    await repo.load();
    expect(repo.store.getState().loaded).toBe(true);
    expect(liveSlips(rows().slips)).toMatchObject([
      { id: 'phone-slip', loggedAt: '2026-12-05T10:00:00.000Z', recoveredAt: null },
    ]);
  });

  it('pages past the row limit', async () => {
    const { repo, rows, server } = setup();
    for (let i = 0; i < PAGE_SIZE + 5; i++) {
      const at = new Date(Date.UTC(2026, 10, 1) + i * 1000).toISOString();
      server.serverWrite('urges', {
        id: `u${i}`,
        user_id: 'user-1',
        created_at: at,
        updated_at: at,
        deleted_at: null,
        logged_at: at,
        intensity: null,
        note: null,
      });
    }
    await repo.load();
    expect(rows().urges).toHaveLength(PAGE_SIZE + 5);
  });

  it('keeps a newer local write, and lets a newer server write win', async () => {
    const { repo, rows, server, clock } = setup();
    const mine = repo.logUrge();
    const theirs = repo.logUrge();
    await repo.flush();

    clock.advance(5);
    repo.rateUrge(mine, 3); // local, not yet flushed
    repo.rateUrge(theirs, 4); // local, but the server gets a newer edit
    const newer = new Date(clock.now().getTime() + 60_000).toISOString();
    server.serverWrite('urges', {
      ...server.tables.urges.get(theirs)!,
      intensity: 9,
      updated_at: newer,
    });

    await repo.load();
    const byId = (id: string) => rows().urges.find((u) => u.id === id)!;
    expect(byId(mine).intensity).toBe(3);
    expect(byId(theirs).intensity).toBe(9);
    expect(repo.pendingCount()).toBe(1);
  });
});
