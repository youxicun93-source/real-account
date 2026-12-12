-- Optional. Replace the placeholder in a private copy, after owner approval.
-- Run only when installing the supplied tutor. No changes to the V1 schema.
begin;
create table public.ra2_tutor_usage (
  owner_id uuid primary key references auth.users(id),
  game_day date not null,
  used smallint not null check (used between 0 and 3)
);
alter table public.ra2_tutor_usage enable row level security;
revoke all on table public.ra2_tutor_usage from public, anon, authenticated;
insert into public.ra2_tutor_usage(owner_id, game_day, used)
values ('YOUR_AUTH_USER_UUID'::uuid, date '2000-01-01', 0);

-- One atomic UPDATE per request, including concurrent iPhone and iPad calls.
create function public.ra2_reserve_tutor() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  d date := ((now() at time zone 'Asia/Tokyo') - interval '5 hours')::date;
begin
  update public.ra2_tutor_usage
     set used = case when game_day < d then 1 else used + 1 end,
         game_day = d
   where owner_id = auth.uid() and (game_day < d or (game_day = d and used < 3));
  return found;
end;
$$;
revoke all on function public.ra2_reserve_tutor() from public, anon, authenticated;
grant execute on function public.ra2_reserve_tutor() to authenticated;
commit;
