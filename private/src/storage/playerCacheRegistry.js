// Player Cache v2 registry: the single inventory of player-cache storage.
// Every persistent player-cache key/category is declared here with its
// schema, TTL, size budget, scope, consent rule and clear category.
// Auth session storage and the gameplay outbox are registered as
// externally-owned: their formats are owned by authStorage.js /
// gameplayOutbox.js and are never migrated or evicted by this layer.
export const PLAYER_CACHE_PREFIX='pc:v2:';
export const PLAYER_CACHE_SCHEMA=2;
const DAY=24*60*60*1000;
const entry=(id,category,legacyKeys,opts={})=>Object.freeze({
 id,category,schema:PLAYER_CACHE_SCHEMA,legacyKeys:Object.freeze(legacyKeys),
 scope:opts.scope||'device', // 'device' | 'account'
 consent:opts.consent||null, // 'customization' | null
 clearable:opts.clearable!==false,
 protected:opts.protected===true, // never evicted, never category-cleared
 externallyOwned:opts.externallyOwned===true,
 syncCritical:opts.syncCritical===true, // mirrored for first-paint sync reads
 ttlMs:opts.ttlMs??null,
 maxBytes:opts.maxBytes??65536,
 accountSync:opts.accountSync===true,
});
export const PLAYER_CACHE_REGISTRY=Object.freeze([
 entry('webPreferences','customization',['puppy-clicker:web-preferences:v1'],
  {consent:'customization',syncCritical:true,maxBytes:16384,accountSync:true}),
 entry('language','customization',['puppy-clicker:language:v1'],
  {consent:'customization',syncCritical:true,maxBytes:256,accountSync:true}),
 entry('girlVersion','customization',['pup-girl-version'],
  {syncCritical:true,maxBytes:32768,accountSync:true}),
 entry('notificationPanel','notificationDisplay',['pup-notifications-panel'],
  {syncCritical:true,maxBytes:256}),
 entry('notificationUi','notificationDisplay',['puppy-clicker-notification-ui:v1:'],
  {scope:'account',maxBytes:65536}),
 entry('qolViewState','qol',['puppy-clicker:qol-view-state:v1'],{maxBytes:32768}),
 // Favorites already sync via the cloud-save 'favorite' intent; the
 // local list is a device cache only (no second source of truth).
 entry('qolFavorites','qol',['puppy-clicker:qol-favorite-puppies:v1'],
  {maxBytes:32768}),
 entry('qolRecentPuppies','qol',['puppy-clicker:qol-recent-puppies:v1'],{maxBytes:8192}),
 entry('qolRecentSearches','qol',['puppy-clicker:qol-recent-searches:v1'],{maxBytes:8192}),
 // Dismissal state is syncCritical: migration deletes the legacy
 // localStorage keys, so the bootstrap mirror is what lets a dismissed
 // popup stay dismissed on first paint (2026-12-21 overlap report).
 entry('qolWhatsNewSeen','qol',['puppy-clicker:qol-whats-new-seen:v1'],{syncCritical:true,maxBytes:256}),
 entry('qolInstallDismissed','qol',['puppy-clicker:qol-install-dismissed:v1'],{syncCritical:true,maxBytes:256}),
 entry('qolPerfDismissed','qol',['puppy-clicker:qol-perf-dismissed:v1'],{syncCritical:true,maxBytes:256}),
 entry('qolOnboarding','qol',['puppy-clicker:qol-onboarding:v1'],{syncCritical:true,maxBytes:8192}),
 entry('qolNotificationPrefs','qol',['puppy-clicker:qol-notification-prefs:v1'],
  {maxBytes:4096,accountSync:true}),
 entry('inviteLinkStyle','qol',['pup-invite-link-style'],{maxBytes:256}),
 // Overlay guide/hunt/help progress. syncCritical so a finished guide
 // never resurrects on first paint (same lesson as qolOnboarding).
 entry('pupOverlay','qol',['puppy-clicker:pup-overlay:v1'],
  {syncCritical:true,maxBytes:8192}),
 entry('christmasBannerDismissed','qol',['pup-christmas-banner-dismissed'],
  {maxBytes:512,ttlMs:90*DAY}),
 entry('announcementDismissed','qol',['pup-announcement-dismissed'],
  {maxBytes:512,ttlMs:90*DAY}),
 // Legacy Android-app offer: registered only so migration and Privacy
 // Center clearing still cover it. The Web App offer below has its own
 // keys, so dismissing the old Android popup never hides the new one.
 entry('androidBannerLastSeen','appReminder',['puppy_android_install_last_seen_v1'],
  {syncCritical:true,maxBytes:512}),
 entry('androidBannerDismissed','appReminder',['puppy_android_install_no_thanks_v1'],
  {syncCritical:true,maxBytes:512}),
 entry('webAppInstallLastSeen','appReminder',['puppy_webapp_install_last_seen_v1'],
  {syncCritical:true,maxBytes:512}),
 entry('webAppInstallDismissed','appReminder',['puppy_webapp_install_no_thanks_v1'],
  {syncCritical:true,maxBytes:512}),
 entry('roster','contentCache',['puppy-clicker:roster:read-only:v2'],
  {ttlMs:DAY,maxBytes:2*1024*1024}),
 entry('monthlyRewards','contentCache',['puppy_monthly_rewards_v1'],
  {ttlMs:15*60*1000,maxBytes:512*1024}),
 entry('creatorDraft','creatorDraft',['pup-creator-draft-v2','pup-creator-draft-v1'],
  {maxBytes:4*1024*1024}),
 entry('creatorDraftSavedAt','creatorDraft',['pup-creator-draft-v2-saved-at'],
  {maxBytes:256}),
 entry('guestSave','guestSave',['puppy-clicker:react-native:guest:v1'],
  {protected:true,clearable:false,maxBytes:2*1024*1024}),
 // Externally owned: registered for diagnostics/protection only.
 entry('gameplayOutbox','gameplayOutbox',[],
  {protected:true,clearable:false,externallyOwned:true,scope:'account',maxBytes:Infinity}),
 entry('authSession','authSession',[],
  {protected:true,clearable:false,externallyOwned:true,maxBytes:Infinity}),
 entry('cookieChoice','cookieDecision',['puppy-clicker:cookie-choice:v1'],
  {externallyOwned:true,maxBytes:1024}),
 // Ephemeral / session-owned keys: registered so the inventory is
 // complete; owned by sessionDuration/webActivity/OAuth flows, never
 // migrated, evicted or category-cleared by the cache layer. Public
 // computer mode keeps its token + choice in sessionStorage only.
 entry('sessionChoice','authSession',['pup-session-choice-v1'],
  {externallyOwned:true,clearable:false,maxBytes:256}),
 entry('sessionMode','authSession',['pup-session-mode-v1'],
  {externallyOwned:true,clearable:false,maxBytes:256}),
 entry('pendingSessionChoice','ephemeral',['pup-pending-session-choice-v1'],
  {externallyOwned:true,clearable:false,maxBytes:256}),
 entry('activitySession','ephemeral',['puppy-web-activity-session-v1'],
  {externallyOwned:true,clearable:false,maxBytes:512}),
 entry('discordReturn','ephemeral',['puppy-web-discord-return-v1'],
  {externallyOwned:true,clearable:false,maxBytes:1024}),
 entry('discordPkcePending','ephemeral',['puppy-web-discord-pkce-pending-v3'],
  {externallyOwned:true,clearable:false,maxBytes:4096}),
 entry('discordSignup','ephemeral',['puppy-web-discord-signup-v1'],
  {externallyOwned:true,clearable:false,maxBytes:4096}),
 entry('chunkReloadGuard','ephemeral',['puppy-chunk-reload'],
  {externallyOwned:true,clearable:false,maxBytes:64}),
 entry('authVault','authSession',[],
  {protected:true,externallyOwned:true,clearable:false,maxBytes:Infinity}),
 entry('authVaultNative','authSession',['puppy-clicker-auth-vault-key-v1'],
  {protected:true,externallyOwned:true,clearable:false,maxBytes:512}),
]);
export const PLAYER_CACHE_BY_ID=Object.freeze(Object.fromEntries(
 PLAYER_CACHE_REGISTRY.map(e=>[e.id,e])));
