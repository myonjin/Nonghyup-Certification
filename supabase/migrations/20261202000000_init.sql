-- 승진퀘스트: schema, roles and row-level security.
-- Run with the Supabase CLI (`supabase db push`) or paste into the SQL editor, in file order.

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

alter table public.user_roles enable row level security;

-- People can see their own roles; nobody can grant roles through the API.
create policy "Users read their own roles"
  on public.user_roles for select to authenticated
  using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  )
$$;

revoke all on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Public catalog (seeded by the next migration)
-- ---------------------------------------------------------------------------
create table public.certifications (
  id text primary key,
  name text not null,
  points numeric(3, 1) not null check (points in (0.5, 1.0, 1.5, 2.0, 3.0)),
  category text not null,
  family text,
  sort_order integer not null default 0
);

grant select on public.certifications to anon, authenticated;
grant all on public.certifications to service_role;

alter table public.certifications enable row level security;

create policy "Anyone can read the catalog"
  on public.certifications for select to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

alter table public.profiles enable row level security;

create policy "Users read their own profile"
  on public.profiles for select to authenticated
  using (id = auth.uid());
create policy "Users create their own profile"
  on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy "Users update their own profile"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts that existed before this migration.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Acquired credentials and the quest wishlist (one person's rows only)
-- ---------------------------------------------------------------------------
create table public.user_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  cert_id text not null references public.certifications (id),
  acquired_on date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, cert_id)
);

create index user_credentials_cert_id_idx on public.user_credentials (cert_id);

grant select, insert, update, delete on public.user_credentials to authenticated;
grant all on public.user_credentials to service_role;

alter table public.user_credentials enable row level security;

create policy "Users read their own credentials"
  on public.user_credentials for select to authenticated
  using (user_id = auth.uid());
create policy "Users add their own credentials"
  on public.user_credentials for insert to authenticated
  with check (user_id = auth.uid());
create policy "Users edit their own credentials"
  on public.user_credentials for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Users delete their own credentials"
  on public.user_credentials for delete to authenticated
  using (user_id = auth.uid());

create trigger user_credentials_touch_updated_at
  before update on public.user_credentials
  for each row execute function public.touch_updated_at();

create table public.user_wishlist (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  cert_id text not null references public.certifications (id),
  created_at timestamptz not null default now(),
  primary key (user_id, cert_id)
);

create index user_wishlist_cert_id_idx on public.user_wishlist (cert_id);

grant select, insert, delete on public.user_wishlist to authenticated;
grant all on public.user_wishlist to service_role;

alter table public.user_wishlist enable row level security;

create policy "Users read their own wishlist"
  on public.user_wishlist for select to authenticated
  using (user_id = auth.uid());
create policy "Users add to their own wishlist"
  on public.user_wishlist for insert to authenticated
  with check (user_id = auth.uid());
create policy "Users remove from their own wishlist"
  on public.user_wishlist for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Exam schedule revisions: staged, reviewed, and only then public
-- ---------------------------------------------------------------------------
create type public.schedule_status as enum ('pending', 'approved', 'rejected', 'superseded');
create type public.schedule_origin as enum ('ingest', 'manual');

create or replace function public.schedule_content_hash(
  _round_label text, _reg_start date, _reg_end date, _exam_start date, _exam_end date, _result_date date
)
returns text
language sql
stable
set search_path = public
as $$
  select md5(concat_ws('|',
    coalesce(_round_label, ''),
    coalesce(to_char(_reg_start, 'YYYYMMDD'), '-'),
    coalesce(to_char(_reg_end, 'YYYYMMDD'), '-'),
    coalesce(to_char(_exam_start, 'YYYYMMDD'), '-'),
    coalesce(to_char(_exam_end, 'YYYYMMDD'), '-'),
    coalesce(to_char(_result_date, 'YYYYMMDD'), '-')
  ))
$$;

create table public.schedule_revisions (
  id uuid primary key default gen_random_uuid(),
  cert_id text not null references public.certifications (id),
  year integer not null check (year between 2000 and 2100),
  round_key text not null check (char_length(round_key) between 1 and 80),
  round_label text not null default '' check (char_length(round_label) <= 120),
  -- Asia/Seoul calendar dates.
  reg_start date,
  reg_end date,
  exam_start date,
  exam_end date,
  result_date date,
  source_url text not null check (source_url ~ '^https://[^[:space:]]+$' and char_length(source_url) <= 500),
  source_checked_at timestamptz not null default now(),
  origin public.schedule_origin not null,
  adapter_id text,
  content_hash text not null default '',
  status public.schedule_status not null default 'pending',
  created_by uuid,
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 500),
  created_at timestamptz not null default now(),
  constraint schedule_has_a_date
    check (coalesce(reg_start, reg_end, exam_start, exam_end, result_date) is not null),
  constraint schedule_reg_order check (reg_end is null or (reg_start is not null and reg_end >= reg_start)),
  constraint schedule_exam_order check (exam_end is null or (exam_start is not null and exam_end >= exam_start))
);

-- One public schedule per certification, year and round.
create unique index schedule_one_approved_per_round
  on public.schedule_revisions (cert_id, year, round_key)
  where status = 'approved';
-- Staging is idempotent: the same content is never queued twice.
create unique index schedule_no_duplicate_content
  on public.schedule_revisions (cert_id, year, round_key, content_hash)
  where status <> 'superseded';
