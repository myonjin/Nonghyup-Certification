-- CLI migration creation unavailable: runtime home is read-only.
create schema if not exists private;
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
    select p.id, least(10::numeric, coalesce(sum(g.points),0)) as points
    from public.profiles p left join grades g on g.user_id=p.id group by p.id
  ), ranked as (
    select rank() over(order by points desc) as rank,
      '퀘스터 ' || lpad((row_number() over(order by id))::text, 6, '0') as alias,
      points, id = auth.uid() as is_me, id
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
create or replace function public.get_leaderboard(page_number integer default 0)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.fun_leaderboard(page_number); $$;
revoke all on function public.get_leaderboard(integer) from public, anon;
grant execute on function public.get_leaderboard(integer) to authenticated;

