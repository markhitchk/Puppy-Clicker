import React,{Suspense,lazy,useEffect,useState} from "react";
import Christmas2026,{WinterSnow} from "./pages/Christmas2026.jsx";
import NewYear2027 from "./pages/NewYear2027.jsx";
import {decorOn as newYearDecorWindow,localTimeZone} from "../supabase/functions/_shared/new-year.js";
import AdaptiveGraphics from "./components/AdaptiveGraphics.jsx";
import BrowserSettings from "./pages/BrowserSettings.jsx";
import CookieConsent from "./privacy/CookieConsent.jsx";
import RecoveryPage from "./account/RecoveryPage.jsx";
import MeetPuppies from "./pages/MeetPuppies.jsx";
import RedeemPage from "./pages/RedeemPage.jsx";
import RewardsPage from "./pages/RewardsPage.jsx";
import WebLoading from "./components/WebLoading.jsx";
import CrashBoundary from "./components/CrashBoundary.jsx";
import WebErrorPage from "./pages/WebErrorPage.jsx";
import WebAccountGate from "./game/web/AccountGate.jsx";
import {loadWebPreferences,pointerThemeFor,pointerPackFor,effectivePointerSize,effectivePointerSizeKey,pointerSizeLimit,isAndroidPointerEnvironment,usesNativePointer,WEB_PREFERENCES_CHANGED} from "./game/web/preferences.js";
import WebAppInstallBanner from "./components/WebAppInstallBanner.jsx";
import AdViewer from "./ads/AdSlot.jsx";
import {isPlayDemoRoute} from "./lib/playDemoRoute.js";
import NetworkCheckReporter from "./components/NetworkCheckReporter.jsx";
import {PupEyeOverview,PupEyeAccountStatus} from "./pages/PupEyePages.jsx";
import WebPrivacy from "./components/WebPrivacy.jsx";
import PrivacyCenter from "./privacy/PrivacyCenter.jsx";
import PoliciesHub from "./pages/PoliciesHub.jsx";
import {AccountInventoryPage} from "./pages/InventoryScreen.jsx";
import Header from "./components/SiteHeader.jsx";
import BrandFooter from "./components/SiteFooter.jsx";
import DeployUpdatePopup from "./components/DeployUpdatePopup.jsx";
import Home,{DemoPage} from "./pages/Home.jsx";
import {SupportPage,TransparencyPage,DonatePage,StorePage,EventAvailabilityMessage} from "./pages/InfoPages.jsx";
import AccountPortal from "./account/AccountDashboard.jsx";
import useEventSettings from "./hooks/useEventSettings.js";
import {christmasEnabled,winterEnabled} from "../supabase/functions/_shared/event-settings.js";
import "./styles/index.css";
import OfflineBanner from "./components/OfflineBanner.jsx";
import QolNotices from "./components/QolNotices.jsx";
import HelpPage from "./pages/HelpPage.jsx";
import SystemInvitePage from "./pages/SystemInvitePage.jsx";
import PatchNotesPage from "./pages/PatchNotesPage.jsx";
import {routeAlias,rememberViewState,recallViewState} from "./qol/qol.js";
import {installWebsiteSoundEffects} from "./game/web/soundEffects.js";

// Route-level code splitting: admin, creator, chat, leaderboard, press,
// legal and the game load only when visited.
const NativeApp=lazy(()=>import("./game/App.jsx"));
const PressKit=lazy(()=>import("./pages/PressKit.jsx"));
const PupCreator=lazy(()=>import("./creator/PupCreator.jsx"));
const CreatorSubmissions=lazy(()=>import("./admin/CreatorSubmissions.jsx"));
const RarityAdmin=lazy(()=>import("./admin/RarityAdmin.jsx"));
const AdminPortal=lazy(()=>import("./admin/AdminPortal.jsx"));
const AdminPrivacy=lazy(()=>import("./admin/AdminPrivacy.jsx"));
const LegalReader=lazy(()=>import("./pages/LegalReader.jsx"));
const Leaderboard=lazy(()=>import("./pages/Leaderboard.jsx"));
const PublicProfile=lazy(()=>import("./pages/PublicProfile.jsx"));
const ProfileSettings=lazy(()=>import("./pages/ProfileSettings.jsx"));
const CommunityChat=lazy(()=>import("./pages/CommunityChat.jsx"));
const AdminChat=lazy(()=>import("./admin/AdminChat.jsx"));
const SupportPortal=lazy(()=>import("./admin/SupportPortal.jsx"));


