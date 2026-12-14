import { AppState } from 'react-native';

import { db } from '../db/client';
import { ensureSession, supabase, supabaseRemote } from '../lib/supabase';
import { sync } from './engine';
import { useSyncState } from './session';

/**
 * Runs sync on start, when the app returns to the foreground, and shortly
 * after writes. Failures back off and retry; nothing is lost because the
 * outbox only clears after a successful push.
 */

const DEBOUNCE_MS = 1_500;
const MAX_BACKOFF_MS = 5 * 60_000;

let running = false;
let again = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let backoff = 0;

async function runOnce() {
  if (!supabase) return; // Not configured: fully offline mode.
  if (running) {
    again = true;
    return;
  }
  running = true;
  useSyncState.setState({ status: 'syncing' });
  try {
    const userId = useSyncState.getState().userId ?? (await ensureSession());
    if (!userId) {
      useSyncState.setState({ status: 'offline' });
      schedule(nextBackoff());
      return;
    }
    useSyncState.setState({ userId });
    await sync(db, supabaseRemote(supabase), userId);
    backoff = 0;
    useSyncState.setState({ status: 'idle', lastSyncedAt: new Date().toISOString() });
  } catch {
    useSyncState.setState({ status: 'error' });
    schedule(nextBackoff());
  } finally {
    running = false;
    if (again) {
      again = false;
      schedule(DEBOUNCE_MS);
    }
  }
}

function nextBackoff() {
  backoff = Math.min(backoff ? backoff * 2 : 5_000, MAX_BACKOFF_MS);
  return backoff;
}

function schedule(ms: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void runOnce();
  }, ms);
}

/** Call after any write. Debounced so a burst of writes syncs once. */
export function requestSync() {
  schedule(DEBOUNCE_MS);
}

/** Start background sync. Returns a cleanup function. */
export function startSync(): () => void {
  void runOnce();
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') void runOnce();
  });
  return () => {
    sub.remove();
    if (timer) clearTimeout(timer);
  };
}
