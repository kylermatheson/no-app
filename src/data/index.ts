import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { randomUUID } from 'expo-crypto';
import { useEffect } from 'react';

import migrations from '../../drizzle/migrations';
import { db } from '../db/client';
import { requestSync, startSync } from '../sync/runner';
import { getUserId } from '../sync/session';
import { createRepo } from './repo';
import type { DataApi, DataReady } from './types';

/**
 * The phone's data layer: SQLite on the device, synced to Supabase through
 * the outbox. The web build uses index.web.ts instead, with the same exports.
 * Screens import from here, never from db/, sync/ or lib/.
 */

const base = createRepo(db, { uuid: randomUUID, getUserId });

/** Wrap a write so a sync is requested after it lands locally. */
const andSync =
  <A extends unknown[], R>(fn: (...args: A) => R) =>
  (...args: A): R => {
    const result = fn(...args);
    requestSync();
    return result;
  };

export const repo: DataApi = {
  logUrge: andSync(base.logUrge),
  rateUrge: andSync(base.rateUrge),
  logSlip: andSync(base.logSlip),
  markGrounded: andSync(base.markGrounded),
  saveLifeRating: andSync(base.saveLifeRating),
  remove: andSync(base.remove),
};

// ── Live reads: re-render when the rows change ──
export const useUrges = () => useLiveQuery(base.urges()).data;
export const useSlips = () => useLiveQuery(base.slips()).data;
export const useLifeRatings = () => useLiveQuery(base.lifeRatings()).data;

/** Opens the database (running migrations), then starts background sync. */
export function useDataReady(): DataReady {
  const { success, error } = useMigrations(db, migrations);
  useEffect(() => (success ? startSync() : undefined), [success]);
  return { ready: success, error };
}

export type { DataApi, LifeRating, Slip, SyncedTable, Urge } from './types';
