-- RLS check: one user must never see another user's rows.
-- Run in the Supabase SQL editor after the v2 migration. It creates two fake
-- users inside a transaction and rolls everything back at the end.

begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'rls-a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'rls-b@example.test');

insert into public.urges (id, user_id, created_at, updated_at, logged_at, intensity) values
  (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', now(), now(), now(), 5),
  (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b', now(), now(), now(), 7);

-- Act as user A.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);

do $$
declare visible int; other_rows int;
begin
  select count(*) into visible from public.urges;
  select count(*) into other_rows from public.urges
    where user_id = '00000000-0000-0000-0000-00000000000b';
  if visible <> 1 or other_rows <> 0 then
    raise exception 'RLS FAILED: user A sees % rows, % belong to user B', visible, other_rows;
  end if;
  raise notice 'RLS OK: user A sees only their own row';
end;
$$;

-- Writing a row for someone else must fail.
do $$
begin
  insert into public.urges (id, user_id, created_at, updated_at, logged_at)
    values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b', now(), now(), now());
  raise exception 'RLS FAILED: user A wrote a row owned by user B';
exception when insufficient_privilege then
  raise notice 'RLS OK: cross-user insert refused';
end;
$$;

rollback;
