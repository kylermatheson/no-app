# No. (v1 rebuild)

A recovery app that measures progress with four signals that grow, never a streak that resets:

1. **Urges handled**: lifetime count of urges ridden out
2. **Intensity**: 1–10 per urge, trending down over time
3. **Recovery time**: from a slip until back on track, getting shorter
4. **Life rating**: a weekly 1–10 check-in, the headline metric

The name is a placeholder until branding is settled. Code from before the rebuild is tagged `no-v1-final`.

PRD: <https://claude.ai/artifact/FASQGuybbDuj4dgeBcXUNH> · Backlog: Linear project "No App" (`NO-28` onward)

## Stack

Expo SDK 56 · React Native 0.85 · TypeScript (strict) · expo-router · expo-sqlite + Drizzle (on-phone copy and sync queue) · Supabase (anonymous auth, row-level security) · Zustand · Jest

## Run it

```sh
npm install
cp .env.example .env   # add your Supabase URL and anon key (optional: works offline without)
npm run ios            # or: npm start
```

Without Supabase keys the app runs fully offline on the phone's database.

## Scripts

| Command               | What it does                                                    |
| --------------------- | --------------------------------------------------------------- |
| `npm test`            | Jest: metric math, data layer, sync engine (in-memory SQLite)   |
| `npm run typecheck`   | TypeScript                                                      |
| `npm run lint`        | ESLint                                                          |
| `npm run format`      | Prettier                                                        |
| `npm run db:generate` | Regenerate on-phone migrations after editing `src/db/schema.ts` |

CI runs typecheck, lint, format check and tests on every PR.

## Layout

```
app/                  routes (expo-router)
src/db/               Drizzle schema + expo-sqlite client
src/data/             the data layer: every read and write goes through here
src/metrics/          the four metrics, pure functions
src/sync/             outbox sync engine, background runner, sync status
src/lib/supabase.ts   Supabase client, anonymous sign-in, remote adapter
src/ui/               design tokens, strings, core components
drizzle/              generated on-phone migrations
supabase/migrations/  server schema + RLS
supabase/tests/       RLS check (run in the SQL editor)
```

## How data flows

1. A screen calls the data layer (`src/data`). The write lands in SQLite and an outbox entry is queued in the same transaction.
2. The sync runner pushes the outbox to Supabase, then pulls anything newer from the server.
3. Conflicts: the newest `updated_at` wins. The server enforces this too (`sync_guard` trigger), so a stale push can't overwrite a newer edit.
4. Pulls page on `server_updated_at`, a server-side timestamp, so a phone with a wrong clock can't skip rows.

Metrics are always calculated from raw events, never stored.

## Supabase setup

1. In the existing project: **Authentication → Sign In / Providers → allow anonymous sign-ins**.
2. Apply `supabase/migrations/20261206000000_v2_schema.sql` (SQL editor, or `supabase db push`). It drops the pre-rebuild tables (test data only).
3. Optional: run `supabase/tests/rls.sql` in the SQL editor; it should print two `RLS OK` notices and roll back.

The app only ever uses the **anon** key. The service role key must never be in the app.

## Copy

All user-facing text lives in `src/ui/strings.ts` and is written fresh for this app.
