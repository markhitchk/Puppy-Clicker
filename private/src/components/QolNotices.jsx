import React,{useEffect,useState} from "react";
import {ONBOARDING_STEPS,QOL_KEYS,markWhatsNewSeen,onboardingState,readJson,shouldOfferPerformanceMode,shouldShowWhatsNew,writeJson} from "../qol/qol.js";
import {loadWebPreferences,saveWebPreferences,updateWebPreference} from "../game/web/preferences.js";
import {COOKIE_CHOICE_CHANGED,readCookieChoice} from "../privacy/cookiePreferences.js";
import {initPlayerCache} from "../storage/playerCacheWeb.js";
import {claimPopup,releasePopup,subscribePopupQueue} from "../lib/popupQueue.js";

// Dismissible, non-blocking website notices: What's New, getting-started
// checklist, install prompt (only when the browser offers it and the player
// has not dismissed it), and a Performance Mode offer on weak devices.
export default function QolNotices(){
 const [whatsNew,setWhatsNew]=useState(false);
 const [onboarding,setOnboarding]=useState(()=>onboardingState());
 const [installEvent,setInstallEvent]=useState(null);
 const [perfOffer,setPerfOffer]=useState(false);
 const [cookieChoiceMade,setCookieChoiceMade]=useState(()=>Boolean(readCookieChoice()));
 // Dismissals live in Player Cache v2 (legacy localStorage keys are
 // deleted by migration). Never decide to show a notice from a sync
 // read taken before hydration/migration finishes, or a dismissed
 // checklist resurrects. Wait for init, then re-read.
 const [cacheReady,setCacheReady]=useState(false);
 const [claimed,setClaimed]=useState(false);
 useEffect(()=>{let alive=true;
  initPlayerCache().then(()=>{if(!alive)return;
   setOnboarding(onboardingState());setCacheReady(true);}).catch(()=>{if(alive)setCacheReady(true);});
  return()=>{alive=false;};
 },[]);
 useEffect(()=>{
  const refresh=()=>setCookieChoiceMade(Boolean(readCookieChoice()));
  window.addEventListener(COOKIE_CHOICE_CHANGED,refresh);
  window.addEventListener("storage",refresh);
  return()=>{window.removeEventListener(COOKIE_CHOICE_CHANGED,refresh);window.removeEventListener("storage",refresh);};
 },[]);
 useEffect(()=>{
  if(!cacheReady)return;
  // Delay so notices never compete with first paint or gameplay entry.
  const timer=setTimeout(()=>setWhatsNew(shouldShowWhatsNew()),2500);
  const onInstall=event=>{
   if(readJson(QOL_KEYS.installDismissed,false))return;
   event.preventDefault();setInstallEvent(event);
  };
  window.addEventListener("beforeinstallprompt",onInstall);
  try{
   const prefs=loadWebPreferences();
   if(!readJson(QOL_KEYS.perfDismissed,false)&&prefs.performancePreset!=="battery_saver"&&shouldOfferPerformanceMode({
    hardwareConcurrency:navigator.hardwareConcurrency,deviceMemory:navigator.deviceMemory,
    saveData:navigator.connection?.saveData,effectiveType:navigator.connection?.effectiveType}))
    setPerfOffer(true);
  }catch{}
  return()=>{clearTimeout(timer);window.removeEventListener("beforeinstallprompt",onInstall);};
 },[cacheReady]);
 const saveOnboarding=next=>{setOnboarding(next);writeJson(QOL_KEYS.onboarding,next);};
 const remaining=ONBOARDING_STEPS.filter(([id])=>!onboarding.done.includes(id));
 // Overlay queue: cookie choice first, then one notice at a time,
 // and never stacked with the Android app banner (popupQueue).
 const activeNotice=!cacheReady||!cookieChoiceMade?null:
  whatsNew?"whats-new":(!onboarding.dismissed&&remaining.length)?"getting-started":installEvent?"install":perfOffer?"performance":null;
 useEffect(()=>{
  if(!activeNotice){releasePopup("qol-notices");setClaimed(false);return;}
  const tryClaim=()=>setClaimed(claimPopup("qol-notices"));
  tryClaim();
  const unsub=subscribePopupQueue(tryClaim);
  return()=>{unsub();releasePopup("qol-notices");};
 },[activeNotice]);
 if(!activeNotice||!claimed)return null;
 return <div className="qol-notices">
  {activeNotice==="whats-new"?<section className="qol-notice" aria-label="What's new">
   <strong>What's new</strong>
   <p>Search anywhere with Ctrl+K, clearer save/offline status, favorites and filters in PupDex, and comfort presets in Browser Settings.</p>
   <button type="button" className="qol-notice-primary" onClick={()=>{markWhatsNewSeen();setWhatsNew(false);}}>Got it</button>
  </section>:null}
  {activeNotice==="getting-started"?<section className="qol-notice" aria-label="Getting started">
   <strong>Getting started</strong>
   <ul>{ONBOARDING_STEPS.map(([id,label,href])=><li key={id}>
    <label><input type="checkbox" checked={onboarding.done.includes(id)}
     onChange={event=>saveOnboarding({...onboarding,done:event.target.checked?[...onboarding.done,id]:onboarding.done.filter(x=>x!==id)})}/>
    <a href={href}>{label}</a></label></li>)}</ul>
   <button type="button" onClick={()=>saveOnboarding({...onboarding,dismissed:true})}>Dismiss checklist</button>
  </section>:null}
  {activeNotice==="install"?<section className="qol-notice" aria-label="Install Puppy Clicker">
   <strong>Install Puppy Clicker</strong><p>Add it to your home screen for faster launching.</p>
   <button type="button" className="qol-notice-primary" onClick={async()=>{try{await installEvent.prompt();}catch{}setInstallEvent(null);}}>Install</button>
   <button type="button" onClick={()=>{writeJson(QOL_KEYS.installDismissed,true);setInstallEvent(null);}}>Not now</button>
  </section>:null}
  {activeNotice==="performance"?<section className="qol-notice" aria-label="Performance Mode">
   <strong>Performance Mode available</strong>
   <p>This device or connection may run smoother with fewer effects. Nothing changes unless you choose it.</p>
   <button type="button" className="qol-notice-primary" onClick={()=>{
    let next=loadWebPreferences();
    for(const [k,v] of Object.entries({performancePreset:"battery_saver",animatedUi:false,animationsEnabled:false,buttonAnimations:false,reducedMotion:true,winterSnow:false,seasonalTheme:"default"}))
     next=updateWebPreference(next,k,v);
    saveWebPreferences(next);setPerfOffer(false);
   }}>Use Performance Mode</button>
   <button type="button" onClick={()=>{writeJson(QOL_KEYS.perfDismissed,true);setPerfOffer(false);}}>Keep current effects</button>
  </section>:null}
 </div>;
}
