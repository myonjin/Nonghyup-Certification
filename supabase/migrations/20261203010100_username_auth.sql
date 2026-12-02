create schema if not exists private;

create table private.username_auth_config (
  singleton boolean primary key default true check (singleton),
  alias_salt uuid not null default gen_random_uuid(),
  signup_hour timestamptz,
  signup_count integer not null default 0
);
insert into private.username_auth_config default values;

create function public.username_auth_alias(account_name text, is_signup boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  salt uuid;
  hour_start timestamptz := date_trunc('hour', now());
begin
  if account_name is null or account_name !~ '^[a-z0-9_]{4,24}$' then
    return null;
  end if;

  if is_signup then
    update private.username_auth_config
    set signup_count = case when signup_hour = hour_start then signup_count + 1 else 1 end,
        signup_hour = hour_start
    where singleton and (signup_hour is distinct from hour_start or signup_count < 60)
    returning alias_salt into salt;
  else
    select alias_salt into salt from private.username_auth_config where singleton;
  end if;

  if salt is null then return null; end if;
  return 'pq-' || left(encode(sha256(convert_to(salt::text || ':' || account_name, 'UTF8')), 'hex'), 40)
    || '@accounts.promotion-quest.invalid';
end;
$$;
revoke all on function public.username_auth_alias(text, boolean) from public, anon, authenticated;
grant execute on function public.username_auth_alias(text, boolean) to service_role;
