import { and, desc, eq, isNull } from 'drizzle-orm';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import * as schema from '../db/schema';
import { lifeRatings, outbox, slips, urges, type SyncedTable } from '../db/schema';

/**
 * The only way screens read or write data. Every write lands on the phone
 * first and queues an outbox entry in the same transaction, so sync can push
 * it later. Nothing here imports React or Supabase.
 */

export type Db = BaseSQLiteDatabase<'sync', any, typeof schema>;

export type RepoDeps = {
  now?: () => Date;
  uuid: () => string;
  /** Supabase user id once anonymous sign-in has succeeded; null before that. */
  getUserId?: () => string | null;
};

export class ValidationError extends Error {}

function assertScore(n: number, label: string) {
  if (!Number.isInteger(n) || n < 1 || n > 10) {
    throw new ValidationError(`${label} must be a whole number from 1 to 10, got ${n}`);
  }
}

export function createRepo(db: Db, deps: RepoDeps) {
  const now = deps.now ?? (() => new Date());
  const userId = deps.getUserId ?? (() => null);

  const stamp = () => {
    const iso = now().toISOString();
    return { iso, base: { createdAt: iso, updatedAt: iso, userId: userId() } };
  };

  function enqueue(tx: Db, tableName: SyncedTable, rowId: string, at: string) {
    const existing = tx
      .select({ seq: outbox.seq })
      .from(outbox)
      .where(and(eq(outbox.tableName, tableName), eq(outbox.rowId, rowId)))
      .get();
    if (!existing) tx.insert(outbox).values({ tableName, rowId, queuedAt: at }).run();
  }

  /** Close every open recovery clock. Returns how many were closed. */
  function closeOpenClocks(tx: Db, by: 'grounded' | 'next_urge', at: string): number {
    const open = tx
      .select({ id: slips.id })
      .from(slips)
      .where(and(isNull(slips.recoveredAt), isNull(slips.deletedAt)))
      .all();
    for (const { id } of open) {
      tx.update(slips)
        .set({ recoveredAt: at, recoveredBy: by, updatedAt: at })
        .where(eq(slips.id, id))
        .run();
      enqueue(tx, 'slips', id, at);
    }
    return open.length;
  }

  return {
    /** Metric 1. Logging an urge also means the user is back on their tools. */
    logUrge(): string {
      const id = deps.uuid();
      const { iso, base } = stamp();
      db.transaction((tx) => {
        tx.insert(urges)
          .values({ id, ...base, loggedAt: iso, intensity: null })
          .run();
        enqueue(tx, 'urges', id, iso);
        closeOpenClocks(tx, 'next_urge', iso);
      });
      return id;
    },

    /** Metric 2. `null` clears a rating (fixing a wrong tap). */
    rateUrge(id: string, intensity: number | null): void {
      if (intensity !== null) assertScore(intensity, 'Intensity');
      const { iso } = stamp();
      db.transaction((tx) => {
        tx.update(urges).set({ intensity, updatedAt: iso }).where(eq(urges.id, id)).run();
        enqueue(tx, 'urges', id, iso);
      });
    },

    /**
     * Metric 3. A slip opens a recovery clock. Earlier clocks that are still
     * open stay open: the user isn't back on track yet, so they close together
     * on the next recovery.
     */
    logSlip(note: string | null = null): string {
      const id = deps.uuid();
      const { iso, base } = stamp();
      db.transaction((tx) => {
        tx.insert(slips)
          .values({ id, ...base, loggedAt: iso, note })
          .run();
        enqueue(tx, 'slips', id, iso);
      });
      return id;
    },

    /** Metric 3. The user taps "I'm grounded". */
    markGrounded(): number {
      const { iso } = stamp();
      let closed = 0;
      db.transaction((tx) => {
        closed = closeOpenClocks(tx, 'grounded', iso);
      });
      return closed;
    },

    /** Metric 4. One rating per week: a second save that week replaces the first. */
    saveLifeRating(weekStart: string, rating: number, note: string | null = null): string {
      assertScore(rating, 'Rating');
      const { iso, base } = stamp();
      let id = '';
      db.transaction((tx) => {
        const existing = tx
          .select({ id: lifeRatings.id })
          .from(lifeRatings)
          .where(and(eq(lifeRatings.weekStart, weekStart), isNull(lifeRatings.deletedAt)))
          .get();
        if (existing) {
          id = existing.id;
          tx.update(lifeRatings)
            .set({ rating, note, updatedAt: iso })
            .where(eq(lifeRatings.id, id))
            .run();
        } else {
          id = deps.uuid();
          tx.insert(lifeRatings)
            .values({ id, ...base, weekStart, rating, note })
            .run();
        }
        enqueue(tx, 'life_ratings', id, iso);
      });
      return id;
    },

    /** Soft delete, so the delete itself syncs. */
    remove(table: SyncedTable, id: string): void {
      const { iso } = stamp();
      const t = table === 'urges' ? urges : table === 'slips' ? slips : lifeRatings;
      db.transaction((tx) => {
        tx.update(t).set({ deletedAt: iso, updatedAt: iso }).where(eq(t.id, id)).run();
        enqueue(tx, table, id, iso);
      });
    },

    // ── Reads (live rows only, newest first) ──
    urges: () =>
      db.select().from(urges).where(isNull(urges.deletedAt)).orderBy(desc(urges.loggedAt)),
    slips: () =>
      db.select().from(slips).where(isNull(slips.deletedAt)).orderBy(desc(slips.loggedAt)),
    lifeRatings: () =>
      db
        .select()
        .from(lifeRatings)
        .where(isNull(lifeRatings.deletedAt))
        .orderBy(desc(lifeRatings.weekStart)),
    pendingCount: () => db.$count(outbox),
  };
}

export type Repo = ReturnType<typeof createRepo>;