const LOADING_SCREENS={home:"home",play:"play",demo:"play",pupdex:"puppies",donate:"donate",store:"donate",xmas26:"christmas",newyear:"christmas",redeem:"redeem",rewards:"rewards",chat:"chat","browser-settings":"settings",account:"account","account-inventory":"account",callback:"callback"};
function loadingScreenFor(page){return page.startsWith("admin")||page==="support-panel"?"admin":LOADING_SCREENS[page]||"page";}
function AdminPage(){return <WebAccountGate loadingStage="admin"><AdminPortal/></WebAccountGate>;}
function SupportPanelPage(){return <WebAccountGate loadingStage="admin"><SupportPortal/></WebAccountGate>;}
function DiscordCallbackPage(){
 // Process the browser PKCE callback using the verified website account gate.
 return <WebAccountGate><WebLoading key="callback" screen="callback"/></WebAccountGate>;
}
// Shared cursor fallback states for normal/hover/click/text/grab across all routes.
const puppyCursorVariants=[
 ['--puppy-default','default','auto'],
 ['--puppy-hover','hover','pointer'],
 ['--puppy-click','click','pointer'],
 ['--puppy-text-select','text_select','text'],
 ['--puppy-link','link','pointer'],
 ['--puppy-grab','grab','grab'],
 ['--puppy-grabbing','grabbing','grabbing'],
 ['--puppy-not-allowed','not_allowed','not-allowed'],
 ['--puppy-working','working','progress'],
 ['--puppy-precision','precision','crosshair'],
 ['--puppy-alternate','alternate','auto'],
 ['--puppy-secondary','secondary','auto'],
 ['--puppy-paw-exact','paw_exact','pointer'],
]

// Route table: first match wins, in the same order the old ternary
// chain checked them. A test is an exact path string, a RegExp, or a
// predicate receiving (path, {callback, demo}).
const ROUTES=[
 ["/creator/submissions","creator-submissions"],
 ["/account/admin/creator","admin-creator"],
 [/^\/creator(?:\/v[12])?\/?$/,"creator"],
 [/^\/26xmas\/?$/,"xmas26"],
 [/^\/newyear\/?$/,"newyear"],
 ["/","home"],
 [p=>p==="/pupeye"||p==="/pupeye/","pupeye"],
 [/^\/pupeye\/status\/?$/,"pupeye-status"],
 ["/chat","chat"],
 [/^\/account\/admin\/rarity\/?$/,"admin-rarity"],
 ["/account/admin/privacy","admin-privacy"],
 ["/account/admin/chat","admin-chat"],
 ["/leaderboard","leaderboard"],
 ["/account/privacy","privacy-center"],
 ["/privacy","privacy"],
 [/^\/(?:legal|policies)\/?$/,"legal-hub"],
 [/^\/legal\/(privacy|terms)\/?$/,"legal"],
 [/^\/press(?:kit)?\/?$/,"press"],
 [/^\/(?:pupdex|puppies)\/?$/,"pupdex"],
 [p=>/^\/account\/admin(?:\/(?:users|audit|bans|gifts|activity|pupeye-web|events|alt-review|migrations|kofi|api|deploy))?\/?$/.test(p)||/^\/account\/bansys\/user=?\/?$/.test(p),"admin"],
 [/^\/account\/support(?:\/(?:users|bans|signin))?\/?$/,"support-panel"],
 ["/account/inventory","account-inventory"],
 ["/account/profile","account-profile"],
 [/^\/u\/[^/]+\/?$/,"public-profile"],
 [p=>p==="/account"||p==="/register","account"],
 ["/support","support"],
 ["/transparency","transparency"],
 [/^\/donate\/?$/,"donate"],
 [/^\/store\/?$/,"store"],
 ["/recovery","recovery"],
 ["/redeem","redeem"],
 ["/rewards","rewards"],
 ["/help","help"],
 [/^\/patch-notes\/?$/,"patch-notes"],
 [/^\/invite\/[^/]+\/?$/,"system-invite"],
 [p=>p==="/settings"||p==="/browser/settings","browser-settings"],
 [(p,{callback})=>callback,"callback"],
 [(p,{demo})=>demo,"demo"],
 ["/play","play"],
];
function pageFor(path,flags){
 for(const [test,page] of ROUTES){
  if(typeof test==="string"?path===test:test instanceof RegExp?test.test(path):test(path,flags))return page;
 }
 return "error";
}

