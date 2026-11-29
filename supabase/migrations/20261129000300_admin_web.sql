begin;
create function public.admin_access() returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role('admin');begin return(select jsonb_build_object('id',id,'name',full_name) from public.profiles where id=uid);end $$;
create function public.admin_dashboard() returns jsonb language plpgsql security definer set search_path='' as $$
begin perform private.require_role('admin');return jsonb_build_object(
 'customers',(select count(*) from public.profiles where role='customer'),
 'bikers',(select count(*) from public.profiles where role='biker'),
 'rides',(select count(*) from public.rides),
 'completed',(select count(*) from public.rides where status='completed'),
 'cancelled',(select count(*) from public.rides where status='cancelled'),
 'pending_complaints',(select count(*) from public.complaints where status='pending'));end $$;

create function private.admin_query_check(p_search text,p_before timestamptz,p_before_id uuid) returns void
language plpgsql set search_path='' as $$begin
 perform private.require_role('admin');
 if p_search is null or char_length(p_search)>100 or (p_before is null)<>(p_before_id is null) then raise exception 'Invalid search or cursor' using errcode='22023';end if;
end $$;
revoke all on function private.admin_query_check(text,timestamptz,uuid) from public,anon,authenticated;

create function public.admin_accounts(p_role text,p_search text default '',p_status text default null,p_before timestamptz default null,p_before_id uuid default null)
returns table(id uuid,full_name text,email text,mobile text,account_status text,created_at timestamptz,motorcycle_model text,plate_number text,is_online boolean)
language plpgsql security definer set search_path='' as $$begin
 perform private.admin_query_check(p_search,p_before,p_before_id);
 if p_role is null or p_role not in ('customer','biker') or(p_status is not null and p_status not in ('active','suspended')) then raise exception 'Invalid account filter' using errcode='22023';end if;
 return query select p.id,p.full_name,u.email::text,p.mobile,p.account_status,p.created_at,b.motorcycle_model,b.plate_number,b.is_online
 from public.profiles p join auth.users u on u.id=p.id left join public.biker_profiles b on b.id=p.id
 where p.role=p_role and(p_status is null or p.account_status=p_status)
 and(strpos(lower(concat_ws(' ',p.id::text,p.full_name,u.email,p.mobile,b.motorcycle_model,b.plate_number)),lower(btrim(p_search)))>0)
 and(p_before is null or(p.created_at,p.id)<(p_before,p_before_id)) order by p.created_at desc,p.id desc limit 25;
end $$;
create function public.admin_rides(p_search text default '',p_status text default null,p_before timestamptz default null,p_before_id uuid default null)
returns table(id uuid,customer_name text,biker_name text,pickup_label text,destination_label text,status text,expected_fare numeric,agreed_fare numeric,created_at timestamptz)
language plpgsql security definer set search_path='' as $$begin
 perform private.admin_query_check(p_search,p_before,p_before_id);
 if p_status is not null and p_status not in ('open','assigned','in_progress','completed','cancelled') then raise exception 'Invalid ride filter' using errcode='22023';end if;
 return query select r.id,c.full_name,b.full_name,r.pickup_label,r.destination_label,r.status,r.expected_fare,r.agreed_fare,r.created_at
 from public.rides r join public.profiles c on c.id=r.customer_id left join public.profiles b on b.id=r.biker_id
 where(p_status is null or r.status=p_status) and strpos(lower(concat_ws(' ',r.id::text,c.full_name,b.full_name,r.pickup_label,r.destination_label)),lower(btrim(p_search)))>0
 and(p_before is null or(r.created_at,r.id)<(p_before,p_before_id)) order by r.created_at desc,r.id desc limit 25;
