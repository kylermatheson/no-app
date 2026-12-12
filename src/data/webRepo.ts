import { createStore } from 'zustand/vanilla';

import { fromRemote, toRemote, type Remote } from '../sync/engine';
import type { DataApi, LifeRating, Slip, SyncedTable, Urge } from './types';
import { assertScore } from './validation';

/**
 * The web data layer. Supabase is the database: on load every row is read
 * from it, and every write is upserted to it. Writes update an in-memory
 * copy first so the screen responds instantly, and wait in a small pending
 * list (kept in browser storage) until Supabase confirms them, so a write
 * made offline or just before a reload isn't lost.
 *
 * Same rules as the phone's repo.ts. Nothing here imports React or Supabase.
 */

type Rows = { urges: Urge[]; slips: Slip[]; life_ratings: LifeRating[] };
type AnyRow = Urge | Slip | LifeRating;
type Pending = { table: SyncedTable; row: AnyRow };

export type WebState = { rows: Rows; loaded: boolean };

export type WebRepoDeps = {
  remote: Remote | null;
  uuid: () => string;
  now?: () => Date;
  /** Supabase user id once sign-in has succeeded; null before that. */
  getUserId: () => string | null;
  /** Where unconfirmed writes survive a reload (localStorage on web). */
  storage?: { load(): string | null; save(value: string): void };
};

const ORDER: SyncedTable[] = ['urges', 'slips', 'life_ratings'];
/** Matches the row limit in supabaseRemote().pullSince. */
export const PAGE_SIZE = 1000;

const later = (a: string, b: string) => Date.parse(a) > Date.parse(b);
const key = (table: SyncedTable, id: string) => `${table}:${id}`;

// ── Reads: live rows only, newest first (same as the phone) ──
const byDesc =
  <T>(field: (r: T) => string) =>
  (a: T, b: T) =>
    field(b).localeCompare(field(a));

export const liveUrges = (rows: readonly Urge[]) =>
  rows.filter((r) => !r.deletedAt).sort(byDesc((r) => r.loggedAt));
export const liveSlips = (rows: readonly Slip[]) =>
  rows.filter((r) => !r.deletedAt).sort(byDesc((r) => r.loggedAt));
export const liveLifeRatings = (rows: readonly LifeRating[]) =>
  rows.filter((r) => !r.deletedAt).sort(byDesc((r) => r.weekStart));

