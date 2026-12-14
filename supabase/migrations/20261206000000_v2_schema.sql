-- v2 rebuild schema. Replaces the pre-rebuild tables (test data only).
-- Apply with `supabase db push`, or paste into the Supabase SQL editor.

-- ── Drop pre-rebuild tables ───────────────────────────────────────────────
drop table if exists public.slip_contexts;
drop table if exists public.daily_records;
drop table if exists public.user_stats;

-- ── Shared trigger ────────────────────────────────────────────────────────
-- 1. Newest wins: an update older than the stored row is ignored, so a phone
--    pushing a stale edit can't overwrite a newer one. The phone then pulls
--    the newer row on the same sync.
-- 2. Stamps server_updated_at, the pull cursor (immune to phone clock skew).
create or replace function public.sync_guard()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return old;
  end if;
  new.server_updated_at := now();
  return new;
end;
$$;

-- ── Tables ────────────────────────────────────────────────────────────────
-- Columns shared by every synced table:
--   id                 uuid generated on the phone
--   user_id            owner; defaults to the signed-in user
--   created_at         client time the row was created
--   updated_at         client time of the last edit; newest wins on conflict
--   deleted_at         soft delete, so deletes sync
--   server_updated_at  set by trigger on every write; the pull cursor

create table public.urges (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  logged_at timestamptz not null,
  intensity smallint check (intensity between 1 and 10),
  note text
);

create table public.slips (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  logged_at timestamptz not null,
  recovered_at timestamptz,
  recovered_by text check (recovered_by in ('grounded', 'next_urge')),
  note text,
  check (recovered_at is null or recovered_by is not null)
);

create table public.life_ratings (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  week_start date not null,
  rating smallint not null check (rating between 1 and 10),
  note text
);

-- One live rating per user per week.
create unique index life_ratings_one_per_week
  on public.life_ratings (user_id, week_start)
  where deleted_at is null;

-- ── Triggers + pull indexes ───────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['urges', 'slips', 'life_ratings'] loop
    execute format(
      'create trigger %1$s_sync_guard before insert or update on public.%1$s
         for each row execute function public.sync_guard()', t);
    execute format(
      'create index %1$s_pull_idx on public.%1$s (user_id, server_updated_at)', t);
  end loop;
end;
$$;

-- ── Row-level security: each user sees and writes only their own rows ────
alter table public.urges enable row level security;
alter table public.slips enable row level security;
alter table public.life_ratings enable row level security;

create policy "own urges" on public.urges
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own slips" on public.slips
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own life_ratings" on public.life_ratings
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Anonymous users get the `authenticated` role in Supabase, so these policies
-- cover them. Enable "Allow anonymous sign-ins" in Auth settings.
