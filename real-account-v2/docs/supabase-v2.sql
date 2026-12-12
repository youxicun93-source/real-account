-- Real Account 2.0, private save for one account. Run once after owner confirmation.
-- Replace YOUR_AUTH_USER_UUID with the existing account's Authentication > Users > UID.
-- Every statement rolls back if the owner is missing or a V2 table already exists.
begin;
create table public.real_account_state_v2 (
  user_id uuid primary key references auth.users(id),
  revision bigint not null default 1 check (revision > 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz not null default now()
);
alter table public.real_account_state_v2 enable row level security;
revoke all on public.real_account_state_v2 from public, anon, authenticated;
grant select, insert, update on public.real_account_state_v2 to authenticated;
do $setup$
declare
  owner_id uuid := 'YOUR_AUTH_USER_UUID';
begin
  if not exists(select 1 from auth.users where id = owner_id) then
    raise exception 'Expected the existing Real Account user ID';
  end if;
  execute format(
    'create policy real_account_v2_owner on public.real_account_state_v2
       for all to authenticated
       using (user_id = (select auth.uid()) and user_id = %L::uuid)
       with check (user_id = (select auth.uid()) and user_id = %L::uuid)',
    owner_id, owner_id
  );
end;
$setup$;
commit;
