-- Cap per participant and day before aggregating periods. Keep original records intact.
create or replace function public.sc_board(me uuid,team uuid,board text,cid uuid,period text,metric text,today date)
returns jsonb language sql stable set search_path='' as $$
with bounds as (
 select date_trunc('week',today)::date wk,date_trunc('month',today)::date mo
), windows as (
 select *,case period when 'today' then today when 'week' then wk when 'month' then mo else date '1970-01-01' end first_day,
 case period when 'today' then today-1 when 'week' then wk-7 when 'month' then (mo-interval '1 month')::date else date '1970-01-01' end prev_day,
 case period when 'today' then today-1 when 'month' then mo-1 else wk-1 end cutoff from bounds
), people as materialized (
 select e.owner,e.goal,least(e.target_ms,57600000) target_ms,e.ranked and a.share_hours as eligible,a.handle,
 (a.share_online and e.seen>now()-interval '65 seconds') online
 from public.sc_entries e join public.sc_profiles a using(owner)
 where e.pool=team and (e.owner=me or (e.ranked and a.share_hours and not public.sc_blocked(me,e.owner)
 and ((board='exam' and a.discoverable and not a.friends_only) or (board='friends' and public.sc_buddies(me,e.owner))
 or (board='circle' and (not a.friends_only or public.sc_buddies(me,e.owner))))))
 and (board<>'circle' or (exists(select from public.sc_members where circle=cid and member=me and role in ('member','moderator','admin'))
 and exists(select from public.sc_members where circle=cid and member=e.owner and role in ('member','moderator','admin'))))
), days as materialized (
 select c.owner,day,least(sum(ms),57600000) ms,sum(ms) personal_ms,sum(cycles) cycles,max(finished) last_at
 from people e join public.sc_credits c on c.owner=e.owner and c.goal=e.goal
 join public.sc_observations o on o.owner=c.owner and o.session=c.session and o.cohort=team
 where day<=today group by c.owner,day
), islands as (
 select owner,day,day-(row_number() over(partition by owner order by day))::int island from days where ms>=900000
), runs as (
 select owner,min(day) lo,max(day) hi,count(*) len from islands group by owner,island
), streak as (
 select owner,max(len) best,max(len) filter(where hi>=today-1) current_run,
 max(least(hi,cutoff)-lo+1) filter(where lo<=cutoff and hi>=cutoff-1) prior_run
 from runs cross join windows group by owner
), stats as (
 select e.owner,e.handle,e.eligible,e.target_ms,e.online,
 coalesce(sum(personal_ms-ms) filter(where day=today),0) extra,coalesce(sum(ms),0) total,coalesce(max(ms),0) record,coalesce(sum(ms) filter(where day=today),0) daily,
 coalesce(sum(ms) filter(where day>=wk),0) weekly,coalesce(sum(ms) filter(where day>=mo),0) monthly,
 coalesce(sum(ms) filter(where day between wk-7 and wk-1),0) lastweek,
 coalesce(sum(ms) filter(where day>=first_day),0) amount,coalesce(sum(ms) filter(where day between prev_day and cutoff),0) old_amount,
 coalesce(sum(cycles) filter(where day>=first_day),0) rounds,coalesce(sum(cycles) filter(where day between prev_day and cutoff),0) old_rounds,
 count(*) filter(where day>=first_day and ms>=900000) consistent,count(*) filter(where day between prev_day and cutoff and ms>=900000) old_days,
 coalesce(sum(cycles) filter(where day>=wk),0) weekly_rounds,coalesce(sum(cycles) filter(where day between wk-7 and wk-1),0) last_rounds,
 count(*) filter(where day>=wk and ms>=target_ms) goals,count(*) filter(where day between wk-7 and wk-1 and ms>=target_ms) last_goals,
 count(*) filter(where day>=wk and ms>=900000) week_days,count(*) filter(where day between wk-7 and wk-1 and ms>=900000) last_days,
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
 'rank',pos,'move',case when old_score>0 and eligible then before_pos-pos end,'score',score,'ms',amount,'extra',case when owner=me then extra end,'today',daily,'total',total,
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


-- Public pseudonym distinct from the auth user ID. Keep existing privacy predicates.
alter table public.sc_profiles add column if not exists student_id uuid not null default gen_random_uuid();
create unique index if not exists sc_student_id on public.sc_profiles(student_id);
do $patch$
declare src text:=pg_get_functiondef('public.sc_read(uuid,integer,jsonb)'::regprocedure);
begin
 if strpos(src,'select s.handle,s.display_name as name,s.photo,s.bio')=0 then raise exception 'Review changed sc_read'; end if;
 execute replace(src,'select s.handle,s.display_name as name,s.photo,s.bio',
 'select s.student_id as "studentId",s.handle,s.display_name as name,s.photo,s.bio');
end $patch$;