create index schedule_revisions_status_year_idx on public.schedule_revisions (status, year);
create index schedule_revisions_cert_id_idx on public.schedule_revisions (cert_id);

create or replace function public.schedule_set_content_hash()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.content_hash := public.schedule_content_hash(
    new.round_label, new.reg_start, new.reg_end, new.exam_start, new.exam_end, new.result_date
  );
  return new;
end;
$$;

create trigger schedule_revisions_content_hash
  before insert or update on public.schedule_revisions
  for each row execute function public.schedule_set_content_hash();

grant select on public.schedule_revisions to anon;
grant select, insert on public.schedule_revisions to authenticated;
grant all on public.schedule_revisions to service_role;

alter table public.schedule_revisions enable row level security;

-- Visitors only ever see approved revisions.
create policy "Anyone can read approved schedules"
  on public.schedule_revisions for select to anon, authenticated
  using (status = 'approved');
create policy "Admins read every revision"
  on public.schedule_revisions for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));
-- Manual registration enters the same review queue as ingested data.
create policy "Admins register schedules for review"
  on public.schedule_revisions for insert to authenticated
  with check (
    public.has_role(auth.uid(), 'admin')
    and status = 'pending'
    and origin = 'manual'
    and created_by = auth.uid()
    and reviewed_by is null
  );
-- No update or delete policy: status only changes through the functions below.

create or replace function public.approve_schedule_revision(_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _rev public.schedule_revisions;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Only admins can approve schedules' using errcode = '42501';
  end if;
  select * into _rev from public.schedule_revisions where id = _id for update;
  if not found or _rev.status <> 'pending' then
    raise exception 'Revision is not waiting for review' using errcode = 'P0002';
  end if;
  update public.schedule_revisions
    set status = 'superseded'
    where cert_id = _rev.cert_id and year = _rev.year and round_key = _rev.round_key
      and status = 'approved';
  update public.schedule_revisions
    set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now()
    where id = _id;
end;
$$;

create or replace function public.reject_schedule_revision(_id uuid, _note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Only admins can reject schedules' using errcode = '42501';
  end if;
  update public.schedule_revisions
    set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(),
        review_note = nullif(left(coalesce(_note, ''), 500), '')
    where id = _id and status = 'pending';
  if not found then
    raise exception 'Revision is not waiting for review' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.approve_schedule_revision(uuid) from public, anon;
revoke all on function public.reject_schedule_revision(uuid, text) from public, anon;
grant execute on function public.approve_schedule_revision(uuid) to authenticated;
grant execute on function public.reject_schedule_revision(uuid, text) to authenticated;

-- Called only by the daily ingestion job (service role). Returns 'unchanged' when the same
-- content is already approved, waiting or rejected, otherwise queues it and returns 'staged'.
create or replace function public.stage_schedule_revision(
  _cert_id text, _year integer, _round_key text, _round_label text,
  _reg_start date, _reg_end date, _exam_start date, _exam_end date, _result_date date,
  _source_url text, _adapter_id text, _checked_at timestamptz
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  _hash text := public.schedule_content_hash(
    coalesce(_round_label, ''), _reg_start, _reg_end, _exam_start, _exam_end, _result_date
  );
  _existing uuid;
begin
  select id into _existing
    from public.schedule_revisions
    where cert_id = _cert_id and year = _year and round_key = _round_key
      and content_hash = _hash and status <> 'superseded'
    limit 1;
  if found then
    update public.schedule_revisions
      set source_checked_at = _checked_at, source_url = _source_url
      where id = _existing;
    return 'unchanged';
  end if;

  -- A newer reading from the source replaces an older one that nobody reviewed yet.
  update public.schedule_revisions
    set status = 'superseded'
    where cert_id = _cert_id and year = _year and round_key = _round_key
      and status = 'pending' and origin = 'ingest';

  insert into public.schedule_revisions (
    cert_id, year, round_key, round_label, reg_start, reg_end, exam_start, exam_end, result_date,
    source_url, source_checked_at, origin, adapter_id, status
  ) values (
    _cert_id, _year, _round_key, coalesce(_round_label, ''), _reg_start, _reg_end, _exam_start,
    _exam_end, _result_date, _source_url, _checked_at, 'ingest', _adapter_id, 'pending'
  );
  return 'staged';
end;
$$;

revoke all on function public.stage_schedule_revision(
  text, integer, text, text, date, date, date, date, date, text, text, timestamptz
) from public, anon, authenticated;
grant execute on function public.stage_schedule_revision(
  text, integer, text, text, date, date, date, date, date, text, text, timestamptz
) to service_role;

-- ---------------------------------------------------------------------------
-- Ingestion run log (admins read, the job writes)
-- ---------------------------------------------------------------------------
create table public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  adapter_id text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'ok', 'skipped', 'error')),
  fetched_count integer not null default 0,
  staged_count integer not null default 0,
  unchanged_count integer not null default 0,
  message text
);

create index ingestion_runs_started_at_idx on public.ingestion_runs (started_at desc);

grant select on public.ingestion_runs to authenticated;
grant all on public.ingestion_runs to service_role;

alter table public.ingestion_runs enable row level security;

create policy "Admins read ingestion runs"
  on public.ingestion_runs for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));
