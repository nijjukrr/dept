begin;
-- A separate revision per job/master pair, plus one preferences record per student.
create table career.studio (
  owner uuid not null references public.students(user_id) on delete cascade,
  slot text not null, resume_id uuid, app_id uuid,
  revision integer not null default 1,
  document jsonb not null check(jsonb_typeof(document)='object' and octet_length(document::text)<=500000),
  primary key(owner,slot),
  foreign key(owner,resume_id) references career.resumes(owner,id) on delete cascade,
  foreign key(owner,app_id) references career.applications(owner,id) on delete cascade
);
alter table career.studio enable row level security;
revoke all on career.studio from public, anon, authenticated;
create function public.career_studio(actor_id uuid, args jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,career,pg_temp as $$
declare
  rid uuid := (args->>'resume_id')::uuid;
  aid uuid := (args->>'app_id')::uuid;
  k text := coalesce(rid::text,'settings') || '/' || coalesce(aid::text,'');
  rev integer := (args->>'revision')::integer;
  result jsonb;
begin
  if not exists(select 1 from public.users u join public.students s on u.id=s.user_id
    where u.id=actor_id and u.role='student' and not coalesce(u.must_change_password,false))
    then raise exception 'Forbidden'; end if;
  if (rid is not null and not exists(select 1 from resumes where owner=actor_id and id=rid))
    or (aid is not null and (rid is null or not exists(select 1 from applications where owner=actor_id and id=aid)))
    then raise exception 'Not found'; end if;
  if args->>'op'='studioSave' then
    if rev=0 then
      insert into studio(owner,slot,resume_id,app_id,document) values(actor_id,k,rid,aid,args->'document')
        on conflict do nothing;
    else
      update studio set document=args->'document',revision=revision+1
        where owner=actor_id and slot=k and revision=rev;
    end if;
    if not found then raise exception 'Stale draft'; end if;
  elsif args->>'op' is distinct from 'studio' then raise exception 'Forbidden';
  end if;
  select jsonb_build_object('revision',revision,'document',document) into result
    from studio where owner=actor_id and slot=k;
  return coalesce(result,'{"revision":0,"document":null}'::jsonb);
end $$;
revoke all on function public.career_studio(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.career_studio(uuid,jsonb) to service_role;
commit;
