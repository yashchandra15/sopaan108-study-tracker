-- Private, account-scoped community. All application RPCs are service-only.
-- Direct subscriber access is limited to the caller's own enrollments and refresh tokens.
create table public.sc_profiles(
 owner uuid primary key references auth.users on delete cascade,
 handle text not null unique check(handle ~ '^[a-z][a-z0-9_]{2,23}$'),
 display_name text not null check(length(display_name) between 1 and 42),
 bio text not null default '', photo text not null default '',
 discoverable boolean not null default false, friends_only boolean not null default false,
 share_hours boolean not null default false, share_online boolean not null default false,
 share_subject boolean not null default false, alerts boolean not null default false
);
create table public.sc_signal(
 id uuid primary key default gen_random_uuid(), version bigint not null default 0
);
create table public.sc_cohorts(
 pool uuid primary key references public.sc_signal on delete cascade, scope text unique not null
);
create table public.sc_entries(
 owner uuid references public.sc_profiles on delete cascade, goal int not null,
 pool uuid not null references public.sc_cohorts, variant text not null,
 target_ms bigint not null check(target_ms between 1800000 and 86400000),
 ranked boolean not null default false, seen timestamptz,
 primary key(owner,goal), unique(pool,owner)
);
create index sc_entries_pool on public.sc_entries(pool,ranked);
create table public.sc_friends(
 sender uuid references public.sc_profiles on delete cascade, recipient uuid references public.sc_profiles on delete cascade,
 accepted boolean not null default false, primary key(sender,recipient),check(sender<>recipient)
);
create unique index sc_pair on public.sc_friends(least(sender,recipient),greatest(sender,recipient));
create index sc_recipient on public.sc_friends(recipient);
create table public.sc_blocks(
 actor uuid references public.sc_profiles on delete cascade, blocked uuid references public.sc_profiles on delete cascade,
 primary key(actor,blocked),check(actor<>blocked)
);
create index sc_blocks_target on public.sc_blocks(blocked);
create table public.sc_circles(
 id uuid primary key default gen_random_uuid(), pool uuid not null references public.sc_cohorts,
 name text not null, description text not null, photo text not null, private boolean not null,
 hours int not null check(hours between 1 and 10000), starts timestamptz, created timestamptz default now()
);
create index sc_discover on public.sc_circles(pool,private,created desc);
create table public.sc_members(
 circle uuid references public.sc_circles on delete cascade, member uuid references public.sc_profiles on delete cascade,
 role text not null check(role in ('admin','moderator','member','banned','blocked')),
 muted boolean default false not null, joined timestamptz not null default now(), primary key(circle,member)
);
create index sc_member on public.sc_members(member,circle);
create table public.sc_invites(
 circle uuid primary key references public.sc_circles on delete cascade,
 code text not null unique default upper(left(replace(gen_random_uuid()::text,'-',''),16)),
 expires timestamptz not null default now()+interval '30 days'
);
create table public.sc_offers(
 circle uuid references public.sc_circles on delete cascade, recipient uuid references public.sc_profiles on delete cascade,
 sender uuid references public.sc_profiles on delete cascade, expires timestamptz default now()+interval '7 days', primary key(circle,recipient)
);
create index sc_offer_target on public.sc_offers(recipient);
create index sc_offer_author on public.sc_offers(sender);
create table public.sc_posts(
 id bigint generated always as identity primary key, circle uuid references public.sc_circles on delete cascade,
 author uuid references public.sc_profiles on delete cascade, body text not null, posted timestamptz default now()
);
create index sc_posts_time on public.sc_posts(circle,posted desc);
create index sc_posts_author on public.sc_posts(author);
create table public.sc_challenges(
 id uuid primary key default gen_random_uuid(), circle uuid references public.sc_circles on delete cascade,
 title text not null, kind text not null check(kind in ('hours','cycles','days','goals','collective')),
 target int not null check(target between 1 and 10000), week date not null
);
create index sc_challenge_week on public.sc_challenges(circle,week);
create table public.sc_reports(
 id uuid primary key default gen_random_uuid(), reporter uuid references public.sc_profiles on delete set null,
 subject uuid references public.sc_profiles on delete set null, circle uuid references public.sc_circles on delete set null,
 reason text not null, created timestamptz default now()
);
create index sc_reporter on public.sc_reports(reporter,created);
create index sc_report_subject on public.sc_reports(subject);
create index sc_report_circle on public.sc_reports(circle);
-- Server observation survives history edits. A delayed/offline start stays personal only.
create table public.sc_observations(
 owner uuid references public.focus_state on delete cascade, session uuid,
 received bigint not null, cohort uuid, primary key(owner,session)
);
create table public.sc_credits(
 owner uuid, session uuid, goal int not null, day date, ms bigint not null, cycles int not null, finished bigint not null,
 primary key(owner,session,day), foreign key(owner,session) references public.focus_sessions(owner,id) on delete cascade
);
create index sc_credits_day on public.sc_credits(owner,goal,day) include(ms,cycles,finished);
do $guard$
declare t text;
begin
 for t in select tablename from pg_tables where schemaname='public' and left(tablename,3)='sc_' loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated, public',t);
  execute format('grant select,insert,update,delete on public.%I to service_role',t);
 end loop;
