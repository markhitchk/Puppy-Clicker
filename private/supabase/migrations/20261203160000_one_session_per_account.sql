-- One sign-in session per Pup Account (2026-12-03, at the owner's direction).
--
-- Every Pup Account maps to exactly one Supabase Auth user, and auth.sessions
-- rows are website sign-ins only (Android uses separate PupEye sessions), so
-- a new auth session ends every older one for that user. This is enforced in
-- the database so it covers every login path — password login, Discord
-- magic-link exchange, registration auto-sign-in and token verification —
-- not just the paths that remember to revoke in code.
--
-- The function never blocks a sign-in: any failure while clearing older
-- sessions is swallowed and the new session is kept.
create or replace function public.pup_enforce_one_session_per_user()
returns trigger
language plpgsql
security definer
set search_path = auth, public
as $$
begin
  delete from auth.sessions
   where user_id = new.user_id
     and id <> new.id;
  return new;
exception when others then
  return new;
end;
$$;

revoke all on function public.pup_enforce_one_session_per_user() from public, anon, authenticated;

comment on function public.pup_enforce_one_session_per_user() is
  'One session per account: a new Supabase Auth session deletes that user''s older sessions. Never raises; a cleanup failure must not break sign-in.';

drop trigger if exists pup_one_session_per_user on auth.sessions;
create trigger pup_one_session_per_user
  after insert on auth.sessions
  for each row execute function public.pup_enforce_one_session_per_user();
