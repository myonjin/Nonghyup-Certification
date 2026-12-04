-- Migration CLI cannot initialize in this runtime's read-only home.
create table public.quiz_sets (
 id uuid primary key default gen_random_uuid(),
 cert_id text not null references public.certifications(id),
 title text not null check (length(trim(title)) between 1 and 120),
 exam_year integer check (exam_year between 1900 and 2200),
 source_label text not null check (length(trim(source_label)) > 0),
 status text not null default 'draft' check (status in ('draft','published')),
 created_at timestamptz not null default now()
);
create index quiz_sets_cert_status_idx on public.quiz_sets(cert_id,status);
create table public.quiz_questions (
 id uuid primary key default gen_random_uuid(),
 set_id uuid not null references public.quiz_sets(id) on delete cascade,
 question_no integer not null check(question_no > 0),
 prompt text not null check(length(trim(prompt)) > 0),
 choices text[] not null check (array_ndims(choices)=1 and array_lower(choices,1)=1 and cardinality(choices) between 2 and 5 and array_position(choices,null) is null),
 answer_index integer not null check(answer_index >= 0 and answer_index < cardinality(choices)),
 explanation text not null default '',
 unique(set_id,question_no)
);
alter table public.quiz_sets enable row level security;
alter table public.quiz_questions enable row level security;
grant select on public.quiz_sets,public.quiz_questions to anon,authenticated;
grant insert,update,delete on public.quiz_sets,public.quiz_questions to authenticated;
grant all on public.quiz_sets,public.quiz_questions to service_role;
create policy quiz_sets_read on public.quiz_sets for select to anon,authenticated using(status='published');
create policy quiz_sets_admin on public.quiz_sets for all to authenticated using(public.has_role((select auth.uid()),'admin')) with check(public.has_role((select auth.uid()),'admin'));
create policy quiz_questions_read on public.quiz_questions for select to anon,authenticated using(exists(select 1 from public.quiz_sets s where s.id=set_id and s.status='published'));
create policy quiz_questions_admin on public.quiz_questions for all to authenticated using(public.has_role((select auth.uid()),'admin')) with check(public.has_role((select auth.uid()),'admin'));

