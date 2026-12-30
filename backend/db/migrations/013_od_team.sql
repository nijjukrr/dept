alter table public.od_applications
  add column if not exists member_ids uuid[] not null default '{}',
  add column if not exists members jsonb not null default '[]',
  add column if not exists team_name text,
  add column if not exists remarks text;

create or replace function public.team_od_notice() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  subject text;
begin
  if tg_op='INSERT' then
    subject:='Added to a team OD request';
  elsif new.status is distinct from old.status then
    subject:='Team OD · ' || new.status;
  elsif new.followup is distinct from old.followup and new.followup in ('Student reminded','Met') then
    subject:=case when new.followup='Met' then 'HOD meeting completed' else 'Please meet the HOD to report your event result' end;
  else return new;
  end if;
  insert into public.notifications(id,recipient_id,title,message,type,related_id,is_read,created_at)
    select gen_random_uuid()::text,member::text,subject,new.event || ' · ' || new.student_name,'od_update',new.id::text,false,now()
    from unnest(new.member_ids) as member;
  return new;
end;
$$;
revoke execute on function public.team_od_notice() from public,anon,authenticated;
create or replace trigger team_od_notice after insert or update of status,followup on public.od_applications
  for each row when (cardinality(new.member_ids)>0) execute function public.team_od_notice();
