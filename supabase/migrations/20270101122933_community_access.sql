-- Resolve only the selected exam metadata, without granting the API role blanket
-- read/write access to study plans. Lock the plan until enrollment commits.
create schema if not exists sc_internal;
revoke all on schema sc_internal from public,anon,authenticated;
grant usage on schema sc_internal to service_role;
create function sc_internal.enrollment_goal(who uuid, track_id int) returns jsonb
language sql security definer set search_path='' as $$
 select jsonb_build_object('kind',x->>'kind','targetDate',x->>'targetDate',
  'dailyHours',x->>'dailyHours','examSettings',jsonb_build_object('year',x#>>'{examSettings,year}'))
 from public.plans t cross join lateral jsonb_array_elements(t.data->'goals') x
 where t.owner=who and x->>'id'=track_id::text and coalesce(x->>'archived','false')='false'
 for share of t
$$;
revoke all on function sc_internal.enrollment_goal(uuid,int) from public,anon,authenticated;
grant execute on function sc_internal.enrollment_goal(uuid,int) to service_role;

-- Bind an in-progress session on first enrollment too.
do $patch$
declare src text; old_part text;
begin
 src:=pg_get_functiondef('public.sc_change(uuid,integer,jsonb)'::regprocedure);
 old_part:=substring(src from 'select x into g from public.plans t [^;]+;');
 if old_part is null then raise exception 'Unexpected enrollment function';end if;
 src:=replace(src,old_part,'g:=sc_internal.enrollment_goal(me,track);');
 src:=replace(src,'update public.sc_observations o set cohort=pool_id from public.focus_sessions f',
 'update public.sc_observations o set cohort=pool_id from public.focus_state f
   where o.owner=me and f.owner=me and o.cohort is null and f.state#>>''{run,id}''=o.session::text and f.state#>>''{run,track}''=track::text;
  update public.sc_observations o set cohort=pool_id from public.focus_sessions f');
 execute src;
end $patch$;

-- If a profile disappears, pass administration to a remaining moderator first.
create function sc_internal.replace_admin() returns trigger language plpgsql security definer set search_path='' as $$
declare successor uuid;
begin
 if old.role<>'admin' or not exists(select from public.sc_circles where id=old.circle) then return null;end if;
 select member into successor from public.sc_members where circle=old.circle and role in ('moderator','member')
 order by (role='moderator') desc,joined,member limit 1 for update;
 if successor is null then
  delete from public.sc_circles where id=old.circle;
 else
  update public.sc_members set role='admin' where circle=old.circle and member=successor;
 end if;
 return null;
end $$;
revoke all on function sc_internal.replace_admin() from public,anon,authenticated;
create trigger sc_replace_admin after delete on public.sc_members for each row execute function sc_internal.replace_admin();

-- Make the default deny rule explicit for private tables. No client table grants.
do $guard$
declare t text;
begin
 foreach t in array array['sc_profiles','sc_cohorts','sc_friends','sc_blocks','sc_circles','sc_members','sc_invites','sc_offers','sc_posts','sc_challenges','sc_reports','sc_observations','sc_credits'] loop
  execute format('create policy sc_server_access on public.%I for all to service_role using (true) with check (true)',t);
 end loop;
end $guard$;
