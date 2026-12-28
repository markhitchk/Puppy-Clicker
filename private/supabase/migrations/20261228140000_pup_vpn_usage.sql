-- VPN API usage counter for the Admin panel (Mark, 2026-12-28):
-- how many ProxyCheck calls the gate actually spends per day, how
-- many were detected/unknown, and how many requests the shared
-- cache saved. Counted in middleware; service-role RPCs only.

create table puppy_web.pup_vpn_usage(
 day date primary key,
 checks integer not null default 0,
 detected integer not null default 0,
 unknown integer not null default 0,
 cache_hits integer not null default 0
);
alter table puppy_web.pup_vpn_usage enable row level security;
revoke all on puppy_web.pup_vpn_usage from public,anon,authenticated;
grant all on puppy_web.pup_vpn_usage to service_role;

create or replace function public.pup_vpn_usage_bump(p_kind text)
returns void
language sql security definer set search_path = puppy_web, public
as $$
 insert into puppy_web.pup_vpn_usage(day,checks,detected,unknown,cache_hits)
 values(current_date,
  case when p_kind in ('clean','detected','unknown') then 1 else 0 end,
  case when p_kind = 'detected' then 1 else 0 end,
  case when p_kind = 'unknown' then 1 else 0 end,
  case when p_kind = 'cache_hit' then 1 else 0 end)
 on conflict(day) do update set
  checks = puppy_web.pup_vpn_usage.checks + excluded.checks,
  detected = puppy_web.pup_vpn_usage.detected + excluded.detected,
  unknown = puppy_web.pup_vpn_usage.unknown + excluded.unknown,
  cache_hits = puppy_web.pup_vpn_usage.cache_hits + excluded.cache_hits;
$$;
revoke all on function public.pup_vpn_usage_bump(text) from public,anon,authenticated;
grant execute on function public.pup_vpn_usage_bump(text) to service_role;

create or replace function public.pup_vpn_usage_get(p_days integer default 14)
returns table(day date,checks integer,detected integer,unknown integer,cache_hits integer)
language sql stable security definer set search_path = puppy_web, public
as $$
 select u.day,u.checks,u.detected,u.unknown,u.cache_hits
 from puppy_web.pup_vpn_usage u
 where u.day > current_date - greatest(1,least(p_days,90))
 order by u.day desc
$$;
revoke all on function public.pup_vpn_usage_get(integer) from public,anon,authenticated;
grant execute on function public.pup_vpn_usage_get(integer) to service_role;

-- Cache hits count themselves inside the get, so middleware needs
-- no second call on the hot path.
create or replace function public.pup_vpn_cache_get(p_ip text)
returns table(detected boolean)
language plpgsql security definer set search_path = puppy_web, public
as $$
declare v_detected boolean;
begin
 select c.detected into v_detected from puppy_web.pup_vpn_ip_cache c
 where c.ip = p_ip and c.expires_at > now();
 if found then
  perform public.pup_vpn_usage_bump('cache_hit');
  return query select v_detected;
 end if;
 return;
end;
$$;
revoke all on function public.pup_vpn_cache_get(text) from public,anon,authenticated;
grant execute on function public.pup_vpn_cache_get(text) to service_role;
