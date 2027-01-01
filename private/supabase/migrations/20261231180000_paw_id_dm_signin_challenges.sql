-- Paw ID Discord DM verification challenges (sign-in + create account).
--
-- Backs the unauthenticated paw-id-auth actions
-- discord-dm-signin-start/status and discord-dm-signup-start/status:
-- the browser asks for a DM, the Paw ID bot DMs the linked Discord
-- account a "Yes, this is me" confirm card, and the browser polls
-- status bound to a one-time browser token (only its SHA-256 hash is
-- stored here). Confirming in Discord + presenting the browser token
-- mints the session (sign-in) or a short-lived signup token the
-- register action can redeem to link Discord at account creation.
--
-- Anti-enumeration: start always answers the same generic shape.
-- Usernames with no account / no Discord link (and Discord IDs that
-- are already linked, for signup) get a DECOY row: account_uuid,
-- discord_user_id and bot_verification_id are null, nobody is DM'd,
-- and the row simply expires. Real and decoy rows are
-- indistinguishable to the browser (verificationId is this row's
-- UUID either way; the bot's own verification id never leaves the
-- server).
--
-- A dedicated table rather than paw_id_passkey_challenges: that
-- schema has no browser-token hash, Discord ID, bot verification id,
-- subject hash (per-username rate limiting) or signup-token columns,
-- and widening it would blur the WebAuthn challenge invariants.
--
-- Rate limiting counts rows in this table (decoys included) by
-- ip_hash / subject_hash over a 10-minute window, enforced in the
-- Edge Function. IPs and subjects are stored only as namespaced
-- SHA-256 hashes.
--
-- Security: RLS enabled with no policies, all grants revoked from
-- public/anon/authenticated; only the service role (Edge Function)
-- can read or write. Idempotent: safe to re-run.
--
-- APPLY ORDER: run this SQL first, then deploy paw-id-auth. The new
-- actions fail closed (generic unavailable) if the table is missing;
-- every pre-existing action is unaffected either way.

create table if not exists public.paw_id_dm_signin_challenges (
  id uuid primary key default gen_random_uuid(),
  purpose text not null check (purpose in ('signin','signup')),
  -- Null on decoy rows (and on signup rows, which precede the account).
  -- No FK: public.pup_accounts is a view over puppy_accounts, and the
  -- paw_id_passkey tables likewise keep account_uuid unconstrained;
  -- the function re-validates the account at redemption time.
  account_uuid uuid,
  discord_user_id text check (
    discord_user_id is null or discord_user_id ~ '^[0-9]{15,22}$'),
  -- The bot's verification id; null for decoys and when the DM could
  -- not be sent (status then stays pending until expiry, same as a
  -- decoy, so DM failure is not an enumeration oracle either).
  bot_verification_id bigint,
  browser_token_hash text not null check (browser_token_hash ~ '^[0-9a-f]{64}$'),
  ip_hash text not null,
  subject_hash text not null,
  origin text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  -- Set atomically when a confirmed challenge is redeemed; a second
  -- redemption can never match (single-use).
  used_at timestamptz,
  -- Signup only: hash of the one-time token register redeems to link
  -- Discord. Minted when the DM confirm is observed, 10-minute life.
  signup_token_hash text check (
    signup_token_hash is null or signup_token_hash ~ '^[0-9a-f]{64}$'),
  signup_token_expires_at timestamptz,
  signup_token_used_at timestamptz
);

create index if not exists paw_id_dm_signin_challenges_ip_idx
  on public.paw_id_dm_signin_challenges (ip_hash, created_at desc);
create index if not exists paw_id_dm_signin_challenges_subject_idx
  on public.paw_id_dm_signin_challenges (purpose, subject_hash, created_at desc);
create index if not exists paw_id_dm_signin_challenges_signup_token_idx
  on public.paw_id_dm_signin_challenges (signup_token_hash)
  where signup_token_hash is not null;
create index if not exists paw_id_dm_signin_challenges_expires_idx
  on public.paw_id_dm_signin_challenges (expires_at);

alter table public.paw_id_dm_signin_challenges enable row level security;
revoke all on public.paw_id_dm_signin_challenges from public, anon, authenticated;
grant all on public.paw_id_dm_signin_challenges to service_role;

comment on table public.paw_id_dm_signin_challenges is
 'Single-use 10-minute Discord DM verification challenges for paw-id-auth sign-in/signup, bound to a hashed browser token. Decoy rows (null account/discord/bot id) keep start responses anti-enumeration generic. Service-role only; old rows are deleted opportunistically by the function.';
