-- Additive, no modifications to existing plan JSON. Run after initial migration.
begin;
create table if not exists public.account_deletions (
 owner uuid primary key references auth.users(id) on delete cascade,
 requested_at timestamptz not null default now()
);
alter table public.account_deletions enable row level security;
revoke all on public.account_deletions from public, anon, authenticated;
grant select, insert on public.account_deletions to service_role;

-- The row lock serializes writes from authenticated users with the deletion marker.
-- A deleted user's unexpired JWT also cannot create new objects.
create or replace function public.sopaan_account_can_write()
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
 if uid is null then return false; end if;
 perform 1 from auth.users where id=uid for key share;
 if not found then return false; end if;
 return not exists(select 1 from public.account_deletions where owner=uid);
end;
$$;
revoke all on function public.sopaan_account_can_write() from public, anon, authenticated;
grant execute on function public.sopaan_account_can_write() to authenticated;
drop policy if exists "Active account creates plan" on public.plans;
create policy "Active account creates plan" on public.plans as restrictive for insert to authenticated
 with check ((select public.sopaan_account_can_write()));
drop policy if exists "Active account updates plan" on public.plans;
create policy "Active account updates plan" on public.plans as restrictive for update to authenticated
 using ((select public.sopaan_account_can_write())) with check ((select public.sopaan_account_can_write()));
drop policy if exists "Active account uploads journal" on storage.objects;
create policy "Active account uploads journal" on storage.objects as restrictive for insert to authenticated
 with check (bucket_id <> 'journal' or (select public.sopaan_account_can_write()));
drop policy if exists "Active account updates journal" on storage.objects;
create policy "Active account updates journal" on storage.objects as restrictive for update to authenticated
 using (bucket_id <> 'journal' or (select public.sopaan_account_can_write()))
 with check (bucket_id <> 'journal' or (select public.sopaan_account_can_write()));

-- Only the server admin role can invoke these functions.
create or replace function public.sopaan_begin_account_deletion(account_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
 perform 1 from auth.users where id=account_id for update;
 if not found then raise exception 'Account not found'; end if;
 insert into public.account_deletions(owner) values(account_id) on conflict do nothing;
end;
$$;
revoke all on function public.sopaan_begin_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.sopaan_begin_account_deletion(uuid) to service_role;

-- Enumerate all keys, including orphaned and nested photos; actual deletion must
-- go through the Storage API (never DELETE storage.objects directly).
create or replace function public.sopaan_account_journal_keys(account_id uuid)
returns table(name text) language sql stable security definer set search_path = ''
as $$
 select o.name from storage.objects o
 where o.bucket_id='journal' and (storage.foldername(o.name))[1]=account_id::text
 order by o.name limit 100;
$$;
revoke all on function public.sopaan_account_journal_keys(uuid) from public, anon, authenticated;
grant execute on function public.sopaan_account_journal_keys(uuid) to service_role;
commit;
