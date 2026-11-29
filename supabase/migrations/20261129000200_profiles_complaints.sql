begin;
alter table public.complaints drop constraint complaints_status_check;
alter table public.complaints drop constraint complaint_resolution_complete;
update public.complaints set status=case status when 'open' then 'pending' when 'dismissed' then 'resolved' else status end;
alter table public.complaints alter column status set default 'pending';
alter table public.complaints add constraint complaints_status_check check(status in ('pending','reviewing','resolved'));
alter table public.complaints add constraint complaint_resolution_complete check(
 (status in ('pending','reviewing') and resolved_at is null) or
 (status='resolved' and resolved_at is not null and handled_by is not null and char_length(btrim(resolution_note))>=3 and resolution_note is not null));
alter table public.complaints add column category text not null default 'other' check(category in ('ride','fare','behavior','safety','account','other'));
alter table public.complaints add column request_key uuid not null default gen_random_uuid();
alter table public.complaints add constraint complaint_request_unique unique(reporter_id,request_key);

create function public.create_complaint(p_category text,p_description text,p_ride_id uuid,p_request_key uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role(); result public.complaints;
begin
 if p_category is null or p_category not in ('ride','fare','behavior','safety','account','other') or p_request_key is null
  or p_description is null or char_length(btrim(p_description)) not between 10 and 2000 then
  raise check_violation using message='Valid category and description are required';end if;
 if p_category in ('ride','fare','behavior','safety') and p_ride_id is null then raise check_violation using message='Select a related ride';end if;
 if p_ride_id is not null and not exists(select 1 from public.rides r where r.id=p_ride_id and (r.customer_id=uid or r.biker_id=uid)) then
  raise insufficient_privilege using message='Related ride must belong to this participant';end if;
 insert into public.complaints(reporter_id,category,subject,description,ride_id,request_key)
 values(uid,p_category,initcap(p_category)||' complaint',btrim(p_description),p_ride_id,p_request_key)
 on conflict(reporter_id,request_key) do nothing returning * into result;
 if not found then
  select c.* into result from public.complaints c where c.reporter_id=uid and c.request_key=p_request_key;
  if result.category<>p_category or result.description<>btrim(p_description) or result.ride_id is distinct from p_ride_id then
   raise exception 'Request key already used for different complaint' using errcode='22023';end if;
 end if;
 return result.id;
end $$;

create function public.list_my_complaints(p_before timestamptz default null,p_before_id uuid default null)
returns table(id uuid,category text,description text,status text,created_at timestamptz,resolved_at timestamptz,resolution_note text,ride_id uuid,pickup_label text,destination_label text)
language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role();
begin
 if (p_before is null)<>(p_before_id is null) then raise exception 'Both cursor fields required' using errcode='22023';end if;
 return query select c.id,c.category,c.description,c.status,c.created_at,c.resolved_at,c.resolution_note,c.ride_id,r.pickup_label,r.destination_label
 from public.complaints c left join public.rides r on r.id=c.ride_id where c.reporter_id=uid
 and(p_before is null or (c.created_at,c.id)<(p_before,p_before_id)) order by c.created_at desc,c.id desc limit 20;
end $$;
create function public.list_complaint_rides(p_before timestamptz default null,p_before_id uuid default null)
returns table(id uuid,pickup_label text,destination_label text,status text,created_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role();
begin
 if (p_before is null)<>(p_before_id is null) then raise exception 'Both cursor fields required' using errcode='22023';end if;
 return query select r.id,r.pickup_label,r.destination_label,r.status,r.created_at from public.rides r
 where(r.customer_id=uid or r.biker_id=uid) and(p_before is null or (r.created_at,r.id)<(p_before,p_before_id))
 order by r.created_at desc,r.id desc limit 20;
end $$;
create or replace function public.admin_review_complaint(p_complaint_id uuid,p_status text,p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_role('admin'); complaint public.complaints;
begin
 if p_status is null or p_status not in ('reviewing','resolved') or p_note is null or char_length(btrim(p_note)) not between 3 and 2000 then
  raise check_violation using message='Valid review status and note required';end if;
 select c.* into complaint from public.complaints c where c.id=p_complaint_id for update;
 if not found then raise no_data_found using message='Complaint not found';end if;
 if complaint.status=p_status and complaint.resolution_note=btrim(p_note) then return;end if;
 if complaint.status='resolved' then raise check_violation using message='Resolved complaint is closed';end if;
 update public.complaints set status=p_status,resolution_note=btrim(p_note),handled_by=uid,
 resolved_at=case when p_status='resolved' then clock_timestamp() else null end where id=complaint.id;
 insert into public.admin_audit_logs(admin_id,action,target_id,details) values(uid,'complaint_reviewed',complaint.id,jsonb_build_object('status',p_status));
end $$;
revoke all on function public.create_complaint(text,text,uuid,uuid),public.list_my_complaints(timestamptz,uuid),public.list_complaint_rides(timestamptz,uuid),public.admin_review_complaint(uuid,text,text) from public,anon;
grant execute on function public.create_complaint(text,text,uuid,uuid),public.list_my_complaints(timestamptz,uuid),public.list_complaint_rides(timestamptz,uuid),public.admin_review_complaint(uuid,text,text) to authenticated;
commit;
