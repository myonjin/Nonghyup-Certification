-- Only members who explicitly opt in can share their masked profile name.
-- CLI migration creation unavailable in this environment.
alter table public.profiles
  add column leaderboard_show_name boolean not null default false;

create or replace function private.mask_leaderboard_name(display_name text)
returns text language sql immutable security invoker set search_path = '' as $$
  select case
    when btrim(display_name) ~ '^[가-힣]{2,5}$' then
      left(btrim(display_name), 1) ||
      case when char_length(btrim(display_name)) = 2 then '*'
        else repeat('*', char_length(btrim(display_name)) - 2) || right(btrim(display_name), 1)
      end
    else null
  end;
$$;
revoke all on function private.mask_leaderboard_name(text) from public, anon, authenticated;

-- Synthetic checks; no real user names are read or written.
do $$
begin
  if private.mask_leaderboard_name('김하준') is distinct from '김*준'
    or private.mask_leaderboard_name('이수') is distinct from '이*'
    or private.mask_leaderboard_name('남궁민수') is distinct from '남**수'
    or private.mask_leaderboard_name('홍') is not null
    or private.mask_leaderboard_name('person@example.com') is not null
    or private.mask_leaderboard_name(null) is not null then
    raise exception 'Leaderboard name masking check failed';
  end if;
end $$;

-- The authenticated-only RPC and its anonymous aliases remain compatible.
create or replace function private.fun_leaderboard(page_number integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if page_number is null or page_number < 0 or page_number > 100000 then
    raise exception 'Invalid page' using errcode = '22023';
  end if;
  with grades as (
    select uc.user_id, coalesce('family:' || c.family, 'cert:' || c.id) as grade_key, max(c.points) as points
    from public.user_credentials uc join public.certifications c on c.id = uc.cert_id
    group by uc.user_id, coalesce('family:' || c.family, 'cert:' || c.id)
  ), totals as (
    select p.id, least(10::numeric, coalesce(sum(g.points),0)) as points,
      case when p.leaderboard_show_name then private.mask_leaderboard_name(p.display_name) else null end as masked_name
    from public.profiles p left join grades g on g.user_id=p.id group by p.id, p.leaderboard_show_name, p.display_name
  ), ranked as (
    select rank() over(order by points desc) as rank,
      '퀘스터 ' || lpad((row_number() over(order by id))::text, 6, '0') as alias,
      masked_name, points, id = auth.uid() as is_me, id
    from totals
  )
  select jsonb_build_object(
    'entries', coalesce((select jsonb_agg(to_jsonb(t) - 'id' order by t.points desc,t.id) from
      (select * from ranked order by points desc,id limit 50 offset page_number*50) t), '[]'::jsonb),
    'total', (select count(*) from ranked),
    'mine', (select to_jsonb(r) - 'id' from ranked r where is_me)
  ) into result;
  return result;
end $$;
revoke all on function private.fun_leaderboard(integer) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.fun_leaderboard(integer) to authenticated;
