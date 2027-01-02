import {DEFAULT_PREFERENCES,preferenceValue} from '../src/engine/settings.js';
import {canPersistCustomization} from '../../privacy/cookiePreferences.js';
import {getPlayerCacheSync,setPlayerCacheSync,initPlayerCache} from '../../storage/playerCacheWeb.js';
import {packEnvelope,unpackEnvelope} from '../../storage/playerCache.js';

export const WEB_PREFERENCES_KEY='puppy-clicker:web-preferences:v1';
export const WEB_PREFERENCES_CHANGED='puppy-clicker:web-preferences-changed';
// Browser-only pointer settings never modify the user's game/cloud save.
// A webpage cannot read ChromeOS/Windows/macOS native cursor-size preferences,
// so Match system size uses a conventional 32 CSS-pixel pointer rendering.
// User-selected custom sizes are true raster PNGs (not CSS transforms).
export const SYSTEM_LIKE_POINTER_SIZE=32;
export const POINTER_SIZE_STEPS=Object.freeze([24,32,40,48,56,64,72,80,88,96]);
export const POINTER_SIZE_MODES=Object.freeze(['system','custom']);
export function isMobilePointerEnvironment(environment=globalThis){
 const navigatorInfo=environment?.navigator;
 const agent=navigatorInfo?.userAgent??'';
 return Boolean(navigatorInfo?.userAgentData?.mobile)
  || /Android|iPhone|iPad|iPod|Mobile/i.test(agent)
  || Boolean(environment?.matchMedia?.('(pointer: coarse)')?.matches);
}
// The original native Android Puppy pointer canvas is 64x64 DEVICE pixels
// (hotspot 16x16). On the web, sizes are CSS pixels, so the same physical
// pointer is 64 / devicePixelRatio CSS px. Detect it from the display
// density and snap to the nearest generated artwork size, so Match system
// size on Android renders the Puppy pointer at the size the device's own
// pointer appears. (The OS cursor size itself is not exposed to websites;
// devicePixelRatio is the signal that converts the native canvas size.)
export const ANDROID_NORMAL_POINTER_SIZE=64;
export function detectedAndroidPointerSize(environment=globalThis){
 const ratio=Number(environment?.devicePixelRatio);
 const dpr=Number.isFinite(ratio)&&ratio>0?ratio:1;
 const physical=ANDROID_NORMAL_POINTER_SIZE/dpr;
 let best=POINTER_SIZE_STEPS[0];
 for(const step of POINTER_SIZE_STEPS){
  if(Math.abs(step-physical)<Math.abs(best-physical))best=step;
 }
 return Math.min(best,ANDROID_NORMAL_POINTER_SIZE);
}
export function isAndroidPointerEnvironment(environment=globalThis){
 const nav=environment?.navigator;
 return /Android/i.test(nav?.userAgentData?.platform??'')||/Android/i.test(nav?.userAgent??'');
}
// Only the explicit System pointer choice uses the native cursor. Match
// system size keeps the Puppy artwork, sized by detectedAndroidPointerSize
// on Android and by the conventional 32px on other platforms.
export function usesNativePointer(preferences,environment=globalThis){
 return preferences?.puppyPointerEnabled===false;
}
export function pointerSizeLimit(environment=globalThis){
 return isAndroidPointerEnvironment(environment)?64:96;
}
export function systemLikePointerSize(environment=globalThis){
 return isAndroidPointerEnvironment(environment)?detectedAndroidPointerSize(environment):SYSTEM_LIKE_POINTER_SIZE;
}
export function effectivePointerSize(preferences,environment=globalThis){
 const requested=preferences?.puppyPointerSizeMode==='custom'&&POINTER_SIZE_STEPS.includes(preferences?.puppyPointerCustomSize)
  ?preferences.puppyPointerCustomSize:systemLikePointerSize(environment);
 return Math.min(requested,pointerSizeLimit(environment));
}
export function effectivePointerSizeKey(preferences,environment=globalThis){
 return preferences?.puppyPointerSizeMode==='custom'?'custom-'+effectivePointerSize(preferences,environment):'system';
}

