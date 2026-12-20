-- Player Cache v2 account-synced preferences (READY ONLY — apply at ship).
-- One row per Pup Account holding allowlist-sanitized preference JSON
-- (theme/accent, sound, notification prefs, language, girl-version map,
-- PupDex favorites). Device-specific and parental-controlled settings are
-- never stored here; parental settings keep their PIN-gated path.
-- Access is service_role only, reached through pup-web-auth
-- preferences-read / preferences-update after session + PupEye checks.
-- Last-write-wins by updated_at is enforced in the Edge Function.

create table if not exists public.pup_player_preferences(
 account_uuid uuid primary key
  references puppy_accounts.pup_accounts(id) on delete cascade,
 preferences jsonb not null default '{}'::jsonb
  check (jsonb_typeof(preferences)='object'
   and octet_length(preferences::text)<=65536),
 updated_at timestamptz not null default now()
);
alter table public.pup_player_preferences enable row level security;
-- No anon/authenticated policies: RLS denies all direct client access.
revoke all on public.pup_player_preferences from anon, authenticated;
grant all on public.pup_player_preferences to service_role;
notify pgrst,'reload schema';
comment on table public.pup_player_preferences is
 'Player Cache v2 account-synced preferences; service_role only via pup-web-auth.';
