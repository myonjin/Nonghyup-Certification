-- CLI initialization unavailable in the managed read-only home; recorded manually.
create table public.user_training_courses (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 course_name text not null check(length(trim(course_name)) between 1 and 100),
 passed boolean not null default false,
 created_at timestamptz not null default now()
);
create unique index user_training_courses_name_unique on public.user_training_courses(user_id,lower(regexp_replace(trim(course_name),'\s+',' ','g')));
alter table public.user_training_courses enable row level security;
grant select,insert,update,delete on public.user_training_courses to authenticated;
grant all on public.user_training_courses to service_role;
create policy training_owner_read on public.user_training_courses for select to authenticated using((select auth.uid())=user_id);
create policy training_owner_insert on public.user_training_courses for insert to authenticated with check((select auth.uid())=user_id);
create policy training_owner_update on public.user_training_courses for update to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy training_owner_delete on public.user_training_courses for delete to authenticated using((select auth.uid())=user_id);