export const PLAYER_CACHE_CATEGORIES=Object.freeze(
 [...new Set(PLAYER_CACHE_REGISTRY.map(e=>e.category))]);
// Categories the diagnostics card may clear. Protected categories
// (guestSave, gameplayOutbox, authSession) are deliberately absent:
// clearing preferences/content can never lose progress or queued actions.
export const CLEARABLE_PLAYER_CACHE_CATEGORIES=Object.freeze(
 PLAYER_CACHE_CATEGORIES.filter(c=>PLAYER_CACHE_REGISTRY.some(
  e=>e.category===c&&e.clearable&&!e.protected)));
export const ACCOUNT_SYNC_ENTRY_IDS=Object.freeze(
 PLAYER_CACHE_REGISTRY.filter(e=>e.accountSync).map(e=>e.id));
// Preference fields that may sync to the account. Device-specific fields
// (pointer, verbose loading, performance, accessibility per-device) and
// parental-controlled settings are deliberately excluded.
export const ACCOUNT_SYNC_PREFERENCE_FIELDS=Object.freeze([
 'themeMode','accentHex',
 'soundEffectsEnabled','soundEffectsVolume',
 'dailyRewardNotifications','gameEventNotifications','updateNotifications',
 'puppyAttentionNotifications','quietHoursEnabled','quietHoursStart','quietHoursEnd','helpPopupsEnabled',
]);
export const cacheKeyFor=(id,accountId=null)=>{
 const def=PLAYER_CACHE_BY_ID[id];
 if(!def)throw new Error('PUP_PLAYER_CACHE_UNKNOWN_ENTRY');
 if(def.scope==='account'){
  if(typeof accountId!=='string'||!/^[0-9a-f-]{36}$/i.test(accountId))
   throw new Error('PUP_ACCOUNT_ID_INVALID');
  return PLAYER_CACHE_PREFIX+id+':'+accountId.toLowerCase();
 }
 return PLAYER_CACHE_PREFIX+id;
};
export const entryIdForCacheKey=key=>{
 if(typeof key!=='string'||!key.startsWith(PLAYER_CACHE_PREFIX))return null;
 const rest=key.slice(PLAYER_CACHE_PREFIX.length);
 const id=rest.split(':')[0];
 return PLAYER_CACHE_BY_ID[id]?id:null;
};
