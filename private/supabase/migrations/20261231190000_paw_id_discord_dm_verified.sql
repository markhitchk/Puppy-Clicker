-- Persist Discord DM verification on the Paw ID account so the
-- Account/Security page can show "Verified via Discord DM" + date
-- across sessions and both sites. Written only by paw-id-auth
-- (service role) after the Paw ID bot confirms the DM tap; the
-- Discord user ID is stored alongside so a stale verification for a
-- previously linked Discord account is never shown for a new link.
-- public.pup_accounts / public.paw_ids are updatable views over
-- puppy_accounts.pup_accounts, so columns land on the base table
-- and the views are re-created with the new columns appended.
alter table puppy_accounts.pup_accounts
  add column if not exists discord_dm_verified_at timestamptz,
  add column if not exists discord_dm_verified_method text,
  add column if not exists discord_dm_verified_discord_user_id text;

comment on column puppy_accounts.pup_accounts.discord_dm_verified_at is
  'When the linked Discord account last proved control via Paw ID bot DM confirm.';
comment on column puppy_accounts.pup_accounts.discord_dm_verified_method is
  'Flow that recorded the DM verification: account, signin or signup.';
comment on column puppy_accounts.pup_accounts.discord_dm_verified_discord_user_id is
  'Discord user ID that confirmed; only shown while it matches discord_user_id.';

create or replace view public.pup_accounts as
 SELECT id, player_uuid, discord_user_id, username, display_name,
    avatar_hash, active_installation_uuid, stage, status, created_at,
    updated_at, allow_multiple_devices, realtime_topic, contact_email,
    terms_version, privacy_version, terms_accepted_at,
    privacy_accepted_at, origin_platform, profile_avatar_path,
    profile_avatar_url, parental_settings, parental_pin, is_protected,
    discord_dm_verified_at, discord_dm_verified_method,
    discord_dm_verified_discord_user_id
   FROM puppy_accounts.pup_accounts;

create or replace view public.paw_ids as
 SELECT id, player_uuid, discord_user_id, username, display_name,
    avatar_hash, active_installation_uuid, stage, status, created_at,
    updated_at, allow_multiple_devices, realtime_topic, contact_email,
    terms_version, privacy_version, terms_accepted_at,
    privacy_accepted_at, origin_platform, profile_avatar_path,
    profile_avatar_url, parental_settings, parental_pin, is_protected,
    discord_dm_verified_at, discord_dm_verified_method,
    discord_dm_verified_discord_user_id
   FROM puppy_accounts.pup_accounts;