export function createWebRepo(deps: WebRepoDeps) {
  const now = deps.now ?? (() => new Date());
  const pending = new Map<string, Pending>();

  const store = createStore<WebState>(() => ({
    rows: { urges: [], slips: [], life_ratings: [] },
    loaded: false,
  }));

  function persist() {
    deps.storage?.save(JSON.stringify([...pending.values()]));
  }

  /** Put a row in the in-memory copy (insert or replace by id). */
  function setRow(table: SyncedTable, row: AnyRow) {
    const current = store.getState().rows[table] as AnyRow[];
    const i = current.findIndex((r) => r.id === row.id);
    const next = i === -1 ? [...current, row] : current.map((r, j) => (j === i ? row : r));
    store.setState((s) => ({ rows: { ...s.rows, [table]: next } }));
  }

  /** A local write: show it now, and queue it for Supabase. */
  function put(table: SyncedTable, row: AnyRow) {
    setRow(table, row);
    pending.set(key(table, row.id), { table, row });
    persist();
  }

  // Writes that didn't reach Supabase before the last reload.
  try {
    const saved = JSON.parse(deps.storage?.load() ?? '[]') as Pending[];
    for (const p of saved) {
      pending.set(key(p.table, p.row.id), p);
      setRow(p.table, p.row);
    }
  } catch {
    // Corrupt storage: nothing recoverable, start clean.
  }

  const stamp = () => {
    const iso = now().toISOString();
    return {
      iso,
      base: { createdAt: iso, updatedAt: iso, deletedAt: null, userId: deps.getUserId() },
    };
  };

  function closeOpenClocks(by: 'grounded' | 'next_urge', at: string): number {
    const open = store.getState().rows.slips.filter((s) => !s.recoveredAt && !s.deletedAt);
    for (const s of open) {
      put('slips', { ...s, recoveredAt: at, recoveredBy: by, updatedAt: at });
    }
    return open.length;
  }

  const api: DataApi = {
    logUrge() {
      const id = deps.uuid();
      const { iso, base } = stamp();
      put('urges', { id, ...base, loggedAt: iso, intensity: null, note: null });
      closeOpenClocks('next_urge', iso);
      return id;
    },

    rateUrge(id, intensity) {
      if (intensity !== null) assertScore(intensity, 'Intensity');
      const urge = store.getState().rows.urges.find((u) => u.id === id);
      if (!urge) return;
      put('urges', { ...urge, intensity, updatedAt: stamp().iso });
    },

    logSlip(note = null) {
      const id = deps.uuid();
      const { iso, base } = stamp();
      put('slips', {
        id,
        ...base,
        loggedAt: iso,
        recoveredAt: null,
        recoveredBy: null,
        note,
      });
      return id;
    },

    markGrounded() {
      return closeOpenClocks('grounded', stamp().iso);
    },

    saveLifeRating(weekStart, rating, note = null) {
      assertScore(rating, 'Rating');
      const { iso, base } = stamp();
      const existing = store
        .getState()
        .rows.life_ratings.find((r) => r.weekStart === weekStart && !r.deletedAt);
      if (existing) {
        put('life_ratings', { ...existing, rating, note, updatedAt: iso });
        return existing.id;
      }
      const id = deps.uuid();
      put('life_ratings', { id, ...base, weekStart, rating, note });
      return id;
    },

    remove(table, id) {
      const row = (store.getState().rows[table] as AnyRow[]).find((r) => r.id === id);
      if (!row) return;
      const { iso } = stamp();
      put(table, { ...row, deletedAt: iso, updatedAt: iso });
    },
  };

  /**
   * Send pending writes to Supabase. Returns how many rows were saved.
   * Throws if Supabase refuses, leaving them pending for the next try.
   */
  async function flush(): Promise<number> {
    const userId = deps.getUserId();
    if (!deps.remote || !userId || pending.size === 0) return 0;
    const snapshot = [...pending.entries()];
    let saved = 0;
    for (const table of ORDER) {
      const entries = snapshot.filter(([, p]) => p.table === table);
      if (entries.length === 0) continue;
      // Rows written before sign-in finished get the user id now.
      const rows = entries.map(([, p]) => toRemote({ ...p.row, userId: p.row.userId ?? userId }));
      await deps.remote.upsert(table, rows);
      // Only clear what was sent; a row edited again during the await stays.
      for (const [k, p] of entries) if (pending.get(k) === p) pending.delete(k);
      persist();
      saved += entries.length;
    }
    return saved;
  }

  /** Read every row from Supabase, keeping local writes that are newer. */
  async function load(): Promise<void> {
    if (!deps.remote) {
      store.setState({ loaded: true });
      return;
    }
    const server = {} as Record<SyncedTable, Map<string, AnyRow>>;
    for (const table of ORDER) {
      const byId = new Map<string, AnyRow>();
      let since: string | null = null;
      for (;;) {
        const page = await deps.remote.pullSince(table, since);
        for (const r of page) byId.set(r.id, fromRemote(r) as AnyRow);
        if (page.length < PAGE_SIZE) break;
        since = page[page.length - 1]!.server_updated_at;
      }
      server[table] = byId;
    }
    // Merge pending writes only now, after every await, so a write made
    // while loading is included.
    for (const [k, p] of pending) {
      const byId = server[p.table];
      const remote = byId.get(p.row.id);
      if (!remote || !later(remote.updatedAt, p.row.updatedAt)) {
        byId.set(p.row.id, p.row);
      } else {
        // Changed elsewhere more recently: the server wins (newest-wins).
        pending.delete(k);
      }
    }
    persist();
    store.setState({
      rows: {
        urges: [...server.urges.values()] as Urge[],
        slips: [...server.slips.values()] as Slip[],
        life_ratings: [...server.life_ratings.values()] as LifeRating[],
      },
      loaded: true,
    });
  }

  return { ...api, store, flush, load, pendingCount: () => pending.size };
}

export type WebRepo = ReturnType<typeof createWebRepo>;
