// Shared Puppy Clicker error catalog for the whole site (auth, gameplay,
// cloud save, exchange, recovery, PupEye). GENERATED from one definition
// with supabase/functions/_shared/auth-errors.ts - the contract test in
// tests/auth-error-catalog.test.js keeps both copies and every error code
// thrown by any Edge Function in sync. Do not edit one copy alone.
// user: shown to the player. support: support-agent guidance. plain: short
// headline for logs. category: user | account | server. help: self-help link.
export const AUTH_ERRORS={
 "ACTION_INVALID": {
  "category": "user",
  "support": "Unknown or malformed action sent by the client.",
  "user": "That action is not valid. Refresh and try again."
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
 "BAD_SLOT_WEIGHTS": {
  "category": "server",
  "support": "Server configuration error in slot weights. Needs a developer fix, not support.",
  "user": "That game is temporarily unavailable."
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
 "CARE_ACTION_UNAVAILABLE": {
  "category": "account",
  "support": "Puppy care action unavailable (cooldown or state).",
  "user": "That care action is not available right now."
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
 "DISCORD_CODE_INVALID": {
  "category": "account",
  "support": "The Discord authorization code did not validate (expired or reused). Ask them to restart Discord sign-in.",
  "user": "Discord sign-in could not finish. Start sign-in again."
 },
 "DISCORD_ID_INVALID": {
  "category": "account",
  "support": "Discord returned an invalid account id.",
  "user": "Discord sign-in could not finish. Start sign-in again."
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
 "EVENT_SETTINGS_UNAVAILABLE": {
  "category": "server",
  "support": "Event settings could not be loaded from the server.",
  "user": "Event settings are temporarily unavailable."
 },
 "EXCHANGE_ACCOUNT_UNAVAILABLE": {
  "category": "server",
  "support": "Puppy Exchange request failed. Check the exchange state in the admin/activity view if the user says it looked wrong.",
  "user": "Pup Account link mismatch."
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
  "user": "Sign in to your Pup Account."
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
  "user": "Sign in to your Pup Account."
 },
 "GLOBAL_BANNED": {
  "category": "account",
  "support": "A global PupEye ban is active on this account. The ban details (public reason, expiry) travel with the error; check pupeye_global_bans for the record.",
  "user": "This account is banned. Open your account standing page for the reason, dates and appeal options."
 },
 "INSTALLATION_MISMATCH": {
  "category": "account",
  "support": "Installation id does not match the account link. Possible device/account mix-up.",
  "user": "This app installation does not match the account. Sign in again on this device."
 },
 "INSTALLATION_REVOKED": {
  "category": "account",
  "support": "Installation link was revoked (user or enforcement).",
  "user": "This app installation was unlinked. Sign in again to relink it."
 },
 "INVALID_AFK_HISTORY": {
  "category": "account",
  "support": "AFK history failed validation on the server.",
  "user": "Away earnings could not be calculated. Reopen the app to resync."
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
 "INVALID_GOAL_DEFINITION": {
  "category": "account",
  "support": "Goal definition failed validation on the server.",
  "user": "That goal is not available right now."
 },
 "INVALID_KOTLIN_SAVE": {
  "category": "account",
  "support": "Android (Kotlin) save failed validation on the server.",
  "user": "That save data could not be read. Reload from cloud backup."
 },
 "INVALID_PUPPY_STYLE": {
  "category": "user",
  "support": "Puppy style value failed validation.",
  "user": "That puppy style is not valid."
 },
 "INVALID_SAVE": {
  "category": "account",
  "support": "Save data failed validation on the server.",
  "user": "That save data could not be read. Reload from cloud backup."
 },
 "INVALID_TAP_REWARD": {
  "category": "account",
  "support": "Tap reward failed validation on the server.",
  "user": "That tap reward could not be applied. Your progress is unchanged."
 },
 "METHOD_NOT_ALLOWED": {
  "category": "user",
  "support": "Wrong HTTP method used (client bug).",
  "user": "That request was not allowed. Refresh and try again."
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
 "PUPEYE_WEB_ENFORCEMENT_UNAVAILABLE": {
  "category": "server",
  "support": "The web PupEye gate RPC failed, so the action was refused to be safe. Check pupeye_web_gate and the logs.",
  "user": "Security check is temporarily unavailable. Try again shortly."
 },
 "PUPEYE_WEB_RATE_LIMIT": {
  "category": "account",
  "plain": "Too many attempts in a short time",
  "support": "Web PupEye rate limit hit for this account/action.",
  "user": "Too many actions right now. Slow down and try again in a bit."
 },
 "PUP_ACCOUNT_AUTH_LINK_CONFLICT": {
  "category": "account",
  "support": "Login is tied to a different account. Linking conflict, needs manual review.",
  "user": "This sign-in is tied to a different Pup Account. Contact support; no data was changed."
 },
 "PUP_ACCOUNT_BLOCKED": {
  "category": "account",
  "plain": "This account is blocked",
  "support": "This account is blocked. Check enforcement/ban status before helping further.",
  "user": "Your Pup Account is restricted. Keep this session signed in and open your account to view the ban notice."
 },
 "PUP_ACCOUNT_DETAILS_UNAVAILABLE": {
  "category": "server",
  "support": "Account details could not be loaded from the server. Check the pup-web-auth logs.",
  "user": "Your account details are temporarily unavailable. Try again shortly."
 },
 "PUP_ACCOUNT_DISCORD_ALREADY_LINKED": {
  "category": "account",
  "plain": "That Discord account is already linked to a Pup account",
  "support": "That Discord account is already linked to a Pup account.",
  "user": "Your Pup Account already has a Discord account linked. No changes were made."
 },
 "PUP_ACCOUNT_IDENTITY_CONFLICT": {
  "category": "account",
  "support": "Login is tied to a different account. Identity conflict, needs manual review.",
  "user": "This sign-in is tied to a different Pup Account. Contact support; no data was changed."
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
  "user": "This Discord identity belongs to a previous player record. Use account recovery to link the original Pup Account; a new account cannot claim its data."
 },
 "PUP_ACCOUNT_LINK_UNAVAILABLE": {
  "category": "server",
  "support": "Account linking is unavailable on the server. Check the pup-web-auth logs.",
  "user": "This Pup Account is not ready for Discord linking. Refresh the account page and retry."
 },
 "PUP_ACCOUNT_LOOKUP_FAILED": {
  "category": "server",
  "support": "Server failed while looking the account up in the database. Check pup-web-auth logs and database health.",
  "user": "Your account could not be loaded. Try again shortly."
 },
 "PUP_ACCOUNT_NOT_AVAILABLE": {
  "category": "account",
  "support": "Account is not available for web login (missing or not set up). Needs a manual look.",
  "user": "Your Pup Account is unavailable. Contact Puppy Clicker support."
 },
 "PUP_ACCOUNT_REVIEW_REQUIRED": {
  "category": "account",
  "support": "Account status is review. The user sees the review notice when they sign in; clear or escalate from the admin review queue.",
  "user": "Your Pup Account is under review. PupEye needs Support to review it before you can play. If it has been more than a day, contact support."
 },
 "PUP_ACCOUNT_SESSION_REQUIRED": {
  "category": "account",
  "help": {
   "href": "/account",
   "label": "Go to sign in"
  },
  "support": "Session missing or expired. Ask them to log in again.",
  "user": "Sign in to your existing Pup Account before linking Discord. Your progress was not changed."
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
  "user": "Sign in to your Pup Account to continue."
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
  "user": "Enter a valid optional support contact email."
 },
 "PUP_CONTACT_INVALID": {
  "category": "user",
  "plain": "The contact email address is not valid",
  "support": "The contact email address is not valid.",
  "user": "Enter a valid optional support contact email."
 },
 "PUP_CREDENTIAL_ALREADY_LINKED": {
  "category": "account",
  "support": "Account already has credentials linked; a second password setup was attempted.",
  "user": "This Pup Account already has a password login."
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
 "PUP_DISCORD_ALREADY_LINKED": {
  "category": "account",
  "plain": "That Discord account is already linked to a Pup account",
  "support": "That Discord account is already linked to a Pup account.",
  "user": "This Discord account is already linked to another Pup Account. Sign in with the original account or contact support; no data was changed."
 },
 "PUP_DISCORD_EMAIL_UNAVAILABLE": {
  "category": "account",
  "support": "Discord did not give an email for this user, and signup needs one. They may need to add/verify an email on Discord.",
  "user": "Discord did not supply a verified email address. Uncheck Import Discord email and continue."
 },
 "PUP_DISCORD_EXCHANGE_FAILED": {
  "category": "server",
  "support": "Exchanging the Discord login code failed on the server. Check pup-web-auth logs; could be the Discord API or the app credentials.",
  "user": "Discord sign-in could not finish. Try again shortly."
 },
 "PUP_DISCORD_LINK_UNAVAILABLE": {
  "category": "server",
  "support": "Discord linking failed on the server side. Check the pup-web-auth logs.",
  "user": "Discord linking is temporarily unavailable. Your existing Pup Account and progress are unchanged."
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
 "PUP_RECOVERY_EMAIL_SYNC_UNAVAILABLE": {
  "category": "server",
  "support": "The recovery email could not be saved on the server. Check the pup-web-auth logs.",
  "user": "Account recovery is temporarily unavailable. Try again shortly."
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
  "user": "Pup Account registration is temporarily unavailable."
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
  "user": "That Pup Account username is already registered."
 },
 "PUP_WEB_ACCOUNT_SETUP_FAILED": {
  "category": "server",
  "support": "Server failed while creating or finishing the account. Check the pup-web-auth logs at this time.",
  "user": "Account setup could not finish. Try again; if it keeps happening, contact support."
 },
 "PUP_WEB_AUTH_LINK_CONFLICT": {
  "category": "account",
  "support": "Login is tied to a different account. Linking conflict, needs manual review.",
  "user": "This sign-in is tied to a different Pup Account. Contact support; no data was changed."
 },
 "PUP_WEB_AUTH_UNAVAILABLE": {
  "category": "server",
  "support": "The auth function itself failed (this is the catch-all code, so the real exception is only in the server logs). Open Supabase, Edge Functions, pup-web-auth, Logs, and look at this exact time.",
  "user": "Pup Account sign-in is temporarily unavailable. Try again shortly."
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
 "REQUEST_INVALID": {
  "category": "user",
  "support": "Malformed request (app bug or tampering).",
  "user": "That request was not valid. Refresh and try again."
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
 "STATE_INVALID": {
  "category": "account",
  "support": "Server state did not match the action (stale client state).",
  "user": "That action is out of date. Refresh and try again."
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
 "WEB_CROSSPLAY_GAMEPLAY": {
  "category": "account",
  "support": "Web cross-play gameplay wrapper error.",
  "user": "That gameplay action could not be completed. Try again."
 },
 "WEB_SAVE_CONFLICT": {
  "category": "account",
  "support": "Web cloud save revision conflict (RPC). Same handling as CLOUD_SAVE_CONFLICT.",
  "user": "Your cloud progress changed on another device. Reload before playing so nothing is overwritten."
 }
};
export function authErrorUser(code,fallback){const e=AUTH_ERRORS[code];return e?e.user:fallback;}
export function authErrorHelp(code){const e=AUTH_ERRORS[code];return e&&e.help?e.help:null;}
