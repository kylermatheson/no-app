import { and, eq, inArray, isNull } from 'drizzle-orm';

import { lifeRatings, meta, outbox, slips, urges, type SyncedTable } from '../db/schema';
import type { Db } from '../data/repo';

/**
 * Outbox sync: push what changed on the phone, then pull what changed on the
 * server since the last pull. Conflicts resolve by newest `updated_at`.
 * The remote is injected so this file never imports Supabase (and is testable).
 */

export type RemoteRow = Record<string, unknown> & { id: string; updated_at: string };

/**
 * A pulled row also carries `server_updated_at`, set by a server trigger on
 * every write. It is the pull cursor, so phone clock skew can't skip rows.
 * `updated_at` is the client's edit time and decides conflicts.
 */
export type PulledRow = RemoteRow & { server_updated_at: string };

export interface Remote {
  upsert(table: SyncedTable, rows: RemoteRow[]): Promise<void>;
  /** Rows with server_updated_at strictly greater than `since` (all rows when null). */
  pullSince(table: SyncedTable, since: string | null): Promise<PulledRow[]>;
}

const TABLES = { urges, slips, life_ratings: lifeRatings } as const;
const ORDER: SyncedTable[] = ['urges', 'slips', 'life_ratings'];

const toSnake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

export function toRemote(row: Record<string, unknown>): RemoteRow {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [toSnake(k), v])) as RemoteRow;
}

export function fromRemote(row: RemoteRow): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(row)
      .filter(([k]) => k !== 'server_updated_at')
      // Postgres returns "…+00:00"; store the same ISO form the phone writes.
      .map(([k, v]) => [toCamel(k), k.endsWith('_at') && typeof v === 'string' ? iso(v) : v]),
  );
}

const iso = (v: string) => new Date(v).toISOString();
const later = (a: string, b: string) => Date.parse(a) > Date.parse(b);

export type SyncResult = { pushed: number; pulled: number };

export async function sync(db: Db, remote: Remote, userId: string): Promise<SyncResult> {
  claimRows(db, userId);
  const pushed = await push(db, remote);
  const pulled = await pull(db, remote);
  return { pushed, pulled };
}

/** Rows written before sign-in finished get the user id now. */
function claimRows(db: Db, userId: string) {
  for (const t of ORDER) {
    const table = TABLES[t];
    db.update(table).set({ userId }).where(isNull(table.userId)).run();
  }
}

async function push(db: Db, remote: Remote): Promise<number> {
  const entries = db.select().from(outbox).all();
  if (entries.length === 0) return 0;

  let pushed = 0;
  for (const t of ORDER) {
    const forTable = entries.filter((e) => e.tableName === t);
    if (forTable.length === 0) continue;
    const table = TABLES[t];
    const rows = db
      .select()
      .from(table)
      .where(
        inArray(
          table.id,
          forTable.map((e) => e.rowId),
        ),
      )
      .all();
    const seqs = forTable.map((e) => e.seq);
    try {
      await remote.upsert(
        t,
        rows.map((r) => toRemote(r)),
      );
      // Only clear what was pushed; entries queued during the await stay.
      db.delete(outbox).where(inArray(outbox.seq, seqs)).run();
      pushed += rows.length;
    } catch (err) {
      for (const e of forTable) {
        db.update(outbox)
          .set({ attempts: e.attempts + 1 })
          .where(eq(outbox.seq, e.seq))
          .run();
      }
      throw err;
    }
  }
  return pushed;
}

async function pull(db: Db, remote: Remote): Promise<number> {
  let pulled = 0;
  for (const t of ORDER) {
    const key = `last_pulled_at:${t}`;
    const since = db.select().from(meta).where(eq(meta.key, key)).get()?.value ?? null;
    const rows = await remote.pullSince(t, since);
    if (rows.length === 0) continue;

    const table = TABLES[t];
    let newest = since;
    db.transaction((tx) => {
      for (const remoteRow of rows) {
        const incoming = fromRemote(remoteRow) as { id: string; updatedAt: string };
        const local = tx
          .select({ updatedAt: table.updatedAt })
          .from(table)
          .where(eq(table.id, incoming.id))
          .get();
        if (!local) {
          tx.insert(table)
            .values(incoming as never)
            .run();
          pulled++;
        } else if (later(incoming.updatedAt, local.updatedAt)) {
          const pending = tx
            .select({ seq: outbox.seq })
            .from(outbox)
            .where(and(eq(outbox.tableName, t), eq(outbox.rowId, incoming.id)))
            .get();
          // Server is newer: it wins, and any stale local change is dropped.
          tx.update(table)
            .set(incoming as never)
            .where(eq(table.id, incoming.id))
            .run();
          if (pending) tx.delete(outbox).where(eq(outbox.seq, pending.seq)).run();
          pulled++;
        }
        if (!newest || later(remoteRow.server_updated_at, newest)) {
          newest = remoteRow.server_updated_at;
        }
      }
      tx.insert(meta)
        .values({ key, value: newest! })
        .onConflictDoUpdate({ target: meta.key, set: { value: newest! } })
        .run();
    });
  }
  return pulled;
}
