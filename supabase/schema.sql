-- Med&Co v8: run in the Supabase SQL Editor before configuring the public client.
-- Additive, re-runnable schema; no existing rows are deleted.
begin;
create table if not exists public.medco_case_histories (
  user_id uuid primary key references auth.users(id) on delete cascade,
  cases jsonb not null default '[]'::jsonb,
  revision bigint not null default 1 check (revision >= 1),
  updated_at timestamptz not null default now(),
  constraint medco_cases_shape check (
    jsonb_typeof(cases) = 'array' and
    jsonb_array_length(cases) <= 100 and
    octet_length(cases::text) <= 750000
  )
);

alter table public.medco_case_histories enable row level security;
alter table public.medco_case_histories force row level security;
revoke all on table public.medco_case_histories from public, anon, authenticated;
grant select, insert, update on table public.medco_case_histories to authenticated;

drop policy if exists medco_read_own on public.medco_case_histories;
create policy medco_read_own on public.medco_case_histories for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists medco_insert_own on public.medco_case_histories;
create policy medco_insert_own on public.medco_case_histories for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists medco_update_own on public.medco_case_histories;
create policy medco_update_own on public.medco_case_histories for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Atomic compare-and-swap prevents a stale phone/laptop from silently overwriting history.
-- The expected owner must equal auth.uid(), protecting even against client-side session races. SECURITY INVOKER respects RLS.
create or replace function public.medco_save_cases(p_owner uuid, p_expected bigint, p_cases jsonb)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  next_revision bigint;
begin
  if owner_id is null or owner_id is distinct from p_owner then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_expected is null or p_expected < 0 or p_cases is null then
    raise exception 'invalid history' using errcode = '22023';
  end if;
  if p_expected = 0 then
    insert into public.medco_case_histories(user_id, cases, revision)
      values (owner_id, p_cases, 1)
      on conflict (user_id) do nothing
      returning revision into next_revision;
  else
    update public.medco_case_histories
    set cases = p_cases, revision = revision + 1, updated_at = now()
    where user_id = owner_id and revision = p_expected
    returning revision into next_revision;
  end if;
  return next_revision;
end;
$$;
revoke all on function public.medco_save_cases(uuid,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.medco_save_cases(uuid,bigint,jsonb) to authenticated;
commit;
