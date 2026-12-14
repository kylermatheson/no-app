import { create } from 'zustand';

/** Sync status for the UI. Kept apart from data so screens can show it cheaply. */
type SyncState = {
  userId: string | null;
  status: 'idle' | 'syncing' | 'offline' | 'error';
  lastSyncedAt: string | null;
};

export const useSyncState = create<SyncState>(() => ({
  userId: null,
  status: 'idle',
  lastSyncedAt: null,
}));

export const getUserId = () => useSyncState.getState().userId;
