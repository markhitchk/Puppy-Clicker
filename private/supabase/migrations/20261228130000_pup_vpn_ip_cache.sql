-- VPN gate quota saver (Mark, 2026-12-28): shared IP result cache so
-- every Vercel edge instance reuses one ProxyCheck result per IP —
-- clean 3 days, detected 1 hour — instead of each instance spending
-- its own quota. Service-role RPCs only; no anon/authenticated access.

create table puppy_web.pup_vpn_ip_cache(
 ip text primary key,
 detected boolean not null,
 expires_at timestamptz not null,
 updated_at timestamptz not null default now()
);
alter table puppy_web.pup_vpn_ip_cache enable row level security;
revoke all on puppy_web.pup_vpn_ip_cache from public,anon,authenticated;
grant all on puppy_web.pup_vpn_ip_cache to service_role;

create or replace function public.pup_vpn_cache_get(p_ip text)
returns table(detected boolean)
language sql stable security definer set search_path = puppy_web, public
as $$
 select c.detected from puppy_web.pup_vpn_ip_cache c
 where c.ip = p_ip and c.expires_at > now()
$$;
revoke all on function public.pup_vpn_cache_get(text) from public,anon,authenticated;
grant execute on function public.pup_vpn_cache_get(text) to service_role;

create or replace function public.pup_vpn_cache_put(p_ip text,p_detected boolean,p_ttl_seconds integer)
returns void
language sql security definer set search_path = puppy_web, public
as $$
 insert into puppy_web.pup_vpn_ip_cache(ip,detected,expires_at,updated_at)
 values(p_ip,p_detected,now() + make_interval(secs => greatest(60,least(p_ttl_seconds,604800))),now())
 on conflict(ip) do update
  set detected = excluded.detected,
      expires_at = excluded.expires_at,
      updated_at = now();
 -- Opportunistic cleanup so the table cannot grow forever.
 delete from puppy_web.pup_vpn_ip_cache
 where ip in (select ip from puppy_web.pup_vpn_ip_cache
              where expires_at < now() - interval '7 days' limit 200);
$$;
revoke all on function public.pup_vpn_cache_put(text,boolean,integer) from public,anon,authenticated;
grant execute on function public.pup_vpn_cache_put(text,boolean,integer) to service_role;
