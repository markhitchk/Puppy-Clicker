import React,{useEffect,useRef,useState} from 'react';
import LanguagePicker from '../components/LanguagePicker.jsx';
import {CookiePrivacySettings} from '../privacy/CookieConsent.jsx';
import PlayerCacheSettings from '../privacy/PlayerCacheSettings.jsx';
import {canPersistCustomization} from '../privacy/cookiePreferences.js';
import {client} from '../lib/supabase.js';
import {verifyPuppySession} from '../game/web/puppyOAuth.js';
import {PUP_ACCOUNT_CHANGED} from '../account/SiteAccountMenu.jsx';
import {ACCENT_PRESETS} from '../game/src/engine/settings.js';
import {
 WEB_PREFERENCES_CHANGED,WEB_PREFERENCE_DEFAULTS,effectivePointerSize,pointerSizeLimit,systemLikePointerSize,usesNativePointer,
 loadWebPreferences,saveWebPreferences,updateWebPreference,pointerPackFor
} from '../game/web/preferences.js';
import {GRAPHICS_BACKENDS} from '../graphics/graphicsCapabilities.js';
import {NOTIFICATION_CATEGORIES,QOL_KEYS,QOL_PRESETS,notificationPrefs,writeJson} from '../qol/qol.js';
import {playWebSound} from '../game/web/soundEffects.js';

