-- Run in a disposable transaction as a migration-capable test role. Never persist fixtures.
begin;
do $test$
declare
 u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); w uuid:=gen_random_uuid(); who uuid;
 sid uuid; k uuid; tm bigint:=floor(extract(epoch from now())*1000)-1800000;
 rowdata jsonb; a jsonb; g uuid; invite text; denied boolean:=false;
 settings jsonb:='{"op":"profile","name":"Test","bio":"","photo":"","discoverable":true,"friendsOnly":false,"hours":true,"online":false,"subject":false,"ranked":true,"alerts":false,"variant":"cse"}';
 q jsonb:='{"op":"read","scope":"exam","period":"all","metric":"time"}';
 p1 text:='a'||left(replace(u::text,'-',''),15); p2 text:='b'||left(replace(v::text,'-',''),15);
begin
 -- Keep the single-day cap fixture on one date when this suite runs near midnight.
 if (now() at time zone 'Asia/Kolkata')::time < time '00:31' then tm:=tm-3600000;end if;
 foreach who in array array[u,v,w] loop
  insert into auth.users(id) values(who);
  insert into public.plans(owner,data) values(who,jsonb_build_object('goals',jsonb_build_array(jsonb_build_object('id',4,'kind','gate-cse','archived',false,'dailyHours',2,'targetDate',case when who=w then '2161-01-01' else '2162-01-01' end))));
  execute 'set local role service_role';
  perform public.sc_change(who,4,settings||jsonb_build_object('handle',case who when u then p1 when v then p2 else 'c'||left(replace(w::text,'-',''),15) end));
  sid:=gen_random_uuid();k:=gen_random_uuid();
  rowdata:=jsonb_build_object('id',sid,'track',4,'start',tm,'end',tm+1500000,'mode','Focus','planned',1500000,'notes','secret-note','spans',jsonb_build_array(jsonb_build_array(tm,tm+1500000)));
  perform public.focus_commit(who,0,sid,jsonb_build_object('run',rowdata||jsonb_build_object('since',tm)),null,null);
  -- Simulate a start receipt 30 minutes earlier. Production receipts cannot be client-written.
  update public.sc_observations set received=tm where owner=who and session=sid;
  perform public.focus_commit(who,1,k,'{"run":null}',rowdata,null);
  if public.focus_commit(who,1,k,'{"run":null}',rowdata,null)<>'duplicate' then raise exception 'retry';end if;
  execute 'reset role';
 end loop;
 execute 'set local role service_role';
 if public.sc_read(u,4,q||jsonb_build_object('query','@'||upper(left(p2,12))))#>>'{students,0,handle}' is distinct from p2 then raise exception 'partial handle';end if;
 if jsonb_array_length(public.sc_read(u,4,q||'{"query":"eS"}'::jsonb)->'students')<>1 then raise exception 'partial display name, self or cohort';end if;
 if jsonb_array_length(public.sc_read(u,4,q||'{"query":"@T"}'::jsonb)->'students')<>0 then raise exception 'minimum length';end if;
 perform public.sc_change(v,4,settings||jsonb_build_object('handle',p2,'friendsOnly',true));
 if jsonb_array_length(public.sc_read(u,4,q||'{"query":"test"}'::jsonb)->'students')<>0 then raise exception 'friends only';end if;
 perform public.sc_change(v,4,settings||jsonb_build_object('handle',p2,'discoverable',false));
 if jsonb_array_length(public.sc_read(u,4,q||'{"query":"test"}'::jsonb)->'students')<>0 then raise exception 'opt out';end if;
 perform public.sc_change(v,4,settings||jsonb_build_object('handle',p2));
 a:=public.sc_read(u,4,q);
 if (a#>>'{board,count}')::int is distinct from 2 or a#>>'{board,rows,1,rank}' is distinct from '1' or a#>>'{board,mine,ms}' is distinct from '1500000' or a#>>'{board,mine,pomodoros}' is distinct from '1' or a::text like '%secret-note%' then raise exception 'aggregate, privacy, year or tie error';end if;
 -- Synthetic day totals in this rollback-only test isolate aggregation from timer validation.
 begin
  update public.sc_credits set ms=63000000 where owner=u;
  a:=public.sc_read(u,4,q);
  if a#>>'{board,mine,ms}' is distinct from '57600000' then raise exception 'cap'; end if;
  update public.sc_credits set ms=899999 where owner=u;
  if public.sc_read(u,4,q)#>>'{board,mine,days}' is distinct from '0' then raise exception 'short streak'; end if;
  update public.sc_credits set ms=900000 where owner=u;
  if public.sc_read(u,4,q)#>>'{board,mine,days}' is distinct from '1' then raise exception 'threshold'; end if;
  raise sqlstate 'T0001';
 exception when sqlstate 'T0001' then null;
 end;
 g:=(public.sc_change(u,4,'{"op":"create","name":"Testing","description":"","private":true,"photo":"","hours":10}')->>'circle')::uuid;
 if jsonb_array_length(public.sc_read(v,4,q)->'circles')<>0 then raise exception 'private discovery';end if;
 begin perform public.sc_read(v,4,q||jsonb_build_object('circle',g));exception when raise_exception then denied:=true;end;
 if not denied then raise exception 'unauthorized read';end if;
 denied:=false;
 begin perform public.sc_change(v,4,jsonb_build_object('circle',g,'op','join'));exception when raise_exception then denied:=true;end;
 if not denied then raise exception 'unauthorized join';end if;
 invite:=public.sc_read(u,4,q||jsonb_build_object('circle',g))#>>'{room,code}';
 perform public.sc_change(v,4,jsonb_build_object('code',invite,'op','join'));
 denied:=false;
 begin perform public.sc_change(v,4,jsonb_build_object('circle',g,'op','post','body','unexpected'));exception when raise_exception then denied:=true;end;
 if not denied then raise exception 'member posted as admin';end if;
 perform public.sc_change(u,4,jsonb_build_object('circle',g,'op','promote','handle',p2));
 perform public.sc_change(v,4,jsonb_build_object('circle',g,'op','post','body','hello'));
 perform public.sc_change(u,4,jsonb_build_object('circle',g,'op','schedule'));
 a:=public.sc_read(v,4,q||jsonb_build_object('circle',g,'scope','circle'));
 if public.sc_read(u,4,q||'{"compact":true}'::jsonb)->>'circleUpdates' is distinct from '1' then raise exception 'missing circle update';end if;
 if public.sc_read(w,4,q||'{"compact":true}'::jsonb)->>'circleUpdates'='1' then raise exception 'unrelated circle activity';end if;
 if a#>>'{room,posts,0,body}' is distinct from 'hello' or a#>>'{board,count}' is distinct from '2' then raise exception 'circle members';end if;
 perform public.sc_change(u,4,jsonb_build_object('op','request','handle',p2));
 denied:=false;
 begin perform public.sc_change(u,4,jsonb_build_object('op','sharing','handle',p2,'fields',jsonb_build_array('hours')));
 exception when raise_exception then denied:=true;end;
 if not denied then raise exception 'pending buddy';end if;
 perform public.sc_change(v,4,jsonb_build_object('op','accept','handle',p1));
 perform public.sc_change(v,4,jsonb_build_object('op','sharing','handle',p1,'fields',jsonb_build_array('hours')));
 a:=public.sc_read(u,4,q||'{"scope":"friends"}'::jsonb)#>'{friends,0,sharing}';
 if not(a?'hours') or a?'status' or a?'target' or a?'streak' then raise exception 'sharing %',a; end if;
 perform public.sc_change(v,4,jsonb_build_object('op','sharing','handle',p1,'fields','[]'::jsonb));
 perform public.sc_change(v,4,jsonb_build_object('op','cheer','handle',p1));
 a:=public.sc_read(u,4,q||'{"scope":"friends"}'::jsonb)#>'{friends,0,sharing}';
 if a?'hours' or a->>'cheer' is distinct from 'true' then raise exception 'revocation';end if;
 perform public.sc_change(v,4,settings||jsonb_build_object('handle',p2,'friendsOnly',true));
 if public.sc_read(u,4,q||'{"scope":"friends"}'::jsonb)#>>'{board,count}' is distinct from '2' then raise exception 'friends board';end if;
 perform public.sc_change(v,4,settings||jsonb_build_object('handle',p2,'ranked',false));
 if public.sc_read(u,4,q)#>>'{board,count}' is distinct from '1' then raise exception 'opt out';end if;
 select id,data into sid,rowdata from public.focus_sessions where owner=u;
 perform public.focus_commit(u,2,gen_random_uuid(),'{"run":null}',rowdata||jsonb_build_object('spans',jsonb_build_array(jsonb_build_array(tm,tm+600000)),'end',tm+600000),sid);
 if public.sc_read(u,4,q)#>>'{board,mine,ms}' is distinct from '600000' then raise exception 'edit';end if;
 perform public.focus_commit(u,3,gen_random_uuid(),'{"run":null}',null,sid);
 if public.sc_read(u,4,q)#>>'{board,mine,ms}' is distinct from '0' then raise exception 'delete';end if;
 -- Late offline starts must never add competitive time.
 sid:=gen_random_uuid();
 rowdata:=rowdata||jsonb_build_object('id',sid);
 perform public.focus_commit(u,4,sid,jsonb_build_object('run',rowdata||jsonb_build_object('since',tm)),null,null);
 perform public.focus_commit(u,5,gen_random_uuid(),'{"run":null}',rowdata,null);
 if exists(select from public.sc_credits where owner=u and session=sid) then raise exception 'backdated credit';end if;
 denied:=false;
 begin
  perform public.focus_commit(u,6,gen_random_uuid(),'{"run":null}',rowdata||jsonb_build_object('id',gen_random_uuid()),null);
 exception when raise_exception then denied:=true;end;
 if not denied then raise exception 'overlapping session';end if;
 perform public.sc_change(u,4,jsonb_build_object('op','block','handle',p2));
 if jsonb_array_length(public.sc_read(u,4,q||'{"query":"test"}'::jsonb)->'students')<>0 then raise exception 'blocked student';end if;
 if jsonb_array_length(public.sc_read(u,4,q)->'friends')<>0 then raise exception 'blocked friend';end if;
 if public.sc_read(u,4,q||'{"compact":true}'::jsonb)#>>'{board,mine,ms}' is distinct from '0' then raise exception 'compact view';end if;
 execute 'reset role';
 if has_function_privilege('authenticated','public.sc_change(uuid,int,jsonb)','execute') or has_table_privilege('authenticated','public.sc_profiles','select') then raise exception 'direct access';end if;
end $test$;
select 'community checks passed' as status;
rollback;
