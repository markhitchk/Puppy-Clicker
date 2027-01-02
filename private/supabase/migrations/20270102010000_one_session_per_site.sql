-- One sign-in session per SITE per Paw ID (2027-01-02, at the owner's
-- direction): a player may stay signed in on Puppy Clicker
-- (puppy-clicker.vercel.app) and Kitty Tap (kittytap.vercel.app) at the
-- same time. Signing in on one site ends only that site's older session;
-- it must never kick the other site.
--
-- This replaces migration 20261203160000_one_session_per_account.sql,
-- whose trigger deleted every older auth.sessions row for the user on
-- any new sign-in. That predates Kitty Tap sharing Paw ID: both sites
-- share one Supabase Auth user, and auth.sessions rows carry no site, so
-- signing in on either site signed the player out of the other.
--
-- How per-site works now:
-- * puppy_web.paw_id_auth_sessions classifies an auth session to a site
--   ('puppy' | 'kitty'). paw-id-auth claims the session for the site
--   derived from the exact request Origin: immediately on password
--   login / register (the function holds the new tokens), and lazily on
--   the first authenticated call for Discord / passkey / email-link
--   sign-ins (the browser creates those sessions via verifyOtp; the
--   client calls status right after, so the window is seconds).
-- * Claiming deletes only auth.sessions classified to the SAME site.
--   Unclassified sessions (legacy web sessions from before this
--   migration, Android / Pup Clinker Auth sessions, abandoned ones)
--   are never deleted by a web sign-in: nobody is force-logged-out by
--   this migration, and Android keeps working. A legacy web session is
--   claimed for whichever site first makes an authenticated call.
-- * Revoke-all paths stay global and unchanged: support force
--   sign-out, credential/password/Discord-link changes, sessions-revoke
--   scope "all", account deletion.
-- * pup_web_sessions gains site + auth_session_id so presence/policy
--   rows, the session-duration policy, and the Sessions list are
--   per-site too. Existing rows keep site = null (legacy) and are not
--   ended by this migration.

-- 1. The account-wide trigger goes away; enforcement moves to the
--    claim RPC below, which knows the site.
drop trigger if exists pup_one_session_per_user on auth.sessions;
drop function if exists public.pup_enforce_one_session_per_user();
-- Kitty repo carries a twin migration (cat_one_session_per_user); it is
-- not live in this database, but drop it defensively so it can never
-- reintroduce account-wide kicks.
drop trigger if exists cat_one_session_per_user on auth.sessions;
drop function if exists public.cat_enforce_one_session_per_user();

-- 2. Site classification for auth sessions. Service-role only: RLS on
--    with no policies, no anon/authenticated grants. Only the RPCs
--    below (security definer, service_role execute) touch it.
create table if not exists puppy_web.paw_id_auth_sessions (
  auth_session_id uuid primary key,
  account_uuid uuid references puppy_accounts.pup_accounts(id)
    on delete cascade,
  auth_user_id uuid not null,
  site text not null check (site in ('puppy', 'kitty')),
  browser_session_id uuid,
  claimed_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists paw_id_auth_sessions_user_site_idx
  on puppy_web.paw_id_auth_sessions (auth_user_id, site);
alter table puppy_web.paw_id_auth_sessions enable row level security;
revoke all on table puppy_web.paw_id_auth_sessions
  from public, anon, authenticated;
grant select, insert, update, delete
  on table puppy_web.paw_id_auth_sessions to service_role;

comment on table puppy_web.paw_id_auth_sessions is
  'Paw ID per-site sessions: which site (puppy/kitty) each Supabase Auth session belongs to. Unclassified auth sessions are legacy/Android and are never revoked by a web sign-in.';

-- 3. Presence/policy rows learn their site and auth session.
alter table puppy_web.pup_web_sessions
  add column if not exists site text,
  add column if not exists auth_session_id uuid;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'puppy_web.pup_web_sessions'::regclass
      and conname = 'pup_web_sessions_site_check'
  ) then
    alter table puppy_web.pup_web_sessions
      add constraint pup_web_sessions_site_check
      check (site is null or site in ('puppy', 'kitty'));
  end if;
end $$;
create index if not exists pup_web_sessions_account_site_idx
  on puppy_web.pup_web_sessions (account_uuid, site, last_seen_at desc);

-- Recreate the views with the new columns appended. Grants and the
-- security_invoker lockdown on public.pup_web_sessions (DB cleanup,
-- 2026-12-31) are preserved explicitly.
create or replace view public.pup_web_sessions
  with (security_invoker = true) as
  select id, browser_session_id, identity_key, account_uuid,
    auth_user_id, ip_address, user_agent, path, started_at,
    last_seen_at, ended_at, session_public, session_duration_days,
    session_expires_at, session_close_pending_at, site,
    auth_session_id
  from puppy_web.pup_web_sessions;
revoke all on table public.pup_web_sessions
  from public, anon, authenticated;
grant select, insert, update, delete, truncate, references, trigger
  on table public.pup_web_sessions to service_role;

create or replace view public.cat_web_sessions as
  select id, browser_session_id, identity_key, account_uuid,
    auth_user_id, ip_address, user_agent, path, started_at,
    last_seen_at, ended_at, session_public, session_duration_days,
    session_expires_at, session_close_pending_at, site,
    auth_session_id
  from puppy_web.pup_web_sessions;
revoke all on table public.cat_web_sessions
  from public, anon, authenticated;
grant select, insert, update, delete, truncate, references, trigger
  on table public.cat_web_sessions to service_role;

create or replace view kitty_web.cat_web_sessions as
  select id, browser_session_id, identity_key, account_uuid,
    auth_user_id, ip_address, user_agent, path, started_at,
    last_seen_at, ended_at, session_public, session_duration_days,
    session_expires_at, session_close_pending_at, site,
    auth_session_id
  from puppy_web.pup_web_sessions;
