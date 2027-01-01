-- Only change the student predicate in the existing service-only function.
do $patch$
declare
  src text := pg_get_functiondef('public.sc_read(uuid,integer,jsonb)'::regprocedure);
  before_sql text := $old$where length(q)>=2 and e.pool=pool_id and s.owner<>me and s.discoverable and not s.friends_only and not public.sc_blocked(me,s.owner)
    and position(q in s.handle)>0$old$;
  after_sql text := $new$cross join lateral (select btrim(regexp_replace(q,'^@','')) as term) buddy
    where length(buddy.term)>=2 and e.pool=pool_id and s.owner<>me and s.discoverable and not s.friends_only and not public.sc_blocked(me,s.owner)
    and (strpos(lower(s.handle),buddy.term)>0 or strpos(lower(s.display_name),buddy.term)>0)$new$;
begin
  if strpos(src,before_sql)=0 then
    raise exception 'Unexpected sc_read definition. Review before retrying.';
  end if;
  execute replace(src,before_sql,after_sql);
end $patch$;
