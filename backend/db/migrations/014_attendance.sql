begin;
-- Single CSE department portal. The class key is (batch, section), e.g. 2025-2029 / CSE-A.
create schema attendance;
revoke all on schema attendance from public, anon, authenticated;
create table attendance.terms (
 id uuid primary key default gen_random_uuid(), department text not null default 'CSE' check(department='CSE'),
 batch text not null, year text not null check(year ~ '^20[0-9]{2}-20[0-9]{2}$'),
 semester int not null check(semester between 1 and 8),
 starts date not null, ends date not null, check(ends-starts between 0 and 366),
 planned int not null, maximum int not null, early int not null, warning int not null,
 check(early>0 and early<warning and warning+1<maximum and maximum<=planned and planned<=ends-starts+1),
 credit text[] not null, counted text[] not null,
 check('present'=any(credit) and 'absent'=any(counted) and not credit && counted
 and credit <@ array['present','od','medical','leave'] and counted <@ array['absent','od','medical','leave']),
 unique(batch,semester)
);
create table attendance.calendar (
 term uuid references attendance.terms, day date, kind text not null check(kind in ('holiday','public','cancelled','working','exam','saturday')),
 reason varchar(160), primary key(term,day)
);
create table attendance.sheets (
 id uuid primary key default gen_random_uuid(), term uuid not null references attendance.terms,
 section text not null, day date not null, version int not null default 1,
 submitted boolean not null, author uuid references public.users on delete set null, submitted_at timestamptz,
 updated_at timestamptz not null default now(), unique(term,section,day), unique(id,term,day)
);
create table attendance.marks (
 id uuid primary key default gen_random_uuid(), term uuid not null, sheet uuid not null, day date not null,
 student uuid not null references public.users, status text not null check(status in ('present','absent','medical','leave','od','pending')),
 reason varchar(250), marked_by uuid references public.users on delete set null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(sheet,term,day) references attendance.sheets(id,term,day), unique(term,student,day)
);
create index attendance_sheet_marks on attendance.marks(sheet);
create index attendance_term_day on attendance.marks(term,day);
create table attendance.audit (
 id bigint generated always as identity primary key, actor uuid not null, term uuid references attendance.terms,
 record uuid references attendance.marks, action text not null, before_value jsonb, after_value jsonb,
 reason text, created_at timestamptz default now()
);
create index attendance_history on attendance.audit(record,created_at);
create table attendance.events (
 event_key text primary key, term uuid not null references attendance.terms, student uuid not null,
 recipient uuid not null, kind text not null, threshold int, created_at timestamptz default now(), delivered_at timestamptz
);
create table attendance.requests (
 id uuid primary key default gen_random_uuid(), sheet uuid not null references attendance.sheets,
 actor uuid not null, reason varchar(250) not null, created_at timestamptz default now(), resolved_at timestamptz
);
create unique index attendance_open on attendance.requests(sheet) where resolved_at is null;
do $$ declare t text; begin
 foreach t in array array['terms','calendar','sheets','marks','audit','events','requests'] loop
  execute format('alter table attendance.%I enable row level security',t);
  execute format('revoke all on attendance.%I from public, anon, authenticated',t);
 end loop;
end $$;

-- Only the trusted backend may supply the JWT subject. Resolve assignments again inside the transaction.
create function attendance.actor(uid uuid) returns table (kind text, section text, batch text, name text)
language sql stable set search_path='' as $$
 select case when u.role='admin' then 'admin' when u.role='student' then 'student'
   when f.is_hod or upper(f.designation)='HOD' then 'hod' else 'teacher' end,
   coalesce(s.class,f.advising_class), coalesce(s.batch,f.advising_batch), coalesce(s.name,f.name,'Department administrator')
 from public.users u left join public.faculty f on f.user_id=u.id and u.role<>'student'
 left join public.students s on s.user_id=u.id and u.role='student'
 where u.id=uid and not coalesce(u.must_change_password,false) and
 ((u.role='student' and s.class ~ '^CSE-[A-Z0-9]+$') or
 (u.role='admin' and coalesce(f.department,'CSE')='CSE') or
 (u.role='faculty' and f.department='CSE' and (f.is_hod or upper(f.designation)='HOD' or f.advising_class ~ '^CSE-[A-Z0-9]+$')))
$$;

