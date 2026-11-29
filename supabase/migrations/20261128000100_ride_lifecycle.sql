begin;
create or replace function public.transition_ride(p_ride_id uuid,p_status text)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role(); app_role text:=private.current_app_role(); ride public.rides;
begin
  select r.* into ride from public.rides r where r.id=p_ride_id for update;
  if not found or not(ride.customer_id=uid or coalesce(ride.biker_id=uid,false) or app_role='admin') then
    raise insufficient_privilege using message='Ride operation is not permitted'; end if;
  -- Authorization precedes replay handling, including terminal-state retries.
  if (p_status in ('in_progress','completed') and app_role='biker' and ride.biker_id=uid)
    or (p_status='cancelled' and ((app_role='customer' and ride.customer_id=uid) or app_role='admin')) then
    if ride.status=p_status then return ride.id; end if;
  else raise check_violation using message='Action is not permitted for this participant'; end if;
  perform private.require_role();
  if p_status='in_progress' and ride.status='assigned' then
    update public.rides set status='in_progress',started_at=clock_timestamp() where id=ride.id;
  elsif p_status='completed' and ride.status='in_progress' then
    update public.rides set status='completed',completed_at=clock_timestamp() where id=ride.id;
  elsif p_status='cancelled' and (ride.status in ('open','assigned') or (app_role='admin' and ride.status='in_progress')) then
    update public.rides set status='cancelled',cancelled_at=clock_timestamp() where id=ride.id;
    update public.bids set status='withdrawn' where ride_id=ride.id and status='pending';
    if app_role='admin' then
      insert into public.admin_audit_logs(admin_id,action,target_id,details)
      values(uid,'ride_cancelled',ride.id,jsonb_build_object('previous_status',ride.status));
    end if;
  else raise check_violation using message='Ride status changed; refresh before continuing'; end if;
  -- Availability remains offline after completion/cancellation; biker chooses when to return online.
  return ride.id;
end $$;
revoke all on function public.transition_ride(uuid,text) from public,anon;
grant execute on function public.transition_ride(uuid,text) to authenticated;

create function public.get_ride_details(p_ride_id uuid)
returns table(id uuid,status text,pickup_label text,destination_label text,expected_fare numeric,agreed_fare numeric,
  customer_name text,biker_name text,motorcycle_model text,created_at timestamptz,assigned_at timestamptz,
  started_at timestamptz,completed_at timestamptz,cancelled_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role(); app_role text:=private.current_app_role();
begin
  if not exists(select 1 from public.rides r where r.id=p_ride_id and
    ((app_role='customer' and r.customer_id=uid) or (app_role='biker' and r.biker_id=uid))) then
    raise insufficient_privilege using message='Ride is not accessible'; end if;
  return query select r.id,r.status,r.pickup_label,r.destination_label,r.expected_fare,r.agreed_fare,
    c.full_name,b.full_name,bp.motorcycle_model,r.created_at,r.assigned_at,r.started_at,r.completed_at,r.cancelled_at
    from public.rides r join public.profiles c on c.id=r.customer_id
    left join public.profiles b on b.id=r.biker_id left join public.biker_profiles bp on bp.id=b.id where r.id=p_ride_id;
end $$;
revoke all on function public.get_ride_details(uuid) from public,anon;
grant execute on function public.get_ride_details(uuid) to authenticated;
commit;
