begin;
-- Each matrix case rolls its fixture and action back before the next case.
create function public.lifecycle_matrix() returns setof text language plpgsql as $$
declare actor text; source text; target text; state text; expected text; result text; before_row public.rides; after_row public.rides;
begin
 foreach actor in array array['customer','biker'] loop
 foreach source in array array['open','assigned','in_progress','completed','cancelled'] loop
 foreach target in array array['open','assigned','in_progress','completed','cancelled'] loop
  begin
   update public.bids set status=case when source='open' then 'pending' else 'accepted' end where id='60000000-0000-4000-8000-000000000001';
   update public.rides set status=source,
    biker_id=case when source<>'open' then '20000000-0000-4000-8000-000000000001'::uuid end,
    accepted_bid_id=case when source<>'open' then '60000000-0000-4000-8000-000000000001'::uuid end,
    agreed_fare=case when source<>'open' then 110 end,
    assigned_at=case when source<>'open' then created_at end,
    started_at=case when source in ('in_progress','completed') then created_at end,
    completed_at=case when source='completed' then created_at end,
    cancelled_at=case when source='cancelled' then created_at end
    where id='40000000-0000-4000-8000-000000000001';
   select * into before_row from public.rides where id='40000000-0000-4000-8000-000000000001';
   expected:='23514';
   if actor='customer' and target='cancelled' and source in ('open','assigned','cancelled') then expected:=null; end if;
   if actor='biker' then
    if source='open' then expected:='42501';
    elsif (target='in_progress' and source in ('assigned','in_progress')) or (target='completed' and source in ('in_progress','completed')) then expected:=null;end if;
   end if;
   perform set_config('request.jwt.claim.sub',case when actor='customer' then '10000000-0000-4000-8000-000000000001' else '20000000-0000-4000-8000-000000000001' end,true);
   execute 'set local role authenticated';
   state:=null;
   begin perform public.transition_ride('40000000-0000-4000-8000-000000000001',target);exception when others then state:=sqlstate;end;
   execute 'reset role';
   if state is distinct from expected then raise exception '% % -> % expected % got %',actor,source,target,expected,state;end if;
   select * into after_row from public.rides where id=before_row.id;
   if state is not null or source=target then
    if to_jsonb(before_row)<>to_jsonb(after_row) then raise exception 'Denied/retried action changed persisted row';end if;
   elsif after_row.status<>target then raise exception 'Transition not persisted';end if;
   if target='in_progress' and state is null and after_row.started_at is null then raise exception 'Missing start timestamp';end if;
   if target='completed' and state is null and after_row.completed_at is null then raise exception 'Missing completion timestamp';end if;
   if target='cancelled' and state is null and after_row.cancelled_at is null then raise exception 'Missing cancellation timestamp';end if;
   result:='ok - '||actor||' '||source||' -> '||target||' authorization, persistence and replay timestamps';
   raise exception using errcode='ZX001',message='rollback fixture';
  exception when sqlstate 'ZX001' then null;
  end;
  return next result;
 end loop;end loop;end loop;
end $$;
select * from public.lifecycle_matrix();
create function public.lifecycle_denied(statement text) returns text language plpgsql as $$
declare state text;begin begin execute statement;exception when others then state:=sqlstate;end;
if state is distinct from '42501' then raise exception 'Expected access denial got %',state;end if;return 'ok - denied '||statement;end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.lifecycle_denied($q$select public.transition_ride('40000000-0000-4000-8000-000000000001','cancelled')$q$);
select public.lifecycle_denied($q$select * from public.get_ride_details('40000000-0000-4000-8000-000000000001')$q$);
select public.lifecycle_denied($q$update public.rides set status='cancelled',cancelled_at=now()$q$);
set local role anon;
select public.lifecycle_denied($q$select public.transition_ride('40000000-0000-4000-8000-000000000001','cancelled')$q$);
select public.lifecycle_denied($q$select * from public.get_ride_details('40000000-0000-4000-8000-000000000001')$q$);
select '1..55';
rollback;
