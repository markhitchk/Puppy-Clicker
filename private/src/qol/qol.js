import {getPlayerCacheSync,setPlayerCacheSync,initPlayerCache} from '../storage/playerCacheWeb.js';
// Shared website QoL helpers. Pure/injectable where practical so every
// similar screen uses one behavior and tests need no browser or account.
export const QOL_KEYS=Object.freeze({
 viewState:'puppy-clicker:qol-view-state:v1',
 favorites:'puppy-clicker:qol-favorite-puppies:v1',
 recentPuppies:'puppy-clicker:qol-recent-puppies:v1',
 recentSearches:'puppy-clicker:qol-recent-searches:v1',
 whatsNewSeen:'puppy-clicker:qol-whats-new-seen:v1',
 installDismissed:'puppy-clicker:qol-install-dismissed:v1',
 perfDismissed:'puppy-clicker:qol-perf-dismissed:v1',
 onboarding:'puppy-clicker:qol-onboarding:v1',
 notificationPrefs:'puppy-clicker:qol-notification-prefs:v1',
});
const ENTRY_BY_LEGACY_KEY=Object.freeze({
 'puppy-clicker:qol-view-state:v1':'qolViewState',
 'puppy-clicker:qol-favorite-puppies:v1':'qolFavorites',
 'puppy-clicker:qol-recent-puppies:v1':'qolRecentPuppies',
 'puppy-clicker:qol-recent-searches:v1':'qolRecentSearches',
 'puppy-clicker:qol-whats-new-seen:v1':'qolWhatsNewSeen',
 'puppy-clicker:qol-install-dismissed:v1':'qolInstallDismissed',
 'puppy-clicker:qol-perf-dismissed:v1':'qolPerfDismissed',
 'puppy-clicker:qol-onboarding:v1':'qolOnboarding',
 'puppy-clicker:qol-notification-prefs:v1':'qolNotificationPrefs',
});
const store=(storage)=>{try{return storage??globalThis.localStorage??null;}catch{return null;}};
export function readJson(key,fallback,storage){
 const entryId=ENTRY_BY_LEGACY_KEY[key];
 if(storage===undefined&&entryId){
  const cached=getPlayerCacheSync(entryId,{fallback:null});
  if(cached!==null&&cached!==undefined)return cached;
  void initPlayerCache();
 }
 try{const raw=store(storage)?.getItem(key);return raw?JSON.parse(raw):fallback;}catch{return fallback;}
}
export function writeJson(key,value,storage){
 const entryId=ENTRY_BY_LEGACY_KEY[key];
 if(storage===undefined&&entryId)return setPlayerCacheSync(entryId,value);
 try{store(storage)?.setItem(key,JSON.stringify(value));return true;}catch{return false;}
}
export function rememberViewState(name,patch,storage){
 if(!name||!patch||typeof patch!=='object')return false;
 const all=readJson(QOL_KEYS.viewState,{},storage);
 return writeJson(QOL_KEYS.viewState,{...all,[name]:{...(all[name]||{}),...patch}},storage);
}
export function recallViewState(name,fallback={},storage){
 const all=readJson(QOL_KEYS.viewState,{},storage);
 return {...fallback,...(all[name]||{})};
}
export function toggleFavorite(id,storage){
 const list=readJson(QOL_KEYS.favorites,[],storage).filter(x=>typeof x==='string');
 const next=list.includes(id)?list.filter(x=>x!==id):[id,...list].slice(0,200);
 writeJson(QOL_KEYS.favorites,next,storage);return next;
}
export function favoriteIds(storage){return readJson(QOL_KEYS.favorites,[],storage).filter(x=>typeof x==='string');}
export function rememberRecent(listKey,id,limit=12,storage){
 if(!id)return[];
 const next=[id,...readJson(listKey,[],storage).filter(x=>x!==id)].slice(0,limit);
 writeJson(listKey,next,storage);return next;
}
export const normalizeText=value=>String(value??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function searchEntries(entries,query,limit=12){
 const q=normalizeText(query);if(!q)return entries.slice(0,limit);
 const terms=q.split(' ');
 return entries.map(entry=>{
  const title=normalizeText(entry.title),hay=normalizeText([entry.title,entry.subtitle,entry.kind,entry.keywords].join(' '));
  if(!terms.every(t=>hay.includes(t)))return null;
  let score=title===q?100:title.startsWith(q)?80:title.includes(q)?60:20;
  if(entry.kind==='Puppy'&&title.startsWith(q))score+=5;
  return {...entry,score};
 }).filter(Boolean).sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title)).slice(0,limit);
}
export const SITE_PAGES=Object.freeze([
 ['Play','/play','Page','game tap treats'],['Guest demo','/demo','Page','try guest'],
 ['PupDex','/pupdex','Page','puppies roster collection meet'],
 ['Rewards HQ','/rewards','Page','claim inbox history'],['Redeem a Code','/redeem','Page','puppy code ticket'],
 ['Pup Account','/account','Page','sign in profile username friend code sessions'],
 ['Browser Settings','/settings','Page','theme winter snow accessibility performance notifications pointer sound volume mute audio'],
 ['Leaderboard','/leaderboard','Page','rankings players'],['Community Chat','/chat','Page','messages'],
 ['Pup Creator','/creator','Page','design artwork'],['Donate','/donate','Page','ko-fi support'],
 ['Help & Support','/help','Help','help support sign in recovery cloud saves rewards parental controls pupeye browser settings'],
 ['Patch Notes & Updates','/patch-notes','Page','patch notes updates whats new changelog release notes'],
 ['Account Recovery','/recovery','Help','forgot password sign in locked'],
 ['PupEye','/pupeye','Help','fair play ban appeal status safety'],
 ['Legal','/legal','Help','legal policies policy privacy terms rules'],['Privacy','/legal/privacy','Help','policy data'],['Terms','/legal/terms','Help','policy rules'],
 ['Press Kit','/press','Page','studio media'],
].map(([title,href,kind,keywords])=>({title,href,kind,keywords,subtitle:href})));
export function puppySearchEntries(roster=[]){
 return roster.filter(p=>p&&(p.name||p.id)).map(p=>({
  title:p.name||p.id,href:'/pupdex?pup='+encodeURIComponent(p.assetId||p.id),kind:'Puppy',
  subtitle:[p.group,p.rarity].filter(Boolean).join(' · ')||'PupDex',keywords:[p.id,p.assetId,p.description,p.group,p.rarity].filter(Boolean).join(' ')
 }));
}
const ALIASES=Object.freeze({'/puppies':'/pupdex','/puppy':'/pupdex','/roster':'/pupdex','/codes':'/redeem','/code':'/redeem','/reward':'/rewards','/browser/settings':'/settings','/browser-settings':'/settings','/signin':'/account','/sign-in':'/account','/login':'/account','/presskit':'/press','/shop':'/store'});
export function routeAlias(pathname){
 const clean=String(pathname||'/').replace(/\/+$/,'')||'/';
 return ALIASES[clean]||null;
}
export function notFoundSuggestions(pathname){
 const slug=normalizeText(String(pathname||'').split('/').filter(Boolean).join(' '));
 const hits=slug?searchEntries(SITE_PAGES,slug,4):[];
 const defaults=SITE_PAGES.filter(p=>['/play','/pupdex','/rewards','/settings'].includes(p.href));
 return [...hits,...defaults.filter(d=>!hits.some(h=>h.href===d.href))].slice(0,4);
}
export function formatNumber(value,{compact=false,locale}={}){
 const n=Number(value);if(!Number.isFinite(n))return '0';
 return new Intl.NumberFormat(locale,{notation:compact?'compact':'standard',maximumFractionDigits:compact?1:0}).format(n);
}
export function formatLocalDateTime(value,locale){
 const d=new Date(value);if(Number.isNaN(d.getTime()))return '';
 return new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'}).format(d);
}
export function timeUntilLabel(value,now=Date.now()){
 const ms=new Date(value).getTime()-now;if(!Number.isFinite(ms))return '';
 if(ms<=0)return 'Ended';
 const mins=Math.ceil(ms/60000);
 if(mins<60)return 'Ends in '+mins+'m';
 const hours=Math.ceil(mins/60);if(hours<48)return 'Ends in '+hours+'h';
 return 'Ends in '+Math.ceil(hours/24)+'d';
}
// Redeem codes are issued uppercase with hyphens; forgiving paste cleanup
// only removes whitespace and normalizes case/separators, never invents chars.
export function normalizeRedeemCode(value){
 return String(value??'').trim().toUpperCase().replace(/[\s_]+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'');
}
export async function copyText(value,nav=globalThis.navigator,doc=globalThis.document){
 const text=String(value??'');if(!text)return false;
 try{if(nav?.clipboard?.writeText){await nav.clipboard.writeText(text);return true;}}catch{}
 try{
  if(!doc?.createElement)return false;
  const el=doc.createElement('textarea');el.value=text;el.setAttribute('readonly','');
  el.style.position='fixed';el.style.opacity='0';doc.body.appendChild(el);el.select();
  const ok=doc.execCommand?.('copy');el.remove();return Boolean(ok);
 }catch{return false;}
}
export const QOL_PRESETS=Object.freeze({
 kid:{label:'Kid Friendly',patch:{uiScale:'large',reducedMotion:true,compactNumbers:false,buttonAnimations:false,soundEffectsVolume:35}},
 lowEnd:{label:'Low-End Phone',patch:{performancePreset:'battery_saver',animatedUi:false,animationsEnabled:false,buttonAnimations:false,reducedMotion:true,winterSnow:false,seasonalTheme:'default',soundEffectsVolume:35}},
 motion:{label:'Motion Sensitive',patch:{reducedMotion:true,animatedUi:false,animationsEnabled:false,buttonAnimations:false,winterSnow:false,seasonalTheme:'default'}},
 contrast:{label:'High Contrast',patch:{highContrast:true,uiScale:'large',compactNumbers:false}},
});
export function shouldOfferPerformanceMode({hardwareConcurrency,deviceMemory,saveData,effectiveType}={}){
 return saveData===true||['slow-2g','2g'].includes(effectiveType)||
  (Number.isFinite(deviceMemory)&&deviceMemory<=2)||
  (Number.isFinite(hardwareConcurrency)&&hardwareConcurrency<=2);
}
export const NOTIFICATION_CATEGORIES=Object.freeze(['reward','pup','system']);
export function notificationPrefs(storage){
 const saved=readJson(QOL_KEYS.notificationPrefs,{},storage);
 return Object.fromEntries(NOTIFICATION_CATEGORIES.map(c=>[c,saved[c]!==false]));
}
export function filterNotifications(items,prefs){
 return (items||[]).filter(n=>prefs?.[n.category||'system']!==false);
}
export const WHATS_NEW_VERSION='2026-12-qol';
export function shouldShowWhatsNew(storage){return readJson(QOL_KEYS.whatsNewSeen,'',storage)!==WHATS_NEW_VERSION;}
export function markWhatsNewSeen(storage){return writeJson(QOL_KEYS.whatsNewSeen,WHATS_NEW_VERSION,storage);}
export const ONBOARDING_STEPS=Object.freeze([
 ['play','Play your first taps','/play'],['pupdex','Meet the puppies','/pupdex'],
 ['rewards','Check Rewards HQ','/rewards'],['settings','Make the site comfortable','/settings'],
]);
export function onboardingState(storage){
 const saved=readJson(QOL_KEYS.onboarding,{done:[],dismissed:false},storage);
 return {done:Array.isArray(saved.done)?saved.done:[],dismissed:saved.dismissed===true};
}
