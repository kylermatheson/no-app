import { randomUUID } from 'expo-crypto';
import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { useStore } from 'zustand';

import { ensureSession, supabase, supabaseRemote } from '../lib/supabase';
import { getUserId, useSyncState } from '../sync/session';
import type { DataApi, DataReady } from './types';
import { createWebRepo, liveLifeRatings, liveSlips, liveUrges } from './webRepo';

/**
 * The web's data layer: reads and writes Supabase directly (no SQLite in the
 * browser). Same exports as index.ts, so screens work unchanged on both.
 */

const PENDING_KEY = 'no-app:pending-writes';
const DEBOUNCE_MS = 1_500;
const MAX_BACKOFF_MS = 5 * 60_000;

const web = createWebRepo({
  remote: supabase ? supabaseRemote(supabase) : null,
  uuid: randomUUID,
  getUserId,
  storage:
    typeof localStorage === 'undefined'
      ? undefined
      : {
          load: () => localStorage.getItem(PENDING_KEY),
          save: (v) => localStorage.setItem(PENDING_KEY, v),
        },
});

// ── Background saving: one run at a time, retry with backoff ──
let running = false;
let queued: { full: boolean } | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let backoff = 0;

/** Push pending writes; when `full`, also re-read everything from Supabase. */
async function run(full: boolean) {
  if (running) {
    queued = { full: full || !!queued?.full };
    return;
  }
  running = true;
  useSyncState.setState({ status: 'syncing' });
  try {
    if (supabase) {
      const userId = useSyncState.getState().userId ?? (await ensureSession());
      if (!userId) {
        useSyncState.setState({ status: 'offline' });
        web.store.setState({ loaded: true }); // show what we have
        schedule(nextBackoff(), full);
        return;
      }
      useSyncState.setState({ userId });
      await web.flush();
    }
    if (full) await web.load();
    backoff = 0;
    useSyncState.setState({ status: 'idle', lastSyncedAt: new Date().toISOString() });
  } catch {
    useSyncState.setState({ status: 'error' });
    web.store.setState({ loaded: true });
    schedule(nextBackoff(), full);
  } finally {
    running = false;
    if (queued) {
      const next = queued;
      queued = null;
      schedule(DEBOUNCE_MS, next.full);
    }
  }
}

function nextBackoff() {
  backoff = Math.min(backoff ? backoff * 2 : 5_000, MAX_BACKOFF_MS);
  return backoff;
}

let scheduledFull = false;
function schedule(ms: number, full: boolean) {
  scheduledFull = scheduledFull || full;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    const f = scheduledFull;
    scheduledFull = false;
    void run(f);
  }, ms);
}

const andSync =
  <A extends unknown[], R>(fn: (...args: A) => R) =>
  (...args: A): R => {
    const result = fn(...args);
    schedule(DEBOUNCE_MS, false);
    return result;
  };

export const repo: DataApi = {
  logUrge: andSync(web.logUrge),
  rateUrge: andSync(web.rateUrge),
  logSlip: andSync(web.logSlip),
  markGrounded: andSync(web.markGrounded),
  saveLifeRating: andSync(web.saveLifeRating),
  remove: andSync(web.remove),
};

// ── Live reads ──
export function useUrges() {
  const rows = useStore(web.store, (s) => s.rows.urges);
  return useMemo(() => liveUrges(rows), [rows]);
}
export function useSlips() {
  const rows = useStore(web.store, (s) => s.rows.slips);
  return useMemo(() => liveSlips(rows), [rows]);
}
export function useLifeRatings() {
  const rows = useStore(web.store, (s) => s.rows.life_ratings);
  return useMemo(() => liveLifeRatings(rows), [rows]);
}

/** Signs in, loads everything from Supabase, and refreshes when the tab returns. */
export function useDataReady(): DataReady {
  const loaded = useStore(web.store, (s) => s.loaded);
  useEffect(() => {
    void run(true);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void run(true);
    });
    return () => {
      sub.remove();
      if (timer) clearTimeout(timer);
    };
  }, []);
  return { ready: loaded };
}

export type { DataApi, LifeRating, Slip, SyncedTable, Urge } from './types';
