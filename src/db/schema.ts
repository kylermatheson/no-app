import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

/**
 * Local copy of the server schema. Field names match supabase/migrations.
 * Every synced table carries the same bookkeeping columns so sync is uniform.
 * Timestamps are ISO-8601 strings in UTC.
 */
const syncColumns = {
  id: text('id').primaryKey(),
  userId: text('user_id'), // null until anonymous sign-in succeeds
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
};

export const urges = sqliteTable(
  'urges',
  {
    ...syncColumns,
    loggedAt: text('logged_at').notNull(),
    intensity: integer('intensity'), // 1–10, null when the rating was skipped
    note: text('note'),
  },
  (t) => [index('urges_logged_at_idx').on(t.loggedAt)],
);

export const slips = sqliteTable(
  'slips',
  {
    ...syncColumns,
    loggedAt: text('logged_at').notNull(),
    recoveredAt: text('recovered_at'),
    recoveredBy: text('recovered_by', { enum: ['grounded', 'next_urge'] }),
    note: text('note'),
  },
  (t) => [index('slips_logged_at_idx').on(t.loggedAt)],
);

export const lifeRatings = sqliteTable(
  'life_ratings',
  {
    ...syncColumns,
    weekStart: text('week_start').notNull(), // YYYY-MM-DD
    rating: integer('rating').notNull(), // 1–10
    note: text('note'),
  },
  (t) => [index('life_ratings_week_start_idx').on(t.weekStart)],
);

/** Changes saved on the phone but not yet pushed to Supabase. */
export const outbox = sqliteTable('outbox', {
  seq: integer('seq').primaryKey({ autoIncrement: true }),
  tableName: text('table_name', { enum: ['urges', 'slips', 'life_ratings'] }).notNull(),
  rowId: text('row_id').notNull(),
  queuedAt: text('queued_at').notNull(),
  attempts: integer('attempts').notNull().default(0),
});

/** Small key/value store for sync bookkeeping (e.g. last pull time). */
export const meta = sqliteTable('meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export type Urge = typeof urges.$inferSelect;
export type Slip = typeof slips.$inferSelect;
export type LifeRating = typeof lifeRatings.$inferSelect;
export type SyncedTable = 'urges' | 'slips' | 'life_ratings';
