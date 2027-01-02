// Shared Puppy Clicker error catalog for the whole site (auth, gameplay,
// cloud save, exchange, recovery, PupEye). GENERATED from one definition
// with supabase/functions/_shared/auth-errors.ts - the contract test in
// tests/auth-error-catalog.test.js keeps both copies and every error code
// thrown by any Edge Function in sync. Do not edit one copy alone.
// user: shown to the player. support: support-agent guidance. plain: short
// headline for logs. category: user | account | server. help: self-help link.
export const AUTH_ERRORS={
 "ACCOUNT_BANNED": {
  "category": "account",
  "plain": "Account banned",
  "support": "The account has an active ban. Check the ban record in the admin portal.",
  "user": "This account is banned from Puppy Clicker."
 },
 "ACCOUNT_INELIGIBLE": {
  "category": "account",
  "plain": "Not leaderboard eligible",
  "support": "The account is excluded from leaderboard ranking (standing or integrity).",
  "user": "This account is not eligible for the leaderboard."
 },
 "ACCOUNT_NOT_ACTIVE": {
  "category": "account",
  "plain": "Account not active",
  "support": "The Paw ID or player record is not in active status (blocked, under review, or otherwise inactive). Check pup_accounts status.",
  "user": "This account is not active."
 },
 "ACTION_INVALID": {
  "category": "user",
  "support": "Unknown or malformed action sent by the client.",
  "user": "That action is not valid. Refresh and try again."
 },
 "ADMIN_BACKEND_NOT_CONFIGURED": {
  "category": "server",
  "plain": "Admin server not configured",
  "support": "Vercel is missing the admin backend configuration (service credentials). Check the deployment env.",
  "user": "The administration server is not configured."
 },
 "ADMIN_DATA_UNAVAILABLE": {
  "category": "server",
  "plain": "Admin data unavailable",
  "support": "An admin data read failed. Check Supabase status and the admin API logs.",
  "user": "The administration service could not load its data."
 },
 "ADMIN_UNAVAILABLE": {
  "category": "server",
  "plain": "Admin unavailable",
  "support": "An admin backend call failed. Check the API logs.",
  "user": "The admin service is temporarily unavailable."
 },
 "ADVENT_DAY_INVALID": {
  "category": "user",
  "support": "Advent calendar day out of range or locked.",
  "user": "That Advent day is not available."
 },
 "ADVENT_DISABLED": {
  "category": "account",
  "support": "Advent feature is disabled server-side.",
  "user": "The Advent calendar is not open right now."
 },
 "ADVENT_NOTIFICATION_REQUIRED": {
  "category": "account",
  "support": "Advent reward requires a notification subscription.",
  "user": "Turn on notifications to open this Advent reward."
 },
 "APPEAL_STATE_INVALID": {
  "category": "user",
  "plain": "Invalid appeal state",
  "support": "recordAppeal received an appealState outside the allowed set.",
  "user": "That appeal state is not valid. Use submitted, approved, or denied."
 },
 "AVATAR_NOT_FOUND": {
  "category": "user",
  "plain": "Avatar not found",
  "support": "The requested avatar path does not exist in storage.",
  "user": "That avatar could not be found."
 },
 "AVATAR_PATH_INVALID": {
  "category": "user",
  "plain": "Invalid avatar location",
  "support": "The avatar path failed validation (outside the allowed storage area).",
  "user": "That avatar location is not allowed."
 },
 "AVATAR_TOO_LARGE": {
  "category": "user",
  "plain": "Avatar too large",
  "support": "The uploaded avatar exceeds the size limit.",
  "user": "That image is too large."
 },
 "AVATAR_URL_INVALID": {
  "category": "user",
  "plain": "Invalid avatar link",
  "support": "The external avatar URL failed the allowlist/format checks.",
  "user": "That avatar link is not allowed."
 },
 "BAD_SLOT_WEIGHTS": {
  "category": "server",
  "support": "Server configuration error in slot weights. Needs a developer fix, not support.",
  "user": "That game is temporarily unavailable."
 },
 "BAN_ACTION_INVALID": {
  "category": "user",
  "plain": "Invalid ban action",
  "support": "Unknown action sent to pupeye-support-ban (staff tooling bug or tampering).",
  "user": "That PupEye ban action is not valid."
 },
 "BAN_EXPIRY_INVALID": {
  "category": "user",
  "plain": "Invalid ban expiry",
  "support": "Ban issue/update rejected by the expiry policy check in pupeye-support-ban.",
  "user": "That ban expiry is not valid. Temporary bans need a future expiry; permanent bans cannot have one."
 },
 "BAN_FIELD_REQUIRED": {
  "category": "user",
  "plain": "Ban field missing",
  "support": "Issue-ban validation found a required field absent.",
  "user": "A required ban field is missing."
 },
 "BAN_LOOKUP_INVALID": {
  "category": "user",
  "plain": "Invalid ban lookup",
  "support": "The ban lookup request carried no usable identifier.",
  "user": "Provide a Ban ID, Player ID, Friend Code, Discord ID, or Support Code to look up a ban."
 },
 "BAN_NOT_FOUND": {
  "category": "user",
  "plain": "Ban not found",
  "support": "No ban record matches the supplied ID. It may already have been removed.",
  "user": "That ban could not be found."
 },
 "BAN_TARGET_INVALID": {
  "category": "user",
  "plain": "Invalid ban target",
  "support": "A ban target failed validation (unknown type or malformed identity field) in pupeye-support-ban policy.",
  "user": "One of the ban targets is not valid."
 },
 "BAN_TARGET_LIMIT": {
  "category": "user",
  "plain": "Too many ban targets",
  "support": "Issue-ban validation ran with more than 20 targets.",
  "user": "A global ban may contain at most 20 targets."
 },
 "BAN_TARGET_REQUIRED": {
  "category": "user",
  "plain": "Ban target required",
  "support": "Issue-ban validation ran with an empty target list.",
  "user": "A global ban requires at least one target."
 },
 "BETA_ACTION_NOT_PORTED": {
  "category": "account",
  "support": "Action not ported to this client yet.",
  "user": "That feature is not available here yet."
 },
 "BETA_GAMEPLAY_NOT_PORTED": {
  "category": "account",
  "support": "Gameplay action not ported to this client yet.",
  "user": "That feature is not available here yet."
 },
 "BETA_GAMEPLAY_REJECTED": {
  "category": "account",
  "support": "Gameplay action rejected by the beta rules.",
  "user": "That action was not accepted. Existing cloud progress remains intact."
 },
 "BLACKJACK_UNKNOWN_ACTION": {
  "category": "user",
  "support": "Unknown blackjack action sent by the client.",
  "user": "That blackjack action is not valid."
 },
 "CANNOT_SANCTION_STAFF": {
  "category": "user",
  "plain": "Cannot restrict staff",
  "support": "Staff-on-staff and self sanctions are blocked. A Developer must handle staff sanctions.",
  "user": "You cannot restrict this staff account or your own account."
 },
 "CANNOT_UNBAN_STAFF": {
  "category": "user",
  "plain": "Developer required to unban staff",
  "support": "Ask a Developer to lift this staff restriction.",
  "user": "Only a Developer can lift restrictions on staff."
 },
 "CARE_ACTION_UNAVAILABLE": {
  "category": "account",
  "support": "Puppy care action unavailable (cooldown or state).",
  "user": "That care action is not available right now."
 },
 "CATEYE_COOLDOWN": {
  "category": "account",
  "support": "PupEye fair-play cooldown is active for this account.",
  "user": "Fair-play check is cooling down. Wait a bit and try again."
 },
 "CATEYE_FAIRPLAY_HOLD": {
  "category": "account",
  "support": "Account has an active PupEye fair-play hold. Check enforcement status.",
  "user": "Your account is on a fair-play hold. Open PupEye status for details."
 },
 "CATEYE_FAIRPLAY_UNAVAILABLE": {
  "category": "server",
  "support": "PupEye fair-play service is unavailable on the server side. Check PupEye/paw-id-auth logs.",
  "user": "Fair-play verification is temporarily unavailable. Try again shortly."
 },
 "CATEYE_SIGNAL_INVALID": {
  "category": "account",
  "support": "Invalid PupEye fair-play signal received (app bug, tampering, or version mismatch).",
  "user": "Fair-play verification failed. Restart the app and try again."
 },
 "CATEYE_WEB_ENFORCEMENT_UNAVAILABLE": {
  "category": "server",
  "support": "The web PupEye gate RPC failed, so the action was refused to be safe. Check cateye_web_gate and the logs.",
  "user": "Security check is temporarily unavailable. Try again shortly."
 },
 "CATEYE_WEB_RATE_LIMIT": {
  "category": "account",
  "plain": "Too many attempts in a short time",
  "support": "Web PupEye rate limit hit for this account/action.",
  "user": "Too many actions right now. Slow down and try again in a bit."
 },
 "CAT_ACTION_INVALID": {
  "category": "user",
  "support": "The request was malformed. Likely an app bug or tampering, not a user mistake.",
  "user": "That action was not valid. Refresh the page and try again."
 },
 "CAT_CASINO_ANDROID_ROUND_PENDING": {
  "category": "account",
  "support": "A previous Android casino round is still pending settlement.",
  "user": "A casino round is still finishing. Wait a moment and try again."
 },
 "CAT_CATALOG_UNAVAILABLE": {
  "category": "server",
  "support": "The game catalog could not be loaded from the server.",
  "user": "Game data could not be loaded. Try again shortly."
 },
 "CAT_CLOUD_SEED_UNAVAILABLE": {
  "category": "server",
  "support": "First-visit Kitty Tap cloud save seeding failed on the server. Check paw-id-auth logs and the paw_id_saves table.",
  "user": "Your Kitty Tap cloud save could not be set up. Please try again in a moment."
 },
 "CAT_CLOUD_UNAVAILABLE": {
  "category": "server",
  "support": "Generic cloud fallback error on the client. Check which call failed in the logs.",
  "user": "Kitty Tap cloud is temporarily unavailable. Try again shortly."
 },
 "CAT_CLOUD_WRITE_UNAVAILABLE": {
  "category": "server",
  "support": "Cloud save write failed on the server. Check the paw-id-auth logs.",
  "user": "Cloud progress could not be saved right now. Try again shortly."
 },
 "CAT_DISPLAY_NAME_INVALID": {
  "category": "user",
  "plain": "The display name did not pass validation",
  "support": "The display name did not pass validation.",
  "user": "Display name must be 1–30 characters: letters, numbers, spaces, . _ ’ or -."
 },
 "CAT_ENFORCEMENT_UNAVAILABLE": {
  "category": "server",
  "support": "The ban/enforcement check could not run, so the login was refused to be safe. Check the enforcement side and paw-id-auth logs.",
  "user": "Sign-in could not be verified. Try again shortly."
 },
 "CAT_GAMEPLAY_ACTION_INVALID": {
  "category": "user",
  "support": "Invalid gameplay action sent by the client (app bug or tampering).",
  "user": "That gameplay action is not valid."
 },
 "CAT_GAMEPLAY_REJECTED": {
  "category": "account",
  "support": "Gameplay action rejected by server rules (fair play or state).",
  "user": "That gameplay action was not accepted. Refresh and try again."
 },
 "CAT_NEEDS_REST": {
  "category": "account",
  "support": "Gameplay energy rule: the kitty must rest.",
  "user": "This kitty needs rest before playing again."
 },
 "CAT_NOTIFICATIONS_UNAVAILABLE": {
  "category": "server",
  "support": "Notifications service failed on the server. Check the paw-id-auth logs.",
  "user": "Notifications are temporarily unavailable."
 },
 "CAT_NOTIFICATION_ACTION_INVALID": {
  "category": "user",
  "support": "Malformed notification request (app bug or tampering).",
  "user": "That notification action is not valid."
 },
 "CAT_NOTIFICATION_ID_INVALID": {
  "category": "user",
  "support": "Malformed notification request (app bug or tampering).",
  "user": "That notification is not valid."
 },
 "CAT_OPERATION_ID_INVALID": {
  "category": "user",
  "support": "Gameplay operation id failed validation (app bug or tampering).",
  "user": "That action could not be recorded. Restart the app and try again."
 },
 "CAT_OPERATION_ID_REUSED": {
  "category": "account",
  "support": "Duplicate gameplay operation id; the action was already applied.",
  "user": "That action was already recorded. Refresh to see your latest progress."
 },
 "CAT_OPERATION_LEDGER_UNAVAILABLE": {
  "category": "server",
  "support": "The gameplay ledger is unavailable on the server. Check the paw-id-auth logs.",
  "user": "Progress could not be saved right now. Try again shortly."
 },
 "CAT_OWNER_DEVICE_UNAVAILABLE": {
  "category": "account",
  "support": "The registered Android owner installation is unavailable. Direct them to the Android app or recovery.",
  "user": "Your Android PupEye owner installation is unavailable. Open the registered Android app or use account recovery."
 },
 "CAT_PREFERENCES_INVALID": {
  "category": "user",
  "support": "Synced preference payload failed the allowlist validation. Likely an app bug or tampering.",
  "user": "Those preferences could not be synced. Your settings on this device were not changed."
 },
 "CAT_PREFERENCES_UNAVAILABLE": {
  "category": "server",
  "support": "Account preference sync storage is unavailable. Check the player_preferences migration and paw-id-auth logs.",
  "user": "Preference sync is temporarily unavailable. Your settings on this device still work."
 },
 "CAT_RECOVERY_EMAIL_SYNC_UNAVAILABLE": {
  "category": "server",
  "support": "The recovery email could not be saved on the server. Check the paw-id-auth logs.",
  "user": "Account recovery is temporarily unavailable. Try again shortly."
 },
 "CAT_REFERRALS_UNAVAILABLE": {
  "category": "server",
  "support": "Referrals service failed on the server. Check the paw-id-auth logs.",
  "user": "Referrals are temporarily unavailable."
 },
 "CAT_REWARD_UNAVAILABLE": {
  "category": "server",
  "support": "Reward claim failed on the server or the reward is not active.",
  "user": "That reward is not available right now."
 },
 "CAT_TAP_RATE_LIMIT": {
  "category": "account",
  "plain": "Too many attempts in a short time",
  "support": "Too many attempts in a short time. Ask them to wait a bit and retry.",
  "user": "Too many attempts right now. Wait a bit and try again."
 },
 "CAT_WEB_AUTH_UNAVAILABLE": {
  "category": "server",
  "support": "The auth function itself failed (this is the catch-all code, so the real exception is only in the server logs). Open Supabase, Edge Functions, paw-id-auth, Logs, and look at this exact time.",
  "user": "Paw ID sign-in is temporarily unavailable. Try again shortly."
 },
 "CAT_WEB_SAVE_UNAVAILABLE": {
  "category": "server",
  "support": "Web cloud save is unavailable on the server. Check the paw-id-auth logs.",
  "user": "Cloud progress could not be saved right now. Try again shortly."
 },
 "CHANNEL_UNAVAILABLE": {
  "category": "user",
  "plain": "Channel unavailable",
  "support": "The requested channel is closed or missing.",
  "user": "That channel is unavailable."
 },
 "CHAT_ACCOUNT_INACTIVE": {
  "category": "account",
  "plain": "Chat account not active",
  "support": "Chat requires an active account standing.",
  "user": "Your account is not active, so you cannot use chat."
 },
 "CHAT_BACKEND_UNAVAILABLE": {
  "category": "server",
  "plain": "Chat backend unavailable",
  "support": "The chat backend failed. Check Supabase status and the chat API logs.",
  "user": "Chat is temporarily unavailable."
 },
 "CHAT_BLOCK_UNAVAILABLE": {
  "category": "server",
  "plain": "Block unavailable",
  "support": "The chat block store failed. Check the chat API logs.",
  "user": "Blocking is temporarily unavailable."
 },
 "CHAT_CHANNEL_UNAVAILABLE": {
  "category": "user",
  "plain": "Channel unavailable",
  "support": "The channel is closed, missing, or not launched for this account.",
  "user": "That chat channel is unavailable."
 },
 "CHAT_DATA_UNAVAILABLE": {
  "category": "server",
  "plain": "Chat unavailable",
  "support": "A chat data read/write failed. Check Supabase status and the chat API logs.",
  "user": "Chat is temporarily unavailable."
 },
 "CHAT_EMPTY_MESSAGE": {
  "category": "user",
  "plain": "Empty message",
  "support": "Empty chat messages are rejected.",
  "user": "Write a message first."
 },
 "CHAT_IDEMPOTENCY_MISMATCH": {
  "category": "user",
  "plain": "Duplicate send mismatch",
  "support": "The idempotency key was reused with a different payload.",
  "user": "That message was already sent with different content."
 },
 "CHAT_INVALID_CHARACTERS": {
  "category": "user",
  "plain": "Invalid characters",
  "support": "The message failed the chat character screen.",
  "user": "Your message contains characters that are not allowed."
 },
 "CHAT_INVALID_INPUT": {
  "category": "user",
  "plain": "Invalid chat input",
  "support": "The chat payload failed validation or screening.",
  "user": "That chat message is not valid."
 },
 "CHAT_INVALID_MODERATION": {
  "category": "user",
  "plain": "Invalid moderation",
  "support": "The chat moderation payload failed validation.",
  "user": "That moderation action is not valid."
 },
 "CHAT_INVALID_REPORT": {
  "category": "user",
  "plain": "Invalid report",
  "support": "The chat report payload failed validation.",
  "user": "That report is not valid."
 },
 "CHAT_JOIN_REQUIRED": {
  "category": "user",
  "plain": "Join required",
  "support": "The account has not joined this chat channel.",
  "user": "Join the channel before posting."
 },
 "CHAT_MESSAGE_NOT_FOUND": {
  "category": "user",
  "plain": "Message not found",
  "support": "The referenced chat message is missing or deleted.",
  "user": "That message could not be found."
 },
 "CHAT_MESSAGE_TOO_LONG": {
  "category": "user",
  "plain": "Message too long",
  "support": "Shorten the chat message to the allowed length.",
  "user": "That message is too long."
 },
 "CHAT_MUTED": {
  "category": "account",
  "plain": "Muted in chat",
  "support": "A chat mute is active on this account. Check the mute record for expiry.",
  "user": "You are muted in chat right now."
 },
 "CHAT_MUTE_UNAVAILABLE": {
  "category": "server",
  "plain": "Mute unavailable",
  "support": "The chat mute store failed. Check the chat API logs.",
  "user": "Mute controls are temporarily unavailable."
 },
 "CHAT_NOT_LAUNCHED": {
  "category": "user",
  "plain": "Chat not launched",
  "support": "The chat feature is gated off for now.",
  "user": "Chat has not launched yet."
 },
 "CHAT_RATE_LIMIT": {
  "category": "user",
  "plain": "Chat rate limit",
  "support": "Chat send rate limit tripped for this account.",
  "user": "You are sending messages too fast. Slow down."
 },
 "CHAT_REPORT_RATE_LIMIT": {
  "category": "user",
  "plain": "Report rate limit",
  "support": "Chat report rate limit tripped.",
  "user": "You have reported a lot recently. Try again later."
 },
 "CHAT_REPORT_UNAVAILABLE": {
  "category": "server",
  "plain": "Report unavailable",
  "support": "The chat report store failed. Check the chat API logs.",
  "user": "Reporting is temporarily unavailable."
 },
 "CHAT_REVIEW_UNAVAILABLE": {
  "category": "server",
  "plain": "Chat review unavailable",
  "support": "The chat review queue failed to load. Check the chat API logs.",
  "user": "Chat review is temporarily unavailable."
 },
 "CHAT_RULES_OR_MEMBERSHIP_REQUIRED": {
  "category": "user",
  "plain": "Chat rules or membership required",
  "support": "The account must accept chat rules / hold membership to post.",
  "user": "Accept the chat rules and join before posting."
 },
 "CHAT_RULES_REQUIRED": {
  "category": "user",
  "plain": "Chat rules required",
  "support": "The account has not accepted the current chat rules.",
  "user": "Accept the chat rules before posting."
 },
 "CHAT_STAFF_REQUIRED": {
  "category": "account",
  "plain": "Chat staff required",
  "support": "The account lacks a staff role for chat moderation.",
  "user": "That chat action is for staff only."
 },
 "CHAT_STATE_CONFLICT": {
  "category": "user",
  "plain": "Chat conflict",
  "support": "Concurrent chat state modification.",
  "user": "Chat changed while you were doing that. Refresh and try again."
 },
 "CHAT_SUBMISSION_UNAVAILABLE": {
  "category": "server",
  "plain": "Submission unavailable",
  "support": "The chat submit path failed. Check the chat API logs.",
  "user": "Message submission is temporarily unavailable."
 },
 "CHAT_TOO_MANY_MENTIONS": {
  "category": "user",
  "plain": "Too many mentions",
  "support": "Reduce the number of @mentions.",
  "user": "Too many mentions in one message."
 },
 "CHAT_UNAVAILABLE": {
  "category": "server",
  "plain": "Chat unavailable",
  "support": "The chat service failed. Check Supabase status and the chat API logs.",
  "user": "Chat is temporarily unavailable."
 },
 "CHAT_UNKNOWN_MENTION": {
  "category": "user",
  "plain": "Unknown mention",
  "support": "A mentioned username did not resolve.",
  "user": "One of those mentions is not a known player."
 },
 "CHRISTMAS_GIFT_ALREADY_OWNED": {
  "category": "account",
  "support": "The player already owns the chosen Christmas gift puppy. Ask them to choose the other one.",
  "user": "You already have that puppy. Choose the other one."
 },
 "CHRISTMAS_GIFT_CLOSED": {
  "category": "account",
  "support": "Christmas gift choice attempted outside Dec 25-31 UTC. The queued gift itself does not expire.",
  "user": "The Christmas gift choice opens on Christmas Day and closes after December 31."
 },
 "CHRISTMAS_GIFT_DISABLED": {
  "category": "account",
  "support": "Christmas gift blocked because the Christmas 2026 event switch is off server-side.",
  "user": "The Christmas gift is not open right now."
 },
 "CHRISTMAS_GIFT_INELIGIBLE": {
  "category": "account",
  "support": "Account created on/after Christmas Day, the test account, inactive, or the gift puppy is unavailable in the catalog.",
  "user": "This account is not eligible for the Christmas gift."
 },
 "CHRISTMAS_GIFT_INVALID": {
  "category": "account",
  "support": "Christmas gift choice was not Elf or Reindeer (app bug or tampering).",
  "user": "Choose Elf or Reindeer for your Christmas gift."
 },
 "CHRISTMAS_GIFT_NOTIFICATION_REQUIRED": {
  "category": "account",
  "support": "Christmas gift must go through the server reward inbox, not the local economy path.",
  "user": "Claim your Christmas gift from game notifications."
 },
 "CLOUD_REVISION_REQUIRED": {
  "category": "account",
  "support": "Save attempted without the current revision. Ask them to reload.",
  "user": "Your cloud progress needs to reload before saving. Reload and try again."
 },
 "CLOUD_SAVE_CONFLICT": {
  "category": "account",
  "support": "Cloud save revision conflict: the save was updated elsewhere. The user must reload; do not merge saves manually.",
  "user": "Your cloud progress changed on another device. Reload before playing so nothing is overwritten."
 },
 "CLOUD_SAVE_OWNER_MISMATCH": {
  "category": "account",
  "support": "Save ownership does not match the signed-in account. Possible account mix-up; verify identity before helping.",
  "user": "That cloud save belongs to a different account. Sign in with the original account."
 },
 "CLOUD_SAVE_REQUIRED": {
  "category": "account",
  "support": "Action needs an existing cloud save and none was found.",
  "user": "No cloud save exists yet. Start playing signed in so one is created."
 },
 "CLOUD_SAVE_UNSUPPORTED": {
  "category": "account",
  "support": "Unsupported save format/version sent by the client.",
  "user": "That save format is not supported. Update the app and try again."
 },
 "CREATOR_DAILY_LIMIT": {
  "category": "user",
  "plain": "Daily creator limit reached",
  "support": "The creator action hit its daily cap for this account.",
  "user": "You have reached today's creator limit."
 },
 "CREATOR_DELIVERY_NOT_RETRYABLE": {
  "category": "user",
  "plain": "Delivery cannot be retried",
  "support": "The creator delivery is in a state that does not allow a retry.",
  "user": "This delivery cannot be retried."
 },
 "CREATOR_DISCORD_NOT_CONFIGURED": {
  "category": "server",
  "plain": "Creator Discord not configured",
  "support": "The creator Discord webhook/integration is missing on the server. Check the deployment env.",
  "user": "Creator Discord delivery is not configured."
 },
 "CREATOR_PACKAGE_MISMATCH": {
  "category": "user",
  "plain": "Package mismatch",
  "support": "The package contents differ from what the submission recorded.",
  "user": "This package does not match the submission."
 },
 "CREATOR_PUBLICATION_UNAVAILABLE": {
  "category": "server",
  "plain": "Publishing unavailable",
  "support": "The creator publish RPC failed. Check the API logs.",
  "user": "Publishing is temporarily unavailable."
 },
 "CREATOR_STORAGE_UNAVAILABLE": {
  "category": "server",
  "plain": "Creator storage unavailable",
  "support": "The storage backend for creator packages failed. Check Supabase storage status.",
  "user": "Creator storage is temporarily unavailable."
 },
 "CREATOR_TERMS_REQUIRED": {
  "category": "user",
  "plain": "Creator terms not accepted",
  "support": "The account has not accepted the current creator terms.",
  "user": "You must accept the creator terms first."
 },
 "DEVELOPER_ROLE_PROTECTED": {
  "category": "user",
  "plain": "Developer role protected",
  "support": "Direct demotion of a Developer is blocked by policy.",
  "user": "Developer accounts must be demoted through a separate owner-reviewed workflow."
 },
 "DEVELOPER_ROLE_REQUIRED": {
  "category": "user",
  "plain": "Developer role required",
  "support": "The acting staff member lacks the Developer role.",
  "user": "Only Developers can change staff roles."
 },
 "DEVICE_MIGRATION_REQUIRED": {
  "category": "account",
  "plain": "Device migration required",
  "support": "Registration found an existing active installation, so a support-approved device migration was opened instead of registering a second device.",
  "user": "This account already has an active Puppy Clicker installation. Contact Support and provide the new Support Installation Code."
 },
 "DISCORD_CODE_INVALID": {
  "category": "account",
  "support": "The Discord authorization code did not validate (expired or reused). Ask them to restart Discord sign-in.",
  "user": "Discord sign-in could not finish. Start sign-in again."
 },
 "DISCORD_DM_TOKEN_INVALID": {
  "category": "user",
  "plain": "Discord DM verification expired or already used",
  "support": "The optional Discord DM signup token was missing, invalid, expired (10 minutes) or already used. No account was created by this request. Ask the player to verify again or reload the page to skip the optional step.",
  "user": "Your Discord DM verification has expired or was already used, and your account was not created. Reload the Create Account page, then verify with Discord again or skip this optional step."
 },
 "DISCORD_GUILD_VERIFY_FAILED": {
  "category": "server",
  "plain": "Discord role check failed",
  "support": "Fetching the Discord guild member/roles failed on the Discord API side (pupeye-auth-discord).",
  "user": "Discord server-role verification could not finish. Try again shortly."
 },
 "DISCORD_ID_INVALID": {
  "category": "account",
  "support": "Discord returned an invalid account id.",
  "user": "Discord sign-in could not finish. Start sign-in again."
 },
 "DISCORD_NOT_LINKED": {
  "category": "account",
  "plain": "Discord not linked",
  "support": "The signed-in Paw ID has no linked Discord account. The player must link Discord before using Discord DM verification.",
  "user": "Link your Discord account first, then try Discord DM verification again."
 },
 "DISCORD_PKCE_INVALID": {
  "category": "account",
  "support": "The sign-in security check (PKCE) did not match this browser. Ask them to start and finish in the same browser.",
  "user": "Discord sign-in could not finish in this browser. Start sign-in again here."
 },
 "DISCORD_REDIRECT_INVALID": {
  "category": "account",
  "support": "The Discord OAuth redirect did not validate. Ask them to start Discord sign-in again from the site.",
  "user": "Discord sign-in link was invalid. Start sign-in again."
 },
 "DISCORD_TOKEN_INVALID": {
  "category": "account",
  "plain": "Discord sign-in not verified",
  "support": "Discord rejected the authorization token during PupEye Discord auth.",
  "user": "Discord could not verify this sign-in. Start sign-in again."
 },
 "DUPLICATE_TRANSACTION": {
  "category": "account",
  "plain": "Duplicate transaction",
  "support": "A protected economy transaction was replayed or duplicated; PupEye rejected it and flagged the installation for review. Also written as an audit event code before the throw.",
  "user": "That transaction was already recorded. Your progress is unchanged."
 },
 "EVENT_SETTINGS_UNAVAILABLE": {
  "category": "server",
  "support": "Event settings could not be loaded from the server.",
  "user": "Event settings are temporarily unavailable."
 },
 "EXCHANGE_ACCOUNT_UNAVAILABLE": {
  "category": "server",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Paw ID link mismatch."
 },
 "EXCHANGE_ACTION_INVALID": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Invalid exchange action."
 },
 "EXCHANGE_BLOCKED": {
  "category": "account",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Connection unavailable."
 },
 "EXCHANGE_CATALOG_UNAVAILABLE": {
  "category": "server",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Invalid official puppy catalog."
 },
 "EXCHANGE_CONNECTION_INVALID": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Invalid connection."
 },
 "EXCHANGE_CONNECTION_NOT_FOUND": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Connection unavailable."
 },
 "EXCHANGE_FRIENDSHIP_REQUIRED": {
  "category": "account",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Add this player as a friend first."
 },
 "EXCHANGE_FRIEND_CODE_INVALID": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Enter a valid Friend Code."
 },
 "EXCHANGE_FRIEND_NOT_FOUND": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Friend Code not found."
 },
 "EXCHANGE_INVENTORY_CHANGED": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Refresh your puppy roster."
 },
 "EXCHANGE_LOGIN_REQUIRED": {
  "category": "account",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Sign in to your Paw ID."
 },
 "EXCHANGE_METHOD_INVALID": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "POST required."
 },
 "EXCHANGE_NOTIFICATION_REQUIRED": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Claim the gift in game notifications."
 },
 "EXCHANGE_NOT_AFFORDABLE": {
  "category": "account",
  "support": "Exchange affordability check failed.",
  "user": "You do not have enough to cover that exchange. Your items are unchanged."
 },
 "EXCHANGE_NOT_AUTHORIZED": {
  "category": "account",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Confirmation required from other player."
 },
 "EXCHANGE_NOT_PENDING": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Cannot counter this trade."
 },
 "EXCHANGE_NOT_RECIPIENT": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Only recipient can decline."
 },
 "EXCHANGE_NOT_SENDER": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Only sender can cancel."
 },
 "EXCHANGE_NOT_TRANSFERABLE": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "These puppies cannot be transferred."
 },
 "EXCHANGE_OFFER_CLOSED": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Offer is closed."
 },
 "EXCHANGE_OFFER_INVALID": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Invalid offer type."
 },
 "EXCHANGE_OFFER_NOT_FOUND": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Offer unavailable."
 },
 "EXCHANGE_OWNER_UNAVAILABLE": {
  "category": "server",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "The original PupEye installation is unavailable."
 },
 "EXCHANGE_REQUEST_PENDING": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Friend request already pending."
 },
 "EXCHANGE_RESPONSE_INVALID": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Request is not awaiting your response."
 },
 "EXCHANGE_SELF": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "You cannot add yourself."
 },
 "EXCHANGE_SERVICE_UNAVAILABLE": {
  "category": "server",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Puppy Exchange is temporarily unavailable. Try again shortly."
 },
 "EXCHANGE_TRANSFER_REJECTED": {
  "category": "account",
  "support": "Exchange transfer rejected by server rules.",
  "user": "That transfer was rejected. Your puppies are unchanged."
 },
 "EXCHANGE_UNKNOWN_PUPPY": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "This puppy is not in the published official roster."
 },
 "EXCHANGE_WEB_ORIGIN_INVALID": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Unrecognized website origin."
 },
 "EXCHANGE_WEB_SESSION_REQUIRED": {
  "category": "user",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Sign in to your Paw ID."
 },
 "FAIRPLAY_CASE_INVALID": {
  "category": "user",
  "plain": "Invalid fair-play case",
  "support": "The case ID failed validation.",
  "user": "That fair-play case reference is not valid."
 },
 "FAIRPLAY_CASE_NOT_OPEN": {
  "category": "user",
  "plain": "Case not open",
  "support": "The case was already resolved or closed.",
  "user": "That fair-play case is no longer open."
 },
 "FAIRPLAY_REVIEW_INVALID": {
  "category": "user",
  "plain": "Invalid review",
  "support": "The review payload failed validation (decision or fields).",
  "user": "That review decision is not valid."
 },
 "FAIRPLAY_REVIEW_NOTE_REQUIRED": {
  "category": "user",
  "plain": "Review note required",
  "support": "Fair-play reviews require a reviewer note.",
  "user": "Add a note explaining the review decision."
 },
 "FRIEND_CODE_RETIRED": {
  "category": "account",
  "plain": "Friend Code retired",
  "support": "The Friend Code belongs to a deleted account and is permanently retired by a database guard; it can never be re-registered.",
  "user": "This deleted Friend Code cannot be restored. Register with a new Player ID and Friend Code."
 },
 "GLOBAL_BANNED": {
  "category": "account",
  "support": "A global PupEye ban is active on this account. The ban details (public reason, expiry) travel with the error; check pupeye_global_bans for the record.",
  "user": "This account is banned. Open your account standing page for the reason, dates and appeal options."
 },
 "INSTALLATION_ALREADY_REVOKED": {
  "category": "user",
  "plain": "Installation already revoked",
  "support": "The installation was already revoked (inactive or revoked_at set) before this support action ran.",
  "user": "That installation is already revoked."
 },
 "INSTALLATION_IDENTITY_CONFLICT": {
  "category": "account",
  "plain": "Installation identity conflict",
  "support": "The installation id is already registered and the device key or player identity does not match the registration on file.",
  "user": "This app installation is registered to a different player or device key."
 },
 "INSTALLATION_MISMATCH": {
  "category": "account",
  "support": "Installation id does not match the account link. Possible device/account mix-up.",
  "user": "This app installation does not match the account. Sign in again on this device."
 },
 "INSTALLATION_NOT_FOUND": {
  "category": "user",
  "plain": "Installation not found",
  "support": "No PupEye installation matches the supplied installation ID or Support Installation Code.",
  "user": "That installation could not be found."
 },
 "INSTALLATION_REVOKED": {
  "category": "account",
  "support": "Installation link was revoked (user or enforcement).",
  "user": "This app installation was unlinked. Sign in again to relink it."
 },
 "INVALID_ACTION": {
  "category": "user",
  "plain": "Unknown action",
  "support": "The API received an unknown action name.",
  "user": "That action is not recognized."
 },
 "INVALID_ACTIVITY_EVENT": {
  "category": "user",
  "plain": "Invalid activity event",
  "support": "The web activity payload failed validation.",
  "user": "That activity event is not valid."
 },
 "INVALID_ACTIVITY_SESSION": {
  "category": "user",
  "plain": "Invalid activity session",
  "support": "The web activity session reference failed validation.",
  "user": "That activity session is not valid."
 },
 "INVALID_ADMIN_ACTION": {
  "category": "user",
  "plain": "Unknown admin action",
  "support": "The admin API received an unknown action name.",
  "user": "That admin action is not recognized."
 },
 "INVALID_AFK_HISTORY": {
  "category": "account",
  "support": "AFK history failed validation on the server.",
  "user": "Away earnings could not be calculated. Reopen the app to resync."
 },
 "INVALID_ANNOUNCEMENT": {
  "category": "user",
  "plain": "Announcement invalid",
  "support": "Announcement title/text length or link failed admin validation.",
  "user": "That announcement is not valid. Check the title, text and link."
 },
 "INVALID_PROFILE_ACTION": {
  "category": "user",
  "plain": "Invalid profile action",
  "support": "Unknown action sent to the profile API (client bug or tampering).",
  "user": "That profile change is not valid."
 },
 "INVALID_AVATAR_ACTION": {
  "category": "user",
  "plain": "Unknown avatar action",
  "support": "The avatar API received an unknown action name.",
  "user": "That avatar action is not recognized."
 },
 "INVALID_BAN_EXPIRY": {
  "category": "user",
  "plain": "Invalid suspension end time",
  "support": "The suspension end time failed validation.",
  "user": "Choose an end time in the future, within five years."
 },
 "INVALID_BAN_REASON": {
  "category": "user",
  "plain": "Invalid ban reason",
  "support": "The ban reason failed length/content validation.",
  "user": "Enter a public reason between 3 and 300 characters."
 },
 "INVALID_BLOCK": {
  "category": "user",
  "plain": "Invalid block",
  "support": "The block payload failed validation.",
  "user": "That block is not valid."
 },
 "INVALID_CARE_ACTION": {
  "category": "user",
  "support": "Unknown puppy care action sent by the client.",
  "user": "That care action is not valid."
 },
 "INVALID_CASINO_BONUS_ROUND": {
  "category": "account",
  "support": "Casino bonus round failed validation.",
  "user": "That bonus round is not valid. Your chips are unchanged."
 },
 "INVALID_CATALOG_ENTRY": {
  "category": "user",
  "plain": "Invalid catalog entry",
  "support": "A catalog payload failed validation in the admin API.",
  "user": "That catalog entry is not valid."
 },
 "INVALID_CHANNEL": {
  "category": "user",
  "plain": "Invalid channel",
  "support": "The channel reference failed validation.",
  "user": "That channel is not valid."
 },
 "INVALID_CREATOR_ACTION": {
  "category": "user",
  "plain": "Unknown creator action",
  "support": "The creator API received an unknown action name.",
  "user": "That creator action is not recognized."
 },
 "INVALID_CREATOR_PACKAGE": {
  "category": "user",
  "plain": "Invalid creator package",
  "support": "The package failed format/content validation.",
  "user": "That creator package is not valid."
 },
 "INVALID_CREATOR_PUBLICATION": {
  "category": "user",
  "plain": "Invalid publication",
  "support": "The creator publication failed validation in the publish RPC.",
  "user": "That publication is not valid."
 },
 "INVALID_DIMENSIONS": {
  "category": "user",
  "plain": "Invalid dimensions",
  "support": "The image size failed validation.",
  "user": "Those image dimensions are not allowed."
 },
 "INVALID_EVENT_SETTING": {
  "category": "user",
  "plain": "Invalid event setting",
  "support": "An event settings payload failed validation.",
  "user": "That event setting is not valid."
 },
 "INVALID_GIFT": {
  "category": "user",
  "plain": "Invalid gift",
  "support": "The gift payload failed validation.",
  "user": "That gift is not valid."
 },
 "INVALID_GIFT_ACTION": {
  "category": "user",
  "plain": "Unknown gift action",
  "support": "The gifts API received an unknown action name.",
  "user": "That gift action is not recognized."
 },
 "INVALID_GOAL_DEFINITION": {
  "category": "account",
  "support": "Goal definition failed validation on the server.",
  "user": "That goal is not available right now."
 },
 "INVALID_IP_ADDRESS": {
  "category": "user",
  "plain": "Invalid IP address",
  "support": "The IP ban payload failed address validation.",
  "user": "That IP address is not valid."
 },
 "INVALID_KITTY_STYLE": {
  "category": "user",
  "support": "Kitty style value failed validation.",
  "user": "That kitty style is not valid."
 },
 "INVALID_KOTLIN_SAVE": {
  "category": "account",
  "support": "Android (Kotlin) save failed validation on the server.",
  "user": "That save data could not be read. Reload from cloud backup."
 },
 "INVALID_LAYER": {
  "category": "user",
  "plain": "Invalid layer",
  "support": "An avatar layer payload failed validation.",
  "user": "That layer is not valid."
 },
 "INVALID_METRIC": {
  "category": "user",
  "plain": "Invalid metric",
  "support": "The metric reference failed validation.",
  "user": "That metric is not valid."
 },
 "INVALID_PACKAGE": {
  "category": "user",
  "plain": "Invalid package",
  "support": "The package failed format validation.",
  "user": "That package is not valid."
 },
 "INVALID_PIXELS": {
  "category": "user",
  "plain": "Invalid image data",
  "support": "The pixel data failed validation.",
  "user": "That image data is not valid."
 },
 "INVALID_PNG": {
  "category": "user",
  "plain": "Invalid PNG",
  "support": "The upload failed PNG validation.",
  "user": "That file is not a valid PNG."
 },
 "INVALID_PUPPY": {
  "category": "user",
  "plain": "Invalid puppy",
  "support": "The puppy reference failed validation.",
  "user": "That puppy is not valid."
 },
 "INVALID_PUPPY_STYLE": {
  "category": "user",
  "support": "Puppy style value failed validation.",
  "user": "That puppy style is not valid."
 },
 "INVALID_REQUEST": {
  "category": "user",
  "plain": "Invalid request",
  "support": "The request body failed validation.",
  "user": "That request is not valid."
 },
 "INVALID_REVIEW": {
  "category": "user",
  "plain": "Invalid review",
  "support": "The review payload failed validation.",
  "user": "That review is not valid."
 },
 "INVALID_SAVE": {
  "category": "account",
  "support": "Save data failed validation on the server.",
  "user": "That save data could not be read. Reload from cloud backup."
 },
 "INVALID_SERVER": {
  "category": "user",
  "plain": "Invalid server",
  "support": "The server reference failed validation.",
  "user": "That server is not valid."
 },
 "INVALID_SUBMISSION_ID": {
  "category": "user",
  "plain": "Invalid submission",
  "support": "The submission ID failed validation.",
  "user": "That submission reference is not valid."
 },
 "INVALID_TAP_REWARD": {
  "category": "account",
  "support": "Tap reward failed validation on the server.",
  "user": "That tap reward could not be applied. Your progress is unchanged."
 },
 "INVALID_TARGET": {
  "category": "user",
  "plain": "Invalid target",
  "support": "The target reference failed validation.",
  "user": "That target account is not valid."
 },
 "INVALID_TEXT": {
  "category": "user",
  "plain": "Invalid text",
  "support": "The text payload failed validation or screening.",
  "user": "That text is not valid."
 },
 "KOFI_ADMIN_UNAVAILABLE": {
  "category": "server",
  "support": "Ko-fi Admin action failed in the database. Check the Ko-fi orders tab and migration state.",
  "user": "Ko-fi orders are temporarily unavailable. Try again shortly."
 },
 "KOFI_BALANCE_LIMIT": {
  "category": "user",
  "support": "Recipient balance would exceed the safe cap; order stays pending for manual handling.",
  "user": "That account's balance is too high to deliver this purchase right now."
 },
 "KOFI_CLOUD_SAVE_REQUIRED": {
  "category": "user",
  "support": "Recipient has no usable cloud save yet; order stays pending until they play and save.",
  "user": "That account needs a cloud save before delivery. Ask them to open the game once, then retry."
 },
 "KOFI_ORDER_NOT_FOUND": {
  "category": "user",
  "support": "No Ko-fi order matches that transaction ID.",
  "user": "That Ko-fi order could not be found. Check the transaction ID."
 },
 "KOFI_PAYLOAD_INVALID": {
  "category": "server",
  "support": "Ko-fi webhook body was not parseable JSON in the data field.",
  "user": "The Ko-fi delivery could not be read."
 },
 "KOFI_PRODUCT_CODE_INVALID": {
  "category": "user",
  "support": "Direct link code failed format validation in Admin.",
  "user": "That Ko-fi product code doesn't look right. Copy it exactly from Ko-fi."
 },
 "KOFI_PRODUCT_NOT_FOUND": {
  "category": "user",
  "support": "Unknown Ko-fi product key in Admin mapping.",
  "user": "That Ko-fi product could not be found."
 },
 "KOFI_RECIPIENT_REQUIRED": {
  "category": "user",
  "support": "Order has no resolved recipient account yet.",
  "user": "Pick the Paw ID to deliver this order to first."
 },
 "KOFI_REVOKE_REASON_REQUIRED": {
  "category": "user",
  "support": "Revocation needs a 3-500 character reason for the audit record.",
  "user": "Add a short reason for removing this purchase."
 },
 "KOFI_TOKEN_INVALID": {
  "category": "server",
  "support": "Ko-fi webhook verification token did not match the Vault secret, or the secret is missing. Nothing was granted.",
  "user": "The Ko-fi delivery could not be verified."
 },
 "KOFI_USERNAME_REQUIRED": {
  "category": "user",
  "support": "Manual fulfillment needs the recipient Paw ID username.",
  "user": "Enter the Paw ID username to deliver this order to."
 },
 "KOFI_WEBHOOK_UNAVAILABLE": {
  "category": "server",
  "support": "Ko-fi webhook RPC failed; Ko-fi will retry. Check database/migration state.",
  "user": "Ko-fi delivery is temporarily unavailable."
 },
 "LEADERBOARD_UNAVAILABLE": {
  "category": "server",
  "plain": "Leaderboard unavailable",
  "support": "A leaderboard read failed. Check the API logs.",
  "user": "The leaderboard is temporarily unavailable."
 },
 "MANAGE_FROM_ORIGINAL_SYSTEM": {
  "category": "user",
  "plain": "Manage in original system",
  "support": "The ban originated outside the web admin; manage it where it was issued.",
  "user": "This ban must be managed in the original PupEye support system."
 },
 "MESSAGE_UNAVAILABLE": {
  "category": "user",
  "plain": "Message unavailable",
  "support": "The message could not be loaded.",
  "user": "That message is unavailable."
 },
 "METHOD_NOT_ALLOWED": {
  "category": "user",
  "support": "Wrong HTTP method used (client bug).",
  "user": "That request was not allowed. Refresh and try again."
 },
 "MIGRATION_ALREADY_ACTIVE": {
  "category": "account",
  "plain": "Migration already active",
  "support": "A non-terminal migration already exists for the source or target account. Finish or cancel it first.",
  "user": "A migration for one of these accounts is already in progress."
 },
 "MIGRATION_BLOCKED": {
  "category": "account",
  "plain": "Migration blocked",
  "support": "Preview conflicts block execution (unknown save key, active casino round, unsettled AFK, active ban, parental PIN mismatch, or similar). Resolve the listed conflicts first.",
  "user": "This migration is blocked until the listed problems are fixed."
 },
 "MIGRATION_CONFIRMATION_MISMATCH": {
  "category": "user",
  "plain": "Migration confirmation mismatch",
  "support": "Typed confirmation did not match the source username.",
  "user": "Type the old account username exactly to confirm."
 },
 "MIGRATION_CONFIRMATION_REQUIRED": {
  "category": "user",
  "plain": "Migration confirmation required",
  "support": "Execute requires typing the source username.",
  "user": "Type the old account username to confirm this migration."
 },
 "MIGRATION_EXPIRED": {
  "category": "account",
  "plain": "Migration expired",
  "support": "The migration passed its expiry and must be recreated with fresh proof and preview.",
  "user": "This migration request has expired. Create a new one."
 },
 "MIGRATION_MODE_INVALID": {
  "category": "user",
  "plain": "Migration mode invalid",
  "support": "Mode must be combine or replace.",
  "user": "Choose Combine or Replace for this migration."
 },
 "MIGRATION_NOT_FOUND": {
  "category": "user",
  "plain": "Migration not found",
  "support": "No PupEye migration request matches the supplied ID in pupeye-support-migrate.",
  "user": "That migration request was not found."
 },
 "MIGRATION_NOT_PENDING": {
  "category": "user",
  "plain": "Migration not pending",
  "support": "The migration request was already approved, rejected, or otherwise closed.",
  "user": "This migration request can no longer be reviewed."
 },
 "MIGRATION_PROOF_INSUFFICIENT": {
  "category": "account",
  "plain": "Migration proof insufficient",
  "support": "Support email alone is not proof of ownership. Record signed-in-both, Discord match, verified recovery email, or staff manual review before approving.",
  "user": "Ownership proof is not strong enough yet for this migration."
 },
 "MIGRATION_PROOF_INVALID": {
  "category": "user",
  "plain": "Migration proof invalid",
  "support": "Unknown proof method.",
  "user": "Choose how ownership was verified."
 },
 "MIGRATION_PROOF_NOTE_REQUIRED": {
  "category": "user",
  "plain": "Migration proof note required",
  "support": "Sufficient proof methods require a short note describing how ownership was verified. Never record a password or PIN.",
  "user": "Add a short note describing how ownership was verified."
 },
 "MIGRATION_SAME_ACCOUNT": {
  "category": "user",
  "plain": "Migration same account",
  "support": "Source and target resolved to the same Paw ID.",
  "user": "The old and new accounts are the same account."
 },
 "MIGRATION_SOURCE_INVALID": {
  "category": "user",
  "plain": "Migration source invalid",
  "support": "Source must be a username or friend code.",
  "user": "Enter the old account username or friend code."
 },
 "MIGRATION_SOURCE_NOT_FOUND": {
  "category": "account",
  "plain": "Migration source not found",
  "support": "No Paw ID matches the source username or friend code.",
  "user": "That old account was not found."
 },
 "MIGRATION_STATE_INVALID": {
  "category": "account",
  "plain": "Migration state invalid",
  "support": "The requested transition is not legal from the current migration state.",
  "user": "This migration cannot do that from its current state."
 },
 "MIGRATION_TARGET_INVALID": {
  "category": "user",
  "plain": "Migration target invalid",
  "support": "Target must be a username.",
  "user": "Enter the new account username to keep."
 },
 "MIGRATION_TARGET_NOT_FOUND": {
  "category": "account",
  "plain": "Migration target not found",
  "support": "No Paw ID matches the target username.",
  "user": "That new account was not found."
 },
 "MIGRATION_UNAVAILABLE": {
  "category": "server",
  "plain": "Migration unavailable",
  "support": "Migration RPC failed unexpectedly; details withheld. Check Supabase logs and the migration timeline.",
  "user": "Account migration is temporarily unavailable. Try again."
 },
 "NOTE_TOO_LONG": {
  "category": "user",
  "plain": "Note too long",
  "support": "Shorten the note to the allowed length.",
  "user": "That note is too long."
 },
 "NO_SCHEDULE": {
  "category": "account",
  "support": "No active schedule found for the requested item.",
  "user": "No schedule is set for this yet."
 },
 "ORIGIN_NOT_ALLOWED": {
  "category": "user",
  "support": "Request came from an unapproved origin.",
  "user": "Open Puppy Clicker from the official site or app and try again."
 },
 "OWNER_REQUIRED": {
  "category": "user",
  "plain": "Owner required",
  "support": "The publication action requires the submission owner.",
  "user": "Only the owner can do that."
 },
 "PARENTAL_FEATURE_LOCKED": {
  "category": "account",
  "plain": "Feature locked by Parental Settings",
  "support": "A parent locked this feature (Casino or Gacha) in Parental Settings. It unlocks only from Parental Settings with the Parental PIN.",
  "user": "This feature is turned off by Parental Settings on this account."
 },
 "PARENTAL_PIN_INCORRECT": {
  "category": "account",
  "plain": "Parental PIN incorrect",
  "support": "The Parental PIN entered does not match the one stored for this account. The parent can retry; settings were not changed.",
  "user": "That Parental PIN is not correct. Try again."
 },
 "PARENTAL_PIN_INVALID": {
  "category": "user",
  "plain": "Parental PIN must be 4 digits",
  "support": "The PIN supplied was not exactly 4 digits, so it was rejected before any check or change.",
  "user": "A Parental PIN is exactly 4 digits."
 },
 "PARENTAL_PIN_REQUIRED": {
  "category": "account",
  "plain": "Parental PIN required",
  "support": "Parental Settings changes need the account's Parental PIN. Ask the parent to enter it; there is no bypass.",
  "user": "Enter the Parental PIN to change Parental Settings."
 },
 "PASSKEY_ACCOUNT_NOT_AVAILABLE": {
  "category": "account",
  "plain": "Passkey account not available",
  "support": "Paw ID status is not active/blocked/review or account missing. Check pup_accounts status.",
  "user": "This Paw ID is unavailable. Contact Puppy Clicker support."
 },
 "PASSKEY_ACTION_INVALID": {
  "category": "user",
  "plain": "Passkey action invalid",
  "support": "Unknown paw-id-passkey action sent by client.",
  "user": "That passkey action is not valid. Refresh and try again."
 },
 "PASSKEY_ALREADY_REGISTERED": {
  "category": "user",
  "plain": "Passkey already registered",
  "support": "Credential ID already exists in paw_id_passkeys.",
  "user": "This device already has a Puppy Clicker passkey for your Paw ID."
 },
 "PASSKEY_AUTH_REQUIRED": {
  "category": "account",
  "plain": "Passkey sign-in required",
  "support": "Register/list/remove called without a valid Paw ID bearer session.",
  "user": "Sign in to your Paw ID first, then add a Puppy Clicker passkey."
 },
 "PASSKEY_CHALLENGE_EXPIRED": {
  "category": "user",
  "plain": "Passkey challenge expired",
  "support": "Challenge missing, used, expired, or bound to another user or RP.",
  "user": "That passkey request expired. Try again."
 },
 "PASSKEY_LEGAL_REQUIRED": {
  "category": "account",
  "plain": "Passkey legal acceptance required",
  "support": "Terms/privacy not accepted on the Paw ID.",
  "user": "Open Puppy Clicker on Android and accept the current terms and privacy policy, then retry here."
 },
 "PASSKEY_LIMIT_REACHED": {
  "category": "user",
  "plain": "Passkey limit reached",
  "support": "Account already has the maximum passkeys for this site.",
  "user": "This Paw ID already has the maximum number of Puppy Clicker passkeys. Remove one before adding another."
 },
 "PASSKEY_NOT_FOUND": {
  "category": "user",
  "plain": "Passkey not found",
  "support": "Remove targeted a passkey not owned by the caller.",
  "user": "That passkey was already removed."
 },
 "PASSKEY_RATE_LIMIT": {
  "category": "user",
  "plain": "Passkey rate limit",
  "support": "Too many challenge requests from one IP hash in 10 minutes.",
  "user": "Too many passkey attempts right now. Wait a few minutes, or use your password or Discord."
 },
 "PASSKEY_REGISTER_INVALID": {
  "category": "user",
  "plain": "Passkey registration invalid",
  "support": "WebAuthn registration verification failed (origin/RP/challenge/UV).",
  "user": "That passkey could not be added. Try again, or keep using your password or Discord."
 },
 "PASSKEY_REQUEST_INVALID": {
  "category": "user",
  "plain": "Passkey request invalid",
  "support": "Malformed paw-id-passkey request body.",
  "user": "That passkey request was not valid. Refresh and try again."
 },
 "PASSKEY_SIGNIN_INVALID": {
  "category": "user",
  "plain": "Passkey sign-in invalid",
  "support": "Unknown credential, verification failure, counter clone signal, or protected account. Indistinguishable by design.",
  "user": "No Puppy Clicker passkey for this Paw ID was found, or it could not be verified. Sign in with your password or Discord, then add a new passkey in Account → Security."
 },
 "PASSKEY_UNAVAILABLE": {
  "category": "server",
  "plain": "Passkey unavailable",
  "support": "paw-id-passkey function or its tables are unavailable; check function logs and migration 20261231050000.",
  "user": "Puppy Clicker passkeys are temporarily unavailable. Try again, or use your password or Discord."
 },
 "PAW_BOT_NOT_CONFIGURED": {
  "category": "server",
  "plain": "Discord DM verification not configured",
  "support": "paw-id-auth is missing PAW_BOT_API_URL (must be https) or PAW_BOT_API_SECRET.",
  "user": "Discord DM verification is temporarily unavailable. Please try again shortly."
 },
 "PAW_BOT_UNAVAILABLE": {
  "category": "server",
  "plain": "Discord DM verification unavailable",
  "support": "paw-id-auth could not reach the Paw ID bot or read or write the Discord DM verification records. Check the paw-id-auth logs and the bot.",
  "user": "Discord DM verification is temporarily unavailable. Please try again shortly."
 },
 "PAW_ID_DETAILS_UNAVAILABLE": {
  "category": "server",
  "support": "Account details could not be loaded from the server. Check the paw-id-auth logs.",
  "user": "Your account details are temporarily unavailable. Try again shortly."
 },
 "PAW_ID_UPDATE_FAILED": {
  "category": "server",
  "support": "Saving the account changes failed on the server. Check the paw-id-auth logs.",
  "user": "Your changes could not be saved. Try again."
 },
 "PLAYER_IDENTITY_CONFLICT": {
  "category": "account",
  "plain": "Player identity conflict",
  "support": "Player ID and Friend Code resolve to different registered players, or one of them belongs to another account.",
  "user": "This player identity conflicts with an existing Puppy Clicker account."
 },
 "PLAYER_ID_RETIRED": {
  "category": "account",
  "plain": "Player ID retired",
  "support": "The Player ID belongs to a deleted account and is permanently retired by a database guard; it can never be re-registered.",
  "user": "This deleted Player ID cannot be restored. Register with a new Player ID and Friend Code."
 },
 "PLAYER_NOT_FOUND": {
  "category": "account",
  "support": "Player lookup found no matching account.",
  "user": "That player could not be found."
 },
 "POLL_DIGEST_INVALID": {
  "category": "account",
  "support": "Poll digest failed validation.",
  "user": "That poll is not available."
 },
 "POLL_SECRET_INVALID": {
  "category": "server",
  "support": "Poll secret did not validate (internal).",
  "user": "That poll action was not authorized."
 },
 "PORTABLE_SAVES_REMOVED": {
  "category": "server",
  "plain": "Portable saves removed",
  "support": "A removed portable-save endpoint (device transfer / save attestation stub) was called, usually by an old app version. Progress lives in the database; the player should update the app.",
  "user": "Portable save files have been removed. Your Puppy Clicker progress is stored safely in the cloud."
 },
 "PRESENCE_UNAVAILABLE": {
  "category": "server",
  "plain": "Presence unavailable",
  "support": "The presence store failed. Check the API logs.",
  "user": "Presence is temporarily unavailable."
 },
 "PRIVACY_ACCOUNT_REQUIRED": {
  "category": "account",
  "plain": "Account required",
  "support": "The privacy action needs a linked Paw ID.",
  "user": "A Paw ID is required for privacy requests."
 },
 "PRIVACY_AUTH_REQUIRED": {
  "category": "account",
  "plain": "Sign-in required",
  "support": "The privacy endpoint requires an authenticated session.",
  "user": "Sign in to manage privacy requests."
 },
 "PRIVACY_ERASURE_VERIFICATION_REQUIRED": {
  "category": "account",
  "plain": "Verification required",
  "support": "Erasure requires a completed verification step.",
  "user": "Verify your identity before erasure can proceed."
 },
 "PRIVACY_INVALID_REQUEST": {
  "category": "user",
  "plain": "Invalid privacy request",
  "support": "The privacy payload failed validation.",
  "user": "That privacy request is not valid."
 },
 "PRIVACY_RATE_LIMITED": {
  "category": "user",
  "plain": "Privacy rate limit",
  "support": "The privacy endpoint rate limit tripped for this account/IP.",
  "user": "Too many privacy requests. Try again later."
 },
 "PRIVACY_REQUEST_CLOSED": {
  "category": "user",
  "plain": "Privacy request closed",
  "support": "The request was completed or withdrawn.",
  "user": "That privacy request is already closed."
 },
 "PRIVACY_REQUEST_CONFLICT": {
  "category": "user",
  "plain": "Privacy request already open",
  "support": "Duplicate privacy request while one is open.",
  "user": "A privacy request is already in progress for this account."
 },
 "PRIVACY_REQUEST_NOT_FOUND": {
  "category": "user",
  "plain": "Privacy request not found",
  "support": "No privacy request matches the reference.",
  "user": "That privacy request could not be found."
 },
 "PRIVACY_REVIEW_ATTEMPT": {
  "category": "user",
  "plain": "Review step not allowed",
  "support": "The privacy review sequence was attempted out of order.",
  "user": "That review step is not allowed yet."
 },
 "PRIVACY_REVIEW_INVALID": {
  "category": "user",
  "plain": "Invalid privacy review",
  "support": "The privacy review payload failed validation.",
  "user": "That privacy review is not valid."
 },
 "PRIVACY_UNAVAILABLE": {
  "category": "server",
  "plain": "Privacy unavailable",
  "support": "The privacy backend failed. Check Supabase status and the API logs.",
  "user": "Privacy requests are temporarily unavailable."
 },
 "PUPEYE_BAN_WEBHOOK_NOT_SET": {
  "category": "server",
  "plain": "Ban notification webhook not configured",
  "support": "Internal reason: the PupEye ban notification webhook is not set in Vault. The ban event stays pending; this is not returned to players.",
  "user": "Ban notifications are temporarily unavailable. Please try again later."
 },
 "PURCHASED_ITEM_BOUND": {
  "category": "user",
  "plain": "Account-bound puppy",
  "support": "Player tried to trade/gift a Ko-fi-purchased bound copy. Bound copies never transfer; only a tradeable copy can move.",
  "user": "This puppy is account-bound and can't be traded or gifted."
 },
 "PUBLISHABLE_KEY_INVALID": {
  "category": "server",
  "support": "Publishable key rejected (app configuration/version).",
  "user": "The app could not verify itself. Update the app and try again."
 },
 "PUBLISHABLE_KEY_REQUIRED": {
  "category": "server",
  "support": "Publishable key missing from the request (app configuration).",
  "user": "The app could not verify itself. Update the app and try again."
 },
 "PUPEYE_ACTION_INVALID": {
  "category": "user",
  "plain": "Invalid PupEye action",
  "support": "Unknown action sent to pupeye-auth-discord (client bug or tampering).",
  "user": "That PupEye action is not valid."
 },
 "PUPEYE_COOLDOWN": {
  "category": "account",
  "support": "PupEye fair-play cooldown is active for this account.",
  "user": "Fair-play check is cooling down. Wait a bit and try again."
 },
 "PUPEYE_ENFORCEMENT_UNAVAILABLE": {
  "category": "server",
  "support": "The global ban/enforcement lookup failed on the server, so the request was refused to be safe. Check the enforcement RPC and logs.",
  "user": "Enforcement check is temporarily unavailable. Try again shortly."
 },
 "PUPEYE_FAIRPLAY_HOLD": {
  "category": "account",
  "support": "Account has an active PupEye fair-play hold. Check enforcement status.",
  "user": "Your account is on a fair-play hold. Open PupEye status for details."
 },
 "PUPEYE_FAIRPLAY_UNAVAILABLE": {
  "category": "server",
  "support": "PupEye fair-play service is unavailable on the server side. Check PupEye/pup-web-auth logs.",
  "user": "Fair-play verification is temporarily unavailable. Try again shortly."
 },
 "PUPEYE_REQUEST_INVALID": {
  "category": "user",
  "support": "Malformed PupEye request (app bug or tampering).",
  "user": "That PupEye request was not valid. Try again."
 },
 "PUPEYE_SESSION_INVALID": {
  "category": "account",
  "support": "PupEye session token invalid or expired.",
  "user": "Your PupEye session expired. Sign in again."
 },
 "PUPEYE_SESSION_REQUIRED": {
  "category": "account",
  "support": "PupEye action attempted without a session.",
  "user": "PupEye sign-in is required. Sign in and try again."
 },
 "PUPEYE_SIGNAL_INVALID": {
  "category": "account",
  "support": "Invalid PupEye fair-play signal received (app bug, tampering, or version mismatch).",
  "user": "Fair-play verification failed. Restart the app and try again."
 },
 "PUPEYE_WEB_ACTION_INVALID": {
  "category": "user",
  "plain": "Unknown PupEye web action",
  "support": "checkWebPupEye received an unknown action name.",
  "user": "That PupEye web action is not recognized."
 },
 "PUPEYE_WEB_ENFORCEMENT_UNAVAILABLE": {
  "category": "server",
  "support": "The web PupEye gate RPC failed, so the action was refused to be safe. Check pupeye_web_gate and the logs.",
  "user": "Security check is temporarily unavailable. Try again shortly."
 },
 "PUPEYE_WEB_IP_BANNED": {
  "category": "account",
  "plain": "IP address banned",
  "support": "The request IP matches an active pup_web_ip_bans row. Check the IP ban list in the admin portal.",
  "user": "This network address is blocked from Puppy Clicker."
 },
 "PUPEYE_WEB_RATE_LIMIT": {
  "category": "account",
  "plain": "Too many attempts in a short time",
  "support": "Web PupEye rate limit hit for this account/action.",
  "user": "Too many actions right now. Slow down and try again in a bit."
 },
 "PUPPY_NOT_REQUESTABLE": {
  "category": "user",
  "plain": "Puppy not requestable",
  "support": "The puppy is not in a requestable state.",
  "user": "That puppy cannot be requested."
 },
 "PUPPY_UNKNOWN": {
  "category": "user",
  "plain": "Puppy not found",
  "support": "No puppy matches the reference.",
  "user": "That puppy could not be found."
 },
 "PROFILE_UNAVAILABLE": {
  "category": "account",
  "plain": "Profile unavailable",
  "support": "Public profile is private, unavailable, or the profile service could not load it.",
  "user": "This profile is unavailable."
 },
 "PUP_ACCOUNT_AUTH_LINK_CONFLICT": {
  "category": "account",
  "support": "Login is tied to a different account. Linking conflict, needs manual review.",
  "user": "This sign-in is tied to a different Paw ID. Contact support; no data was changed."
 },
 "PUP_ACCOUNT_BLOCKED": {
  "category": "account",
  "plain": "This account is blocked",
  "support": "This account is blocked. Check enforcement/ban status before helping further.",
  "user": "Your Paw ID is restricted. Keep this session signed in and open your account to view the ban notice."
 },
 "PUP_ACCOUNT_DETAILS_UNAVAILABLE": {
  "category": "server",
  "support": "Account details could not be loaded from the server. Check the pup-web-auth logs.",
  "user": "Your account details are temporarily unavailable. Try again shortly."
 },
 "PUP_ACCOUNT_DISCORD_ALREADY_LINKED": {
  "category": "account",
  "plain": "That Discord account is already linked to a Paw ID",
  "support": "That Discord account is already linked to a Paw ID.",
  "user": "Your Paw ID already has a Discord account linked. No changes were made."
 },
 "PUP_ACCOUNT_IDENTITY_CONFLICT": {
  "category": "account",
  "support": "Login is tied to a different account. Identity conflict, needs manual review.",
  "user": "This sign-in is tied to a different Paw ID. Contact support; no data was changed."
 },
 "PUP_ACCOUNT_LEGAL_REQUIRED": {
  "category": "account",
  "support": "The user must accept the current terms/privacy policy before continuing.",
  "user": "Open Puppy Clicker on Android and accept the current terms and privacy policy, then retry here."
 },
 "PUP_ACCOUNT_LINK_REQUIRED": {
  "category": "account",
  "help": {
   "href": "/recovery",
   "label": "Account recovery"
  },
  "support": "Discord identity matches an older player record that is not linked yet. Direct them to account recovery.",
  "user": "This Discord identity belongs to a previous player record. Use account recovery to link the original Paw ID; a new account cannot claim its data."
 },
 "PUP_ACCOUNT_LINK_UNAVAILABLE": {
  "category": "server",
  "support": "Account linking is unavailable on the server. Check the pup-web-auth logs.",
  "user": "This Paw ID is not ready for Discord linking. Refresh the account page and retry."
 },
 "PUP_ACCOUNT_LOOKUP_FAILED": {
  "category": "server",
  "support": "Server failed while looking the account up in the database. Check pup-web-auth logs and database health.",
  "user": "Your account could not be loaded. Try again shortly."
 },
 "PUP_ACCOUNT_NOT_AVAILABLE": {
  "category": "account",
  "support": "Account is not available for web login (missing or not set up). Needs a manual look.",
  "user": "Your Paw ID is unavailable. Contact Puppy Clicker support."
 },
 "PUP_ACCOUNT_ON_OTHER_DEVICE": {
  "category": "account",
  "plain": "Account registered to another device",
  "support": "The Discord identity is bound to a Paw ID on a different active installation. The player must complete a device transfer.",
  "user": "This Discord Paw ID is already registered to another active Puppy Clicker device. Device transfer is required."
 },
 "PUP_ACCOUNT_REQUIRED": {
  "category": "account",
  "plain": "Paw ID required",
  "support": "The web session has no pup_web_auth_links row. Have them sign in again.",
  "user": "Your session is not linked to a verified Paw ID."
 },
 "PUP_ACCOUNT_REVIEW_REQUIRED": {
  "category": "account",
  "support": "Account status is review. The user sees the review notice when they sign in; clear or escalate from the admin review queue.",
  "user": "Your Paw ID is under review. PupEye needs Support to review it before you can play. If it has been more than a day, contact support."
 },
 "PUP_ACCOUNT_SESSION_REQUIRED": {
  "category": "account",
  "help": {
   "href": "/account",
   "label": "Go to sign in"
  },
  "support": "Session missing or expired. Ask them to log in again.",
  "user": "Sign in to your existing Paw ID before linking Discord. Your progress was not changed."
 },
 "PUP_ACCOUNT_UPDATE_FAILED": {
  "category": "server",
  "support": "Saving the account changes failed on the server. Check the pup-web-auth logs.",
  "user": "Your changes could not be saved. Try again."
 },
 "PUP_ACTION_INVALID": {
  "category": "user",
  "support": "The request was malformed. Likely an app bug or tampering, not a user mistake.",
  "user": "That action was not valid. Refresh the page and try again."
 },
 "PUP_AUTH_REQUIRED": {
  "category": "account",
  "help": {
   "href": "/account",
   "label": "Go to sign in"
  },
  "support": "Session missing or expired. Ask them to log in again.",
  "user": "Sign in to your Paw ID to continue."
 },
 "PUP_BACKEND_NOT_CONFIGURED": {
  "category": "server",
  "plain": "Server not configured",
  "support": "Vercel is missing backend configuration. Check the deployment env.",
  "user": "The server is not configured."
 },
 "PUP_CASINO_ANDROID_ROUND_PENDING": {
  "category": "account",
  "support": "A previous Android casino round is still pending settlement.",
  "user": "A casino round is still finishing. Wait a moment and try again."
 },
 "PUP_CASINO_RECOVERY_UNAVAILABLE": {
  "category": "server",
  "support": "Casino round recovery failed on the server. Check the pup-web-auth logs.",
  "user": "Casino recovery is unavailable right now. Try again shortly."
 },
 "PUP_CATALOG_UNAVAILABLE": {
  "category": "server",
  "support": "The game catalog could not be loaded from the server.",
  "user": "Game data could not be loaded. Try again shortly."
 },
 "PUP_CLOUD_UNAVAILABLE": {
  "category": "server",
  "support": "Generic cloud fallback error on the client. Check which call failed in the logs.",
  "user": "Puppy Clicker cloud is temporarily unavailable. Try again shortly."
 },
 "PUP_CLOUD_WRITE_UNAVAILABLE": {
  "category": "server",
  "support": "Cloud save write failed on the server. Check the pup-web-auth logs.",
  "user": "Cloud progress could not be saved right now. Try again shortly."
 },
 "PUP_CONTACT_EMAIL_INVALID": {
  "category": "user",
  "plain": "The contact email address is not valid",
  "support": "The contact email address is not valid.",
  "user": "Enter a valid email address — a verified email is required for every Paw ID."
 },
 "PUP_CONTACT_INVALID": {
  "category": "user",
  "plain": "The contact email address is not valid",
  "support": "The contact email address is not valid.",
  "user": "Enter a valid email address — a verified email is required for every Paw ID."
 },
 "PUP_CREDENTIAL_ALREADY_LINKED": {
  "category": "account",
  "support": "Account already has credentials linked; a second password setup was attempted.",
  "user": "This Paw ID already has a password login."
 },
 "PUP_CREDENTIAL_EMAIL_MISSING": {
  "category": "account",
  "help": {
   "href": "/recovery",
   "label": "Account recovery"
  },
  "support": "No email on file for this account, so recovery/setup cannot proceed.",
  "user": "No email is on file for this account. Use account recovery or contact support."
 },
 "PUP_CREDENTIAL_LINK_FAILED": {
  "category": "server",
  "support": "Server failed while linking the credentials to the account. Check the pup-web-auth logs.",
  "user": "Sign-in setup could not finish. Try again shortly."
 },
 "PUP_CREDENTIAL_LOOKUP_FAILED": {
  "category": "server",
  "support": "Server failed while looking up the login credentials record. Check the pup-web-auth logs.",
  "user": "Sign-in is temporarily unavailable. Try again shortly."
 },
 "PUP_DATA_UNAVAILABLE": {
  "category": "server",
  "plain": "Data unavailable",
  "support": "A data read failed. Check Supabase status and the API logs.",
  "user": "The service could not load its data."
 },
 "PUP_DISCORD_ALREADY_LINKED": {
  "category": "account",
  "plain": "That Discord account is already linked to a Paw ID",
  "support": "That Discord account is already linked to a Paw ID.",
  "user": "This Discord account is already linked to another Paw ID. Sign in with the original account or contact support; no data was changed."
 },
 "PUP_DISCORD_EMAIL_UNAVAILABLE": {
  "category": "account",
  "support": "Discord did not give an email for this user, and signup needs one. They may need to add/verify an email on Discord.",
  "user": "Discord did not supply a verified email address. Uncheck Import Discord email and continue."
 },
 "PUP_DISCORD_CODE_EXPIRED": {
  "category": "account",
  "support": "Discord rejected the login code as expired, reused or redirect-mismatched (invalid_grant). Ask them to start Discord sign-in again.",
  "user": "That Discord sign-in code expired or was already used. Please try signing in with Discord again."
 },
 "PUP_DISCORD_EXCHANGE_FAILED": {
  "category": "server",
  "support": "Exchanging the Discord login code failed on the server (invalid_client or Discord outage). Check paw-id-auth logs for Discord's error; the Discord app credentials or its Public Client setting may be wrong.",
  "user": "Discord sign-in could not finish because of a server setup problem. Try again shortly or contact support."
 },
 "PUP_DISCORD_LINK_UNAVAILABLE": {
  "category": "server",
  "support": "Discord linking failed on the server side. Check the pup-web-auth logs.",
  "user": "Discord linking is temporarily unavailable. Your existing Paw ID and progress are unchanged."
 },
 "PUP_DISCORD_PROFILE_FAILED": {
  "category": "server",
  "support": "Fetching the Discord profile failed on the server (Discord API side).",
  "user": "Discord sign-in could not finish. Try again shortly."
 },
 "PUP_DISCORD_PROFILE_INVALID": {
  "category": "account",
  "support": "Discord returned an incomplete profile. Ask them to retry the Discord login.",
  "user": "Discord did not return a complete profile. Try Discord sign-in again."
 },
 "PUP_DISCORD_PROFILE_SYNC_FAILED": {
  "category": "server",
  "support": "Saving the Discord profile onto the account failed on the server.",
  "user": "Discord profile sync is temporarily unavailable. Retry sign-in."
 },
 "PUP_DISCORD_SIGNUP_EXPIRED": {
  "category": "account",
  "plain": "The Discord signup link expired",
  "support": "The Discord signup link expired. Start the Discord signup again.",
  "user": "Discord registration expired. Choose Create Account and reconnect Discord to start again."
 },
 "PUP_DISCORD_TICKET_SECRET_UNAVAILABLE": {
  "category": "server",
  "support": "Server configuration for Discord ticket linking is unavailable.",
  "user": "Support ticket linking is unavailable right now."
 },
 "PUP_DISPLAY_NAME_INVALID": {
  "category": "user",
  "plain": "The display name did not pass validation",
  "support": "The display name did not pass validation.",
  "user": "Display name must be 1–30 characters: letters, numbers, spaces, . _ ’ or -."
 },
 "PUP_EMAIL_UNVERIFIED": {
  "category": "account",
  "support": "Email address is not verified yet. Ask them to use the verification email.",
  "user": "Please verify your email, then sign in."
 },
 "PUP_ENFORCEMENT_UNAVAILABLE": {
  "category": "server",
  "support": "The ban/enforcement check could not run, so the login was refused to be safe. Check the enforcement side and pup-web-auth logs.",
  "user": "Sign-in could not be verified. Try again shortly."
 },
 "PUP_GAMEPLAY_ACTION_INVALID": {
  "category": "user",
  "support": "Invalid gameplay action sent by the client (app bug or tampering).",
  "user": "That gameplay action is not valid."
 },
 "PUP_GAMEPLAY_REJECTED": {
  "category": "account",
  "support": "Gameplay action rejected by server rules (fair play or state).",
  "user": "That gameplay action was not accepted. Refresh and try again."
 },
 "PUP_ID_INVALID": {
  "category": "user",
  "support": "An ID failed format validation (app bug or tampering).",
  "user": "Something was wrong with that request. Refresh the page and try again."
 },
 "PUP_JOIN_SOURCE_INVALID": {
  "category": "user",
  "support": "Invalid join-source value sent by the client (app bug or tampering).",
  "user": "That signup option is not valid. Refresh the page and try again."
 },
 "PUP_LEGAL_ACCEPTANCE_REQUIRED": {
  "category": "account",
  "support": "The user must accept the current terms/privacy policy before continuing.",
  "user": "Accept both legal documents to register."
 },
 "PUP_NEEDS_REST": {
  "category": "account",
  "support": "Gameplay energy rule: the puppy must rest.",
  "user": "This puppy needs rest before playing again."
 },
 "PUP_NOTIFICATIONS_UNAVAILABLE": {
  "category": "server",
  "support": "Notifications service failed on the server. Check the pup-web-auth logs.",
  "user": "Notifications are temporarily unavailable."
 },
 "PUP_NOTIFICATION_ACTION_INVALID": {
  "category": "user",
  "support": "Malformed notification request (app bug or tampering).",
  "user": "That notification action is not valid."
 },
 "PUP_NOTIFICATION_ID_INVALID": {
  "category": "user",
  "support": "Malformed notification request (app bug or tampering).",
  "user": "That notification is not valid."
 },
 "PUP_OPERATION_ID_INVALID": {
  "category": "user",
  "support": "Gameplay operation id failed validation (app bug or tampering).",
  "user": "That action could not be recorded. Restart the app and try again."
 },
 "PUP_OPERATION_ID_REUSED": {
  "category": "account",
  "support": "Duplicate gameplay operation id; the action was already applied.",
  "user": "That action was already recorded. Refresh to see your latest progress."
 },
 "PUP_OPERATION_LEDGER_UNAVAILABLE": {
  "category": "server",
  "support": "The gameplay ledger is unavailable on the server. Check the pup-web-auth logs.",
  "user": "Progress could not be saved right now. Try again shortly."
 },
 "PUP_OWNER_DEVICE_UNAVAILABLE": {
  "category": "account",
  "support": "The registered Android owner installation is unavailable. Direct them to the Android app or recovery.",
  "user": "Your Android PupEye owner installation is unavailable. Open the registered Android app or use account recovery."
 },
 "PUP_PASSWORD_COMPLEXITY_REQUIRED": {
  "category": "user",
  "plain": "Password is too weak",
  "support": "Password is too weak. It needs to meet the strength rules shown on the signup form.",
  "user": "Password must contain an uppercase letter, a lowercase letter, a number and a special character (8–128 characters)."
 },
 "PUP_PASSWORD_INVALID": {
  "category": "user",
  "plain": "The password was rejected",
  "support": "The password was rejected. Ask them to re-enter it carefully.",
  "user": "Password must contain 8–128 characters."
 },
 "PUP_PASSWORD_LOGIN_DISABLED": {
  "category": "server",
  "support": "Password authentication is disabled in Supabase Auth configuration.",
  "user": "Password sign-in is unavailable right now; use Discord sign-in."
 },
 "PUP_PASSWORD_SETUP_UNAVAILABLE": {
  "category": "server",
  "support": "Password setup path is unavailable (configuration). Discord sign-in still works.",
  "user": "Password registration is unavailable; Discord sign-in remains available."
 },
 "PUP_PREFERENCES_INVALID": {
  "category": "user",
  "support": "Synced preference payload failed the allowlist validation. Likely an app bug or tampering.",
  "user": "Those preferences could not be synced. Your settings on this device were not changed."
 },
 "PUP_PREFERENCES_UNAVAILABLE": {
  "category": "server",
  "support": "Account preference sync storage is unavailable. Check the player_preferences migration and pup-web-auth logs.",
  "user": "Preference sync is temporarily unavailable. Your settings on this device still work."
 },
 "PUP_RECOVERY_EMAIL_SYNC_UNAVAILABLE": {
  "category": "server",
  "support": "The recovery email could not be saved on the server. Check the pup-web-auth logs.",
  "user": "Account recovery is temporarily unavailable. Try again shortly."
 },
 "PUP_REDEEM_ALREADY": {
  "category": "user",
  "plain": "Puppy Code already redeemed",
  "support": "Each Puppy Code can be redeemed once per account. The earlier redemption is in their Rewards HQ history.",
  "user": "You already redeemed this Puppy Code."
 },
 "PUP_REDEEM_INVALID": {
  "category": "user",
  "plain": "Puppy Code not found",
  "support": "No code with that hash exists in the registry. The player may have mistyped it; codes match exactly, including capitalization.",
  "user": "That Puppy Code doesn't exist. Check the code and try again."
 },
 "PUP_REDEEM_RESTRICTED": {
  "category": "account",
  "plain": "Puppy Code restricted",
  "support": "The code carries a restriction (for example DEV_ONLY) that this account does not satisfy, or an unknown registry flag.",
  "user": "This Puppy Code can't be redeemed on this account."
 },
 "PUP_REDEEM_UNAVAILABLE": {
  "category": "user",
  "plain": "Puppy Code not active",
  "support": "The code is disabled, not started yet, or expired in the registry.",
  "user": "This Puppy Code isn't active right now."
 },
 "PUP_REFERRALS_UNAVAILABLE": {
  "category": "server",
  "support": "Referrals service failed on the server. Check the pup-web-auth logs.",
  "user": "Referrals are temporarily unavailable."
 },
 "PUP_REQUEST_INVALID": {
  "category": "user",
  "support": "The request was malformed. Likely an app bug or tampering, not a user mistake.",
  "user": "That request was not valid. Refresh the page and try again."
 },
 "PUP_REWARD_UNAVAILABLE": {
  "category": "server",
  "support": "Reward claim failed on the server or the reward is not active.",
  "user": "That reward is not available right now."
 },
 "PUP_SERVICE_UNAVAILABLE": {
  "category": "server",
  "plain": "Service unavailable",
  "support": "A backend call failed. Check Supabase status and the API logs.",
  "user": "The service is temporarily unavailable."
 },
 "PUP_SESSIONS_UNAVAILABLE": {
  "category": "server",
  "plain": "Sessions unavailable",
  "support": "Session list or removal failed on the server. Check the pup-web-auth logs.",
  "user": "Sessions are temporarily unavailable. Try again shortly."
 },
 "PUP_SESSION_ID_INVALID": {
  "category": "user",
  "plain": "Invalid session",
  "support": "The session ID failed validation (app bug or tampering).",
  "user": "That session reference is not valid."
 },
 "PUP_SESSION_NOT_FOUND": {
  "category": "user",
  "plain": "Session not found",
  "support": "The session does not belong to this account or no longer exists.",
  "user": "That session was not found. It may already have been removed."
 },
 "PUP_SIGNIN_INVALID": {
  "category": "account",
  "help": {
   "href": "/recovery",
   "label": "Account recovery"
  },
  "plain": "Wrong username or password",
  "support": "Wrong username or password. Ask them to check caps and typos, or use account recovery.",
  "user": "Wrong username or password."
 },
 "PUP_SIGNUP_LIMIT_UNAVAILABLE": {
  "category": "server",
  "support": "The signup limit check could not run on the server, so signup was refused. Check the pup-web-auth logs.",
  "user": "Registration is temporarily unavailable. Try again later."
 },
 "PUP_SIGNUP_RATE_LIMIT": {
  "category": "account",
  "plain": "Too many signups from this connection",
  "support": "Too many signups from this connection. Ask them to wait a while and try again.",
  "user": "Too many registrations right now. Try again later."
 },
 "PUP_SIGNUP_UNAVAILABLE": {
  "category": "server",
  "support": "Signup is down on the server side right now. Check the pup-web-auth logs.",
  "user": "Paw ID registration is temporarily unavailable."
 },
 "PUP_TAP_RATE_LIMIT": {
  "category": "account",
  "plain": "Too many attempts in a short time",
  "support": "Too many attempts in a short time. Ask them to wait a bit and retry.",
  "user": "Too many attempts right now. Wait a bit and try again."
 },
 "PUP_USERNAME_INVALID": {
  "category": "user",
  "plain": "Username does not meet the rules",
  "support": "Username does not meet the rules (3-20 letters, numbers, _ or -).",
  "user": "Username must contain 3–20 letters, digits, underscores or hyphens."
 },
 "PUP_USERNAME_TAKEN": {
  "category": "user",
  "help": {
   "href": "/account",
   "label": "Go to sign in"
  },
  "plain": "That username is already registered",
  "support": "That username is already registered. If it is theirs, they should log in instead of signing up.",
  "user": "That Paw ID username is already registered."
 },
 "USERNAME_EXISTS_RATE_LIMITED": {
  "category": "user",
  "plain": "Too many username checks",
  "support": "The sign-in username-exists check exceeded its per-IP limit (30 in 10 minutes). The clients stay silent and sign-in is unaffected.",
  "user": "Too many username checks. Wait a few minutes, then try again."
 },
 "PUP_WEB_ACCOUNT_SETUP_FAILED": {
  "category": "server",
  "support": "Server failed while creating or finishing the account. Check the pup-web-auth logs at this time.",
  "user": "Account setup could not finish. Try again; if it keeps happening, contact support."
 },
 "PUP_WEB_AUTH_LINK_CONFLICT": {
  "category": "account",
  "support": "Login is tied to a different account. Linking conflict, needs manual review.",
  "user": "This sign-in is tied to a different Paw ID. Contact support; no data was changed."
 },
 "PUP_WEB_AUTH_UNAVAILABLE": {
  "category": "server",
  "support": "The auth function itself failed (this is the catch-all code, so the real exception is only in the server logs). Open Supabase, Edge Functions, pup-web-auth, Logs, and look at this exact time.",
  "user": "Paw ID sign-in is temporarily unavailable. Try again shortly."
 },
 "PUP_WEB_ORIGIN_NOT_ALLOWED": {
  "category": "user",
  "support": "Sign-in attempted from a web address that is not approved. Direct them to the real site.",
  "user": "Sign in at https://puppy-clicker.vercel.app. This website address is not approved for Discord sign-in."
 },
 "PUP_WEB_SAVE_UNAVAILABLE": {
  "category": "server",
  "support": "Web cloud save is unavailable on the server. Check the pup-web-auth logs.",
  "user": "Cloud progress could not be saved right now. Try again shortly."
 },
 "PUP_WEB_SESSION_INVALID": {
  "category": "account",
  "support": "The browser could not store the session (storage blocked or cleared). Ask them to allow site storage and retry in the same browser.",
  "user": "The sign-in session could not be saved. Allow website storage and start sign-in again in the same browser."
 },
 "PUP_WEB_SESSION_UNAVAILABLE": {
  "category": "server",
  "support": "Server could not create a login session. Usually a Supabase Auth problem; check the pup-web-auth logs.",
  "user": "Sign-in could not finish. Try again shortly."
 },
 "RECOVERY_DETAILS_INVALID": {
  "category": "user",
  "support": "Recovery request details failed validation.",
  "user": "Those recovery details were not accepted. Check them and try again."
 },
 "RECOVERY_RATE_LIMITED": {
  "category": "account",
  "support": "Recovery rate limit hit for this user/IP.",
  "user": "Too many recovery requests. Wait a while and try again."
 },
 "RECOVERY_REFERENCE_INVALID": {
  "category": "account",
  "support": "Recovery reference does not match a request.",
  "user": "That recovery reference was not found. Check it and try again."
 },
 "RECOVERY_UNAVAILABLE": {
  "category": "server",
  "support": "Recovery service failed on the server. Check the pup-recovery logs.",
  "user": "Account recovery is temporarily unavailable. Try again shortly."
 },
 "REGISTERED_PUP_ACCOUNT_REQUIRED": {
  "category": "user",
  "plain": "No registered account",
  "support": "The target player never registered a web account.",
  "user": "This player does not have a registered Paw ID."
 },
 "RELAY_CONSUMED": {
  "category": "account",
  "support": "Discord relay link was already consumed.",
  "user": "That sign-in link was already used. Start sign-in again."
 },
 "RELAY_EXPIRED_OR_UNAUTHORIZED": {
  "category": "account",
  "support": "Discord relay link expired or not authorized.",
  "user": "That sign-in link expired. Start sign-in again."
 },
 "RELAY_NOT_AVAILABLE": {
  "category": "account",
  "support": "Discord relay session not found (expired or already used).",
  "user": "That sign-in link is no longer available. Start sign-in again."
 },
 "RELAY_START_CONFLICT": {
  "category": "account",
  "support": "A Discord relay session is already active for this user.",
  "user": "Sign-in is already in progress. Finish that one or wait a moment."
 },
 "RELAY_UNAVAILABLE": {
  "category": "server",
  "support": "Discord relay failed on the server. Check the pup-web-discord-relay logs.",
  "user": "Discord sign-in is temporarily unavailable. Try again shortly."
 },
 "REQUEST_ALREADY_PENDING": {
  "category": "user",
  "plain": "Request already pending",
  "support": "A duplicate request exists and is awaiting review.",
  "user": "A request is already pending."
 },
 "REQUEST_COOLDOWN": {
  "category": "user",
  "plain": "Request cooldown",
  "support": "A cooldown is active for this request type.",
  "user": "Please wait before sending another request."
 },
 "REQUEST_FAILED": {
  "category": "server",
  "plain": "Request failed",
  "support": "The request write failed. Check the API logs if it persists.",
  "user": "That request could not be completed."
 },
 "REQUEST_INVALID": {
  "category": "user",
  "support": "Malformed request (app bug or tampering).",
  "user": "That request was not valid. Refresh and try again."
 },
 "REQUEST_NOT_PENDING": {
  "category": "user",
  "plain": "Request not pending",
  "support": "The request was already accepted, declined, or expired.",
  "user": "That request is no longer pending."
 },
 "REQUEST_TOO_LARGE": {
  "category": "user",
  "plain": "Request too large",
  "support": "The request body exceeds the size limit.",
  "user": "That request is too large."
 },
 "REVIEW_CONFLICT": {
  "category": "user",
  "plain": "Review conflict",
  "support": "Concurrent modification of the review record.",
  "user": "This review state changed. Refresh and try again."
 },
 "REVIEW_REQUIRED": {
  "category": "account",
  "support": "Account or installation is flagged review/blocked in PupEye. Work the review queue, then clear the status.",
  "user": "Your account needs a Support review before you can continue. Contact Puppy Clicker support."
 },
 "REWARD_NOT_FOUND": {
  "category": "account",
  "support": "Reward id does not exist (expired event?).",
  "user": "That reward was not found. It may have ended."
 },
 "RNG_RANGE": {
  "category": "server",
  "support": "Internal RNG range error. Needs a developer look if it repeats.",
  "user": "That game round could not be completed. Your balance is unchanged."
 },
 "ROLE_CHANGED_CONCURRENTLY": {
  "category": "user",
  "plain": "Role changed concurrently",
  "support": "Concurrent role change detected during the update.",
  "user": "This account's role was changed. Refresh and try again."
 },
 "SAVE_GENERATION_INVALID": {
  "category": "user",
  "plain": "Invalid save generation",
  "support": "The save/economy generation value failed validation in pupeye-sync or pupeye-transaction.",
  "user": "That save data is not valid. Restart the app and try again."
 },
 "SAVE_ROLLBACK": {
  "category": "account",
  "plain": "Older save rejected",
  "support": "The client submitted a save generation older than the newest one PupEye has seen; the installation is flagged for review. Also written as an audit event code before the throw.",
  "user": "An older save was rejected to protect your progress. Contact Support if this is a legitimate recovery."
 },
 "SCHEDULE_FORMAT": {
  "category": "server",
  "support": "Stored schedule format is invalid (internal data problem).",
  "user": "Schedule data could not be read."
 },
 "SCHEDULE_TOO_BIG": {
  "category": "user",
  "support": "Schedule payload exceeded the server limit.",
  "user": "That schedule is too large to save."
 },
 "SCHEDULE_UNAVAILABLE": {
  "category": "server",
  "support": "Schedule service failed on the server.",
  "user": "Schedules are temporarily unavailable."
 },
 "SERVER_UNAVAILABLE": {
  "category": "server",
  "plain": "Server unavailable",
  "support": "A backend call failed. Check Supabase status and the API logs.",
  "user": "The server is temporarily unavailable."
 },
 "SESSION_ID_INVALID": {
  "category": "user",
  "plain": "Invalid session",
  "support": "The session ID failed validation.",
  "user": "That session reference is not valid."
 },
 "SIGN_IN_REQUIRED": {
  "category": "account",
  "plain": "Sign-in required",
  "support": "The API request had no valid session token.",
  "user": "Sign in to your Paw ID to continue."
 },
 "STAFF_ACCESS_REQUIRED": {
  "category": "account",
  "plain": "Staff access required",
  "support": "The account lacks a staff role.",
  "user": "You do not have access to the Puppy Clicker administration dashboard."
 },
 "STATE_INVALID": {
  "category": "account",
  "support": "Server state did not match the action (stale client state).",
  "user": "That action is out of date. Refresh and try again."
 },
 "SUBMISSION_NOT_FOUND": {
  "category": "user",
  "plain": "Submission not found",
  "support": "No creator submission matches the reference.",
  "user": "That submission could not be found."
 },
 "SUPPORT_ACTION_INVALID": {
  "category": "user",
  "plain": "Invalid support action",
  "support": "Unknown action sent to pupeye-support-migrate (staff tooling bug or tampering).",
  "user": "That PupEye support action is not valid."
 },
 "SUPPORT_ACTION_NOT_ALLOWED": {
  "category": "account",
  "plain": "Support action not allowed",
  "support": "The requested action is outside the Support panel allowlist.",
  "user": "That support action is not allowed."
 },
 "SUPPORT_QUEUE_UNAVAILABLE": {
  "category": "server",
  "support": "The support queue could not be written on the server. Check the pup-recovery logs.",
  "user": "Support requests are temporarily unavailable. Try again shortly."
 },
 "SUPPORT_STATUS_UNAVAILABLE": {
  "category": "server",
  "support": "Support status lookup failed on the server. Check the pup-recovery logs.",
  "user": "Support request status is temporarily unavailable. Try again shortly."
 },
 "SUSPENSION_EXPIRY_REQUIRED": {
  "category": "user",
  "plain": "Suspension end required",
  "support": "Temporary restrictions require an end time.",
  "user": "Choose when this suspension should end."
 },
 "SYSTEM_ACCOUNT_PROTECTED": {
  "category": "account",
  "plain": "Official account protected",
  "support": "The target is a protected official account (is_protected). Bans, role changes, erasure, migration, sign-in, identity changes, gifts, trades and referral earning are blocked; only the owner unlock workflow in the protection migration can lift it.",
  "user": "This is an official Puppy Clicker account and it is protected, so that action is not allowed."
 },
 "TARGET_NOT_ACTIVE": {
  "category": "user",
  "plain": "Target not active",
  "support": "The target account is not in active status.",
  "user": "That account is not active."
 },
 "TARGET_NOT_FOUND": {
  "category": "user",
  "plain": "Target not found",
  "support": "No account matches the target reference.",
  "user": "That account could not be found."
 },
 "UNSAFE_KOTLIN_NUMBER": {
  "category": "account",
  "support": "Android save contains an unsafe number value (validation).",
  "user": "That save data could not be accepted. Reload from cloud backup."
 },
 "UNSAFE_SAVE_NUMBER": {
  "category": "account",
  "support": "Save contains an unsafe number value (validation).",
  "user": "That save data could not be accepted. Reload from cloud backup."
 },
 "UNSUPPORTED_CASINO_GAME": {
  "category": "user",
  "support": "Unsupported casino game requested.",
  "user": "That casino game is not available."
 },
 "UNSUPPORTED_KOTLIN_SAVE": {
  "category": "account",
  "support": "Unsupported Android save version.",
  "user": "That Android save format is not supported. Update the app and try again."
 },
 "VERIFICATION_ID_INVALID": {
  "category": "user",
  "plain": "Invalid verification request",
  "support": "The Discord DM verification id was missing or malformed.",
  "user": "That verification request is no longer valid. Send a new Discord DM verification."
 },
 "VERIFICATION_MISMATCH": {
  "category": "account",
  "plain": "Verification belongs to another account",
  "support": "The Discord account on this verification does not match the Discord account linked to the signed-in Paw ID.",
  "user": "That verification belongs to a different Discord account. Start a new verification."
 },
 "VERIFY_RATE_LIMITED": {
  "category": "user",
  "plain": "Too many verification attempts",
  "support": "The player exceeded the Discord DM verification start limit (5 per IP or 3 per Discord ID in 10 minutes).",
  "user": "Too many verification attempts. Wait a few minutes, then try again."
 },
 "WEB_CROSSPLAY_GAMEPLAY": {
  "category": "account",
  "support": "Web cross-play gameplay wrapper error.",
  "user": "That gameplay action could not be completed. Try again."
 },
 "WEB_SAVE_CONFLICT": {
  "category": "account",
  "support": "Web cloud save revision conflict (RPC). Same handling as CLOUD_SAVE_CONFLICT.",
  "user": "Your cloud progress changed on another device. Reload before playing so nothing is overwritten."
 },
 "GOLDEN_PAW_HUNT_TOO_FAST": {
  "category": "user",
  "plain": "Golden Paw Hunt claimed too fast",
  "support": "Golden Paw Hunt claim arrived before the minimum hunt time from the server-recorded start.",
  "user": "That was too fast \u2014 find the gold paws first, then claim."
 },
 "GOLDEN_PAW_HUNT_UNAVAILABLE": {
  "category": "server",
  "plain": "Golden Paw Hunt unavailable",
  "support": "Golden Paw Hunt RPC failed or migration not applied yet. Check pup_golden_paw_hunt functions.",
  "user": "The Golden Paw Hunt is temporarily unavailable. Try again shortly."
 },
 "NEW_YEAR_CLAIM_CLOSED": {
  "category": "user",
  "plain": "New Year claim window closed",
  "support": "Midnight Paw Drop claim outside Jan 1 12:00 AM\u2013Jan 2 11:59 PM in the submitted timezone.",
  "user": "The Midnight Paw Drop is not open in your timezone right now."
 },
 "NEW_YEAR_TIMEZONE_INVALID": {
  "category": "user",
  "plain": "Invalid timezone",
  "support": "Client sent a timezone name the server could not resolve.",
  "user": "We could not read your timezone. Refresh and try again."
 },
 "NEW_YEAR_UNAVAILABLE": {
  "category": "server",
  "plain": "New Year claim unavailable",
  "support": "Midnight Paw Drop RPC failed or migration not applied yet. Check pup_new_year_claim.",
  "user": "The Midnight Paw Drop is temporarily unavailable. Try again shortly."
 },
 "ANNOUNCEMENT_UNAVAILABLE": {
  "category": "server",
  "plain": "Announcement unavailable",
  "support": "Announcement row lookup failed in admin API.",
  "user": "That announcement is temporarily unavailable. Try again shortly."
 },
 "CANNOT_FORCE_SIGN_OUT_STAFF": {
  "category": "account",
  "plain": "Cannot force sign out staff",
  "support": "Support force-sign-out target is staff or the actor themselves.",
  "user": "Staff accounts cannot be force-signed-out from the Support panel."
 },
 "CANNOT_NOTIFY_SELF": {
  "category": "user",
  "plain": "Cannot notify yourself",
  "support": "Support notify target equals the actor.",
  "user": "You cannot send a support notification to yourself."
 },
 "PAW_HUNT_TOO_FAST": {
  "category": "user",
  "plain": "Paw Hunt too fast",
  "support": "Paw Hunt claim arrived faster than the server allows.",
  "user": "That was too fast. Wait a moment and try again."
 },
 "PAW_HUNT_UNAVAILABLE": {
  "category": "server",
  "plain": "Paw Hunt unavailable",
  "support": "Paw Hunt RPC failed or migration not applied yet.",
  "user": "The Paw Hunt is temporarily unavailable. Try again shortly."
 },
 "PRIVACY_ERASURE_ACCOUNT_GONE": {
  "category": "account",
  "plain": "Erasure account gone",
  "support": "Privacy erasure target account no longer exists.",
  "user": "That account no longer exists, so there is nothing to erase."
 },
 "PRIVACY_ERASURE_DEVELOPER_PROTECTED": {
  "category": "account",
  "plain": "Developer erasure protected",
  "support": "Privacy erasure execute blocked for a Developer target.",
  "user": "Developer accounts cannot be erased through this workflow."
 },
 "PRIVACY_ERASURE_DEVELOPER_REQUIRED": {
  "category": "account",
  "plain": "Developer required for erasure",
  "support": "Privacy erasure execute requires the DEVELOPER role.",
  "user": "Only a Developer can complete an account erasure."
 },
 "PRIVACY_ERASURE_NOT_ERASE_REQUEST": {
  "category": "user",
  "plain": "Not an erasure request",
  "support": "Privacy request type is not erase.",
  "user": "That request is not an account erasure request."
 },
 "PRIVACY_ERASURE_SELF_FORBIDDEN": {
  "category": "account",
  "plain": "Cannot erase yourself",
  "support": "Privacy erasure actor equals the target account.",
  "user": "You cannot erase your own account through this workflow."
 },
 "PRIVACY_EXPORT_RATE_LIMITED": {
  "category": "user",
  "plain": "Privacy export rate limited",
  "support": "Privacy data export daily limit reached.",
  "user": "You have reached today's privacy export limit. Try again tomorrow."
 },
 "SUPPORT_ACCESS_REQUIRED": {
  "category": "account",
  "plain": "Support access required",
  "support": "Support panel action requires SUPPORT, ADMIN or DEVELOPER role.",
  "user": "Support access is required for that action."
 },
 "SUPPORT_BACKEND_NOT_CONFIGURED": {
  "category": "server",
  "plain": "Support backend not configured",
  "support": "Support API Supabase configuration is missing.",
  "user": "Support tools are temporarily unavailable. Try again shortly."
 },
 "SUPPORT_DATA_UNAVAILABLE": {
  "category": "server",
  "plain": "Support data unavailable",
  "support": "Support API database or RPC call failed.",
  "user": "Support data is temporarily unavailable. Try again shortly."
 },
 "VPN_BLOCKED": {
  "category": "account",
  "plain": "VPN detected",
  "support": "ProxyCheck flagged the connection as VPN, proxy or Tor; sitewide gate served the VPN error screen. Not a ban \u2014 no account action taken.",
  "user": "Puppy Clicker can't verify your timezone or region while a VPN, proxy or Tor connection is on. Turn it off, wait about a minute, then check again. Your puppies and progress are safe \u2014 this is not a ban."
 }
};
export function authErrorUser(code,fallback){const e=AUTH_ERRORS[code];return e?e.user:fallback;}
export function authErrorHelp(code){const e=AUTH_ERRORS[code];return e&&e.help?e.help:null;}
