-- Back up attendance first. Does not delete delivered inbox messages.
begin;
drop function public.attendance_read(uuid,jsonb), public.attendance_write(uuid,jsonb);
drop schema attendance cascade;
commit;
