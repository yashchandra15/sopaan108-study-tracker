-- Per-friend, per-cohort preferences. Revoked automatically on unfriend/block or unenrollment.
create table sc_internal.sharing (
 owner uuid not null, buddy uuid not null, pool uuid not null,
 sender uuid not null, recipient uuid not null, fields text[] not null default '{}', cheer date,
 primary key(owner,buddy,pool),
 foreign key(sender,recipient) references public.sc_friends on delete cascade,
 foreign key(pool,owner) references public.sc_entries(pool,owner) on delete cascade,
 foreign key(pool,buddy) references public.sc_entries(pool,owner) on delete cascade,
 check ((owner=sender and buddy=recipient) or (owner=recipient and buddy=sender)),
 check(fields <@ array['target','hours','percent','streak','status','weekly']::text[])
);
create index sharing_pair on sc_internal.sharing(sender,recipient);
alter table sc_internal.sharing enable row level security;
revoke all on sc_internal.sharing from public,anon,authenticated;
grant select,insert,update on sc_internal.sharing to service_role;
create policy server_only on sc_internal.sharing for all to service_role using(true) with check(true);

create function sc_internal.shared_progress(viewer uuid,peer uuid,team uuid,d date)
returns jsonb language sql stable set search_path='' as $$
with allowed as (
 select e.owner,e.goal,e.target_ms,e.seen,p.share_online,p.share_hours,
 coalesce(a.fields,'{}') fields,a.cheer,m.cheer sent,coalesce(m.fields,'{}') mine
 from public.sc_entries e join public.sc_profiles p using(owner)
 left join sc_internal.sharing a on a.owner=peer and a.buddy=viewer and a.pool=team
 left join sc_internal.sharing m on m.owner=viewer and m.buddy=peer and m.pool=team
 where e.owner=peer and e.pool=team and public.sc_buddies(viewer,peer) and not public.sc_blocked(viewer,peer)
 and exists(select from public.sc_entries where owner=viewer and pool=team)
), days as (
 select day,least(sum(ms),57600000) ms from allowed e
 join public.sc_credits c on c.owner=e.owner and c.goal=e.goal
 join public.sc_observations o on o.owner=c.owner and o.session=c.session and o.cohort=team
 where e.share_hours and e.fields && array['hours','streak','percent'] and day<=d group by day
), qualifying as (
 select day,day-(row_number() over(order by day))::int grp from days where ms>=900000
), stats as (
 select coalesce((select ms from days where day=d),0) daily,
 coalesce((select count(*) from qualifying group by grp having max(day)>=d-1),0) streak
)
select jsonb_strip_nulls(jsonb_build_object(
 'mine',e.mine,'cheer',e.cheer=d,'sent',e.sent=d,
 'target',case when 'target'=any(e.fields) and e.share_hours then e.target_ms end,
 'weekly',case when 'weekly'=any(e.fields) and e.share_hours then e.target_ms*7 end,
 'hours',case when 'hours'=any(e.fields) and e.share_hours then daily end,
 'percent',case when 'percent'=any(e.fields) and e.share_hours then least(100,round(100*daily/least(e.target_ms,57600000),1)) end,
 'streak',case when 'streak'=any(e.fields) and e.share_hours then streak end,
 'status',case when 'status'=any(e.fields) and e.share_online then coalesce(e.seen>now()-interval '65 seconds'
 and f.state#>>'{run,mode}' in ('Focus','Stopwatch') and (f.state#>>'{run,since}')::bigint>0 and (f.state#>>'{run,track}')::int=e.goal
 and public.sc_live_ms(f.state->'run')<coalesce(nullif((f.state#>>'{run,planned}')::bigint,0),86400000),false) end
)) from allowed e cross join stats left join public.focus_state f on f.owner=e.owner
$$;
revoke all on function sc_internal.shared_progress(uuid,uuid,uuid,date) from public,anon,authenticated;
grant execute on function sc_internal.shared_progress(uuid,uuid,uuid,date) to service_role;

do $patch$
declare
 reader text:=pg_get_functiondef('public.sc_read(uuid,integer,jsonb)'::regprocedure);
 writer text:=pg_get_functiondef('public.sc_change(uuid,integer,jsonb)'::regprocedure);
begin
 if strpos(reader,'s.bio,f.accepted,')=0 or strpos(writer,'if op=''request'' then')=0 then raise exception 'Review community RPC definitions';end if;
 if strpos(reader,$needle$if p->>'compact'='true' then return$needle$)=0 then raise exception 'Review compact community RPC';end if;
 reader:=replace(reader,$needle$if p->>'compact'='true' then return$needle$,$new$if p->>'compact'='true' then
   result:=result||jsonb_build_object('circleUpdates',(
    select count(*) from public.sc_members m join public.sc_circles c on c.id=m.circle
    join public.sc_posts n on n.circle=c.id
    where m.member=me and m.role in ('admin','moderator','member') and not m.muted
     and c.pool=pool_id and n.posted>=now()-interval '7 days' and not public.sc_blocked(me,n.author)));
   return$new$);
 execute replace(reader,'s.bio,f.accepted,',$new$s.bio,f.accepted,
 case when board='friends' and f.accepted and e.owner is not null then sc_internal.shared_progress(me,s.owner,pool_id,d) end as sharing,$new$);
 execute replace(writer,'if op=''request'' then',$new$if op in ('sharing','cheer') then
   insert into sc_internal.sharing(owner,buddy,pool,sender,recipient,fields,cheer)
   select me,other,pool_id,f.sender,f.recipient,
    case when op='sharing' then array(select jsonb_array_elements_text(p->'fields')) else '{}' end,
    case when op='cheer' then today end
   from public.sc_friends f
   where f.accepted and ((f.sender=me and f.recipient=other) or (f.sender=other and f.recipient=me))
    and exists(select from public.sc_entries e where e.owner=other and e.pool=pool_id)
    and not public.sc_blocked(me,other)
   on conflict(owner,buddy,pool) do update set
    fields=case when op='sharing' then excluded.fields else sc_internal.sharing.fields end,
    cheer=case when op='cheer' then today else sc_internal.sharing.cheer end;
   if not found then raise exception 'sc:Accepted buddies in this exam only.';end if;
  elsif op='request' then$new$);
end $patch$;