revoke all on table kitty_web.cat_web_sessions
  from public, anon, authenticated;
grant select, insert, update, delete
  on table kitty_web.cat_web_sessions to service_role;

-- 4. Claim an auth session for a site and end that site's older
--    sessions. Returns how many older same-site auth sessions were
--    revoked. Never touches the other site or unclassified sessions.
--    A claim for a session that no longer exists is a no-op (0).
create or replace function public.paw_id_claim_site_session(
  p_account_uuid uuid,
  p_auth_user_id uuid,
  p_auth_session_id uuid,
  p_site text,
  p_browser_session_id uuid
)
returns integer
language plpgsql
security definer
set search_path = auth, public, puppy_web
as $$
declare
  v_revoked integer := 0;
begin
  if p_site not in ('puppy', 'kitty') then
    raise exception 'PAW_ID_SITE_INVALID';
  end if;
  if p_auth_session_id is null or p_auth_user_id is null then
    return 0;
  end if;
  -- Serialize claims per account+site: simultaneous same-site sign-ins
  -- resolve deterministically, last claim wins.
  perform pg_advisory_xact_lock(
    hashtextextended(coalesce(p_account_uuid::text, p_auth_user_id::text)
      || ':' || p_site, 0));
  if not exists (
    select 1 from auth.sessions
    where id = p_auth_session_id and user_id = p_auth_user_id
  ) then
    return 0;
  end if;
  insert into puppy_web.paw_id_auth_sessions (
    auth_session_id, account_uuid, auth_user_id, site,
    browser_session_id, claimed_at, last_seen_at
  ) values (
    p_auth_session_id, p_account_uuid, p_auth_user_id, p_site,
    p_browser_session_id, now(), now()
  )
  on conflict (auth_session_id) do update
    set account_uuid = excluded.account_uuid,
        auth_user_id = excluded.auth_user_id,
        site = excluded.site,
        browser_session_id = coalesce(excluded.browser_session_id,
          puppy_web.paw_id_auth_sessions.browser_session_id),
        last_seen_at = now();
  with revoked as (
    delete from auth.sessions s
    using puppy_web.paw_id_auth_sessions c
    where c.auth_session_id = s.id
      and s.user_id = p_auth_user_id
      and c.site = p_site
      and s.id <> p_auth_session_id
    returning s.id
  )
  , cleaned as (
    delete from puppy_web.paw_id_auth_sessions
    where auth_session_id in (select id from revoked)
    returning auth_session_id
  )
  select count(*) into v_revoked from revoked;
  -- Stamp this browser's open presence/policy row with its site so the
  -- Sessions list and duration policy are per-site from here on.
  if p_account_uuid is not null and p_browser_session_id is not null then
    update puppy_web.pup_web_sessions
       set site = p_site, auth_session_id = p_auth_session_id
     where account_uuid = p_account_uuid
       and browser_session_id = p_browser_session_id
       and ended_at is null;
  end if;
  return v_revoked;
end;
$$;

revoke all on function public.paw_id_claim_site_session(
  uuid, uuid, uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.paw_id_claim_site_session(
  uuid, uuid, uuid, text, uuid) to service_role;

comment on function public.paw_id_claim_site_session(
  uuid, uuid, uuid, text, uuid) is
  'One session per site per Paw ID: classify an auth session to puppy/kitty and revoke that site''s older classified sessions only. Unclassified (legacy/Android) sessions are never revoked here.';

-- 5. Targeted revocation for the Sessions UI and policy expiry.
--    Exactly one mode per call:
--    * p_auth_session_id set: revoke only that session (must belong
--      to p_auth_user_id).
--    * p_site set: revoke that site''s classified sessions, keeping
--      p_keep_auth_session_id when given (null keep = whole site).
--    * neither: revoke every session except the keep one (null keep
--      = all). Callers use this only for explicit revoke-all.
create or replace function public.paw_id_revoke_auth_sessions(
  p_auth_user_id uuid,
  p_site text,
  p_keep_auth_session_id uuid,
  p_auth_session_id uuid
)
returns integer
language plpgsql
security definer
set search_path = auth, public, puppy_web
as $$
declare
  v_revoked integer := 0;
begin
  if p_auth_user_id is null then
    return 0;
  end if;
  if p_site is not null and p_site not in ('puppy', 'kitty') then
    raise exception 'PAW_ID_SITE_INVALID';
  end if;
  with revoked as (
    delete from auth.sessions s
    where s.user_id = p_auth_user_id
      and (p_keep_auth_session_id is null
        or s.id <> p_keep_auth_session_id)
      and (
        (p_auth_session_id is not null and s.id = p_auth_session_id)
        or (p_auth_session_id is null and p_site is not null and exists (
          select 1 from puppy_web.paw_id_auth_sessions c
          where c.auth_session_id = s.id and c.site = p_site))
        or (p_auth_session_id is null and p_site is null)
      )
    returning s.id
  )
  , cleaned as (
    delete from puppy_web.paw_id_auth_sessions
    where auth_session_id in (select id from revoked)
    returning auth_session_id
  )
  select count(*) into v_revoked from revoked;
  return v_revoked;
end;
$$;

revoke all on function public.paw_id_revoke_auth_sessions(
  uuid, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.paw_id_revoke_auth_sessions(
  uuid, text, uuid, uuid) to service_role;

comment on function public.paw_id_revoke_auth_sessions(
  uuid, text, uuid, uuid) is
  'Revoke Paw ID auth sessions by exact id, by site (keeping one), or all (keeping one). Site mode never touches the other site or unclassified sessions.';
