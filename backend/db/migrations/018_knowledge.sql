begin;
create schema knowledge;
revoke all on schema knowledge from public,anon,authenticated;
set local search_path=knowledge,public;
create table documents(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.users(id),
 department text not null, subject text not null, semester int not null check(semester between 1 and 12),
 unit text not null, kind text not null, academic_year text not null, title text not null, description text not null,
 scope text not null check(scope in ('department','faculty','private')),
 state text not null default 'draft' check(state in ('draft','published','archived')),
 version int not null default 1, created_at timestamptz default now());
create index library on documents(department,state,subject);
create table versions(doc uuid references documents on delete cascade,version int, mime text not null,original bytea not null,pages jsonb not null, created_at timestamptz default now(),primary key(doc,version));
create table chunks(id uuid primary key default gen_random_uuid(), doc uuid,version int,page int not null,heading text not null,body text not null, embedding real[] not null,model text not null,
 words tsvector generated always as (to_tsvector('english',body)) stored,
 foreign key(doc,version) references versions on delete cascade);
create index chunks_doc on chunks(doc,version);
create index lexical on chunks using gin(words);
create table jobs(doc uuid,version int,status text not null,updated_at timestamptz default now(),primary key(doc,version),foreign key(doc,version) references versions on delete cascade);
create table sessions(id uuid primary key default gen_random_uuid(),owner_id uuid not null references public.users(id),subject text not null,created_at timestamptz default now());
create index personal on sessions(owner_id,subject);
create table messages(id uuid primary key default gen_random_uuid(), session uuid not null references sessions on delete cascade,department text not null,question text not null,answer text not null, supported boolean not null, saved boolean default false,created_at timestamptz default now());
create index history on messages(session,created_at);
create table sources(message uuid references messages on delete cascade,chunk uuid references chunks on delete cascade,position integer not null, primary key(message,chunk));
create function invalidate_answer() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
update knowledge.messages set answer='',saved=false where id=old.message;
return old;
end $$;
create trigger revoke_answer after delete on sources for each row execute function invalidate_answer();
create table bookmarks(owner_id uuid references public.users(id),doc uuid references documents on delete cascade,primary key(owner_id,doc));
create table feedback(message uuid primary key references messages on delete cascade, vote text check(vote in ('Helpful','Unhelpful','Report')),updated_at timestamptz default now());
create table settings(department text primary key, rerank boolean default true, generate boolean default true);
create table evaluations(id uuid primary key default gen_random_uuid(),results jsonb not null, created_at timestamptz default now());
commit;