export const POINTER_THEMES=Object.freeze(['auto','dark','light']);
// Four choosable pointer packs. Classic V1 is the original live
// puppy_pointer set at the top level of assets/cursors and stays the
// default, so existing browsers see no change until they pick a pack;
// the painted packs live in assets/cursors/packs/<pack>.
export const POINTER_PACKS=Object.freeze(['classic-v1','puppy-paw-tag','puppy-head','tennis-ball-paw']);
export const DEFAULT_POINTER_PACK='classic-v1';
export function pointerPackFor(preferences){
 return POINTER_PACKS.includes(preferences?.puppyPointerPack)?preferences.puppyPointerPack:DEFAULT_POINTER_PACK;
}
const cursorDefaults=Object.freeze({puppyPointerPack:DEFAULT_POINTER_PACK,puppyPointerTheme:'auto',puppyPointerClickHighlight:true,puppyPointerSizeMode:'system',puppyPointerCustomSize:48,seasonalTheme:'default',winterSnow:true,soundEffectsEnabled:true,soundEffectsVolume:50,verboseLoading:false});
const fields=['seasonalTheme','winterSnow','themeMode','accentHex','uiScale','performancePreset','animatedUi','buttonAnimations','reducedMotion','highContrast','animationsEnabled','compactNumbers','puppyPointerEnabled','puppyPointerPack','puppyPointerTheme','puppyPointerClickHighlight','puppyPointerSizeMode','puppyPointerCustomSize','dailyRewardNotifications','gameEventNotifications','updateNotifications','puppyAttentionNotifications','quietHoursEnabled','quietHoursStart','quietHoursEnd','helpPopupsEnabled','soundEffectsEnabled','soundEffectsVolume','verboseLoading'];
export const WEB_PREFERENCE_DEFAULTS=Object.freeze({...Object.fromEntries(fields.map(key=>[key,DEFAULT_PREFERENCES[key]??cursorDefaults[key]])),themeMode:'dark',accentHex:'#00E5FF'});
function validValue(name,value){
 if(name==='seasonalTheme')return ['default','winter'].includes(value)?value:undefined;
 if(name==='winterSnow')return typeof value==='boolean'?value:undefined;
 if(name==='puppyPointerPack')return POINTER_PACKS.includes(value)?value:undefined;
 if(name==='puppyPointerTheme')return POINTER_THEMES.includes(value)?value:undefined;
 if(name==='puppyPointerClickHighlight')return typeof value==='boolean'?value:undefined;
 if(name==='puppyPointerSizeMode')return POINTER_SIZE_MODES.includes(value)?value:undefined;
 if(name==='puppyPointerCustomSize')return POINTER_SIZE_STEPS.includes(value)?value:undefined;
 if(name==='soundEffectsEnabled')return typeof value==='boolean'?value:undefined;
 if(name==='verboseLoading')return typeof value==='boolean'?value:undefined;
 if(name==='soundEffectsVolume')return Number.isInteger(value)&&value>=0&&value<=100?value:undefined;
 return preferenceValue(name,value);
}
export function pointerThemeFor(preferences,systemDark=false){
 if(preferences.puppyPointerTheme==='dark'||preferences.puppyPointerTheme==='light')return preferences.puppyPointerTheme;
 return preferences.themeMode==='dark'||(preferences.themeMode!=='light'&&systemDark)?'dark':'light';
}
function sanitize(input){
 // Existing v1 profiles stored the former false default even when the user
 // never touched the click-highlight switch. Upgrade those profiles once to
 // the new on-by-default behavior; later explicit off choices remain saved.
 const legacy=Boolean(input)&&!Object.hasOwn(input,'puppyPointerSizeMode');
 const normalized=legacy?{...input,puppyPointerClickHighlight:true}:input;
 return Object.fromEntries(fields.map(key=>[key,validValue(key,normalized?.[key])??WEB_PREFERENCE_DEFAULTS[key]]));
}
// When customization storage is declined, settings still work for this tab but
// are never written to persistent localStorage.
let volatilePreferences=null;
export function resetVolatileWebPreferences(){volatilePreferences=null;}
export function loadWebPreferences(storage){
 const target=storage??globalThis.localStorage;
 if(storage===undefined&&!canPersistCustomization(target))
  return volatilePreferences?{...volatilePreferences}:{...WEB_PREFERENCE_DEFAULTS};
 if(storage===undefined){
  const cached=getPlayerCacheSync('webPreferences',{fallback:null});
  if(cached)return sanitize(cached);
  void initPlayerCache();
 }
 try{
  const v2=unpackEnvelope(target.getItem('pc:v2:webPreferences'));
  if(v2&&!v2.expired)return sanitize(v2.value);
  const raw=target.getItem(WEB_PREFERENCES_KEY);
  return sanitize(raw?JSON.parse(raw):null);
 }catch{return {...WEB_PREFERENCE_DEFAULTS};}
}
export function saveWebPreferences(preferences,storage){
 const cleaned=sanitize(preferences);
 let saved=true;
 if(storage===undefined&&!canPersistCustomization()){
  volatilePreferences=cleaned;
 }else if(storage===undefined){
  saved=setPlayerCacheSync('webPreferences',cleaned);
  if(saved)volatilePreferences=null;
 }else{
  try{storage.setItem('pc:v2:webPreferences',packEnvelope(cleaned));
   storage.removeItem?.(WEB_PREFERENCES_KEY);volatilePreferences=null;}
  catch{saved=false;}
 }
 // Same-tab changes do not fire a browser storage event.
 if(typeof window!=='undefined'){
  window.dispatchEvent(new CustomEvent(WEB_PREFERENCES_CHANGED,{detail:{...cleaned}}));
 }
 return saved;
}
export function updateWebPreference(current,name,value){
 if(!fields.includes(name)||validValue(name,value)===undefined)return current;
 return {...sanitize(current),[name]:validValue(name,value)};
}
export const withWebPreferences=(game,preferences)=>({...game,...sanitize(preferences)});
