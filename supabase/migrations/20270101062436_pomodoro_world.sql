-- State and history are committed together. The authenticated API validates every transition.
begin;
create table public.focus_state (
 owner uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 0,
 state jsonb not null check(jsonb_typeof(state)='object')
);
create table public.focus_sessions (
 owner uuid not null references public.focus_state(owner) on delete cascade,
 id uuid not null,
 data jsonb not null,
 goal int generated always as ((data->>'track')::int) stored,
 started bigint generated always as ((data->>'start')::bigint) stored,
 ended bigint generated always as ((data->>'end')::bigint) stored,
 primary key(owner,id),
 check (data->>'mode' in ('Focus','Stopwatch') and (data->>'id')::uuid=id
 and ended>started and jsonb_array_length(data->'spans')>0)
);
create index focus_goal_time on public.focus_sessions(owner,goal,started desc);
create index focus_time on public.focus_sessions(owner,started desc);
create table public.focus_receipts (
 owner uuid not null references public.focus_state(owner) on delete cascade,
 event_id uuid not null, primary key(owner,event_id)
);
alter table public.focus_state enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.focus_receipts enable row level security;
revoke all on public.focus_state,public.focus_sessions,public.focus_receipts from public,anon,authenticated;
grant select on public.focus_state,public.focus_sessions to authenticated;
grant select,insert,update,delete on public.focus_state,public.focus_sessions,public.focus_receipts to service_role;
create policy focus_owner on public.focus_state for select to authenticated using ((select auth.uid())=owner);
create policy sessions_owner on public.focus_sessions for select to authenticated using ((select auth.uid())=owner);
-- Serialise on the account, including concurrent first writes. Receipts survive edits/deletes.
create function public.focus_commit(p_owner uuid,p_rev bigint,p_event uuid,p_state jsonb,p_row jsonb,p_remove uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare v bigint;
begin
 insert into public.focus_state(owner,state) values(p_owner,p_state) on conflict do nothing;
 select revision into v from public.focus_state where owner=p_owner for update;
 if exists(select from public.focus_receipts where owner=p_owner and event_id=p_event) then return 'duplicate'; end if;
 if v<>p_rev then return 'stale'; end if;
 if p_remove is not null then delete from public.focus_sessions where owner=p_owner and id=p_remove; end if;
 if p_row is not null then
  if exists(select from public.focus_sessions where owner=p_owner and started<(p_row->>'end')::bigint and ended>(p_row->>'start')::bigint) then raise exception 'overlap'; end if;
  insert into public.focus_sessions(owner,id,data) values(p_owner,(p_row->>'id')::uuid,p_row);
 end if;
 insert into public.focus_receipts values(p_owner,p_event);
 update public.focus_state set revision=v+1,state=p_state where owner=p_owner;
 return 'saved';
end $$;
revoke all on function public.focus_commit(uuid,bigint,uuid,jsonb,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.focus_commit(uuid,bigint,uuid,jsonb,jsonb,uuid) to service_role;
do $$ begin
 if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables) then
  alter publication supabase_realtime add table public.focus_state;
 end if;
end $$;
commit;