const qualityOptions=[['automatic','Automatic'],['quality','Quality'],['battery_saver','Battery saver']];
const themeOptions=[['system','Follow device'],['dark','Dark'],['light','Light']];
const POINTER_PREVIEW_STATES=[['default','Normal'],['hover','Hover'],['click','Click'],['link','Link'],['text_select','Text select'],['grab','Grab'],['grabbing','Grabbing'],['not_allowed','Not allowed'],['working','Working'],['precision','Precision'],['alternate','Alternate'],['secondary','Secondary'],['paw_exact','Paw exact']];
const POINTER_PACK_OPTIONS=[['classic-v1','Classic V1','The original puppy pointer'],['puppy-paw-tag','Puppy Paw + Tag','Paw, arrow and bone tag'],['puppy-head','Puppy Head','The puppy peeks out'],['tennis-ball-paw','Tennis Ball Paw','Paw plus tennis ball']];
function pointerPreviewSource(prefs,state,pack=pointerPackFor(prefs)){
 const file=state==='paw_exact'?'paw_exact':`puppy_pointer_${state}`;
 const dir=pack==='classic-v1'?'/assets/cursors/sizes':`/assets/cursors/packs/${pack}/sizes`;
 return `${dir}/${file}_${effectivePointerSize(prefs)}.svg`;
}
function BrowserOption({label,ariaLabel,detail,checked,onChange,disabled=false}){
 return <label className="browser-settings-option">
  <span><strong>{label}</strong>{detail?<small>{detail}</small>:null}</span>
  <input type="checkbox" role="switch" aria-label={ariaLabel||label} checked={Boolean(checked)} disabled={disabled} onChange={event=>onChange(event.target.checked)}/>
 </label>;
}
function BrowserChoices({label,value,choices,onChange}){
 return <fieldset className="browser-settings-choices"><legend>{label}</legend>
  <div>{choices.map(([id,title])=><label key={id}>
   <input type="radio" name={'browser-'+label.replace(/\W/g,'-')} checked={value===id} onChange={()=>onChange(id)}/>
   <span>{title}</span></label>)}</div></fieldset>;
}
function graphicsSupport(){
 const names=[];
 try{if(globalThis.isSecureContext&&navigator.gpu)names.push('WebGPU');}catch{}
 try{
  const canvas=document.createElement('canvas');
  if(canvas.getContext('webgl2'))names.push('WebGL 2');
  else if(canvas.getContext('webgl'))names.push('WebGL 1');
 }catch{}
 names.push('Canvas 2D','CSS');
 return names;
}
export default function BrowserSettings(){
 const [prefs,setPrefs]=useState(()=>loadWebPreferences());
 const [pointerLimit,setPointerLimit]=useState(()=>pointerSizeLimit());
 const nativePointer=usesNativePointer(prefs);
 useEffect(()=>{const update=()=>setPointerLimit(pointerSizeLimit());window.addEventListener('resize',update);return()=>window.removeEventListener('resize',update);},[]);
 const [systemDark,setSystemDark]=useState(()=>window.matchMedia('(prefers-color-scheme: dark)').matches);
 const [message,setMessage]=useState('');
 const [searchTerm,setSearchTerm]=useState('');
 const [undoPrefs,setUndoPrefs]=useState(null);
 const [confirmReset,setConfirmReset]=useState(false);
 const [permission,setPermission]=useState(()=>typeof Notification==='undefined'?'unsupported':Notification.permission);
 const [fullscreen,setFullscreen]=useState(()=>Boolean(document.fullscreenElement));
 const [storage,setStorage]=useState(null);
 const [saveBlocked,setSaveBlocked]=useState(false);
 const [persisted,setPersisted]=useState(null);
 const [activeSection,setActiveSection]=useState('');
 const importRef=useRef(null);
 const [account,setAccount]=useState(undefined);
 const [renderer,setRenderer]=useState('Automatic detection on Play');
 const [supports]=useState(graphicsSupport);
 useEffect(()=>{
  const sync=()=>setPrefs(loadWebPreferences());
  window.addEventListener(WEB_PREFERENCES_CHANGED,sync);
  window.addEventListener('storage',sync);
  return()=>{window.removeEventListener(WEB_PREFERENCES_CHANGED,sync);window.removeEventListener('storage',sync);};
 },[]);
 useEffect(()=>{
  try{const probe='puppy-clicker:storage-probe';window.localStorage.setItem(probe,'1');window.localStorage.removeItem(probe);}catch{setSaveBlocked(true);}
  navigator.storage?.persisted?.().then(value=>setPersisted(Boolean(value))).catch(()=>{});
  if(typeof IntersectionObserver==='undefined')return;
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting)setActiveSection(entry.target.id);
  },{rootMargin:'-25% 0px -65% 0px'});
  for(const id of ['browser-appearance','puppy-pointer-settings','browser-performance','browser-sound','browser-notifications','browser-storage']){
   const el=document.getElementById(id);if(el)observer.observe(el);
  }
  return()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  if(!client){setAccount(null);return;}
  let live=true,request=0;
  const refresh=async()=>{
   const version=++request;
   try{
    const {data,error}=await client.auth.getSession();
    if(error||!data?.session){if(live&&request===version)setAccount(null);return;}
    const verified=await verifyPuppySession(client);
    if(live&&request===version)setAccount(verified);
   }catch{if(live&&request===version)setAccount(null);}
  };
  const onUpdated=()=>{void refresh();};
  const {data}=client.auth.onAuthStateChange(event=>{
   if(event==='SIGNED_OUT'){++request;if(live)setAccount(null);}
   else if(event!=='INITIAL_SESSION')setTimeout(()=>{if(live)void refresh();},0);
  });
  window.addEventListener(PUP_ACCOUNT_CHANGED,onUpdated);
  void refresh();
  return()=>{live=false;++request;data?.subscription?.unsubscribe();window.removeEventListener(PUP_ACCOUNT_CHANGED,onUpdated);};
 },[]);
 useEffect(()=>{
  const media=window.matchMedia('(prefers-color-scheme: dark)');
  const onTheme=()=>setSystemDark(media.matches);
  media.addEventListener('change',onTheme);
  return()=>media.removeEventListener('change',onTheme);
 },[]);
 useEffect(()=>{
  const onFullScreen=()=>setFullscreen(Boolean(document.fullscreenElement));
  document.addEventListener('fullscreenchange',onFullScreen);
  const check=()=>{
   const selected=document.documentElement.dataset.puppyGraphicsBackend;
   setRenderer(selected?selected.toUpperCase():'Automatic detection on Play');
  };
  check();
  const interval=window.setInterval(check,1500);
  navigator.storage?.estimate?.().then(estimate=>{
   if(estimate?.usage!=null&&estimate?.quota)
    setStorage({usage:estimate.usage,quota:estimate.quota});
  }).catch(()=>{});
  return()=>{document.removeEventListener('fullscreenchange',onFullScreen);window.clearInterval(interval);};
 },[]);
 const change=(name,value)=>{
  const updated=updateWebPreference(prefs,name,value);
  if(updated===prefs)return;
  if(!saveWebPreferences(updated)){setSaveBlocked(true);setMessage('This browser could not save preferences. Check its storage permissions.');return;}
  setSaveBlocked(false);
  setUndoPrefs(prefs);
  setPrefs(updated);
  setMessage('Saved on this browser. Your Paw ID progress is unchanged.');
 };
 const askNotifications=async()=>{
  if(typeof Notification==='undefined'||typeof Notification.requestPermission!=='function')return;
  try{const result=await Notification.requestPermission();setPermission(result);
   setMessage(result==='granted'?'Browser notifications enabled.':result==='denied'?'Notifications were blocked. Change site permissions in your browser.':'Notification permission was not granted.');
  }catch{setMessage('Notifications are not available in this browser.');}
 };
 const undoLastChange=()=>{
  if(!undoPrefs)return;
  if(!saveWebPreferences(undoPrefs)){
   setMessage('Unable to restore preferences. Check browser storage permissions.');return;
  }
  setPrefs(loadWebPreferences());
  setUndoPrefs(null);
  setMessage('Previous browser preferences restored.');
 };
 const applyPrefs=(next,msg)=>{
  if(!saveWebPreferences(next)){setSaveBlocked(true);setMessage('This browser could not save preferences. Check its storage permissions.');return;}
  setSaveBlocked(false);
  setUndoPrefs(prefs);
  setPrefs(loadWebPreferences());
  setMessage(msg);
 };
 const changeWinterTheme=value=>{
  let next=updateWebPreference(prefs,'seasonalTheme',value?'winter':'default');
  next=updateWebPreference(next,'winterSnow',value);
  applyPrefs(next,'Saved on this browser. Your Paw ID progress is unchanged.');
 };
 const resetSection=(keys,msg)=>{
  const next={...prefs};
  for(const key of keys)next[key]=WEB_PREFERENCE_DEFAULTS[key];
  applyPrefs(next,msg);
 };
 const sectionReset=(keys,msg)=><button type="button" className="browser-settings-action secondary" onClick={()=>resetSection(keys,msg)}>Reset this section</button>;
 const applyPreset=name=>{
  const patch=QOL_PRESETS[name]?.patch||(name==='battery'?{performancePreset:'battery_saver',animatedUi:false,animationsEnabled:false,buttonAnimations:false}
   :name==='visuals'?{performancePreset:'quality',animatedUi:true,animationsEnabled:true,buttonAnimations:true}
   :{uiScale:'large',highContrast:true,compactNumbers:false,reducedMotion:true});
  let next=prefs;
  for(const [key,value] of Object.entries(patch))next=updateWebPreference(next,key,value);
  applyPrefs(next,(QOL_PRESETS[name]?.label||name)+' preset applied.');
 };
 const [notifCats,setNotifCats]=useState(()=>notificationPrefs());
 const toggleNotifCat=(cat,value)=>{const next={...notifCats,[cat]:value};setNotifCats(next);writeJson(QOL_KEYS.notificationPrefs,next);setMessage('Notification category saved on this browser.');};
 const diagnosticsText=()=>[
  'Puppy Clicker browser diagnostics',
  'User agent: '+navigator.userAgent,
  'Language: '+navigator.language,
  'Pointer: '+(nativePointer?'Android system pointer':effectivePointerSize(prefs)+' px Puppy pointer ('+pointerPackFor(prefs)+' pack)'),
  'Theme: '+prefs.themeMode+' / Winter theme: '+(prefs.winterSnow?'on':'off')+' / Accent: '+prefs.accentHex+' / Interface size: '+prefs.uiScale,
  'Graphics support: '+supports.join(', '),
  'Renderer: '+renderer+' / Effects quality: '+prefs.performancePreset,
  'Notifications: '+permission,
  'Sign-in state: '+(account===undefined?'checking':account?'Signed in':'Guest'),
  'Storage: '+(storage?size(storage.usage)+' used of '+size(storage.quota)+' quota':'unknown')+' / Persistent: '+(persisted==null?'unknown':persisted?'yes':'no'),
  'Settings storage: '+(saveBlocked?'blocked by browser':canPersistCustomization()?'saved on this browser':'session only (customization storage off)'),
 ].join('\n');
 const copyDiagnostics=async()=>{
  try{await navigator.clipboard.writeText(diagnosticsText());setMessage('Diagnostics copied. Paste them into your support message.');}
  catch{setMessage('Copy is unavailable in this browser.');}
 };
 const exportPrefs=()=>{
  const blob=new Blob([JSON.stringify(prefs,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=url;anchor.download='puppy-clicker-browser-settings.json';anchor.click();
  URL.revokeObjectURL(url);
  setMessage('Settings file downloaded.');
 };
 const importPrefs=async event=>{
  const file=event.target.files?.[0];
  event.target.value='';
  if(!file)return;
  try{
   const data=JSON.parse(await file.text());
   if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('bad settings file');
   let next=prefs,applied=0;
   for(const [key,value] of Object.entries(data)){
    const updated=updateWebPreference(next,key,value);
    if(updated!==next){next=updated;applied++;}
   }
   if(!applied){setMessage('That file has no recognizable Puppy Clicker settings.');return;}
   applyPrefs(next,'Settings imported from file.');
  }catch{setMessage('Could not read that settings file.');}
 };
 const search=searchTerm.trim().toLocaleLowerCase();
 const matches=terms=>!search||terms.toLocaleLowerCase().includes(search);
 const categories=[
  ['browser-appearance','fa-palette','Appearance'],
  ['puppy-pointer-settings','fa-computer-mouse','Pointer'],
  ['browser-performance','fa-gamepad','Graphics'],
  ['browser-sound','fa-volume-high','Sound'],
  ['browser-notifications','fa-bell','Notifications'],
  ['browser-storage','fa-floppy-disk','Storage']
 ];
 const categoryKeywords=[
  'appearance accessibility theme winter snow christmas seasonal dark light device accent color cyan purple interface size compact large contrast reduced motion verbose loading steps percent progress',
  'puppy pointer mouse cursor trackpad system theme light dark size custom highlight clicks preview pack classic paw tag head tennis ball',
  'graphics performance webgpu webgl canvas backend renderer effects quality battery saver automatic animation tap button compact numbers',
  'sound effects volume mute audio tap button reward casino quiet loud test',
  'notifications display permissions reminders daily rewards events fullscreen account signed in guest',
  'storage privacy browser preferences reset data progress account clear sync usage quota persistent export import download diagnostics support device copy player cache queued dead letter parked migration categories'
 ];
 const anyMatch=categoryKeywords.some(matches);
 const size=bytes=>{
  if(bytes<1024*1024/10)return 'less than 0.1 MB';
  const mb=bytes/1024/1024;
  if(mb>=1024)return (Math.round(mb/102.4)/10).toLocaleString()+' GB';
  if(mb>=100)return Math.round(mb).toLocaleString()+' MB';
  return (Math.round(mb*10)/10).toLocaleString()+' MB';
 };
 return <div className="browser-settings-page">
  <header className="browser-settings-intro"><div><p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · WEB</p><h1>Browser Settings</h1>
   <p>Customize this browser without changing your Paw ID, balances, or cloud saves. Everything on this page is this-browser-only unless it says Paw ID.</p></div>
   <LanguagePicker/></header>
  <div className="browser-settings-toolbar" role="search" aria-label="Find browser settings">
   <label htmlFor="browser-settings-search">Find a setting
    <input id="browser-settings-search" type="search" value={searchTerm}
     onChange={event=>setSearchTerm(event.target.value)}
     placeholder="Theme, cursor, notifications…" autoComplete="off"/>
   </label>
   {searchTerm?<button type="button" className="browser-settings-action secondary" onClick={()=>setSearchTerm('')}>Clear search</button>:null}
   {undoPrefs?<button type="button" className="browser-settings-action secondary" onClick={undoLastChange}><i className="fas fa-rotate-left" aria-hidden="true"/> Undo last change</button>:null}
  </div>
  {saveBlocked||!canPersistCustomization()?<p className="browser-settings-save-warning" role="alert"><i className="fas fa-triangle-exclamation" aria-hidden="true"/> {saveBlocked?'This browser is blocking site storage, so your settings cannot be saved. Check the site permissions in your browser.':'Customization storage is off, so these settings only last for this tab and reset when you close it. You can change that under Browser storage & privacy below.'}</p>:null}
  {!search?<nav className="browser-settings-shortcuts" aria-label="Jump to settings">
   {categories.map(([id,icon,label])=><a className={"pup-link-button"+(activeSection===id?" is-active":"")} key={id} href={'#'+id} aria-current={activeSection===id?"true":undefined}><i className={"fas "+icon} aria-hidden="true"/>{label}</a>)}
  </nav>:null}
  {!search?<div className="browser-settings-presets" role="group" aria-label="Quick presets">
   <span className="browser-settings-presets-label"><i className="fas fa-wand-magic-sparkles" aria-hidden="true"/> Quick presets</span>
   <button type="button" className="browser-settings-action secondary" onClick={()=>applyPreset('battery')}>Battery saver</button>
   <button type="button" className="browser-settings-action secondary" onClick={()=>applyPreset('visuals')}>Best visuals</button>
   <button type="button" className="browser-settings-action secondary" onClick={()=>applyPreset('reading')}>Easy reading</button>
   {Object.entries(QOL_PRESETS).map(([id,preset])=><button key={id} type="button" className="browser-settings-action secondary" onClick={()=>applyPreset(id)}>{preset.label}</button>)}
  </div>:null}
  {search&&!anyMatch?<p className="browser-settings-no-results" role="status">No settings match “{searchTerm}”. Try another term or clear your search.</p>:null}
  {account===null?<div className="browser-settings-audience">
    <p><i className="fas fa-user-lock" aria-hidden="true"/> <strong>You're browsing as a guest.</strong> These settings live only in this browser, and reward &amp; event reminders stay locked until you sign in.</p>
    <div className="browser-settings-transfer">
     <a className="pup-link-button" href="/account?mode=register"><i className="fas fa-user-plus" aria-hidden="true"/> Create a Paw ID</a>
     <a className="pup-link-button" href="/account"><i className="fas fa-right-to-bracket" aria-hidden="true"/> Sign in</a>
     <a className="pup-link-button" href="/demo"><i className="fas fa-gamepad" aria-hidden="true"/> Guest demo</a>
    </div>
   </div>:null}
  {account?<div className="browser-settings-audience">
    <p><i className="fas fa-circle-user" aria-hidden="true"/> <strong>Signed in as {account.displayName?.trim()||account.username||'Pup Member'}</strong> <span>@{account.username} · {({DEVELOPER:'Developer',ADMIN:'Administrator',SUPPORT:'Support',PUP_MEMBER:'Pup Member',GUEST:'Guest'})[account.guildRole]||'Player'}</span></p>
    <p className="browser-settings-detail">Account-only settings are unlocked below — reward and event reminder choices are saved in this browser.</p>
    <div className="browser-settings-transfer">
     <a className="pup-link-button" href="/account"><i className="fas fa-user" aria-hidden="true"/> View Paw ID</a>
     {["SUPPORT","ADMIN","DEVELOPER"].includes(account.guildRole)?<a className="pup-link-button" href="/account/support"><i className="fas fa-headset" aria-hidden="true"/> Support Panel</a>:null}
     {["ADMIN","DEVELOPER"].includes(account.guildRole)?<a className="pup-link-button" href="/account/admin"><i className="fas fa-shield-halved" aria-hidden="true"/> Administration</a>:null}
    </div>
   </div>:null}
  <div className="browser-settings-grid">
   <section className="browser-settings-panel" aria-labelledby="browser-appearance" hidden={!matches(categoryKeywords[0])}><h2 id="browser-appearance"><i className="fas fa-palette" aria-hidden="true"/> Appearance & accessibility</h2>
    <BrowserChoices label="Theme" value={prefs.themeMode} choices={themeOptions} onChange={value=>change('themeMode',value)}/>
    <fieldset className="browser-settings-choices"><legend>Accent color</legend><div className="browser-settings-colors">
     {ACCENT_PRESETS.map(([name,color])=><label key={color} title={name}>
      <input type="radio" name="browser-accent" aria-label={name} checked={prefs.accentHex===color||(color==='#00B8F0'&&prefs.accentHex==='#00E5FF')} onChange={()=>change('accentHex',color)}/>
      <span style={{background:color,borderRadius:99,width:23,height:23,display:'inline-block'}}/>{name}</label>)}
    </div></fieldset>
    <BrowserChoices label="Interface size" value={prefs.uiScale} choices={[["compact","Compact"],["default","Default"],["large","Large"]]} onChange={value=>change('uiScale',value)}/>
    <BrowserOption label={<><i className="fas fa-snowflake" aria-hidden="true"/> Winter theme</>} ariaLabel="Winter theme" detail="Global website setting. Turn snow on or off sitewide. Trees and lights are exclusive to the Christmas event. The winter theme also changes website colors." checked={prefs.winterSnow} onChange={changeWinterTheme}/>
    <BrowserOption label="High contrast" checked={prefs.highContrast} onChange={value=>change('highContrast',value)}/>
    <BrowserOption label={<><i className="fas fa-list-check" aria-hidden="true"/> Verbose loading</>} ariaLabel="Verbose loading" detail="Show each loading step and percent on loading screens. Off shows simple loading text only." checked={prefs.verboseLoading} onChange={value=>change('verboseLoading',value)}/>
    <BrowserOption label="Reduced motion" detail="Disable animated GPU effects and reduce other game movement." checked={prefs.reducedMotion} onChange={value=>change('reducedMotion',value)}/>
    {sectionReset(['themeMode','seasonalTheme','winterSnow','accentHex','uiScale','highContrast','reducedMotion','verboseLoading'],'Appearance preferences reset.')}
   </section>
   <section className="browser-settings-panel browser-pointer-panel" id="puppy-pointer-settings" aria-labelledby="browser-pointer-heading" hidden={!matches(categoryKeywords[1])}>
    <h2 id="browser-pointer-heading"><i className="fas fa-computer-mouse" aria-hidden="true"/> Puppy mouse pointer</h2>
    <p className="browser-settings-detail">Mouse and trackpad only — touch input is unchanged. Customize the actual mouse or trackpad cursor. Changes apply across Puppy Clicker immediately and remain on this browser.</p>
    <BrowserChoices label="Mouse pointer" value={prefs.puppyPointerEnabled?'puppy':'system'} choices={[["system","System pointer"],["puppy","Original Puppy pointer"]]} onChange={value=>change('puppyPointerEnabled',value==='puppy')}/>
    <details className="browser-settings-help"><summary>How pointers work</summary><p>System pointer uses your operating system's cursor, including its exact size and color. Match system size keeps the Puppy pointer and detects the right size for your device — on Android it converts the native pointer size using your display density, so the Puppy pointer appears the same size as the system pointer. Touch input is unchanged.</p></details>
    {prefs.puppyPointerEnabled?<div className="browser-pointer-controls">
     <fieldset className="browser-settings-choices browser-pointer-packs"><legend>Pointer pack</legend>
      <div>{POINTER_PACK_OPTIONS.map(([id,title,detail])=><label key={id} className={pointerPackFor(prefs)===id?'is-selected':''}>
       <input type="radio" name="browser-pointer-pack" checked={pointerPackFor(prefs)===id} onChange={()=>change('puppyPointerPack',id)}/>
       <img src={pointerPreviewSource(prefs,'default',id)} alt="" width="64" height="64"/>
       <span><strong>{title}</strong><small>{detail}</small></span>
      </label>)}</div>
     </fieldset>
     <BrowserChoices label="Pointer size" value={prefs.puppyPointerSizeMode} choices={[['system','Match system size'],['custom','Custom size']]} onChange={value=>change('puppyPointerSizeMode',value)}/>
     {prefs.puppyPointerSizeMode==='custom'?<div className="browser-pointer-size-control">
      <label htmlFor="puppy-pointer-size">Custom pointer size <output htmlFor="puppy-pointer-size">{effectivePointerSize(prefs)} px</output></label>
      <input id="puppy-pointer-size" type="range" min="24" max={pointerLimit} step="8" value={effectivePointerSize(prefs)} onChange={event=>change('puppyPointerCustomSize',Number(event.target.value))}/>
      <div className="browser-pointer-size-limits"><span>24 px · Small</span><span>{pointerLimit} px · Large</span></div>
     </div>:<p className="browser-settings-detail" role="status">{nativePointer?'Following Android Pointer size and color settings. The website does not resize or recolor the native pointer.':`Match system size uses the standard ${systemLikePointerSize()} px Puppy pointer for this platform. Select System pointer for the exact operating-system cursor.`}</p>}
     <p className="browser-settings-detail">Current pointer: <strong>{nativePointer?'Android system pointer':`${effectivePointerSize(prefs)} px Puppy pointer`}</strong>. Size is separate from Interface size.</p>
     {pointerLimit<96?<p className="browser-settings-detail" role="status">Android: Match system size is detected from your display density ({systemLikePointerSize()} px on this device). Custom Puppy artwork uses a separate 24–{pointerLimit} px range.</p>:null}
     {nativePointer?<div className="browser-pointer-preview" data-testid="android-native-pointer-preview" style={{cursor:'auto'}}>
      <strong>Android system pointer</strong><p>Move your connected mouse over this area to see your actual system pointer. Change its size or color in Android Settings.</p>
     </div>:<div className="browser-pointer-preview" aria-label="Puppy pointer preview">
      <strong>Preview · Puppy pointer</strong>
      <div className="browser-pointer-preview-grid">
       {POINTER_PREVIEW_STATES.map(([state,title])=>
        <div className="browser-pointer-preview-tile" key={state} data-cursor-state={state} title={title+' cursor — hover to try it'}>
         <div className="browser-pointer-preview-art" aria-hidden="true">
          <img src={pointerPreviewSource(prefs,state)} alt="" width={effectivePointerSize(prefs)} height={effectivePointerSize(prefs)}/>
         </div>
         <span className="browser-pointer-preview-label">{title}</span>
        </div>)}
      </div>
      <small>All 13 cursors from your chosen pointer pack are used across the site — hover a tile to try that cursor. Preview and actual cursor use the same pack artwork. If the browser cannot render the selected cursor, Android uses its native system pointer instead of a smaller Puppy image. Other platforms may use a smaller sized fallback.</small>
     </div>}
     <button className="browser-settings-action secondary" type="button" onClick={()=>{
      const next={...prefs,puppyPointerPack:WEB_PREFERENCE_DEFAULTS.puppyPointerPack,puppyPointerTheme:WEB_PREFERENCE_DEFAULTS.puppyPointerTheme,puppyPointerClickHighlight:WEB_PREFERENCE_DEFAULTS.puppyPointerClickHighlight,puppyPointerSizeMode:WEB_PREFERENCE_DEFAULTS.puppyPointerSizeMode,puppyPointerCustomSize:WEB_PREFERENCE_DEFAULTS.puppyPointerCustomSize};
      if(saveWebPreferences(next)){setUndoPrefs(prefs);setPrefs(next);setMessage('Puppy pointer defaults restored.');}
      else setMessage('Could not save pointer defaults. Check browser storage permissions.');
     }}>Reset pointer customization</button>
    </div>:<p className="browser-settings-detail" role="status">System pointer active. Custom Puppy size and preview controls are hidden until you select Original Puppy pointer.</p>}
    <BrowserOption label="Highlight mouse clicks" detail="Show a brief accent-color ring at each mouse click (on by default). Disabled with Reduced motion." checked={prefs.puppyPointerClickHighlight} onChange={value=>change('puppyPointerClickHighlight',value)}/>
   </section>
   <section className="browser-settings-panel" aria-labelledby="browser-performance" hidden={!matches(categoryKeywords[2])}><h2 id="browser-performance"><i className="fas fa-gamepad" aria-hidden="true"/> Graphics & performance</h2>
    <p className="browser-settings-detail"><strong>Automatic graphics:</strong> the game picks the fastest drawing method your browser supports (WebGPU, WebGL, Canvas, or plain CSS) — you do not need to change anything here. The browser chooses Vulkan, Metal, or Direct3D when supported.</p>
    <p className="browser-settings-detail">Supported on this browser: {supports.join(' · ')}</p>
    <p className="browser-settings-detail" role="status">Play screen renderer: {renderer}</p>
    <BrowserChoices label="Effects quality" value={prefs.performancePreset} choices={qualityOptions} onChange={value=>change('performancePreset',value)}/>
    <BrowserOption label="Animated game interface" checked={prefs.animatedUi} onChange={value=>change('animatedUi',value)}/>
    <BrowserOption label="Tap animations" checked={prefs.animationsEnabled} onChange={value=>change('animationsEnabled',value)}/>
    <BrowserOption label="Button animations" checked={prefs.buttonAnimations} onChange={value=>change('buttonAnimations',value)}/>
    <BrowserOption label="Compact numbers" checked={prefs.compactNumbers} onChange={value=>change('compactNumbers',value)}/>
    {sectionReset(['performancePreset','animatedUi','animationsEnabled','buttonAnimations','compactNumbers'],'Graphics preferences reset.')}
   </section>
   <section className="browser-settings-panel" aria-labelledby="browser-sound" hidden={!matches(categoryKeywords[3])}><h2 id="browser-sound"><i className="fas fa-volume-high" aria-hidden="true"/> Sound effects</h2>
    <p className="browser-settings-detail">Web only, this browser only. Gentle synthesized tap, button, reward and casino sounds — nothing plays until you tap or click, and sounds are never the only feedback.</p>
    <BrowserOption label="Sound effects" detail="Turn all website and web-game sounds on or off." checked={prefs.soundEffectsEnabled} onChange={value=>change('soundEffectsEnabled',value)}/>
    <div className="browser-pointer-size-control">
     <label htmlFor="sound-effects-volume">Volume <output htmlFor="sound-effects-volume">{prefs.soundEffectsVolume}%</output></label>
     <input id="sound-effects-volume" type="range" min="0" max="100" step="5" value={prefs.soundEffectsVolume} disabled={!prefs.soundEffectsEnabled} onChange={event=>change('soundEffectsVolume',Number(event.target.value))}/>
     <div className="browser-pointer-size-limits"><span>0% · Muted</span><span>100% · Max</span></div>
    </div>
    <button type="button" className="browser-settings-action secondary" disabled={!prefs.soundEffectsEnabled||prefs.soundEffectsVolume<=0} onClick={()=>playWebSound('success',{fromGesture:true})}>Test sound</button>
    {sectionReset(['soundEffectsEnabled','soundEffectsVolume'],'Sound preferences reset.')}
   </section>
   <section className="browser-settings-panel" aria-labelledby="browser-notifications" hidden={!matches(categoryKeywords[4])}><h2 id="browser-notifications"><i className="fas fa-bell" aria-hidden="true"/> Notifications & display</h2>
    <p>Browser notification permission: <strong>{permission==='granted'?'Allowed':permission==='denied'?'Blocked':permission==='unsupported'?'Unavailable':'Not requested'}</strong></p>
    {permission==='default'?<button type="button" className="browser-settings-action" onClick={askNotifications}>Request notification permission</button>:null}
    {permission==='denied'?<p className="browser-settings-detail">Use your browser's website permissions to unblock notifications.</p>:null}
    {account===null?<p className="browser-settings-detail"><i className="fas fa-lock" aria-hidden="true"/> Reward and event reminders are for signed-in players — sign in to your Paw ID to use them. Your saved choices are kept for when you sign in.</p>:<>
    <BrowserOption label="Daily reward reminders" checked={prefs.dailyRewardNotifications} onChange={value=>change('dailyRewardNotifications',value)}/>
    <BrowserOption label="Game event reminders" checked={prefs.gameEventNotifications} onChange={value=>change('gameEventNotifications',value)}/>
    </>}
    {document.fullscreenEnabled?<button className="browser-settings-action" type="button" onClick={async()=>{
     try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
     catch{setMessage('Fullscreen is unavailable in this browser.');}
    }}>{fullscreen?'Exit fullscreen':'Enter fullscreen'}</button>:<p className="browser-settings-detail">Fullscreen is controlled by your browser.</p>}
    {NOTIFICATION_CATEGORIES.map(cat=><BrowserOption key={cat} label={cat[0].toUpperCase()+cat.slice(1)+' notifications'} detail={permission==='granted'?'This browser only':'Off until browser notification permission is allowed'} checked={permission==='granted'&&notifCats[cat]} disabled={permission!=='granted'} onChange={value=>toggleNotifCat(cat,value)}/>)}
    {sectionReset(['dailyRewardNotifications','gameEventNotifications'],'Notification preferences reset.')}
   </section>
   <section className="browser-settings-panel" aria-labelledby="browser-storage" hidden={!matches(categoryKeywords[5])}><h2 id="browser-storage"><i className="fas fa-floppy-disk" aria-hidden="true"/> Browser storage & privacy</h2>
    <p>Local preferences are separate from your Paw ID cloud save. Saved login sessions use AES-GCM encryption in supported browsers, with a non-exportable key in IndexedDB. This reduces exposure from local-storage copies but does not prevent malicious website scripts from accessing active sessions.</p>
     <p className="browser-settings-detail">If encrypted storage is blocked, login sessions are memory-only and may expire when you close or reload this tab. Pending gameplay actions may also be stored in IndexedDB until Supabase confirms them.</p>
    {storage?<p className="browser-settings-detail">Estimated site storage used: {size(storage.usage)}. Browser-reported origin quota: {size(storage.quota)} (this is a limit, not free device space).</p>:null}
    <p className="browser-settings-detail">Never clear website data while gameplay is still syncing. This page does not delete your queued actions.</p>
    {persisted!==null?<p className="browser-settings-detail">Persistent storage: <strong>{persisted?'On — the browser keeps this site’s data':'Off — the browser may clear this site’s data automatically'}</strong></p>:null}
    {persisted===false?<button className="browser-settings-action secondary" type="button" onClick={async()=>{try{const granted=await navigator.storage.persist();setPersisted(granted);setMessage(granted?'Persistent storage is on.':'The browser did not grant persistent storage.');}catch{setMessage('Persistent storage is unavailable in this browser.');}}}>Keep site data persistent</button>:null}
    <div className="browser-settings-diagnostics">
     <h3><i className="fas fa-life-ring" aria-hidden="true"/> This device &amp; support</h3>
     <p className="browser-settings-detail">Pointer: <strong>{nativePointer?'Android system pointer':effectivePointerSize(prefs)+' px Puppy pointer'}</strong> · Renderer: <strong>{renderer}</strong> · Notifications: <strong>{permission}</strong> · Settings storage: <strong>{saveBlocked?'Blocked by browser':canPersistCustomization()?'Saved on this browser':'Session only'}</strong> · Sign-in: <strong>{account===undefined?'Checking…':account?('@'+(account.username||'player')):'Guest'}</strong></p>
     <button className="browser-settings-action secondary" type="button" onClick={copyDiagnostics}><i className="fas fa-copy" aria-hidden="true"/> Copy diagnostics</button>
     <p className="browser-settings-detail">Sharing these details with support shows your whole browser setup at once — no account or progress data is included.</p>
    </div>
    <PlayerCacheSettings accountId={account?.id||account?.accountId||null}/>
    <div className="browser-settings-transfer">
     <button className="browser-settings-action secondary" type="button" onClick={exportPrefs}><i className="fas fa-download" aria-hidden="true"/> Download settings file</button>
     <button className="browser-settings-action secondary" type="button" onClick={()=>importRef.current?.click()}><i className="fas fa-upload" aria-hidden="true"/> Import settings file</button>
     <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={importPrefs}/>
    </div>
    {!confirmReset?<button className="browser-settings-action is-danger" type="button" onClick={()=>setConfirmReset(true)}>Reset browser preferences</button>:<div className="browser-settings-reset">
     <p>Reset appearance and performance preferences? Game progress is not changed.</p>
     <button className="browser-settings-action" onClick={()=>{
      if(saveWebPreferences(WEB_PREFERENCE_DEFAULTS)){setUndoPrefs(prefs);setPrefs(loadWebPreferences());setMessage('Browser preferences reset.');}
      else setMessage('Unable to reset preferences: site storage is unavailable.');
      setConfirmReset(false);
     }}>Confirm reset</button><button className="browser-settings-action secondary" onClick={()=>setConfirmReset(false)}>Cancel</button>
    </div>}
    <CookiePrivacySettings/>
    <nav className="browser-settings-links" aria-label="Related pages"><a className="pup-link-button" href="/play"><i className="fas fa-paw" aria-hidden="true"/> Play</a><a className="pup-link-button" href="/demo"><i className="fas fa-gamepad" aria-hidden="true"/> Guest demo</a><a className="pup-link-button" href="/account"><i className="fas fa-user" aria-hidden="true"/> Paw ID</a><a className="pup-link-button" href="/legal/privacy">Privacy policy</a></nav>
   </section>
  </div>
  {message?<p className="browser-settings-feedback" role="status">{message}</p>:null}
 </div>;
}
