begin;
create schema career;
revoke all on schema career from public, anon, authenticated;

create table career.resumes (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.students(user_id) on delete cascade,
  name text not null check(length(name) between 1 and 60),
  filename text not null, mime text not null,
  content bytea not null check(octet_length(content) between 1 and 1048576),
  extracted text not null check(length(extracted) between 40 and 50000),
  is_default boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(owner,id)
);
create unique index resume_names on career.resumes(owner, lower(name));
create unique index resume_default on career.resumes(owner) where is_default;
create table career.applications (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.students(user_id) on delete cascade,
  resume_id uuid not null, job jsonb not null,
  status text not null default 'Saved',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(owner,resume_id) references career.resumes(owner,id) deferrable initially deferred,
  unique(owner,id)
);
create unique index career_unique_job on career.applications(owner,lower(job->>'company'),lower(job->>'title'));
create index career_resume_use on career.applications(owner,resume_id);
create table career.analyses (
  id uuid primary key default gen_random_uuid(), owner uuid not null, app_id uuid not null,
  resume_id uuid not null, snapshot jsonb not null, result jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(owner,app_id) references career.applications(owner,id) on delete cascade,
  foreign key(owner,resume_id) references career.resumes(owner,id) deferrable initially deferred
);
create unique index career_unique_analysis on career.analyses(owner,app_id,resume_id,(md5(snapshot::text)));
create index career_analysis_resume on career.analyses(owner,resume_id);
create table career.events (
  id uuid primary key default gen_random_uuid(), owner uuid not null, app_id uuid not null,
  status text not null check(status in ('Saved','Preparing','Applied','Under review','Shortlisted','Assessment','Interview','Offer','Rejected','Withdrawn')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(owner,app_id) references career.applications(owner,id) on delete cascade
);
create index career_events on career.events(owner,app_id,created_at);
create table career.interviews (
  id uuid primary key default gen_random_uuid(), owner uuid not null, app_id uuid not null,
  details jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(owner,app_id) references career.applications(owner,id) on delete cascade
);
create index career_rounds on career.interviews(owner,app_id);
alter table career.resumes enable row level security;
alter table career.applications enable row level security;
alter table career.analyses enable row level security;
alter table career.events enable row level security;
alter table career.interviews enable row level security;

-- Only the authenticated Express service supplies actor_id and computed results.
create function public.career_action(actor_id uuid, args jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog,career,pg_temp as $$
declare
  op text := args->>'op';
  rid uuid := (args->>'resume_id')::uuid;
  aid uuid := (args->>'app_id')::uuid;
  role_name text;
  dept boolean;
  section text;
  cohort text;
  current_app career.applications;
  item jsonb;
  data jsonb;
begin
  select role into role_name from public.users where id=actor_id and not coalesce(must_change_password,false);
  if op='placement' and role_name in ('admin','faculty') then
    dept := role_name='admin';
    if not dept then
      select coalesce(is_hod,false) or upper(designation)='HOD',advising_class,advising_batch
        into dept,section,cohort from public.faculty
        where user_id=actor_id and upper(department)='CSE';
      if not found or (not coalesce(dept,false) and (nullif(section,'') is null or nullif(cohort,'') is null))
        then raise exception 'Forbidden'; end if;
    end if;
    -- No identifiers, notes, JD, files or feedback leave this query.
    return coalesce((select jsonb_agg(jsonb_build_object(
      'job',jsonb_build_object('company',a.job->>'company','title',a.job->>'title'),
      'status',a.status,'created_at',a.created_at,
      'events',(select jsonb_agg(jsonb_build_object('status',e.status)) from events e where (e.owner,e.app_id)=(a.owner,a.id)),
      'rounds',(select count(*) from interviews i where (i.owner,i.app_id)=(a.owner,a.id) and i.details->>'result'<>'Cancelled'),
      'analysis',jsonb_build_object('score',x.result->'score','missing',x.result->'missing')))
      from applications a join public.students s on s.user_id=a.owner
      left join analyses x on (x.owner,x.app_id,x.resume_id)=(a.owner,a.id,a.resume_id)
        and x.snapshot=a.job-'notes'-'salary'-'location'-'deadline'-'link'-'website'-'employment'
      where s.class like 'CSE%' and (dept or (s.class=section and s.batch=cohort))), '[]');
  end if;
  if role_name is distinct from 'student' or not exists(select 1 from public.students where user_id=actor_id)
    then raise exception 'Forbidden'; end if;
  if op='list' then
    return jsonb_build_object(
      'resumes',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'filename',filename,'mime',mime,
        'is_default',is_default,'created_at',created_at) order by created_at desc) from resumes where owner=actor_id),'[]'),
      'applications',coalesce((select jsonb_agg(to_jsonb(a)-'owner' order by a.created_at desc)
        from applications a where a.owner=actor_id),'[]'),
      'analyses',coalesce((select jsonb_agg(to_jsonb(x)-'owner' order by x.created_at desc)
        from analyses x where x.owner=actor_id),'[]'),
      'events',coalesce((select jsonb_agg(to_jsonb(e)-'owner' order by e.created_at)
        from events e where e.owner=actor_id),'[]'),
      'interviews',coalesce((select jsonb_agg(to_jsonb(i)-'owner' order by i.created_at)
        from interviews i where i.owner=actor_id),'[]'));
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
  if op='upload' then
    insert into resumes(owner,name,filename,mime,content,extracted,is_default)
      values(actor_id,args->>'name',args->>'filename',args->>'mime',decode(args->>'content','base64'),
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
      insert into applications(owner,job,resume_id) values(actor_id,args->'job',rid) returning id into aid;
      insert into events(owner,app_id,status) values(actor_id,aid,'Saved');
    else
      update applications set job=args->'job',resume_id=rid,updated_at=now() where owner=actor_id and id=aid;
    end if;
    for item in select * from jsonb_array_elements(args->'results') loop
      insert into analyses(owner,app_id,resume_id,snapshot,result)
      values(actor_id,aid,(item->>'resume_id')::uuid,args->'snapshot',item->'result') on conflict do nothing;
    end loop;
  elsif op='status' then
    if current_app.status<>args->>'status' then
      insert into events(owner,app_id,status) values(actor_id,aid,args->>'status');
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
  return jsonb_build_object('id',aid);
end $$;
revoke all on function public.career_action(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.career_action(uuid,jsonb) to service_role;
commit;
