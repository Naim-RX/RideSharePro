begin;
create function public.list_ride_history(p_before timestamptz default null,p_before_id uuid default null)
returns table(id uuid,pickup_label text,destination_label text,created_at timestamptz,status text,
  expected_fare numeric,agreed_fare numeric,biker_name text,rating_score smallint)
language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role(); app_role text:=private.current_app_role();
begin
  if app_role not in ('customer','biker') then raise insufficient_privilege using message='Participant account required';end if;
  if (p_before is null)<>(p_before_id is null) then raise exception 'Both cursor fields are required' using errcode='22023';end if;
  return query select r.id,r.pickup_label,r.destination_label,r.created_at,r.status,r.expected_fare,r.agreed_fare,b.full_name,rt.score
    from public.rides r left join public.profiles b on b.id=r.biker_id left join public.ratings rt on rt.ride_id=r.id
    where r.status in ('completed','cancelled') and ((app_role='customer' and r.customer_id=uid) or (app_role='biker' and r.biker_id=uid))
      and (p_before is null or (r.created_at,r.id)<(p_before,p_before_id))
    order by r.created_at desc,r.id desc limit 20;
end $$;
create function public.get_ride_rating(p_ride_id uuid)
returns table(biker_name text,score smallint,feedback text)
language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role('customer');
begin
  if not exists(select 1 from public.rides r where r.id=p_ride_id and r.customer_id=uid and r.status='completed') then
    raise insufficient_privilege using message='Only your completed ride can be rated';end if;
  return query select p.full_name,rt.score,rt.feedback from public.rides r join public.profiles p on p.id=r.biker_id
    left join public.ratings rt on rt.ride_id=r.id where r.id=p_ride_id;
end $$;
create or replace function public.rate_ride(p_ride_id uuid,p_score integer,p_feedback text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role('customer'); ride public.rides; result uuid;
begin
  select r.* into ride from public.rides r where r.id=p_ride_id and r.customer_id=uid for update;
  if not found then raise insufficient_privilege using message='Ride cannot be rated';end if;
  if ride.status<>'completed' then raise check_violation using message='Only completed rides can be rated';end if;
  if p_score is null or p_score not between 1 and 5 or char_length(btrim(p_feedback))>300 then
    raise check_violation using message='Choose 1 to 5 stars and a comment of at most 300 characters';end if;
  insert into public.ratings(ride_id,customer_id,biker_id,score,feedback)
    values(ride.id,uid,ride.biker_id,p_score,nullif(btrim(p_feedback),'')) returning id into result;
  return result;
end $$;
revoke all on function public.list_ride_history(timestamptz,uuid),public.get_ride_rating(uuid),public.rate_ride(uuid,integer,text) from public,anon;
grant execute on function public.list_ride_history(timestamptz,uuid),public.get_ride_rating(uuid),public.rate_ride(uuid,integer,text) to authenticated;
commit;