export default function App(){
 const eventSettings=useEventSettings();
 // On the play route the site title bar is part of the mobile look (the
 // old Samsung-browser layout): below the site's 960px switch the standard
 // Header renders above the game, while desktop /play stays full-bleed.
 const [mobileShell,setMobileShell]=useState(()=>typeof window!=="undefined"&&typeof window.matchMedia==="function"&&window.matchMedia("(width < 960px)").matches);
 const [winterSnow,setWinterSnow]=useState(()=>loadWebPreferences().winterSnow);
 useEffect(()=>{
  const sync=event=>setWinterSnow((event?.detail??loadWebPreferences()).winterSnow);
  sync();
  window.addEventListener(WEB_PREFERENCES_CHANGED,sync);
  window.addEventListener("storage",sync);
  return()=>{window.removeEventListener(WEB_PREFERENCES_CHANGED,sync);window.removeEventListener("storage",sync);};
 },[]);
 useEffect(()=>{
  if(typeof window==="undefined"||typeof window.matchMedia!=="function")return;
  const query=window.matchMedia("(width < 960px)");
  const sync=()=>setMobileShell(query.matches);
  sync();
  if(query.addEventListener){query.addEventListener("change",sync);return()=>query.removeEventListener("change",sync);}
  if(query.addListener){query.addListener(sync);return()=>query.removeListener?.(sync);}
 },[]);
 useEffect(()=>{
  // Root-level styling includes Home, Play, Account, and all website routes.
  const systemTheme=window.matchMedia('(prefers-color-scheme: dark)');
  const primaryMouse=window.matchMedia('(hover: hover) and (pointer: fine)');
  const mobilePointer=window.matchMedia('(pointer: coarse)');
  const root=document.documentElement;
  // Touchscreens can retain :hover after a tap (including when a mouse is
  // connected). Only enable the custom pointer for actual mouse/pen input.
  root.dataset.puppyCursorInput=primaryMouse.matches?'mouse':'touch';
  let cursorSignature='';
  const setCursorInput=input=>{if(root.dataset.puppyCursorInput!==input)root.dataset.puppyCursorInput=input;};
  const pointerInput=event=>{
   if(event.pointerType==='touch')setCursorInput('touch');
   else if(event.pointerType==='mouse'||event.pointerType==='pen')
    setCursorInput('mouse');
  };
  const pointerMovement=event=>{
   if(event.pointerType==='mouse'||event.pointerType==='pen')
    setCursorInput('mouse');
  };
  const syncSiteAppearance=event=>{
   const prefs={...loadWebPreferences(),...(event?.detail??{})};
   const dark=prefs.themeMode==='dark'||(prefs.themeMode!=='light'&&systemTheme.matches);
   root.dataset.puppyCursor=usesNativePointer(prefs)?'disabled':'enabled';
   const cursorTheme=pointerThemeFor(prefs,systemTheme.matches);
   const cursorSize=effectivePointerSize(prefs);
   root.dataset.puppyCursorTheme=cursorTheme;
   const cursorPack=pointerPackFor(prefs);
   root.dataset.puppyPointerPack=cursorPack;
   root.dataset.puppyCursorSize=effectivePointerSizeKey(prefs);
   // Cursor URL dimensions cannot be changed with CSS width/height.
   // Each slider step has a sized SVG generated from the chosen
   // pointer pack. Classic V1 (the default) keeps its original
   // top-level assets/cursors paths and 16/64 hotspot exactly; the
   // painted packs live in assets/cursors/packs/<pack>.
   const fallbackSize=isAndroidPointerEnvironment()?cursorSize:Math.min(32,pointerSizeLimit());
   const signature=cursorPack+':'+cursorSize+':'+fallbackSize;
   if(signature!==cursorSignature){
    cursorSignature=signature;
    const classic=cursorPack==='classic-v1';
    const packDir=classic?'/assets/cursors/sizes':`/assets/cursors/packs/${cursorPack}/sizes`;
    for(const [property,state,fallback] of puppyCursorVariants){
     // Classic V1 clicks at its original 16/64 point in every state.
     // Painted packs: arrow states click at the arrow tip, centered
     // states at center.
     const arrowState=['default','hover','click','link','not_allowed','secondary'].includes(state);
     const hotspot=classic?[Math.floor(cursorSize/4),Math.floor(cursorSize/4)]
      :arrowState?[Math.floor(cursorSize*0.1),Math.floor(cursorSize*0.05)]
      :[Math.floor(cursorSize/2),Math.floor(cursorSize/2)];
     const fallbackHotspot=classic?[Math.floor(fallbackSize/4),Math.floor(fallbackSize/4)]
      :arrowState?[Math.floor(fallbackSize*0.1),Math.floor(fallbackSize*0.05)]
      :[Math.floor(fallbackSize/2),Math.floor(fallbackSize/2)];
     const file=state==='paw_exact'?'paw_exact':`puppy_pointer_${state}`;
     const source=`${packDir}/${file}_${cursorSize}.svg`;
     const fallbackSource=`${packDir}/${file}_${fallbackSize}.svg`;
     // Warm every state once per pack/size change, not on each mouse movement.
     if(pointerSizeLimit()<96){const img=new Image();img.src=source;}
     const fallbackImage=cursorSize===fallbackSize?'':`url('${fallbackSource}') ${fallbackHotspot[0]} ${fallbackHotspot[1]}, `;
     root.style.setProperty(property,`url('${source}') ${hotspot[0]} ${hotspot[1]}, ${fallbackImage}${fallback}`);
    }
   }
   root.dataset.puppyPointerHalo=prefs.puppyPointerClickHighlight&&!prefs.reducedMotion?'enabled':'disabled';
   root.dataset.puppyTheme=dark?'dark':'light';
   root.dataset.puppySeasonal=prefs.seasonalTheme==='winter'?'winter':'default';
   root.dataset.puppyContrast=prefs.highContrast?'high':'normal';
   root.dataset.puppyReducedMotion=prefs.reducedMotion?'true':'false';
   root.dataset.puppyPerformance=prefs.performancePreset||'automatic';
   root.style.setProperty('--site-accent',prefs.accentHex||'#00E5FF');
   root.style.setProperty('--site-scale',prefs.uiScale==='compact'?'0.94':prefs.uiScale==='large'?'1.08':'1');
  };
  // Optional click feedback follows the real mouse; it never intercepts taps.
  const halo=document.createElement('span');
  halo.className='puppy-pointer-click-halo';
  halo.setAttribute('aria-hidden','true');
  document.body.appendChild(halo);
  const haloClick=event=>{
   if((event.pointerType!=='mouse'&&event.pointerType!=='pen')||root.dataset.puppyPointerHalo!=='enabled')return;
   halo.style.left=event.clientX+'px';
   halo.style.top=event.clientY+'px';
   halo.classList.remove('is-active');
   // Restart for rapid successive clicks, without touching gameplay actions.
   void halo.offsetWidth;
   halo.classList.add('is-active');
  };
  const haloEnd=()=>halo.classList.remove('is-active');
  halo.addEventListener('animationend',haloEnd);
  window.addEventListener('pointerdown',haloClick,{passive:true});
  syncSiteAppearance();
  window.addEventListener(WEB_PREFERENCES_CHANGED,syncSiteAppearance);
  window.addEventListener('storage',syncSiteAppearance);
  const listenMedia=m=>{if(m.addEventListener){m.addEventListener("change",syncSiteAppearance);return()=>m.removeEventListener("change",syncSiteAppearance);}m.addListener?.(syncSiteAppearance);return()=>m.removeListener?.(syncSiteAppearance);};
  const stopTheme=listenMedia(systemTheme),stopPointer=listenMedia(mobilePointer);
  window.addEventListener('resize',syncSiteAppearance);
  window.addEventListener('pointerdown',pointerInput,{passive:true});
  window.addEventListener('pointermove',pointerMovement,{passive:true});
  window.addEventListener('pointerover',pointerMovement,{passive:true});
  return()=>{
   window.removeEventListener(WEB_PREFERENCES_CHANGED,syncSiteAppearance);
   window.removeEventListener('storage',syncSiteAppearance);
   stopTheme();stopPointer();
   window.removeEventListener('resize',syncSiteAppearance);
   window.removeEventListener('pointerdown',pointerInput);
   window.removeEventListener('pointermove',pointerMovement);
   window.removeEventListener('pointerover',pointerMovement);
   window.removeEventListener('pointerdown',haloClick);
   halo.removeEventListener('animationend',haloEnd);
   halo.remove();
   delete root.dataset.puppyCursorSize;
   delete root.dataset.puppyPointerHalo;
   delete root.dataset.puppyCursor;
   delete root.dataset.puppyCursorTheme;
   delete root.dataset.puppyPointerPack;
   delete root.dataset.puppyCursorInput;
   delete root.dataset.puppyTheme;
   delete root.dataset.puppyContrast;
   delete root.dataset.puppyReducedMotion;
   delete root.dataset.puppyPerformance;
   root.style.removeProperty('--site-accent');
   root.style.removeProperty('--site-scale');
   for(const [property] of puppyCursorVariants)root.style.removeProperty(property);
  };
 },[]);
 // Keep historical /register bookmarks, but make /account the one auth endpoint.
 useEffect(()=>{
  if(globalThis.location?.pathname==="/register"){
   const params=new URLSearchParams(globalThis.location.search);
   params.set("mode","register");
   globalThis.history?.replaceState?.(globalThis.history.state,"","/account?"+params.toString());
  }
 },[]);
 // Canonicalize old Puppy links in Vite/static previews without dropping query or hash.
 useEffect(()=>{
  const url=globalThis.location;
  if(url?.pathname==="/puppies"||url?.pathname==="/puppies/"){
   globalThis.history?.replaceState?.(globalThis.history.state,"","/pupdex"+url.search+url.hash);
  }
 },[]);
 useEffect(()=>{
  const alias=routeAlias(globalThis.location?.pathname);
  if(alias)globalThis.history?.replaceState?.(globalThis.history.state,"",alias+globalThis.location.search+globalThis.location.hash);
 },[]);
 // Remember scroll per website route and restore it on return/refresh.
 useEffect(()=>{
  if(typeof window==="undefined")return;
  const key="scroll:"+window.location.pathname;
  const saved=recallViewState(key,{}).y;
  if(Number.isFinite(saved)&&saved>0&&!window.location.hash){
   const t=setTimeout(()=>window.scrollTo(0,saved),60);
   var cleanupRestore=()=>clearTimeout(t);
  }
  let ticking=false;
  const onScroll=()=>{if(ticking)return;ticking=true;requestAnimationFrame(()=>{ticking=false;rememberViewState(key,{y:window.scrollY});});};
  window.addEventListener("scroll",onScroll,{passive:true});
  return()=>{window.removeEventListener("scroll",onScroll);cleanupRestore?.();};
 },[]);
 const path=typeof window!=="undefined"?window.location.pathname:"/";
 const callback=path==="/auth/discord/callback";
 const demo=isPlayDemoRoute(path,typeof window!=="undefined"?window.location.search:"");
 const errorRoute=path.match(/^\/(?:error\/)?(400|401|403|404|408|409|429|500|502|503|504)\/?$/);
 const page=pageFor(path,{callback,demo});
 // The game presents its own UI (like the Android app): on the play and demo
 // routes the site chrome and site overlays are not mounted at all, so the
 // game renders full-bleed under its own top bar. Every other route keeps
 // the header, banner, consent prompt and ad viewer exactly as before.
 const gameRoute=page==="play"||page==="demo";
 // Website pages get one delegated UI/navigation sound listener. The game
 // route makes its own specific sounds through the action dispatcher, so
 // installing here too would double every tap/button sound.
 useEffect(()=>gameRoute?undefined:installWebsiteSoundEffects(),[gameRoute]);
 // The demo route keeps the phase-6 full-bleed treatment; the play route
 // gets the standard site Header back at mobile widths only (desktop play
 // stays full-bleed — the desktop stylesheet also hides the header there
 // whenever the game's own desktop navigation is on screen).
 const showHeader=page!=="play"||mobileShell;
 // Christmas decorations share the snow gate exactly: admin winter
 // effects on, user Winter theme on, creator routes excluded. Play is
 // excluded from Christmas decor and snow (Mark 2026-12-30: nothing
 // Christmas on the Play screen; the event itself is untouched).
 const winterGate=!/^\/creator(?:\/|$)/.test(path)&&winterEnabled(eventSettings)&&winterSnow;
 // New Year fireworks swap in for Christmas decor Dec 31–Jan 2 in the
 // viewer's timezone (rolling release); snow keeps its own gate.
 const newYearDecorOn=winterGate&&newYearDecorWindow(Date.now(),localTimeZone());
 const christmasDecorOn=winterGate&&!newYearDecorOn&&page!=="play";
 useEffect(()=>{
  document.documentElement.dataset.puppyChristmasDecor=christmasDecorOn?"true":"false";
  return()=>{delete document.documentElement.dataset.puppyChristmasDecor;};
 },[christmasDecorOn]);
 return <div className={"site-frame "+(page==="play"?"site-frame-game":"site-frame-page")}>
  <DeployUpdatePopup/>
  {!gameRoute&&<a className="skip-link" href="#main-content">Skip to content</a>}
  {showHeader&&<Header christmasDecor={christmasDecorOn} newYearDecor={newYearDecorOn} eventSettings={eventSettings} page={callback||page==="admin"||page==="admin-chat"||page==="admin-privacy"||page==="support-panel"||page==="privacy-center"||page==="account-inventory"||page==="account-profile"?"account":page==="demo"?"play":page}/>}
  <main id="main-content" className={page==="play"?"game-mount":"page-mount"}>
   <Suspense fallback={<WebLoading key={loadingScreenFor(page)} screen={loadingScreenFor(page)}/>}>
   <CrashBoundary variant="section" label={page+" page"} resetKey={path}>
   {({
    "home":()=><Home christmasDecor={christmasDecorOn} newYearDecor={newYearDecorOn}/>,
    "newyear":()=><NewYear2027/>,
    "press":()=><div className="landing"><PressKit/></div>,
    "support":()=><SupportPage/>,
    "transparency":()=><TransparencyPage/>,
    "donate":()=><DonatePage/>,
    "store":()=><StorePage/>,
    "pupeye":()=><PupEyeOverview/>,
    "pupeye-status":()=><WebAccountGate><PupEyeAccountStatus/></WebAccountGate>,
    "xmas26":()=>christmasEnabled(eventSettings)?<Christmas2026 winterEffects={winterEnabled(eventSettings)}/>:<div className="landing"><section className="portal-card" role="status"><h1>Christmas 2026</h1><p><EventAvailabilityMessage settings={eventSettings}/></p></section></div>,
    "demo":()=><DemoPage christmasDecor={christmasDecorOn} newYearDecor={newYearDecorOn}/>,
    "pupdex":()=><div className="landing"><MeetPuppies/></div>,
    "creator-submissions":()=><CreatorSubmissions/>,
    "admin-creator":()=><WebAccountGate loadingStage="admin"><CreatorSubmissions admin/></WebAccountGate>,
    "creator":()=><PupCreator initialGeneration={/^\/creator\/v2\/?$/.test(path)?"v2":"v1"}/>,
    "account":()=><AccountPortal/>,
    "account-inventory":()=><WebAccountGate><AccountInventoryPage/></WebAccountGate>,
    "browser-settings":()=><BrowserSettings/>,
    "privacy":()=><WebPrivacy/>,
    "privacy-center":()=><PrivacyCenter/>,
    "legal-hub":()=><PoliciesHub/>,
    "legal":()=><LegalReader type={path.includes("/terms")?"terms":"privacy"}/>,
    "help":()=><HelpPage/>,
    "patch-notes":()=><PatchNotesPage/>,
    "system-invite":()=><SystemInvitePage/>,
    "redeem":()=><RedeemPage/>,
    "rewards":()=><RewardsPage/>,
    "leaderboard":()=><Leaderboard/>,
    "public-profile":()=><PublicProfile/>,
    "account-profile":()=><WebAccountGate><ProfileSettings/></WebAccountGate>,
    "chat":()=><CommunityChat/>,
    "admin-rarity":()=><WebAccountGate loadingStage="admin"><RarityAdmin/></WebAccountGate>,
    "admin-chat":()=><AdminChat/>,
    "admin-privacy":()=><WebAccountGate loadingStage="admin"><AdminPrivacy/></WebAccountGate>,
    "admin":()=><AdminPage/>,
    "support-panel":()=><SupportPanelPage/>,
    "recovery":()=><RecoveryPage/>,
    "callback":()=><DiscordCallbackPage/>,
    "error":()=><WebErrorPage code={errorRoute?Number(errorRoute[1]):404}/>,
   }[page]||(()=><NativeApp/>))()}
   </CrashBoundary>
   </Suspense>
  </main>
  {page!=="play"&&page!=="error"&&<BrandFooter christmasDecor={christmasDecorOn} newYearDecor={newYearDecorOn}/>}
  {!gameRoute&&<OfflineBanner/>}
  {!gameRoute&&<QolNotices/>}
  {page==="play"?<AdaptiveGraphics/>:null}
  {winterGate&&page!=="play"&&<WinterSnow/>}
  {!gameRoute&&<>
  <NetworkCheckReporter/>
  <WebAppInstallBanner/>
  <AdViewer/>
  <CookieConsent/>
  </>}
 </div>;
}
