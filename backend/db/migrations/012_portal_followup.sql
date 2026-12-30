alter table public.od_applications add column if not exists followup text not null default 'Due'
  check (followup in ('Due','Advisor alerted','Student reminded','Met'));
create index if not exists od_by_class on public.od_applications(section,batch,created_at);
create index if not exists od_by_student on public.od_applications(student_id,created_at);

create or replace function public.portal_review_notice() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  subject text;
  body text;
  recipient uuid;
  kind text;
begin
  if tg_table_name = 'achievements' then
    kind := 'achievement';
    if tg_op = 'INSERT' then
      if new.status = 'pending' then
        insert into public.notifications(id,recipient_id,title,message,type,related_id,is_read,created_at)
          select gen_random_uuid()::text,f.user_id::text,'Achievement to review',s.name || ' · ' || new.title,kind,new.id::text,false,now()
          from public.students s join public.faculty f on f.advising_class=s.class and f.advising_batch=s.batch
          where s.user_id=new.user_id and f.is_hod is not true;
      end if;
      return new;
    end if;
    if new.status is not distinct from old.status or new.status not in ('approved','rejected') then return new; end if;
    recipient := new.user_id;
    subject := 'Achievement ' || new.status;
    body := new.title || coalesce(' · ' || new.rejection_reason,'');
  else
    kind := 'od_update';
    body := new.student_name || ' · ' || new.event;
    if new.status is distinct from old.status then
      subject := case when new.status='Pending HOD' then 'Advisor approved · awaiting HOD' else 'OD · ' || new.status end;
      if new.status='Approved' then body := body || ' · Meet the HOD on the next weekday after your event.'; end if;
    elsif new.followup is distinct from old.followup then
      subject := case new.followup when 'Met' then 'HOD meeting completed' when 'Advisor alerted' then 'Please remind the student to meet the HOD' else 'Please meet the HOD to report your event result' end;
    else return new;
    end if;
    if new.advisor_id is not null and (new.status is distinct from old.status or new.followup <> 'Student reminded') then
      insert into public.notifications(id,recipient_id,title,message,type,related_id,is_read,created_at)
        values(gen_random_uuid()::text,new.advisor_id::text,subject,body,kind,new.id::text,false,now());
    end if;
    if new.followup='Advisor alerted' then return new; end if;
    recipient := new.student_id;
  end if;
  insert into public.notifications(id,recipient_id,title,message,type,related_id,is_read,created_at)
    values(gen_random_uuid()::text,recipient::text,subject,body,kind,new.id::text,false,now());
  return new;
end;
$$;
revoke execute on function public.portal_review_notice() from public,anon,authenticated;
create or replace trigger od_review_notice after update of status,followup on public.od_applications
  for each row execute function public.portal_review_notice();
create or replace trigger achievement_review_notice after insert or update of status on public.achievements
  for each row execute function public.portal_review_notice();
