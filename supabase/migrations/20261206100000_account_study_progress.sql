-- CLI initialization cannot write its cache in this managed runtime.
create table public.user_study_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  set_id uuid not null references public.quiz_sets(id) on delete cascade,
  mode text not null default 'all' check (mode in ('all','ox','multiple_choice')),
  payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text) <= 500000),
  revision bigint not null default 1 check (revision >= 1),
  primary key (user_id,set_id,mode)
);
create index user_study_progress_set_idx on public.user_study_progress(set_id);
alter table public.user_study_progress enable row level security;
revoke all on public.user_study_progress from anon;
grant select,insert,update,delete on public.user_study_progress to authenticated;
grant all on public.user_study_progress to service_role;
create policy study_progress_owner_read on public.user_study_progress
  for select to authenticated using ((select auth.uid())=user_id);
create policy study_progress_owner_insert on public.user_study_progress
  for insert to authenticated with check ((select auth.uid())=user_id);
create policy study_progress_owner_update on public.user_study_progress
  for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy study_progress_owner_delete on public.user_study_progress
  for delete to authenticated using ((select auth.uid())=user_id);
