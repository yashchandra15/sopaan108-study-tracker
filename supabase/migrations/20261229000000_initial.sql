-- One plan per authenticated user, with the original Sopaan108 JSON model.
begin;
create table if not exists public.plans (
  owner uuid primary key references auth.users(id) on delete cascade,
  version integer not null default 1 check (version > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object')
);
alter table public.plans enable row level security;
revoke all on public.plans from anon, authenticated;
grant select, insert, update on public.plans to authenticated;

drop policy if exists "Read own plan" on public.plans;
create policy "Read own plan" on public.plans for select to authenticated
  using ((select auth.uid()) = owner);
drop policy if exists "Create own plan" on public.plans;
create policy "Create own plan" on public.plans for insert to authenticated
  with check ((select auth.uid()) = owner);
drop policy if exists "Update own plan" on public.plans;
create policy "Update own plan" on public.plans for update to authenticated
  using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);

-- Private JPEG attachments are scoped to the first directory, the user UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('journal', 'journal', false, 3145728, array['image/jpeg'])
on conflict (id) do update set public=false, file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Read own journal" on storage.objects;
create policy "Read own journal" on storage.objects for select to authenticated
  using (bucket_id = 'journal' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Upload own journal" on storage.objects;
create policy "Upload own journal" on storage.objects for insert to authenticated
  with check (bucket_id = 'journal' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Delete own journal" on storage.objects;
create policy "Delete own journal" on storage.objects for delete to authenticated
  using (bucket_id = 'journal' and (storage.foldername(name))[1] = (select auth.uid())::text);
commit;
