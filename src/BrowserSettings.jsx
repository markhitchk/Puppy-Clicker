import React,{useEffect,useState} from 'react';
import LanguagePicker from './LanguagePicker.jsx';
import {CookiePrivacySettings} from './privacy/CookieConsent.jsx';
import {ACCENT_PRESETS} from './native/src/engine/settings.js';
import {
 WEB_PREFERENCES_CHANGED,WEB_PREFERENCE_DEFAULTS,pointerThemeFor,effectivePointerSize,pointerSizeLimit,systemLikePointerSize,usesNativePointer,
 loadWebPreferences,saveWebPreferences,updateWebPreference
} from './native/web/preferences.js';
import {GRAPHICS_BACKENDS} from './graphics/graphicsCapabilities.js';

const qualityOptions=[['automatic','Automatic'],['quality','Quality'],['battery_saver','Battery saver']];
const themeOptions=[['system','Follow device'],['dark','Dark'],['light','Light']];
const pointerThemeOptions=[['auto','Match website'],['dark','Dark cursor'],['light','Light cursor']];
function pointerPreviewSource(prefs,state,systemDark){
 const size=effectivePointerSize(prefs);
 const appearance=pointerThemeFor(prefs,systemDark);
 return `/assets/pointers/themes/puppy_pointer_${appearance}_${state}_${size}.png`;
}
function BrowserOption({label,detail,checked,onChange}){
 return <label className="browser-settings-option">
  <span><strong>{label}</strong>{detail?<small>{detail}</small>:null}</span>
  <input type="checkbox" role="switch" aria-label={label} checked={Boolean(checked)} onChange={event=>onChange(event.target.checked)}/>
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
 const [renderer,setRenderer]=useState('Automatic detection on Play');
 const [supports]=useState(graphicsSupport);
 useEffect(()=>{
  const sync=()=>setPrefs(loadWebPreferences());
  window.addEventListener(WEB_PREFERENCES_CHANGED,sync);
  window.addEventListener('storage',sync);
  return()=>{window.removeEventListener(WEB_PREFERENCES_CHANGED,sync);window.removeEventListener('storage',sync);};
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
  if(!saveWebPreferences(updated)){setMessage('This browser could not save preferences. Check its storage permissions.');return;}
  setUndoPrefs(prefs);
  setPrefs(updated);
  setMessage('Saved on this browser. Your Pup Account progress is unchanged.');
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
 const search=searchTerm.trim().toLocaleLowerCase();
 const matches=terms=>!search||terms.toLocaleLowerCase().includes(search);
 const categories=[
  ['browser-appearance','🎨 Appearance'],
  ['puppy-pointer-settings','🖱️ Pointer'],
  ['browser-performance','🎮 Graphics'],
  ['browser-notifications','🔔 Notifications'],
  ['browser-storage','💾 Storage']
 ];
 const categoryKeywords=[
  'appearance accessibility theme dark light device accent color cyan purple interface size compact large contrast reduced motion',
  'puppy pointer mouse cursor trackpad system theme light dark size custom highlight clicks preview',
  'graphics performance webgpu webgl canvas backend renderer effects quality battery saver automatic animation tap button compact numbers',
  'notifications display permissions reminders daily rewards events fullscreen',
  'storage privacy browser preferences reset data progress account clear sync usage quota'
 ];
 const anyMatch=categoryKeywords.some(matches);
 const size=bytes=>{
  if(bytes<1024*1024/10)return 'less than 0.1 MB';
  return (Math.round(bytes/1024/1024*10)/10).toLocaleString()+' MB';
 };
 return <div className="browser-settings-page">
  <header className="browser-settings-intro"><div><p className="eyebrow">🐾 PUPPY CLICKER · WEB</p><h1>Browser Settings</h1>
   <p>Customize this browser without changing your Pup Account, balances, or cloud saves.</p></div>
   <LanguagePicker/></header>
  <div className="browser-settings-toolbar" role="search" aria-label="Find browser settings">
   <label htmlFor="browser-settings-search">Find a setting
    <input id="browser-settings-search" type="search" value={searchTerm}
     onChange={event=>setSearchTerm(event.target.value)}
     placeholder="Theme, cursor, notifications…" autoComplete="off"/>
   </label>
   {searchTerm?<button type="button" className="browser-settings-action secondary" onClick={()=>setSearchTerm('')}>Clear search</button>:null}
   {undoPrefs?<button type="button" className="browser-settings-action secondary" onClick={undoLastChange}>↶ Undo last change</button>:null}
  </div>
  {!search?<nav className="browser-settings-shortcuts" aria-label="Jump to settings">
   {categories.map(([id,label])=><a className="pup-link-button" key={id} href={'#'+id}>{label}</a>)}
  </nav>:null}
  {search&&!anyMatch?<p className="browser-settings-no-results" role="status">No settings match “{searchTerm}”. Try another term or clear your search.</p>:null}
  <div className="browser-settings-grid">
   <section className="browser-settings-panel" aria-labelledby="browser-appearance" hidden={!matches(categoryKeywords[0])}><h2 id="browser-appearance">🎨 Appearance & accessibility</h2>
    <BrowserChoices label="Theme" value={prefs.themeMode} choices={themeOptions} onChange={value=>change('themeMode',value)}/>
    <fieldset className="browser-settings-choices"><legend>Accent color</legend><div className="browser-settings-colors">
     {ACCENT_PRESETS.map(([name,color])=><label key={color} title={name}>
      <input type="radio" name="browser-accent" aria-label={name} checked={prefs.accentHex===color||(color==='#00B8F0'&&prefs.accentHex==='#00E5FF')} onChange={()=>change('accentHex',color)}/>
      <span style={{background:color,borderRadius:99,width:23,height:23,display:'inline-block'}}/>{name}</label>)}
    </div></fieldset>
    <BrowserChoices label="Interface size" value={prefs.uiScale} choices={[["compact","Compact"],["default","Default"],["large","Large"]]} onChange={value=>change('uiScale',value)}/>
    <BrowserOption label="High contrast" checked={prefs.highContrast} onChange={value=>change('highContrast',value)}/>
    <BrowserOption label="Reduced motion" detail="Disable animated GPU effects and reduce other game movement." checked={prefs.reducedMotion} onChange={value=>change('reducedMotion',value)}/>
   </section>
   <section className="browser-settings-panel browser-pointer-panel" id="puppy-pointer-settings" aria-labelledby="browser-pointer-heading" hidden={!matches(categoryKeywords[1])}>
    <h2 id="browser-pointer-heading">🖱️ Puppy mouse pointer</h2>
    <p className="browser-settings-detail">Customize the actual mouse or trackpad cursor. Changes apply across Puppy Clicker immediately and remain on this browser.</p>
    <BrowserChoices label="Mouse pointer" value={prefs.puppyPointerEnabled?'puppy':'system'} choices={[["system","System pointer"],["puppy","Original Puppy pointer"]]} onChange={value=>change('puppyPointerEnabled',value==='puppy')}/>
    <details className="browser-settings-help"><summary>How pointers work</summary><p>System pointer uses your operating system's cursor, including its exact size and color. Match system size keeps the Puppy pointer and detects the right size for your device — on Android it converts the native pointer size using your display density, so the Puppy pointer appears the same size as the system pointer. Touch input is unchanged.</p></details>
    {prefs.puppyPointerEnabled?<div className="browser-pointer-controls">
     <BrowserChoices label="Pointer theme" value={prefs.puppyPointerTheme} choices={pointerThemeOptions} onChange={value=>change('puppyPointerTheme',value)}/>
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
     </div>:<div className="browser-pointer-preview" data-cursor-theme={pointerThemeFor(prefs,systemDark)} aria-label="Puppy pointer theme preview">
      <strong>Preview · {pointerThemeFor(prefs,systemDark)==='dark'?'Dark cursor':'Light cursor'}</strong>
      <div className="browser-pointer-preview-grid">
       {([['default','Normal'],['hover','Hover'],['click','Click']]).map(([state,title])=>
        <div className="browser-pointer-preview-tile" key={state}>
         <div className="browser-pointer-preview-art" aria-hidden="true">
          <img src={pointerPreviewSource(prefs,state,systemDark)} alt="" width={effectivePointerSize(prefs)} height={effectivePointerSize(prefs)}/>
         </div>
         <span className="browser-pointer-preview-label">{title}</span>
        </div>)}
      </div>
      <small>Preview and actual cursor use the same original Puppy artwork. If the browser cannot render the selected cursor, Android uses its native system pointer instead of a smaller Puppy image. Other platforms may use a smaller themed fallback.</small>
     </div>}
     <button className="browser-settings-action secondary" type="button" onClick={()=>{
      const next={...prefs,puppyPointerTheme:WEB_PREFERENCE_DEFAULTS.puppyPointerTheme,puppyPointerClickHighlight:WEB_PREFERENCE_DEFAULTS.puppyPointerClickHighlight,puppyPointerSizeMode:WEB_PREFERENCE_DEFAULTS.puppyPointerSizeMode,puppyPointerCustomSize:WEB_PREFERENCE_DEFAULTS.puppyPointerCustomSize};
      if(saveWebPreferences(next)){setUndoPrefs(prefs);setPrefs(next);setMessage('Puppy pointer defaults restored.');}
      else setMessage('Could not save pointer defaults. Check browser storage permissions.');
     }}>Reset pointer customization</button>
    </div>:<p className="browser-settings-detail" role="status">System pointer active. Custom Puppy theme, size and preview controls are hidden until you select Original Puppy pointer.</p>}
    <BrowserOption label="Highlight mouse clicks" detail="Show a brief accent-color ring at each mouse click (on by default). Disabled with Reduced motion." checked={prefs.puppyPointerClickHighlight} onChange={value=>change('puppyPointerClickHighlight',value)}/>
   </section>
   <section className="browser-settings-panel" aria-labelledby="browser-performance" hidden={!matches(categoryKeywords[2])}><h2 id="browser-performance">🎮 Graphics & performance</h2>
    <p className="browser-settings-detail"><strong>Automatic graphics:</strong> WebGPU → WebGL 2 → WebGL 1 → Canvas 2D → CSS. The browser chooses Vulkan, Metal, or Direct3D when supported.</p>
    <p className="browser-settings-detail">Supported on this browser: {supports.join(' · ')}</p>
    <p className="browser-settings-detail" role="status">Play screen renderer: {renderer}</p>
    <BrowserChoices label="Effects quality" value={prefs.performancePreset} choices={qualityOptions} onChange={value=>change('performancePreset',value)}/>
    <BrowserOption label="Animated game interface" checked={prefs.animatedUi} onChange={value=>change('animatedUi',value)}/>
    <BrowserOption label="Tap animations" checked={prefs.animationsEnabled} onChange={value=>change('animationsEnabled',value)}/>
    <BrowserOption label="Button animations" checked={prefs.buttonAnimations} onChange={value=>change('buttonAnimations',value)}/>
    <BrowserOption label="Compact numbers" checked={prefs.compactNumbers} onChange={value=>change('compactNumbers',value)}/>
   </section>
   <section className="browser-settings-panel" aria-labelledby="browser-notifications" hidden={!matches(categoryKeywords[3])}><h2 id="browser-notifications">🔔 Notifications & display</h2>
    <p>Browser notification permission: <strong>{permission==='granted'?'Allowed':permission==='denied'?'Blocked':permission==='unsupported'?'Unavailable':'Not requested'}</strong></p>
    {permission==='default'?<button type="button" className="browser-settings-action" onClick={askNotifications}>Request notification permission</button>:null}
    {permission==='denied'?<p className="browser-settings-detail">Use your browser's website permissions to unblock notifications.</p>:null}
    <BrowserOption label="Daily reward reminders" checked={prefs.dailyRewardNotifications} onChange={value=>change('dailyRewardNotifications',value)}/>
    <BrowserOption label="Game event reminders" checked={prefs.gameEventNotifications} onChange={value=>change('gameEventNotifications',value)}/>
    {document.fullscreenEnabled?<button className="browser-settings-action" type="button" onClick={async()=>{
     try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
     catch{setMessage('Fullscreen is unavailable in this browser.');}
    }}>{fullscreen?'Exit fullscreen':'Enter fullscreen'}</button>:<p className="browser-settings-detail">Fullscreen is controlled by your browser.</p>}
   </section>
   <section className="browser-settings-panel" aria-labelledby="browser-storage" hidden={!matches(categoryKeywords[4])}><h2 id="browser-storage">💾 Browser storage & privacy</h2>
    <p>Local preferences are separate from your Pup Account cloud save. Saved login sessions use AES-GCM encryption in supported browsers, with a non-exportable key in IndexedDB. This reduces exposure from local-storage copies but does not prevent malicious website scripts from accessing active sessions.</p>
     <p className="browser-settings-detail">If encrypted storage is blocked, login sessions are memory-only and may expire when you close or reload this tab. Pending gameplay actions may also be stored in IndexedDB until Supabase confirms them.</p>
    {storage?<p className="browser-settings-detail">Estimated site storage used: {size(storage.usage)}. Browser-reported origin quota: {size(storage.quota)} (this is a limit, not free device space).</p>:null}
    <p className="browser-settings-detail">Never clear website data while gameplay is still syncing. This page does not delete your queued actions.</p>
    {!confirmReset?<button className="browser-settings-action" type="button" onClick={()=>setConfirmReset(true)}>Reset browser preferences</button>:<div className="browser-settings-reset">
     <p>Reset appearance and performance preferences? Game progress is not changed.</p>
     <button className="browser-settings-action" onClick={()=>{
      if(saveWebPreferences(WEB_PREFERENCE_DEFAULTS)){setUndoPrefs(prefs);setPrefs(loadWebPreferences());setMessage('Browser preferences reset.');}
      else setMessage('Unable to reset preferences: site storage is unavailable.');
      setConfirmReset(false);
     }}>Confirm reset</button><button className="browser-settings-action secondary" onClick={()=>setConfirmReset(false)}>Cancel</button>
    </div>}
    <CookiePrivacySettings/>
    <nav className="browser-settings-links" aria-label="Related pages"><a className="pup-link-button" href="/play">🐾 Play</a><a className="pup-link-button" href="/play?demo=1">🎮 Guest demo</a><a className="pup-link-button" href="/account">👤 Pup Account</a><a className="pup-link-button" href="/legal/privacy">Privacy policy</a></nav>
   </section>
  </div>
  {message?<p className="browser-settings-feedback" role="status">{message}</p>:null}
 </div>;
}
