// Kitty Tap variant, namespaced under _shared/kitty/ for paw-id-auth
// (ported from Kitty Tap repo _shared; Puppy's _shared twin differs).
// Account-synced player preferences (Player Cache v2). Allowlist only:
// theme/accent, sound, notification preferences, language, girl-version
// choices and CatDex favorites. Device-specific settings (pointer,
// verbose loading, performance, banner dismissals, creator draft,
// cookie/session choice) and parental-controlled settings NEVER sync
// here; parental settings keep their own PIN-gated action.
const BOOL_FIELDS=new Set(['winterSnow','soundEffectsEnabled',
 'dailyRewardNotifications','gameEventNotifications','updateNotifications',
 'kittyAttentionNotifications','quietHoursEnabled','helpModalsEnabled']);
const STRING_FIELDS:Record<string,(v:string)=>boolean>={
 themeMode:v=>['system','dark','light'].includes(v),
 accentHex:v=>/^#[0-9a-f]{6}$/i.test(v),
 language:v=>['en','es'].includes(v),
};
export function sanitizePlayerPreferences(input:any){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const out:Record<string,any>={};
 const prefs=input.preferences;
 if(prefs!==undefined){
  if(!prefs||typeof prefs!=='object'||Array.isArray(prefs))return null;
  const clean:Record<string,any>={};
  for(const [key,value] of Object.entries(prefs)){
   if(BOOL_FIELDS.has(key)&&typeof value==='boolean')clean[key]=value;
   else if(key==='soundEffectsVolume'&&Number.isFinite(value))
    clean[key]=Math.min(100,Math.max(0,Math.round(Number(value))));
   else if((key==='quietHoursStart'||key==='quietHoursEnd')
    &&Number.isInteger(value)&&value>=0&&value<=23)clean[key]=value;
   else if(STRING_FIELDS[key]&&typeof value==='string'&&STRING_FIELDS[key](value))
    clean[key]=value;
   // Unknown/device/parental fields are dropped, never stored.
  }
  out.preferences=clean;
 }
 if(input.girlVersion!==undefined){
  const map=input.girlVersion;
  if(!map||typeof map!=='object'||Array.isArray(map))return null;
  const clean:Record<string,string>={};
  for(const [id,value] of Object.entries(map)){
   if(/^[a-z0-9_]{1,64}$/.test(id)&&(value==='girl'||value==='boy'))
    clean[id]=value as string;
   if(Object.keys(clean).length>500)break;
  }
  out.girlVersion=clean;
 }
 // Favorites are NOT accepted here: they already sync through the
 // cloud-save 'favorite' intent (one source of truth).
 if(input.notificationPrefs!==undefined){
  const prefs=input.notificationPrefs;
  if(!prefs||typeof prefs!=='object'||Array.isArray(prefs))return null;
  const clean:Record<string,boolean>={};
  for(const key of ['reward','cat','system'])
   if(typeof prefs[key]==='boolean')clean[key]=prefs[key];
  out.notificationPrefs=clean;
 }
 return out;
}
