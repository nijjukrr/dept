begin;
-- One saved opportunity keeps its original source, current draft and private dates.
alter table career.resumes add column target text not null default '' check(length(target)<=100);
alter table career.applications add column origin jsonb, add column reminders jsonb not null default '{}';
alter table career.events add column details jsonb;
alter table career.analyses add column model_version text not null default 'overlap-v1';
create table career.activity (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null, app_id uuid not null, kind text not null, details jsonb not null,
  created_at timestamptz not null default now(),
  foreign key(owner,app_id) references career.applications(owner,id) on delete cascade
);
alter table career.activity enable row level security;
create index career_history on career.activity(owner,app_id,created_at desc);
create function career.log_change() returns trigger language plpgsql
set search_path=pg_catalog,career,pg_temp as $$
begin
  if tg_table_name='interviews' then
    insert into activity(owner,app_id,kind,details)
    values(new.owner,new.app_id,case when tg_op='INSERT' then 'Round added' else 'Round edited' end,
      jsonb_build_object('id',new.id,'round',new.details,'previous',old.details));
  elsif new.job is distinct from old.job or new.resume_id is distinct from old.resume_id then
    insert into activity(owner,app_id,kind,details)
    values(new.owner,new.id,'Application edited',jsonb_build_object('previous',old.job,'resume',old.resume_id));
  elsif new.reminders is distinct from old.reminders then
    insert into activity(owner,app_id,kind,details)
    values(new.owner,new.id,'Reminders updated',new.reminders);
  end if;
  return new;
end $$;
create trigger career_app_changes after update on career.applications
  for each row execute function career.log_change();
create trigger career_round_changes after insert or update on career.interviews
  for each row execute function career.log_change();

