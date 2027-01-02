begin;
alter table knowledge.settings add column if not exists options jsonb not null default '{}';
alter table knowledge.chunks add column if not exists features jsonb not null default '{}';
alter table knowledge.messages add column if not exists diagnostics jsonb not null default '{}';
alter table knowledge.sessions add column if not exists memory_reset timestamptz;
create table if not exists knowledge.config_history(
 id uuid primary key default gen_random_uuid(), department text not null,
 changed_by uuid not null references public.users(id), prior jsonb not null,
 created_at timestamptz default clock_timestamp());
create index if not exists config_department on knowledge.config_history(department,created_at desc);
revoke all on knowledge.config_history from public,anon,authenticated;
commit;
