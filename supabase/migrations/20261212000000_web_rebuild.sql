-- No. web rebuild schema.
-- One row per event instead of counters, so two devices can never overwrite each other.
-- Run once in the Supabase SQL editor (or `supabase db push`). Old test data is dropped.

-- 1. Drop the Expo-era tables -------------------------------------------------
drop table if exists public.slip_contexts;
drop table if exists public.daily_records;
drop table if exists public.user_stats;

-- 2. Events ---------------------------------------------------------------------

-- One row per completed 1.5 s hold.
create table public.no_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  local_date date not null,                                   -- the user's own calendar day
  intensity smallint check (intensity between 1 and 10)       -- phase 2: urge intensity tap
);
create index no_events_user_date on public.no_events (user_id, local_date);

-- One row per logged slip.
create table public.slips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  local_date date not null,
  nos_before integer not null default 0 check (nos_before >= 0),
  trigger text check (char_length(trigger) <= 60),
  note text check (char_length(note) <= 280),
  grounded_at timestamptz                                     -- phase 2: recovery time marker
);
create index slips_user_date on public.slips (user_id, local_date);

-- Weekly life satisfaction check-in (phase 2).
create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  week_start date not null,
  satisfaction smallint not null check (satisfaction between 1 and 10),
  unique (user_id, week_start)
);

-- 3. Row-level security: each user sees and writes only their own rows -------
alter table public.no_events enable row level security;
alter table public.slips enable row level security;
alter table public.checkins enable row level security;

create policy "own no_events" on public.no_events
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own slips" on public.slips
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own checkins" on public.checkins
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 4. Per-day summary for History. security_invoker makes the view obey the RLS above.
create view public.daily_summary
with (security_invoker = true) as
select
  user_id,
  local_date,
  sum(no_count)::int as no_count,
  sum(slip_count)::int as slip_count
from (
  select user_id, local_date, 1 as no_count, 0 as slip_count from public.no_events
  union all
  select user_id, local_date, 0, 1 from public.slips
) e
group by user_id, local_date;

grant select on public.daily_summary to authenticated;