-- Supersedes 015's dispatcher. All data access now requires the student owner.
create or replace function public.career_action(actor_id uuid, args jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog,career,pg_temp as $$
declare
  op text := args->>'op';
  rid uuid := (args->>'resume_id')::uuid;
  aid uuid := (args->>'app_id')::uuid;
  role_name text;
  current_app career.applications;
  item jsonb;
  data jsonb;
begin
  select role into role_name from public.users where id=actor_id and not coalesce(must_change_password,false);
  if role_name is distinct from 'student' or not exists(select 1 from public.students where user_id=actor_id)
    then raise exception 'Forbidden'; end if;
  if op='list' then
    return jsonb_build_object(
      'resumes',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'filename',filename,'mime',mime,
        'target',target,'is_default',is_default,'created_at',created_at) order by created_at desc) from resumes where owner=actor_id),'[]'),
      'applications',coalesce((select jsonb_agg(to_jsonb(a)-'owner' order by a.created_at desc)
        from applications a where a.owner=actor_id),'[]'),
      'analyses',coalesce((select jsonb_agg(to_jsonb(x)-'owner' order by x.created_at desc)
        from analyses x where x.owner=actor_id),'[]'),
      'events',coalesce((select jsonb_agg(to_jsonb(e)-'owner' order by e.created_at)
        from events e where e.owner=actor_id),'[]'),
      'activity',coalesce((select jsonb_agg(to_jsonb(h)-'owner' order by h.created_at desc)
        from activity h where h.owner=actor_id),'[]'),
      'interviews',coalesce((select jsonb_agg(to_jsonb(i)-'owner' order by i.created_at)
        from interviews i where i.owner=actor_id),'[]'));
  end if;
  if op='evaluate' then
    select jsonb_build_object('extracted',extracted,'name',name) into data
      from resumes where owner=actor_id and id=rid;
    if not found then raise exception 'Not found'; end if;
    return data || jsonb_build_object('jobs',(select coalesce(jsonb_agg(jsonb_build_object(
      'id',id,'job',job,'status',status,'source',origin->>'source')), '[]')
      from applications where owner=actor_id and args->'ids' ? id::text));
  end if;
  if op in ('file','text') then
    if op='text' then
      select jsonb_build_object('cached',result) into data from analyses
        where owner=actor_id and resume_id=rid and snapshot=args->'snapshot' limit 1;
      if found then return data; end if;
    end if;
    select case when op='file' then jsonb_build_object('content',encode(content,'base64'),'mime',mime,'filename',filename)
      else jsonb_build_object('extracted',extracted) end into data from resumes where owner=actor_id and id=rid;
    if not found then raise exception 'Not found'; end if;
    return data;
  end if;
  perform 1 from public.users where id=actor_id for update;
  if op='record' then
    for item in select * from jsonb_array_elements(args->'results') loop
      select * into current_app from applications a
        where a.owner=actor_id and a.id=(item->>'app_id')::uuid;
      if not found or not current_app.job @> (item->'snapshot') then raise exception 'Not found'; end if;
      insert into analyses(owner,app_id,resume_id,snapshot,result)
        values(actor_id,current_app.id,rid,item->'snapshot',item->'result') on conflict do nothing;
    end loop;
    return '{}'::jsonb;
  end if;
  if op='upload' then
    insert into resumes(owner,target,name,filename,mime,content,extracted,is_default)
      values(actor_id,coalesce(args->>'target',''),args->>'name',args->>'filename',args->>'mime',decode(args->>'content','base64'),
        args->>'extracted',not exists(select 1 from resumes where owner=actor_id)) returning id into rid;
    return jsonb_build_object('id',rid);
  end if;
  if op in ('default','delete') then
    perform 1 from resumes where owner=actor_id and id=rid;
    if not found then raise exception 'Not found'; end if;
    if op='delete' then
      delete from resumes where owner=actor_id and id=rid;
      if not exists(select 1 from resumes where owner=actor_id and is_default) then
        update resumes set is_default=true,updated_at=now() where id=(select id from resumes where owner=actor_id order by created_at desc limit 1);
      end if;
    else
      update resumes set is_default=false,updated_at=now() where owner=actor_id and is_default;
      update resumes set is_default=true,updated_at=now() where owner=actor_id and id=rid;
    end if;
    return '{}'::jsonb;
  end if;
  if aid is not null then
    select * into current_app from applications where owner=actor_id and id=aid;
    if not found then raise exception 'Not found'; end if;
  elsif op<>'save' then raise exception 'Not found';
  end if;
  if op='save' then
    if aid is null then
      insert into applications(owner,origin,job,resume_id) values(actor_id,args->'origin',args->'job',rid) returning id into aid;
      insert into events(owner,app_id,status) values(actor_id,aid,'Saved');
    else
      update applications set job=args->'job',resume_id=rid,updated_at=now() where owner=actor_id and id=aid;
    end if;
    for item in select * from jsonb_array_elements(args->'results') loop
      insert into analyses(owner,app_id,resume_id,snapshot,result)
      values(actor_id,aid,(item->>'resume_id')::uuid,args->'snapshot',item->'result') on conflict do nothing;
    end loop;
  elsif op='reminders' then
    update applications set reminders=args->'reminders',updated_at=now() where owner=actor_id and id=aid;
  elsif op='status' then
    if current_app.status<>args->>'status' then
      insert into events(owner,app_id,status,details) values(actor_id,aid,args->>'status',args->'details');
      update applications set status=args->>'status',updated_at=now() where owner=actor_id and id=aid;
    end if;
  elsif op='interview' then
    if args->>'round_id' is null then
      insert into interviews(owner,app_id,details) values(actor_id,aid,args->'details');
    else
      update interviews set details=args->'details', updated_at=now()
        where owner=actor_id and app_id=aid and id=(args->>'round_id')::uuid;
      if not found then raise exception 'Not found'; end if;
    end if;
  else raise exception 'Forbidden';
  end if;
  if op='interview' then
    update applications set updated_at=now() where owner=actor_id and id=aid;
  end if;
  return jsonb_build_object('id',aid);
end $$;
revoke all on function public.career_action(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.career_action(uuid,jsonb) to service_role;
commit;
