-- Crash diagnostics (Mark, 2026-12-28): browser crash rows keep a short
-- sanitized error message so the admin Activity log says what broke
-- instead of only BROWSER_RUNTIME_ERROR. The API strips URLs and
-- credential-shaped values and caps at 300 chars before calling; the
-- RPC re-caps and only stores it for client_error events. Activity
-- paths now name every admin tab instead of bucketing newer tabs as
-- /other. Backward compatible: p_error_message defaults to null, so
-- the previous API build keeps working against this schema.

-- public.pup_web_activity_events is a view over the puppy_web base
-- table; add the column there and recreate both views with it appended
-- (create or replace preserves existing grants).
alter table puppy_web.pup_web_activity_events
 add column if not exists error_message text
 check (error_message is null or char_length(error_message)<=300);

create or replace view public.pup_web_activity_events
 with (security_invoker=true) as
 select id,browser_session_id,account_uuid,auth_user_id,event_code,source,
  outcome,provider,error_code,login_hint,path,ip_address,user_agent,
  created_at,error_message
 from puppy_web.pup_web_activity_events;

create or replace view puppy_web.activity_events
 with (security_invoker=true) as
 select id,browser_session_id,account_uuid,auth_user_id,event_code,source,
  outcome,provider,error_code,login_hint,path,ip_address,user_agent,
  created_at,error_message
 from puppy_web.pup_web_activity_events;

create or replace function public.record_pup_web_activity(
 p_session_id uuid,p_account_uuid uuid,p_auth_user_id uuid,
 p_event_code text,p_source text,p_outcome text,p_path text,p_ip inet,
 p_user_agent text,p_error_code text,p_provider text,p_login_hint text,
 p_error_message text default null
) returns boolean language plpgsql security invoker set search_path=public as $$
declare
 v_now timestamptz:=now();
 v_key text;
 v_session public.pup_web_sessions%rowtype;
 v_path text;
 v_outcome text;
begin
 if p_source not in ('browser','server') or p_outcome not in ('info','success','failure') then
  raise exception 'Invalid activity source or outcome' using errcode='22023';
 end if;
 if p_source='browser' and (p_session_id is null or p_event_code not in
  ('page_view','heartbeat','session_end','logout','client_error','auth_error')) then
  raise exception 'Invalid browser activity' using errcode='22023';
 end if;
 if p_source='browser' and p_account_uuid is not null and not exists(
  select 1 from public.pup_web_auth_links where account_uuid=p_account_uuid and auth_user_id=p_auth_user_id
 ) then raise exception 'Unverified activity identity' using errcode='42501'; end if;
 v_path:=case when p_path ~ '^/(play|demo|account(/(admin(/(users|bans|audit|gifts|rarity|activity|pupeye-web|events|alt-review|migrations|api|deploy|creator|chat|privacy))?|support(/(users|bans|signin))?|inventory))?|register|recovery|puppies|redeem|rewards|leaderboard|chat|help|patch-notes|donate|browser-settings|auth/discord/callback)?/?$'
  then p_path else '/other' end;
 v_outcome:=case when p_source='browser' then
  case when p_event_code in ('client_error','auth_error') then 'failure' else 'info' end else p_outcome end;
 -- Serialize rate-budget checks per server-observed IP, never a client body IP.
 perform pg_advisory_xact_lock(hashtextextended('pup-activity:'||coalesce(p_ip::text,'unknown'),0));
 if (select count(*) from public.pup_web_activity_events where ip_address is not distinct from p_ip
  and created_at>v_now-interval '1 minute')>=120 then return false; end if;
 if p_source='browser' then
  v_key:=coalesce(p_account_uuid::text,'visitor:'||coalesce(p_ip::text,'unknown'))||':'||md5(coalesce(p_user_agent,''));
  select * into v_session from public.pup_web_sessions where browser_session_id=p_session_id and identity_key=v_key for update;
  if found and p_event_code='heartbeat' and v_session.ended_at is null and v_session.last_seen_at>v_now-interval '15 seconds' then return false; end if;
  if not found and (select count(*) from public.pup_web_sessions where ip_address is not distinct from p_ip
    and started_at>v_now-interval '1 minute')>=50 then return false; end if;
  if p_account_uuid is not null then
   update public.pup_web_sessions set ended_at=v_now where browser_session_id=p_session_id
    and account_uuid is null and ended_at is null;
  end if;
  insert into public.pup_web_sessions(browser_session_id,identity_key,account_uuid,auth_user_id,ip_address,user_agent,path,ended_at)
   values(p_session_id,v_key,p_account_uuid,p_auth_user_id,p_ip,left(coalesce(p_user_agent,''),1024),v_path,
    case when p_event_code in ('session_end','logout') then v_now end)
   on conflict(browser_session_id,identity_key) do update set
    last_seen_at=v_now,ip_address=excluded.ip_address,path=excluded.path,
    auth_user_id=excluded.auth_user_id,ended_at=excluded.ended_at;
 end if;
 -- Heartbeats update presence without filling the event timeline every 30s.
 if p_event_code<>'heartbeat' then
  -- Strict-mode mounts/navigation can send the same event twice in one moment.
  if exists(select 1 from public.pup_web_activity_events where browser_session_id=p_session_id
   and account_uuid is not distinct from p_account_uuid and event_code=p_event_code and source=p_source
   and path=v_path and error_code is not distinct from p_error_code
   and created_at>v_now-interval '2 seconds') then return true; end if;
  insert into public.pup_web_activity_events(browser_session_id,account_uuid,auth_user_id,event_code,source,outcome,
   provider,error_code,error_message,login_hint,path,ip_address,user_agent)
   values(p_session_id,p_account_uuid,p_auth_user_id,p_event_code,p_source,v_outcome,
    case when p_provider in ('password','discord') then p_provider end,
    case when p_error_code ~ '^[A-Z][A-Z0-9_]{2,79}$' then p_error_code end,
    case when p_event_code='client_error'
     then nullif(left(regexp_replace(coalesce(p_error_message,''),'[[:cntrl:]]+',' ','g'),300),'') end,
    case when p_source='server' and p_login_hint ~ '^[A-Za-z0-9_-]{3,20}$' then p_login_hint end,
    v_path,p_ip,left(coalesce(p_user_agent,''),1024));
 end if;
 -- Bounded housekeeping of only this feature's diagnostic records.
 delete from public.pup_web_activity_events where id in(select id from public.pup_web_activity_events where created_at<v_now-interval '30 days' limit 100);
 delete from public.pup_web_sessions where id in(select id from public.pup_web_sessions where last_seen_at<v_now-interval '30 days' limit 100);
 delete from public.pup_web_network_checks where id in(select id from public.pup_web_network_checks where checked_at<v_now-interval '30 days' limit 100);
 return true;
end;
$$;

-- Replace the 12-argument overload so named-argument calls resolve to
-- the new function (its extra parameter has a default).
drop function if exists public.record_pup_web_activity(uuid,uuid,uuid,text,text,text,text,inet,text,text,text,text);
revoke all on function public.record_pup_web_activity(uuid,uuid,uuid,text,text,text,text,inet,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.record_pup_web_activity(uuid,uuid,uuid,text,text,text,text,inet,text,text,text,text,text) to service_role;

comment on table puppy_web.pup_web_activity_events is 'Safe website/auth outcomes. No passwords, tokens, OAuth codes, or query strings. Browser crash rows keep a short sanitized error message (300 chars max).';
comment on column puppy_web.pup_web_activity_events.error_message is 'Sanitized browser crash message for client_error rows only; URLs and credential-shaped values stripped by the API.';
