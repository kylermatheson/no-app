import type { SyncedTable } from '../db/schema';

export type { LifeRating, Slip, SyncedTable, Urge } from '../db/schema';

/**
 * What screens can write. The phone (SQLite + outbox) and the web (Supabase
 * directly) each implement it, so screens never know which one they're on.
 * Writes return immediately; saving to the server happens in the background.
 */
export interface DataApi {
  /** Metric 1. Also closes any open recovery clock. Returns the urge id. */
  logUrge(): string;
  /** Metric 2. `null` clears a rating. */
  rateUrge(id: string, intensity: number | null): void;
  /** Metric 3. Opens a recovery clock. Returns the slip id. */
  logSlip(note?: string | null): string;
  /** Metric 3. Closes every open recovery clock; returns how many. */
  markGrounded(): number;
  /** Metric 4. One rating per week; a second save that week replaces the first. */
  saveLifeRating(weekStart: string, rating: number, note?: string | null): string;
  /** Soft delete, so the delete itself syncs. */
  remove(table: SyncedTable, id: string): void;
}

/** Result of opening the data layer, for the root layout. */
export type DataReady = { ready: boolean; error?: Error };
