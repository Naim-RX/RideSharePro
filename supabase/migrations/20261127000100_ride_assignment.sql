begin;
-- Shared implementation preserves the legacy checked accept_bid contract.
create function private.assign_ride(p_ride_id uuid,p_bid_id uuid,p_expected_amount numeric default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role('customer'); ride public.rides; bid public.bids;
begin
  select r.* into ride from public.rides r where r.id=p_ride_id and r.customer_id=uid for update;
  if not found then raise insufficient_privilege using message='Ride is not selectable'; end if;
  select b.* into bid from public.bids b where b.id=p_bid_id and b.ride_id=ride.id for update;
  if not found then raise insufficient_privilege using message='Bid is not selectable'; end if;
  -- An uncertain network response may be retried without assigning twice.
  if ride.status='assigned' and ride.accepted_bid_id=bid.id then
    if p_expected_amount is not null and ride.agreed_fare<>p_expected_amount then
      raise exception 'Confirmed fare does not match assignment' using errcode='22023'; end if;
    return ride.id;
  end if;
  if ride.status<>'open' or bid.status<>'pending' then
    raise check_violation using message='Ride or bid is no longer open'; end if;
  if p_expected_amount is not null and bid.amount<>p_expected_amount then
    raise exception 'Bid fare changed; refresh before confirming' using errcode='22023'; end if;
  -- Same lock order as bidding/closure: ride before bidder account.
  perform 1 from public.profiles p where p.id=bid.biker_id and p.role='biker' and p.account_status='active' for update;
  if not found or not exists(select 1 from public.biker_profiles where id=bid.biker_id and is_online)
    or exists(select 1 from public.rides where biker_id=bid.biker_id and status in ('assigned','in_progress')) then
    raise check_violation using message='Biker is unavailable'; end if;
  -- Recheck the caller after waiting for transaction locks.
  perform private.require_role('customer');
  update public.bids set status=case when id=bid.id then 'accepted' else 'rejected' end
    where ride_id=ride.id and status='pending';
  update public.rides set status='assigned',biker_id=bid.biker_id,accepted_bid_id=bid.id,
    agreed_fare=bid.amount,assigned_at=now() where id=ride.id;
  update public.biker_profiles set is_online=false where id=bid.biker_id;
  return ride.id;
end;
$$;
revoke all on function private.assign_ride(uuid,uuid,numeric) from public,anon,authenticated;

create function public.assign_ride(p_ride_id uuid,p_bid_id uuid,p_expected_amount numeric)
returns uuid language plpgsql security definer set search_path='' as $$
begin
  if p_expected_amount is null or p_expected_amount<=0 or p_expected_amount>=1000000
    or p_expected_amount<>round(p_expected_amount,2) then
    raise exception 'A valid confirmed fare is required' using errcode='22023'; end if;
  return private.assign_ride(p_ride_id,p_bid_id,p_expected_amount);
end;
$$;
create or replace function public.accept_bid(p_bid_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role('customer'); ride_id uuid;
begin
  select r.id into ride_id from public.rides r join public.bids b on b.ride_id=r.id where b.id=p_bid_id and r.customer_id=uid;
  if not found then raise insufficient_privilege using message='Bid is not selectable'; end if;
  return private.assign_ride(ride_id,p_bid_id,null);
end;
$$;
revoke all on function public.assign_ride(uuid,uuid,numeric),public.accept_bid(uuid) from public,anon;
grant execute on function public.assign_ride(uuid,uuid,numeric),public.accept_bid(uuid) to authenticated;

create function public.get_ride_assignment(p_ride_id uuid)
returns table(id uuid,status text,pickup_label text,destination_label text,biker_name text,motorcycle_model text,agreed_fare numeric,assigned_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role(); role text:=private.current_app_role();
begin
  if not exists(select 1 from public.rides r where r.id=p_ride_id and
    ((role='customer' and r.customer_id=uid) or (role='biker' and r.biker_id=uid))) then
    raise insufficient_privilege using message='Assignment is not accessible'; end if;
  return query select r.id,r.status,r.pickup_label,r.destination_label,p.full_name,b.motorcycle_model,r.agreed_fare,r.assigned_at
    from public.rides r join public.profiles p on p.id=r.biker_id join public.biker_profiles b on b.id=p.id
    where r.id=p_ride_id;
end;
$$;
create function public.get_my_active_assignment()
returns table(id uuid,status text,pickup_label text,destination_label text,biker_name text,motorcycle_model text,agreed_fare numeric,assigned_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role('biker'); ride_id uuid;
begin
  select r.id into ride_id from public.rides r where r.biker_id=uid and r.status in ('assigned','in_progress') limit 1;
  if found then return query select * from public.get_ride_assignment(ride_id); end if;
end;
$$;
revoke all on function public.get_ride_assignment(uuid),public.get_my_active_assignment() from public,anon;
grant execute on function public.get_ride_assignment(uuid),public.get_my_active_assignment() to authenticated;

create policy assigned_biker_reads_ride_events on public.ride_availability_events for select to authenticated using (
  (select private.current_app_role())='biker' and exists(select 1 from public.rides r where r.id=ride_availability_events.id and r.biker_id=(select auth.uid()))
);
commit;