create function attendance.od_students(d date) returns setof uuid language sql stable set search_path='' as $$
 select distinct unnest(array[student_id] || member_ids) from public.od_applications
 where status='Approved' and d between starts and ends
$$;

create function public.attendance_read(actor_id uuid, args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a record; t attendance.terms; result jsonb; target uuid:=(args->>'student')::uuid;
 d date := coalesce((args->>'date')::date,(now() at time zone 'Asia/Kolkata')::date);
 sec text := nullif(args->>'section','');
begin
 select * into a from attendance.actor(actor_id);
 if not found then raise insufficient_privilege; end if;
 if a.kind='student' then
   if target is not null and target<>actor_id then raise insufficient_privilege; end if;
   target:=actor_id;
 end if;
 if a.kind in ('student','teacher') then
   if sec is not null and sec<>a.section then raise insufficient_privilege; end if;
   sec:=a.section;
 end if;
 if sec is not null and sec !~ '^CSE-[A-Z0-9]+$' then raise insufficient_privilege; end if;
 if args->>'term' is null then
   return jsonb_build_object('role',a.kind,'section',a.section,'batch',a.batch,
    'terms',coalesce((select jsonb_agg(to_jsonb(x) order by starts desc) from attendance.terms x
     where a.kind in ('admin','hod') or x.batch=a.batch),'[]'),
    'classes',coalesce((select jsonb_agg(distinct jsonb_build_object('batch',s.batch,'section',s.class))
     from public.students s where s.class ~ '^CSE-[A-Z0-9]+$' and s.batch is not null and
      (a.kind in ('admin','hod') or (s.batch=a.batch and s.class=a.section))),'[]'));
 end if;
 select * into t from attendance.terms where id=(args->>'term')::uuid and
 (a.kind in ('admin','hod') or batch=a.batch);
 if not found then raise insufficient_privilege; end if;
 if target is not null and not exists(select 1 from public.students where user_id=target and batch=t.batch and
  class ~ '^CSE-[A-Z0-9]+$' and (sec is null or class=sec)) then raise insufficient_privilege; end if;
 with signed_day as (
   select id from attendance.sheets where term=t.id and section=sec and day=d and submitted
    and a.kind<>'student' and args->>'action'='day'
 ), roster as materialized (
   select user_id id,name,roll_no,reg_no,class section,batch from public.students
   where class ~ '^CSE-[A-Z0-9]+$' and batch=t.batch and (sec is null or class=sec) and (target is null or user_id=target)
     and not exists(select from signed_day)
   union all
   select s.user_id,s.name,s.roll_no,s.reg_no,sec,t.batch from signed_day h
    join attendance.marks m on m.sheet=h.id join public.students s on s.user_id=m.student
    where s.class ~ '^CSE-[A-Z0-9]+$' and (a.kind in ('admin','hod') or (s.class=sec and s.batch=t.batch))
 ), staff as (
   select advising_class section,string_agg(name,', ' order by name) advisor from public.faculty
   where department=t.department and advising_batch=t.batch and not coalesce(is_hod,false) group by advising_class
 ), od as (select attendance.od_students(d) id where args->>'action'='day'),
 -- Only flag late approvals. Never change a signed register during an OD decision.
 conflicts as (
   select distinct m.sheet from public.od_applications o
   cross join lateral unnest(array[o.student_id] || o.member_ids) u(student)
   join attendance.marks m on m.student=u.student and m.term=t.id and m.day between o.starts and o.ends
   where o.status='Approved' and m.status<>'od' and args->>'action'='summary'
 ),
 hist as (
   select m.student, case when target is not null then
     jsonb_agg(jsonb_build_array(m.day,m.status,m.reason) order by m.day)
    else to_jsonb(string_agg((m.day-t.starts)::text || left(m.status,1),',' order by m.day)) end marks,
    max(m.updated_at) updated from attendance.marks m join attendance.sheets h on h.id=m.sheet
    join roster r on m.student=r.id where m.term=t.id and h.submitted and args->>'action'<>'day' and (sec is null or h.section=sec or a.kind='student') group by m.student
 ), current_marks as (
   select m.student,m.status,m.reason from attendance.marks m join attendance.sheets h on h.id=m.sheet
   where m.term=t.id and m.day=d and h.section=sec and a.kind<>'student' and args->>'action'='day'
 )
 select jsonb_build_object('term',to_jsonb(t),
 'calendar',coalesce((select jsonb_object_agg(day,jsonb_build_object('kind',kind,'reason',reason)) from attendance.calendar where term=t.id),'{}'),
 'sheets',case when a.kind='student' or args->>'action' in ('report','history') then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object(
 'day',h.day,'section',h.section,'version',h.version,'submitted',h.submitted,'request',q.reason,'author',f.name,'reconcile',h.submitted and c.sheet is not null) order by h.day desc)
 from attendance.sheets h left join conflicts c on c.sheet=h.id left join attendance.requests q on h.id=q.sheet and q.resolved_at is null
 left join public.faculty f on h.author=f.user_id where h.term=t.id and (sec is null or h.section=sec) and (args->>'action'<>'day' or h.day=d)),'[]') end,
 'rows',coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('advisor',staff.advisor,'marks',coalesce(hist.marks,'[]'),
 'updated',hist.updated,'od',od.id is not null and a.kind<>'student','mark',m.status,'reason',m.reason) order by r.roll_no),'[]'))
 into result from roster r left join staff using(section) left join hist on hist.student=r.id
 left join current_marks m on m.student=r.id left join od on od.id=r.id;
 return result;
