-- Paw ID custom passkeys on BOTH sites (Mark approved 2026-12-31):
-- Puppy Clicker moves from Supabase-native passkeys to the same
-- custom paw-id-passkey verifier Kitty Tap already uses.
--
-- What changes:
--   1. paw_id_passkeys.rp_id may now be 'puppy-clicker.vercel.app'
--      or 'kittytap.vercel.app' (was Kitty only).
--   2. paw_id_passkey_challenges gains rp_id, so a challenge issued
--      for one site can only be consumed from that site's origin.
--      Existing rows are Kitty challenges and are backfilled as such.
--   3. Default passkey name becomes the site-neutral
--      'Paw ID passkey' (the function always sets a per-site name
--      explicitly; this is only a fallback).
--
-- APPLY ORDER: run this SQL first, then redeploy the generalized
-- paw-id-passkey Edge Function, smoke-test both origins, then ship
-- the Puppy Clicker client (one Vercel deployment). Kitty Tap keeps
-- working at every step: the challenge rp_id column defaults to
-- 'kittytap.vercel.app', so the currently-live Kitty-only function
-- (which does not set rp_id) keeps issuing valid Kitty challenges
-- between this SQL and the function redeploy, and widening a check
-- constraint never rejects existing rows.
--
-- Old Supabase-native Puppy Clicker passkeys are NOT migrated:
-- Supabase never exposes their public keys, so they cannot be
-- copied into paw_id_passkeys. Players re-register on Puppy
-- Clicker; the client lists the old ones as legacy for removal.
--
-- Security unchanged: RLS enabled, no policies, all grants revoked
-- from anon/authenticated. Only the service role (Edge Function)
-- can read or write. Idempotent: safe to re-run.

-- 1. Widen the rp_id check on credentials. The original inline
--    check's auto-generated name is not assumed; drop any check
--    constraint mentioning rp_id, then add the named one.
do $$
declare c text;
begin
 for c in
  select conname from pg_constraint
  where conrelid='public.paw_id_passkeys'::regclass
    and contype='c'
    and pg_get_constraintdef(oid) like '%rp_id%'
 loop
  execute format('alter table public.paw_id_passkeys drop constraint %I',c);
 end loop;
end $$;
do $$
begin
 alter table public.paw_id_passkeys
  add constraint paw_id_passkeys_rp_id_check
  check(rp_id in ('puppy-clicker.vercel.app','kittytap.vercel.app'));
exception when duplicate_object then null;
end $$;
alter table public.paw_id_passkeys
 alter column name set default 'Paw ID passkey';
create index if not exists paw_id_passkeys_auth_user_rp_idx
 on public.paw_id_passkeys(auth_user_id,rp_id);

-- 2. Bind challenges to an RP. Default 'kittytap.vercel.app' is the
--    pre-redeploy compatibility shim described above (and fills
--    existing rows, which are all Kitty challenges); the
--    generalized function always sets rp_id explicitly.
alter table public.paw_id_passkey_challenges
 add column if not exists rp_id text
  not null default 'kittytap.vercel.app';
update public.paw_id_passkey_challenges
 set rp_id='kittytap.vercel.app' where rp_id is null;
alter table public.paw_id_passkey_challenges
 alter column rp_id set default 'kittytap.vercel.app';
alter table public.paw_id_passkey_challenges
 alter column rp_id set not null;
do $$
begin
 alter table public.paw_id_passkey_challenges
  add constraint paw_id_passkey_challenges_rp_id_check
  check(rp_id in ('puppy-clicker.vercel.app','kittytap.vercel.app'));
exception when duplicate_object then null;
end $$;

-- 3. Re-assert service-role-only access (no-op if already set).
alter table public.paw_id_passkeys enable row level security;
revoke all on public.paw_id_passkeys from public,anon,authenticated;
grant all on public.paw_id_passkeys to service_role;
alter table public.paw_id_passkey_challenges enable row level security;
revoke all on public.paw_id_passkey_challenges from public,anon,authenticated;
grant all on public.paw_id_passkey_challenges to service_role;

comment on table public.paw_id_passkeys is
 'Paw ID WebAuthn credentials, per site (rp_id puppy-clicker.vercel.app or kittytap.vercel.app). Service-role only via paw-id-passkey Edge Function.';
comment on table public.paw_id_passkey_challenges is
 'Single-use 5-minute WebAuthn challenges for paw-id-passkey, bound to rp_id. Service-role only; expired rows are deleted opportunistically by the function.';
comment on column public.paw_id_passkey_challenges.rp_id is
 'RP the challenge was issued for; consumption must match. Default kittytap.vercel.app kept so the pre-20261231050000 Kitty-only function kept working during rollout; the generalized function sets it explicitly.';
