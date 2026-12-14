import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';

import * as schema from '../db/schema';
import type { Db } from '../data/repo';

/**
 * An in-memory database with the same migrations the app runs. Tests use
 * better-sqlite3 because expo-sqlite needs a device; the Drizzle API is the same.
 */
export function testDb(): Db {
  const db = drizzle(new Database(':memory:'), { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, '../../drizzle') });
  return db as unknown as Db;
}

/** A clock tests can move forward. */
export function testClock(start = '2026-12-06T12:00:00.000Z') {
  let t = Date.parse(start);
  return {
    now: () => new Date(t),
    advance: (minutes: number) => {
      t += minutes * 60_000;
    },
  };
}

/** Predictable ids: id-1, id-2, … */
export function testIds() {
  let n = 0;
  return () => `id-${++n}`;
}
