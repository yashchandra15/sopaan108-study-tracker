-- Standalone repair: safe to apply whether or not the original deletion migration ran.
-- No existing plan or storage objects are changed or deleted.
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
-- Explicitly verify the full deletion contract before any data is removed.
create or replace function public.sopaan_account_deletion_ready()
returns boolean language sql stable security definer set search_path = ''
as $$
 select
  exists(select 1 from pg_catalog.pg_constraint c
    where c.conrelid='public.plans'::regclass and c.confrelid='auth.users'::regclass
      and c.contype='f' and c.confdeltype='c'
      and c.conkey=array[(select attnum from pg_catalog.pg_attribute where attrelid='public.plans'::regclass and attname='owner')]::smallint[])
  and exists(select 1 from pg_catalog.pg_constraint c
    where c.conrelid='public.account_deletions'::regclass and c.confrelid='auth.users'::regclass
      and c.contype='f' and c.confdeltype='c')
  and exists(select 1 from storage.buckets where id='journal' and public=false)
  and exists(select 1 from pg_catalog.pg_class where oid='public.plans'::regclass and relrowsecurity)
  and exists(select 1 from pg_catalog.pg_class where oid='storage.objects'::regclass and relrowsecurity)
  and (select count(*) from pg_catalog.pg_policies where permissive='RESTRICTIVE' and
     ((schemaname='public' and tablename='plans' and policyname in ('Active account creates plan','Active account updates plan')) or
      (schemaname='storage' and tablename='objects' and policyname in ('Active account uploads journal','Active account updates journal'))))=4
  and pg_catalog.has_function_privilege('service_role','public.sopaan_begin_account_deletion(uuid)','execute')
  and pg_catalog.has_function_privilege('service_role','public.sopaan_account_journal_keys(uuid)','execute')
  and not pg_catalog.has_function_privilege('authenticated','public.sopaan_begin_account_deletion(uuid)','execute')
  and not pg_catalog.has_function_privilege('authenticated','public.sopaan_account_journal_keys(uuid)','execute');
$$;
revoke all on function public.sopaan_account_deletion_ready() from public, anon, authenticated;
grant execute on function public.sopaan_account_deletion_ready() to service_role;
grant usage on schema public to service_role;
-- The previous deployment could not resolve the RPC when it was absent from PostgREST's schema cache.
notify pgrst, 'reload schema';
commit;
