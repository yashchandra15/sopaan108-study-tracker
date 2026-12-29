-- Move the RLS-only helper out of the exposed Data API schema.
-- No plan, account, photo, or deletion marker is changed.
begin;
create schema if not exists sopaan_private;
revoke all on schema sopaan_private from public, anon, authenticated;
grant usage on schema sopaan_private to authenticated;

create or replace function sopaan_private.sopaan_account_can_write()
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
revoke all on function sopaan_private.sopaan_account_can_write() from public, anon, authenticated;
grant execute on function sopaan_private.sopaan_account_can_write() to authenticated;

alter policy "Active account creates plan" on public.plans
 with check ((select sopaan_private.sopaan_account_can_write()));
alter policy "Active account updates plan" on public.plans
 using ((select sopaan_private.sopaan_account_can_write()))
 with check ((select sopaan_private.sopaan_account_can_write()));
alter policy "Active account uploads journal" on storage.objects
 with check (bucket_id <> 'journal' or (select sopaan_private.sopaan_account_can_write()));
alter policy "Active account updates journal" on storage.objects
 using (bucket_id <> 'journal' or (select sopaan_private.sopaan_account_can_write()))
 with check (bucket_id <> 'journal' or (select sopaan_private.sopaan_account_can_write()));

drop function if exists public.sopaan_account_can_write();
notify pgrst, 'reload schema';
commit;
