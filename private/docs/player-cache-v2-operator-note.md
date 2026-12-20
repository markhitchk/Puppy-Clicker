# Player Cache v2 — operator note

Ready-only build. Nothing here is live until Mark approves shipping.

## Ship sequence

1. Apply migration `20261220150000_pup_player_preferences.sql`
   (creates `public.pup_player_preferences`, RLS on, service_role only).
   Verify: table exists, RLS enabled, no anon/authenticated grants.
2. Deploy `pup-web-auth` Edge Function (adds `preferences-read` /
   `preferences-update`; allowlist sanitizer in
   `_shared/player-preferences.ts`). Until the migration lands the
   actions fail closed with `PUP_PREFERENCES_UNAVAILABLE` and clients
   keep working from the on-device cache.
3. Push web to main (one batched Vercel deploy). API stays 4 functions.
4. Verify signed-out: homepage, /demo, /settings storage card.
   Verify with a Muse test account only with Mark's explicit OK:
   change theme on one browser, sign in on another, theme follows;
   queued-action count and dead-letter retry in Browser Settings.

## Rollback

- Web rollback to the v1 build loses nothing: guest save keeps its v1
  key as a rollback mirror, the outbox database is upgraded in place
  (v1 code ignores the new status fields and still drains pending
  entries), and preferences simply reset to device defaults until v2
  returns (account-synced copies remain server-side).
- The preferences table can stay in place during a rollback; nothing
  else reads it. Drop it only with Mark's explicit approval.

## Rules preserved

- Public-computer mode syncs nothing persistent and leaves no
  preference trace.
- Consent-off customization is never persisted or synced.
- Parental settings never sync through preferences; PIN path unchanged.
- Clear-website-data allowlist unchanged; guest progress, queued
  actions and auth are never category-clearable.