end $$;

create function attendance.send(k text, tid uuid, sid uuid, dest uuid, category text, threshold_value int, subject text, body text)
returns void language plpgsql set search_path='' as $$
declare key text:=k||':'||dest;
begin
 insert into attendance.events(event_key,term,student,recipient,kind,threshold)
 values(key,tid,sid,dest,category,threshold_value) on conflict do nothing;
 if found then
  insert into public.notifications(id,recipient_id,title,message,type,related_id,is_read,created_at)
   values(gen_random_uuid()::text,dest::text,subject,body,'attendance',tid::text,false,now());
  update attendance.events set delivered_at=now() where event_key=key;
 end if;
end $$;

create function attendance.alerts(h attendance.sheets,t attendance.terms,actor_name text)
returns void language plpgsql set search_path='' as $$
declare r record; dest uuid; level int; msg text; label text; key text; advisors uuid[]; heads uuid[];
begin
 select array_agg(user_id) into advisors from public.faculty where department=t.department and advising_class=h.section and advising_batch=t.batch and not coalesce(is_hod,false);
 select array_agg(u.id) into heads from public.users u left join public.faculty f on f.user_id=u.id
 where (u.role='admin' and coalesce(f.department,'CSE')='CSE') or
 (u.role='faculty' and f.department='CSE' and (f.is_hod or upper(f.designation)='HOD'));
 for r in
 with changes as (
   select m.student,m.status,s.name,m.id,au.before_value->>'status' old_status
   from attendance.audit au join attendance.marks m on au.record=m.id join public.students s on s.user_id=m.student
   where m.sheet=h.id and au.action in ('submit','correct') and (au.after_value->>'version')::int=h.version
 ), stats as (
  select c.student,count(*) filter(where m.status=any(t.counted)) n,
   round(100.0*count(*) filter(where m.status=any(t.credit))/count(*),2) pct
  from changes c join attendance.marks m on m.student=c.student and m.term=t.id
  join attendance.sheets x on x.id=m.sheet and x.submitted group by c.student
 ) select c.*,stats.n,stats.pct from changes c join stats using(student)
 loop
  key:=r.id||':'||h.version;
  msg:=concat(to_char(h.day,'DD Mon YYYY'),' | ',h.section,' | ',actor_name,' | ',r.status,' | ',r.n,' counted absences | ',r.pct,'% attendance.');
  if r.status='absent' and r.old_status is distinct from 'absent' then
   perform attendance.send(key||':absence',t.id,r.student,r.student,'absence',null,'Marked absent',msg||' Contact your class advisor if incorrect.');
  elsif h.version>1 and r.old_status is not null and r.old_status<>'pending' and r.old_status<>r.status then
   perform attendance.send(key||':correction',t.id,r.student,r.student,'correction',null,'Attendance corrected',msg);
  end if;
  if r.status=any(t.counted) and not coalesce(r.old_status=any(t.counted),false)
     and r.n in (t.early,t.warning,t.warning+1,t.maximum,t.maximum+1) then
   level:=r.n;
   label:=case level when t.early then 'Early reminder' when t.warning then 'Attendance warning'
     when t.warning+1 then 'Extended leave' when t.maximum then 'Maximum leave reached' else 'Attendance limit exceeded' end;
   msg:=concat(level,' of ',t.maximum,' absence days used. ',greatest(0,t.maximum-level),' permitted days remain. ',h.section,'.');
   key:=key||':threshold:'||level;
   perform attendance.send(key,t.id,r.student,r.student,'threshold',level,label,msg);
   if level>t.warning then
    for dest in select distinct unnest(coalesce(advisors,'{}') || case when level>t.maximum then coalesce(heads,'{}') else '{}'::uuid[] end)
    loop perform attendance.send(key,t.id,r.student,dest,'threshold',level,label,r.name||' | '||msg); end loop;
   end if;
  end if;
 end loop;