end $$;
create function public.admin_ride_detail(p_ride_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;begin perform private.require_role('admin');
 select jsonb_build_object('id',r.id,'status',r.status,'customer',c.full_name,'biker',b.full_name,'pickup',r.pickup_label,'destination',r.destination_label,
 'expected_fare',r.expected_fare,'agreed_fare',r.agreed_fare,'created_at',r.created_at,'assigned_at',r.assigned_at,'started_at',r.started_at,'completed_at',r.completed_at,'cancelled_at',r.cancelled_at)
 into result from public.rides r join public.profiles c on c.id=r.customer_id left join public.profiles b on b.id=r.biker_id where r.id=p_ride_id;
 if result is null then raise no_data_found using message='Ride not found';end if;return result;
end $$;
create function public.admin_complaints(p_search text default '',p_status text default null,p_before timestamptz default null,p_before_id uuid default null)
returns table(id uuid,reporter_name text,category text,description text,status text,ride_id uuid,resolution_note text,created_at timestamptz,resolved_at timestamptz)
language plpgsql security definer set search_path='' as $$begin
 perform private.admin_query_check(p_search,p_before,p_before_id);
 if p_status is not null and p_status not in ('pending','reviewing','resolved') then raise exception 'Invalid complaint filter' using errcode='22023';end if;
 return query select c.id,p.full_name,c.category,c.description,c.status,c.ride_id,c.resolution_note,c.created_at,c.resolved_at
 from public.complaints c join public.profiles p on p.id=c.reporter_id
 where(p_status is null or c.status=p_status) and strpos(lower(concat_ws(' ',c.id::text,p.full_name,c.category,c.description)),lower(btrim(p_search)))>0
 and(p_before is null or(c.created_at,c.id)<(p_before,p_before_id)) order by c.created_at desc,c.id desc limit 25;
end $$;
create or replace function public.admin_set_account_status(p_user_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role('admin'); old_status text;begin
 if p_status is null or p_status not in ('active','suspended') then raise check_violation using message='Invalid account status';end if;
 select p.account_status into old_status from public.profiles p where p.id=p_user_id and p.role in ('customer','biker') for update;
 if not found then raise insufficient_privilege using message='Only customer/biker accounts may be managed';end if;
 perform private.require_role('admin');if old_status=p_status then return;end if;
 update public.profiles set account_status=p_status where id=p_user_id;
 if p_status='suspended' then update public.biker_profiles set is_online=false where id=p_user_id;end if;
 insert into public.admin_audit_logs(admin_id,action,target_id,details) values(uid,'account_status_changed',p_user_id,jsonb_build_object('from',old_status,'to',p_status));
end $$;
-- SQL owner only: promote a dedicated verified customer account with no ride/complaint activity.
create function private.provision_admin(p_user_id uuid) returns void language plpgsql set search_path='' as $$
declare profile public.profiles;begin
 select p.* into profile from public.profiles p where p.id=p_user_id for update;
 if not found or profile.role<>'customer' or profile.account_status<>'active'
 or not exists(select 1 from auth.users u where u.id=p_user_id and u.email_confirmed_at is not null)
 or exists(select 1 from public.rides r where r.customer_id=p_user_id)
 or exists(select 1 from public.complaints c where c.reporter_id=p_user_id) then
 raise check_violation using message='Use a dedicated confirmed active customer account without activity';end if;
 update public.profiles set role='admin' where id=p_user_id;
end $$;
revoke all on function private.provision_admin(uuid) from public,anon,authenticated,service_role;
revoke all on function public.admin_access(),public.admin_dashboard(),public.admin_accounts(text,text,text,timestamptz,uuid),public.admin_rides(text,text,timestamptz,uuid),public.admin_ride_detail(uuid),public.admin_complaints(text,text,timestamptz,uuid),public.admin_set_account_status(uuid,text) from public,anon;
grant execute on function public.admin_access(),public.admin_dashboard(),public.admin_accounts(text,text,text,timestamptz,uuid),public.admin_rides(text,text,timestamptz,uuid),public.admin_ride_detail(uuid),public.admin_complaints(text,text,timestamptz,uuid),public.admin_set_account_status(uuid,text) to authenticated;
commit;