end $guard$;
grant usage,select on sequence public.sc_posts_id_seq to service_role;
grant select on public.sc_signal,public.sc_entries to authenticated;
create policy sc_self on public.sc_entries for select to authenticated using(owner=(select auth.uid()));
create policy sc_member_signal on public.sc_signal for select to authenticated using(
 id in (select pool from public.sc_entries where owner=(select auth.uid()))
);
do $$ begin
 if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables) then
  alter publication supabase_realtime add table public.sc_signal;
 end if;
end $$;

create function public.sc_scope(g jsonb,v text) returns text language sql immutable set search_path='' as $$
 select concat_ws('/',case when g->>'kind'='gate-cse' then 'gate' else g->>'kind' end,
 case when g->>'kind'='gate-cse' then 'cse' when g->>'kind' in ('gate','ssc','banking','university','custom','placements','jee') then lower(trim(v)) else 'general' end,
 coalesce(g#>>'{examSettings,year}',left(g->>'targetDate',4)))
$$;
create function public.sc_blocked(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.sc_blocks where (actor=a and blocked=b) or (actor=b and blocked=a))
$$;
create function public.sc_buddies(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.sc_friends where accepted and ((sender=a and recipient=b) or (sender=b and recipient=a)))
$$;
create function public.sc_observe() returns trigger language plpgsql set search_path='' as $$
declare r jsonb:=new.state->'run'; oldr jsonb; g int;
begin
 if tg_op='UPDATE' then oldr:=old.state->'run'; end if;
 if r is not distinct from oldr then return new; end if;
 if r->>'mode' in ('Focus','Stopwatch') and r->>'id' is distinct from oldr->>'id' then
  insert into public.sc_observations values(new.owner,(r->>'id')::uuid,(extract(epoch from clock_timestamp())*1000)::bigint,(select pool from public.sc_entries where owner=new.owner and goal=(r->>'track')::int)) on conflict do nothing;
 end if;
 g:=coalesce((r->>'track')::int,(oldr->>'track')::int);
 update public.sc_signal set version=version+1 where id in (select pool from public.sc_entries where owner=new.owner and goal=g);
 return new;
end $$;
create trigger sc_observe after insert or update on public.focus_state for each row execute function public.sc_observe();
create function public.sc_credit(who uuid,sid uuid,d jsonb) returns void language plpgsql set search_path='' as $$
declare a bigint; b bigint; lo bigint:=(d->>'start')::bigint; hi bigint:=(d->>'end')::bigint;
 prev bigint:=lo; active bigint:=0; span jsonb; planned bigint:=(d->>'planned')::bigint;
begin
 if d->>'mode' not in ('Focus','Stopwatch') or hi<=lo or hi>(extract(epoch from clock_timestamp())*1000)::bigint+30000
  or not exists(select from public.sc_observations where owner=who and session=sid and abs(received-lo)<=60000)
  or (d->>'mode'='Focus' and planned not between 60000 and 14400000)
  or (d->>'mode'='Stopwatch' and planned<>0) then return; end if;
 for span in select value from jsonb_array_elements(d->'spans') loop
  a:=(span->>0)::bigint; b:=(span->>1)::bigint;
  if a<prev or b<=a or b>hi or b-a>28800000 then return; end if;
  prev:=b;active:=active+b-a;
 end loop;
 if active<=0 or active>86400000 or (planned>0 and active>planned) then return; end if;
 -- Active spans split at 00:00 IST. Completed rounds belong to the end day.
 insert into public.sc_credits(owner,session,goal,day,ms,cycles,finished)
 with spans as (select (s->>0)::bigint x,(s->>1)::bigint y from jsonb_array_elements(d->'spans') s),
 pieces as (select k,least(y,(k+1)*86400000-19800000)-greatest(x,k*86400000-19800000) n,0 c
 from spans cross join lateral generate_series((x+19800000)/86400000,(y-1+19800000)/86400000) k
 union all select (hi+19800000)/86400000,0,1 where planned>0 and active=planned)
 select who,sid,(d->>'track')::int,date '1970-01-01'+k::int,sum(n)::bigint,sum(c)::int,hi from pieces group by k;
end $$;
create function public.sc_credit_change() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then perform public.sc_credit(new.owner,new.id,new.data); end if;
 update public.sc_signal set version=version+1 where id in (select pool from public.sc_entries where owner=coalesce(new.owner,old.owner) and goal=coalesce(new.goal,old.goal));
 return null;
end $$;
create trigger sc_credit_change after insert or delete on public.focus_sessions for each row execute function public.sc_credit_change();
-- Existing server-validated history predates start receipts. Retain it after opt-in.
insert into public.sc_observations(owner,session,received) select owner,id,started from public.focus_sessions on conflict do nothing;
do $$ declare rec record; begin
 for rec in select owner,id,data from public.focus_sessions loop perform public.sc_credit(rec.owner,rec.id,rec.data); end loop;
end $$;
-- Renamed and archived plans must never leak across cohorts. This trigger uses a fixed path
-- because plan writes also occur as authenticated users without community write grants.
create function sopaan_private.sc_plan_change() returns trigger language plpgsql security definer set search_path='' as $$
declare reg record; g jsonb; t bigint;
begin
 if new.data->'goals' is not distinct from old.data->'goals' then return new;end if;
 for reg in select e.*,c.scope from public.sc_entries e join public.sc_cohorts c using(pool) where owner=new.owner loop
  select x into g from jsonb_array_elements(case when jsonb_typeof(new.data->'goals')='array' then new.data->'goals' else '[]' end) x
    where x->>'id'=reg.goal::text and x->>'archived'='false' limit 1;
  if g is null or reg.scope<>public.sc_scope(g,reg.variant) or (g->>'dailyHours')::numeric not between 0.5 and 24 then
   delete from public.sc_entries where owner=new.owner and goal=reg.goal;
  else
   t:=round((g->>'dailyHours')::numeric*3600000);
   if t=reg.target_ms then continue;end if;
   update public.sc_entries set target_ms=t where owner=new.owner and goal=reg.goal;
  end if;
  update public.sc_signal set version=version+1 where id=reg.pool;
 end loop;
 return new;
end $$;
revoke all on function sopaan_private.sc_plan_change() from public,anon,authenticated;
create trigger sc_plan_change after update on public.plans for each row execute function sopaan_private.sc_plan_change();

-- Serialize circle membership changes with the circle record. Resolve people by public
-- handles only. Account identifiers are supplied by the authenticated route.
create function public.sc_change(me uuid,track int,p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 op text:=p->>'op'; cid uuid:=(p->>'circle')::uuid; other uuid; pool_id uuid; profile public.sc_profiles;
 reg public.sc_entries; room public.sc_circles; myrole text; theirrole text; v text; k text; g jsonb;
 result jsonb:='{}'; code text:=upper(p->>'code'); today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 select * into profile from public.sc_profiles where owner=me for update;
 select * into reg from public.sc_entries where owner=me and goal=track;
 pool_id:=reg.pool;
 if op='profile' then
  select x into g from public.plans t cross join lateral jsonb_array_elements(t.data->'goals') x
   where t.owner=me and x->>'id'=track::text and coalesce(x->>'archived','false')='false' for share of t;
  if g is null then raise exception 'sc:Save your preparation goal first.';end if;
  v:=coalesce(reg.variant,p->>'variant','');
  if g->>'kind' in ('gate','ssc','banking','custom','university','placements','jee') and length(trim(v))<2 then raise exception 'sc:Enter the exam or branch for this goal.';end if;
  k:=public.sc_scope(g,v);
  select pool into pool_id from public.sc_cohorts where scope=k;
  if pool_id is null then
   perform pg_advisory_xact_lock(hashtext(k));
   select pool into pool_id from public.sc_cohorts where scope=k;
   if pool_id is null then
    insert into public.sc_signal default values returning id into pool_id;
    insert into public.sc_cohorts values(pool_id,k);
   end if;
  end if;
  if exists(select from public.sc_entries where pool=pool_id and owner=me and goal<>track) then raise exception 'sc:Another goal already represents this exam and year.'; end if;
  insert into public.sc_profiles values(me,p->>'handle',p->>'name',p->>'bio',p->>'photo',(p->>'discoverable')::boolean,(p->>'friendsOnly')::boolean,(p->>'hours')::boolean,(p->>'online')::boolean,(p->>'subject')::boolean,(p->>'alerts')::boolean)
   on conflict(owner) do update set display_name=excluded.display_name,bio=excluded.bio,photo=excluded.photo,
    discoverable=excluded.discoverable,friends_only=excluded.friends_only,share_hours=excluded.share_hours,
    share_online=excluded.share_online,share_subject=excluded.share_subject,alerts=excluded.alerts;
  insert into public.sc_entries values(me,track,pool_id,v,round((g->>'dailyHours')::numeric*3600000),(p->>'ranked')::boolean,now())
   on conflict(owner,goal) do update set ranked=excluded.ranked,target_ms=excluded.target_ms,seen=now();
  update public.sc_observations o set cohort=pool_id from public.focus_sessions f
   where o.owner=me and o.session=f.id and o.owner=f.owner and f.goal=track and o.cohort is null;
 elsif pool_id is null then raise exception 'sc:Set up Community for this goal first.';
 else
  if p?'handle' then
   select owner into other from public.sc_profiles where handle=p->>'handle';
   if other is null or other=me then raise exception 'sc:Student unavailable.';end if;
   if op not in ('unblock','report','remove','ban','promote','demote','transfer') and public.sc_blocked(me,other) then raise exception 'sc:Student unavailable.';end if;
  end if;
  if op='request' then
   if not exists(select from public.sc_profiles a join public.sc_entries e using(owner) where a.owner=other and e.pool=pool_id and
     ((a.discoverable and not a.friends_only) or exists(select from public.sc_members m join public.sc_members n using(circle) join public.sc_circles c on c.id=m.circle where m.member=me and n.member=other and c.pool=pool_id and m.role in ('admin','moderator','member') and n.role in ('admin','moderator','member')))) then raise exception 'sc:Student unavailable.';end if;
   insert into public.sc_friends values(me,other,false);
  elsif op='accept' then
   update public.sc_friends set accepted=true where sender=other and recipient=me and not accepted;
   if not found then raise exception 'sc:Request no longer available.';end if;
  elsif op='removeFriend' then
   delete from public.sc_friends where (sender=me and recipient=other) or (sender=other and recipient=me);
  elsif op='block' then
   insert into public.sc_blocks values(me,other) on conflict do nothing;
   delete from public.sc_friends where (sender=me and recipient=other) or (sender=other and recipient=me);
   delete from public.sc_offers where (sender=me and recipient=other) or (sender=other and recipient=me);
  elsif op='unblock' then
   delete from public.sc_blocks where actor=me and blocked=other;
  elsif op='create' then
   if (select count(*) from public.sc_members where member=me and role='admin')>=20 then raise exception 'sc:Circle administration limit reached.';end if;
   insert into public.sc_circles(pool,name,description,photo,private,hours)
    values(pool_id,p->>'name',p->>'description',p->>'photo',(p->>'private')::boolean,(p->>'hours')::int) returning id into cid;
   insert into public.sc_members(circle,member,role) values(cid,me,'admin');
   insert into public.sc_invites(circle) values(cid);
   result:=jsonb_build_object('circle',cid);
  elsif op='report' and other is not null then
   insert into public.sc_reports(reporter,subject,reason) values(me,other,p->>'reason');
  else
   if op='join' and code is not null then
    select circle into cid from public.sc_invites where sc_invites.code=upper(p->>'code') and expires>now();
   end if;
   select * into room from public.sc_circles where id=cid and pool=pool_id for update;
   if not found then raise exception 'sc:Circle unavailable. Check your goal, year and code.';end if;
   select role into myrole from public.sc_members where circle=cid and member=me;
   select role into theirrole from public.sc_members where circle=cid and member=other;
   if op='join' then
    if myrole in ('banned','blocked') or (room.private and not exists(select from public.sc_invites where circle=cid and sc_invites.code=upper(p->>'code') and expires>now())
     and not exists(select from public.sc_offers where circle=cid and recipient=me and expires>now() and not public.sc_blocked(me,sender))) then raise exception 'sc:A valid invitation is required.';end if;
    if (select count(*) from public.sc_members where circle=cid and role not in ('banned','blocked'))>=100 then raise exception 'sc:Circle is full.';end if;
    insert into public.sc_members(circle,member,role) values(cid,me,'member') on conflict do nothing;
    delete from public.sc_offers where circle=cid and recipient=me;
    result:=jsonb_build_object('circle',cid);
   elsif op='dismiss' then
    delete from public.sc_offers where circle=cid and recipient=me;
   elsif op='unhide' then
    delete from public.sc_members where circle=cid and member=me and role='blocked';
   elsif op='hide' and (not room.private or myrole in ('member','moderator')) and coalesce(myrole,'') not in ('banned','admin') then
    insert into public.sc_members(circle,member,role) values(cid,me,'blocked') on conflict(circle,member) do update set role='blocked';
    delete from public.sc_offers where circle=cid and recipient=me;
   elsif op='report' and (not room.private or myrole in ('member','admin','moderator')) then
    insert into public.sc_reports(reporter,circle,reason) values(me,cid,p->>'reason');
   elsif myrole is null or myrole not in ('admin','member','moderator') then raise exception 'sc:Members only.';
   elsif op='leave' then
    if myrole='admin' and exists(select from public.sc_members where circle=cid and member<>me and role in ('member','admin','moderator')) then raise exception 'sc:Transfer administration before leaving.';end if;
    if myrole='admin' then delete from public.sc_circles where id=cid;
    else delete from public.sc_members where circle=cid and member=me;end if;
   elsif op='mute' then update public.sc_members set muted=not muted where circle=cid and member=me;
   elsif op='schedule' then
    if room.starts+interval '25 minutes'>now() then raise exception 'sc:A room session is already scheduled or running.';end if;
    update public.sc_circles set starts=now()+interval '30 seconds' where id=cid;
   elsif op='invite' then
    if not public.sc_buddies(me,other) or not exists(select from public.sc_entries where owner=other and pool=pool_id)
      or theirrole is not null then raise exception 'sc:Choose a buddy in this exam who can join.';end if;
    insert into public.sc_offers(circle,sender,recipient) values(cid,me,other)
     on conflict(circle,recipient) do update set expires=excluded.expires,sender=me;
   elsif myrole not in ('admin','moderator') then raise exception 'sc:Moderator access required.';
   elsif op='post' then insert into public.sc_posts(circle,author,body) values(cid,me,p->>'body');
   elsif op='challenge' then
    insert into public.sc_challenges(circle,title,kind,target,week) values(cid,p->>'title',p->>'kind',(p->>'target')::int,date_trunc('week',today)::date);
   elsif op='rotate' then
    delete from public.sc_invites where circle=cid;
    insert into public.sc_invites(circle) values(cid);
   elsif op='update' and myrole='admin' then
    update public.sc_circles set name=p->>'name',description=p->>'description',private=(p->>'private')::boolean,
     hours=(p->>'hours')::int,photo=p->>'photo' where id=cid;
   elsif op in ('ban','remove','promote','demote','transfer') and theirrole is not null and theirrole not in ('admin','blocked')
    and (myrole='admin' or (theirrole='member' and op in ('ban','remove'))) then
    if op='remove' then delete from public.sc_members where circle=cid and member=other;
    elsif op='ban' then update public.sc_members set role='banned' where circle=cid and member=other;
    elsif theirrole='banned' then raise exception 'sc:Remove the ban first.';
    else
     if op='transfer' then update public.sc_members set role='member' where circle=cid and member=me;end if;
     update public.sc_members set role=case op when 'transfer' then 'admin' when 'promote' then 'moderator' else 'member' end where circle=cid and member=other;
    end if;
    delete from public.sc_offers where circle=cid and (sender=other or recipient=other);
   else raise exception 'sc:Action not allowed.';end if;
  end if;
 end if;
 update public.sc_signal set version=version+1 where id in (select pool from public.sc_entries where owner=me or owner=other);
 return result;
end $$;

-- Viewer-specific rankings. Filtering occurs before rank() so hidden people cannot
create function public.sc_live_ms(r jsonb) returns bigint language sql stable set search_path='' as $$
 select coalesce((select sum((x->>1)::bigint-(x->>0)::bigint) from jsonb_array_elements(r->'spans') x),0)::bigint+
 case when (r->>'since')::bigint>0 then greatest(0,(extract(epoch from now())*1000)::bigint-(r->>'since')::bigint) else 0 end
$$;
-- be enumerated via gaps in the ranking. The personal record survives the top-100 limit.
create function public.sc_board(me uuid,team uuid,board text,cid uuid,period text,metric text,today date)
returns jsonb language sql stable set search_path='' as $$
with bounds as (
 select date_trunc('week',today)::date wk,date_trunc('month',today)::date mo
), windows as (
 select *,case period when 'today' then today when 'week' then wk when 'month' then mo else date '1970-01-01' end first_day,
 case period when 'today' then today-1 when 'week' then wk-7 when 'month' then (mo-interval '1 month')::date else date '1970-01-01' end prev_day,
 case period when 'today' then today-1 when 'month' then mo-1 else wk-1 end cutoff from bounds
), people as materialized (
 select e.owner,e.goal,e.target_ms,e.ranked and a.share_hours as eligible,a.handle,
 (a.share_online and e.seen>now()-interval '65 seconds') online
 from public.sc_entries e join public.sc_profiles a using(owner)
 where e.pool=team and (e.owner=me or (e.ranked and a.share_hours and not public.sc_blocked(me,e.owner)
 and ((board='exam' and a.discoverable and not a.friends_only) or (board='friends' and public.sc_buddies(me,e.owner))
 or (board='circle' and (not a.friends_only or public.sc_buddies(me,e.owner))))))
 and (board<>'circle' or (exists(select from public.sc_members where circle=cid and member=me and role in ('member','moderator','admin'))
 and exists(select from public.sc_members where circle=cid and member=e.owner and role in ('member','moderator','admin'))))
), days as materialized (
 select c.owner,day,sum(ms) ms,sum(cycles) cycles,max(finished) last_at
 from people e join public.sc_credits c on c.owner=e.owner and c.goal=e.goal
 join public.sc_observations o on o.owner=c.owner and o.session=c.session and o.cohort=team
 where day<=today group by c.owner,day having sum(ms)<=57600000
), islands as (
 select owner,day,day-(row_number() over(partition by owner order by day))::int island from days where ms>0
), runs as (
 select owner,min(day) lo,max(day) hi,count(*) len from islands group by owner,island
), streak as (
 select owner,max(len) best,max(len) filter(where hi>=today-1) current_run,
 max(least(hi,cutoff)-lo+1) filter(where lo<=cutoff and hi>=cutoff-1) prior_run
 from runs cross join windows group by owner
), stats as (
 select e.owner,e.handle,e.eligible,e.target_ms,e.online,
 coalesce(sum(ms),0) total,coalesce(max(ms),0) record,coalesce(sum(ms) filter(where day=today),0) daily,
 coalesce(sum(ms) filter(where day>=wk),0) weekly,coalesce(sum(ms) filter(where day>=mo),0) monthly,
 coalesce(sum(ms) filter(where day between wk-7 and wk-1),0) lastweek,
 coalesce(sum(ms) filter(where day>=first_day),0) amount,coalesce(sum(ms) filter(where day between prev_day and cutoff),0) old_amount,
 coalesce(sum(cycles) filter(where day>=first_day),0) rounds,coalesce(sum(cycles) filter(where day between prev_day and cutoff),0) old_rounds,
 count(*) filter(where day>=first_day and ms>0) consistent,count(*) filter(where day between prev_day and cutoff and ms>0) old_days,
 coalesce(sum(cycles) filter(where day>=wk),0) weekly_rounds,coalesce(sum(cycles) filter(where day between wk-7 and wk-1),0) last_rounds,
 count(*) filter(where day>=wk and ms>=target_ms) goals,count(*) filter(where day between wk-7 and wk-1 and ms>=target_ms) last_goals,
 count(*) filter(where day>=wk and ms>0) week_days,count(*) filter(where day between wk-7 and wk-1 and ms>0) last_days,
 coalesce(max(ms) filter(where day=cutoff),0) prev_daily,
 coalesce(sum(cycles),0) pomodoros,max(last_at) last_at
 from people e cross join windows left join days using(owner) group by e.owner,e.handle,e.eligible,e.target_ms,e.online
), valueset as (
 select s.*,coalesce(t.best,0) best,coalesce(t.current_run,0) streak,coalesce(t.prior_run,0) old_streak,
 (weekly>=36000000)::int+(weekly_rounds>=20)::int+(goals>=5)::int+(week_days=7)::int challenges,
 (lastweek>=36000000)::int+(last_rounds>=20)::int+(last_goals>=5)::int+(last_days=7)::int old_challenges,
 least(100,round(100*daily/target_ms,2)) pct,least(100,round(100*prev_daily/target_ms,2)) old_pct
 from stats s left join streak t using(owner)
), scored as (
 select v.*,
 case metric when 'cycles' then rounds when 'consistency' then consistent when 'streak' then streak when 'goal' then pct when 'challenges' then challenges else amount end score,
 case metric when 'cycles' then old_rounds when 'consistency' then old_days when 'streak' then old_streak when 'goal' then old_pct when 'challenges' then old_challenges else old_amount end old_score
 from valueset v
), ranked as materialized (
 select s.*,case when eligible then rank() over(partition by eligible order by score desc) end pos,
 rank() over(partition by eligible order by old_score desc) before_pos,
 row_number() over(partition by eligible order by score desc,handle) seq from scored s
), selected as (
 select r.*,a.display_name,a.photo,a.bio,(f.state->'run') run
 from ranked r join public.sc_profiles a using(owner) left join public.focus_state f using(owner)
 where (r.eligible and r.seq<=100) or r.owner=me
), cards as (
 select pos,handle,owner,eligible,jsonb_build_object('handle',handle,'name',display_name,'photo',photo,'bio',bio,'mine',owner=me,
 'rank',pos,'move',case when old_score>0 and eligible then before_pos-pos end,'score',score,'ms',amount,'today',daily,'total',total,
 'rounds',rounds,'pomodoros',pomodoros,'days',consistent,'streak',streak,'best',best,'goal',pct,'week',weekly,'month',monthly,
 'weekRounds',weekly_rounds,'weekDays',week_days,'goals',goals,'record',record,'challenges',challenges,'last',last_at,
 'active',coalesce(online and run->>'mode' in ('Focus','Stopwatch') and (run->>'since')::bigint>0 and (run->>'track')::int=(select goal from people e where e.owner=selected.owner)
 and public.sc_live_ms(run)<coalesce(nullif((run->>'planned')::bigint,0),86400000),false)) card
 from selected
)
select jsonb_build_object('rows',coalesce((select jsonb_agg(card order by pos,handle) from cards where eligible),'[]'),
 'mine',(select card from cards where owner=me),'count',(select count(*) from ranked where eligible),
 'weekly',coalesce((select sum(weekly) from ranked where eligible),0),
 'monthly',coalesce((select sum(monthly) from ranked where eligible),0),
 'winners',coalesce((select jsonb_agg(handle order by handle) from ranked where eligible and lastweek>0 and lastweek=(select max(lastweek) from ranked where eligible)),'[]'),
 'activity',coalesce((select jsonb_agg(x) from (select handle,last_at, daily from ranked where eligible and last_at is not null order by last_at desc limit 12) x),'[]'))
$$;

create function public.sc_read(me uuid,track int,p jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 reg public.sc_entries; a public.sc_profiles; result jsonb; cid uuid:=(p->>'circle')::uuid;
 myrole text; d date:=(now() at time zone 'Asia/Kolkata')::date;
 q text:=lower(trim(coalesce(p->>'query',''))); pool_id uuid; board text:=coalesce(p->>'scope','exam');
begin
 select * into a from public.sc_profiles where owner=me;
 select * into reg from public.sc_entries where owner=me and goal=track;
 pool_id:=reg.pool;
 result:=jsonb_build_object('profile',case when a.owner is not null then to_jsonb(a)-'owner' end,'entry',case when reg.owner is not null then to_jsonb(reg)-'owner' end,
 'label',(select scope from public.sc_cohorts where pool=pool_id),'now',round(extract(epoch from now())*1000));
 if pool_id is null then return result; end if;
 if a.share_online then
  update public.sc_entries set seen=now() where owner=me and goal=track and (seen is null or seen<now()-interval '12 seconds');
 end if;
 if cid is not null then
  select m.role into myrole from public.sc_members m join public.sc_circles c on c.id=m.circle where m.circle=cid and m.member=me and c.pool=pool_id and m.role in ('admin','member','moderator');
  if myrole is null then raise exception 'sc:Members only.';end if;
 end if;
 if board='circle' and cid is null then raise exception 'sc:Choose a circle.';end if;
 result:=result||jsonb_build_object(
  'board',public.sc_board(me,pool_id,board,cid,p->>'period',p->>'metric',d),
  'buddiesOnline',(select count(*) from public.sc_entries e join public.sc_profiles s using(owner) join public.focus_state f using(owner)
   where e.pool=pool_id and public.sc_buddies(me,e.owner) and not public.sc_blocked(me,e.owner) and s.share_online and e.seen>now()-interval '65 seconds'
   and f.state#>>'{run,mode}' in ('Focus','Stopwatch') and (f.state#>>'{run,since}')::bigint>0 and (f.state#>>'{run,track}')::int=e.goal
   and public.sc_live_ms(f.state->'run')<coalesce(nullif((f.state#>>'{run,planned}')::bigint,0),86400000)));
 if p->>'compact'='true' then return result-'board'||jsonb_build_object('board',jsonb_build_object('mine',result#>'{board,mine}')); end if;
 result:=result||jsonb_build_object(
  'circles',coalesce((select jsonb_agg(x) from (
   select c.id,c.name,c.photo,c.description,c.private,c.hours,m.role,m.muted,
    (select count(*) from public.sc_members z where z.circle=c.id and z.role in ('member','admin','moderator')) members,
    (i.recipient is not null) offered,
    case when m.role is not null then round(extract(epoch from c.starts)*1000) end starts
   from public.sc_circles c left join public.sc_members m on m.circle=c.id and m.member=me
   left join public.sc_offers i on i.circle=c.id and i.recipient=me and i.expires>now() and not public.sc_blocked(me,i.sender)
   where c.pool=pool_id and (m.role in ('member','admin','moderator') or
    (m.role is null and (i.recipient is not null or (not c.private and position(q in lower(c.name||' '||c.description))>0))))
   order by (m.role is not null) desc,(i.recipient is not null) desc,c.created desc limit 120
  ) x),'[]'),
  'hidden',coalesce((select jsonb_agg(m.circle) from public.sc_members m join public.sc_circles c on c.id=m.circle where c.pool=pool_id and m.role='blocked' and m.member=me),'[]'),
  'friends',coalesce((select jsonb_agg(x) from (
   select s.handle,s.display_name as name,s.photo,s.bio,f.accepted,(f.recipient=me) incoming,(e.owner is not null) same,
    coalesce(f.accepted and s.share_online and e.seen>now()-interval '65 seconds',false) online
   from public.sc_friends f join public.sc_profiles s on s.owner=case when f.sender=me then f.recipient else f.sender end
   left join public.sc_entries e on s.owner=e.owner and e.pool=pool_id
   where (f.sender=me or f.recipient=me) and not public.sc_blocked(s.owner,me) order by f.accepted,s.handle
  ) x),'[]'),
  'blocked',coalesce((select jsonb_agg(s.handle) from public.sc_blocks b join public.sc_profiles s on s.owner=b.blocked where b.actor=me),'[]'),
  'students',coalesce((select jsonb_agg(x) from (
    select s.handle,s.display_name as name,s.photo,s.bio from public.sc_profiles s join public.sc_entries e using(owner)
    where length(q)>=2 and e.pool=pool_id and s.owner<>me and s.discoverable and not s.friends_only and not public.sc_blocked(me,s.owner)
    and position(q in s.handle)>0 order by s.handle limit 20
  ) x),'[]'),
  'updates',coalesce((select jsonb_agg(x) from (
    select c.name,c.id,s.handle,n.body,n.posted from public.sc_posts n join public.sc_profiles s on s.owner=n.author
     join public.sc_circles c on c.id=n.circle join public.sc_members m on m.circle=c.id and m.member=me
    where c.pool=pool_id and m.role in ('admin','moderator','member') and not m.muted and not public.sc_blocked(me,n.author)
    order by n.posted desc limit 6
  ) x),'[]'));
 if cid is not null then
  result:=result||jsonb_build_object('room',jsonb_build_object(
   'role',myrole,
   'code',(select code from public.sc_invites where circle=cid and expires>now() and myrole in ('admin','moderator')),
   'members',coalesce((select jsonb_agg(x) from (
    select s.handle,m.role,(s.owner=me) mine,
     case when v.full_profile then s.display_name else s.handle end as name,
     case when v.full_profile then s.photo else '' end as photo,
     coalesce(m.role<>'banned' and v.visible and s.share_online and e.seen>now()-interval '65 seconds',false) online,
     case when m.role<>'banned' and v.visible and s.share_online and e.seen>now()-interval '65 seconds' and r->>'mode' in ('Focus','Stopwatch')
       and (r->>'track')::int=e.goal and public.sc_live_ms(r)<coalesce(nullif((r->>'planned')::bigint,0),86400000)
       then jsonb_build_object('mode',r->>'mode','paused',(r->>'since')::bigint=0,
        'ms',case when s.share_hours then public.sc_live_ms(r) end,'planned',case when s.share_hours then (r->>'planned')::bigint end,
        'subject',case when s.share_subject then case when r->>'group' not like '%@%' then left(r->>'group',85) end end,
        'task',case when s.share_subject and coalesce(r->>'task','')<>'' then case when r->>'title' not like '%@%' then left(r->>'title',140) end end) end live
    from public.sc_members m join public.sc_profiles s on s.owner=m.member join public.sc_entries e on e.pool=pool_id and e.owner=m.member
    left join public.focus_state f on f.owner=m.member
    cross join lateral (select f.state->'run' r, (s.owner=me or public.sc_buddies(me,s.owner) or not s.friends_only) visible,
      (s.owner=me or public.sc_buddies(me,s.owner) or (not s.friends_only and s.discoverable)) full_profile) v
    where m.circle=cid and m.role<>'blocked' and (m.role<>'banned' or myrole='admin') and not public.sc_blocked(me,s.owner)
    order by m.joined
   ) x),'[]'),
   'posts',coalesce((select jsonb_agg(x) from (select s.handle,n.body,n.posted from public.sc_posts n join public.sc_profiles s on n.author=s.owner where n.circle=cid and not public.sc_blocked(me,s.owner) order by n.posted desc limit 30) x),'[]'),
   'challenges',coalesce((select jsonb_agg(to_jsonb(j)-'circle') from public.sc_challenges j where j.circle=cid and j.week=date_trunc('week',d)::date),'[]')
  ));
 end if;
 return result;
end $$;

-- Prevent accidental RPC access through PostgREST default grants.
do $guard$
declare f regprocedure;
begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and left(proname,3)='sc_' loop
  execute format('revoke all on function %s from public,anon,authenticated',f);
  execute format('grant execute on function %s to service_role',f);
 end loop;
end $guard$;
