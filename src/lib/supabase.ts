import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import type { SyncedTable } from '../db/schema';
import type { PulledRow, Remote, RemoteRow } from '../sync/engine';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Web pages are pre-rendered in Node at build time, where there is no
 * browser storage for the session. Skip the client there; the browser
 * creates it when the page loads.
 */
const isServerRender = Platform.OS === 'web' && typeof window === 'undefined';

/** Null when the env vars are missing: the app still works fully offline. */
export const supabase: SupabaseClient | null =
  url && anonKey && !isServerRender
    ? createClient(url, anonKey, {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

/**
 * Anonymous sign-in on first launch: no sign-up screen. Returns the user id,
 * or null if offline or not configured (the caller retries later).
 */
export async function ensureSession(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  const { data: signedIn, error } = await supabase.auth.signInAnonymously();
  if (error) return null;
  return signedIn.user?.id ?? null;
}

export function supabaseRemote(client: SupabaseClient): Remote {
  return {
    async upsert(table: SyncedTable, rows: RemoteRow[]) {
      // server_updated_at is owned by the server trigger.
      const clean = rows.map(({ server_updated_at: _ignored, ...r }) => r);
      const { error } = await client.from(table).upsert(clean, { onConflict: 'id' });
      if (error) throw error;
    },
    async pullSince(table: SyncedTable, since: string | null) {
      let q = client.from(table).select('*').order('server_updated_at', { ascending: true });
      if (since) q = q.gt('server_updated_at', since);
      const { data, error } = await q.limit(1000);
      if (error) throw error;
      return (data ?? []) as PulledRow[];
    },
  };
}