end $$;

create function public.attendance_write(actor_id uuid,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a record; t attendance.terms; h attendance.sheets; op text:=args->>'action';
 d date:=(args->>'date')::date; sec text:=args->>'section'; why text:=nullif(btrim(args->>'reason'),'');
 kind_value text:=args->>'kind'; entries jsonb:=args->'entries'; prior jsonb; n int; ver int:=(args->>'version')::int;
begin
 select * into a from attendance.actor(actor_id);
 if not found or a.kind='student' then raise insufficient_privilege; end if;
 if op='term' then
  if a.kind<>'admin' then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtext('attendance-terms'));
  if not exists(select from public.students where batch=args->>'batch' and class ~ '^CSE-[A-Z0-9]+$')
   or exists(select from attendance.terms where batch=args->>'batch' and daterange(starts,ends,'[]') && daterange((args->>'starts')::date,(args->>'ends')::date,'[]'))
  then raise exception 'Invalid batch or overlapping semester' using errcode='P0001'; end if;
  insert into attendance.terms(batch,year,semester,starts,ends,planned,maximum,early,warning,credit,counted)
   values(args->>'batch',args->>'year',(args->>'semester')::int,(args->>'starts')::date,(args->>'ends')::date,
   (args->>'planned')::int,(args->>'maximum')::int,(args->>'early')::int,(args->>'warning')::int,
   array(select jsonb_array_elements_text(args->'credit')),array(select jsonb_array_elements_text(args->'counted'))) returning * into t;
  insert into attendance.audit(actor,term,action,after_value) values(actor_id,t.id,op,to_jsonb(t));
  return to_jsonb(t);
 end if;
 select * into t from attendance.terms where id=(args->>'term')::uuid for share;
 if not found or d is null or d not between t.starts and t.ends then raise exception 'Date outside semester'; end if;
 -- Date lock protects calendar changes; section lock serializes threshold crossings on different days.
 perform pg_advisory_xact_lock(hashtext(t.id::text),hashtext(d::text));
 if op='calendar' then
   if kind_value='saturday' and extract(isodow from d)<>6 then raise exception 'Choose a Saturday'; end if;
   if a.kind<>'admin' then raise insufficient_privilege; end if;
   if exists(select from attendance.sheets where term=t.id and day=d and submitted) then raise exception 'Attendance already submitted'; end if;
   select to_jsonb(c) into prior from attendance.calendar c where term=t.id and day=d;
   insert into attendance.calendar values(t.id,d,kind_value,why)
    on conflict(term,day) do update set kind=excluded.kind,reason=excluded.reason;
   insert into attendance.audit(actor,term,action,before_value,after_value,reason) values(actor_id,t.id,op,prior,args,why);
   return args;
 end if;
 if sec is null or sec !~ '^CSE-[A-Z0-9]+$' or not coalesce(
   (a.kind='teacher' and sec=a.section and t.batch=a.batch and op in ('draft','submit','request'))
   or (a.kind in ('admin','hod') and op='correct'),false) then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtext(t.id::text||':'||sec));
 select kind into kind_value from attendance.calendar where term=t.id and day=d;
 if d>(now() at time zone 'Asia/Kolkata')::date or coalesce(kind_value in ('holiday','public','cancelled'),extract(isodow from d)>5)
 then raise exception 'Choose an eligible working day'; end if;
 select * into h from attendance.sheets where term=t.id and section=sec and day=d for update;
 if ver is distinct from coalesce(h.version,0) then raise exception 'Stale attendance. Reload before saving'; end if;
 if op in ('correct','request') then
   if h.submitted is not true or why is null then raise exception 'A submitted day and correction reason are required'; end if;
   if op='request' then
    insert into attendance.requests(sheet,actor,reason) values(h.id,actor_id,why);
    insert into attendance.audit(actor,term,action,reason,after_value) values(actor_id,t.id,op,why,jsonb_build_object('sheet',h.id));
    return jsonb_build_object('requested',true);
   end if;
 elsif h.submitted then raise exception 'Attendance already submitted';
 end if;
 if op='correct' and exists(
   select from attendance.marks m left join public.students s on m.student=s.user_id
   where m.sheet=h.id and (s.class is null or s.class !~ '^CSE-[A-Z0-9]+$')
 ) then raise insufficient_privilege; end if;
 if op='submit' and (select count(*) from attendance.sheets where term=t.id and section=sec and submitted)>=t.planned then raise exception 'Planned day limit reached'; end if;
 if jsonb_typeof(entries) is distinct from 'array' or jsonb_array_length(entries)=0 then raise exception 'Missing roster'; end if;
 -- Submitted rolls are fixed. Never silently expand a historical sheet on correction.
 with expected as (
   select user_id id from public.students where op<>'correct' and class=sec and batch=t.batch
   union all select student from attendance.marks where op='correct' and sheet=h.id
 ), incoming as (select * from jsonb_to_recordset(entries) as i(id uuid,status text,reason text)),
 approved as (select attendance.od_students(d) id)
 select count(*) into n from expected e full join incoming i using(id)
 left join approved o on o.id=e.id
 where e.id is null or i.id is null or i.status is null or
 (i.status='pending' and op<>'draft') or (i.status='od')<>(o.id is not null);
 if n<>0 or (select count(distinct x->>'id') from jsonb_array_elements(entries) x)<>jsonb_array_length(entries)
 then raise exception 'Check roster, pending marks and approved ODs'; end if;
 if h.id is null then
   insert into attendance.sheets(term,section,day,author,submitted,submitted_at)
   values(t.id,sec,d,actor_id,op='submit',case when op='submit' then now() end) returning * into h;
 else
   update attendance.sheets set version=version+1,updated_at=now(),submitted=op<>'draft',
    submitted_at=case when op='submit' then now() else submitted_at end,
    author=case when op='correct' then author else actor_id end where id=h.id returning * into h;
 end if;
 with incoming as (select * from jsonb_to_recordset(entries) as i(id uuid,status text,reason text)),
 previous as materialized (select * from attendance.marks where sheet=h.id),
 saved as (
   insert into attendance.marks(term,sheet,day,student,status,reason,marked_by)
   select t.id,h.id,d,id,status,nullif(btrim(reason),''),actor_id from incoming
   on conflict(term,student,day) do update set status=excluded.status,reason=excluded.reason,marked_by=actor_id,updated_at=now()
   where attendance.marks.sheet=h.id and (op='submit' or (attendance.marks.status,attendance.marks.reason) is distinct from (excluded.status,excluded.reason))
   returning *
 )
 insert into attendance.audit(actor,term,record,action,before_value,after_value,reason)
 select actor_id,t.id,s.id,op,
   case when p.id is null then null else jsonb_build_object('status',case when op='submit' then 'pending' else p.status end,'reason',p.reason,'draftStatus',p.status) end,
   jsonb_build_object('status',s.status,'reason',s.reason,'version',h.version),why
 from saved s left join previous p on p.id=s.id;
 if (select count(*) from attendance.marks where sheet=h.id)<>jsonb_array_length(entries)
 then raise exception 'Roster changed. Contact your administrator'; end if;
 if op='correct' then
   insert into attendance.audit(actor,term,action,reason,after_value)
   values(actor_id,t.id,'review',why,jsonb_build_object('sheet',h.id,'version',h.version));
   update attendance.requests set resolved_at=now() where sheet=h.id and resolved_at is null;
 end if;
 if op<>'draft' then perform attendance.alerts(h,t,a.name); end if;
 return jsonb_build_object('version',h.version,'submitted',h.submitted);
end $$;
revoke all on all functions in schema attendance from public, anon, authenticated;
revoke all on function public.attendance_read(uuid,jsonb), public.attendance_write(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.attendance_read(uuid,jsonb), public.attendance_write(uuid,jsonb) to service_role;
commit;
