-- User-chosen web session duration: 1 / 7 / 30 / 365 days, or public
-- (library/shared computer, 4-hour server cap + close-beacon revoke).
-- Policy lives on the pup_web_sessions presence row; pup-web-auth
-- enforces session_expires_at on every signed-in action. Existing rows
-- keep NULL expiry = previous behavior until next sign-in or a change
-- in Account > Sessions. Nobody is mass-expired by this migration.
alter table puppy_web.pup_web_sessions
  add column if not exists session_public boolean not null default false,
  add column if not exists session_duration_days integer,
  add column if not exists session_expires_at timestamptz,
  add column if not exists session_close_pending_at timestamptz;

alter table puppy_web.pup_web_sessions
  drop constraint if exists pup_web_sessions_duration_days_check;
alter table puppy_web.pup_web_sessions
  add constraint pup_web_sessions_duration_days_check
  check (session_duration_days is null or session_duration_days in (1,7,30,365));

-- public.pup_web_sessions is a view over the base table; recreate it
-- with the new columns (create or replace preserves existing grants).
create or replace view public.pup_web_sessions as
 select id,
    browser_session_id,
    identity_key,
    account_uuid,
    auth_user_id,
    ip_address,
    user_agent,
    path,
    started_at,
    last_seen_at,
    ended_at,
    session_public,
    session_duration_days,
    session_expires_at,
    session_close_pending_at
   from puppy_web.pup_web_sessions;
