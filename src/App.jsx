import React,{useEffect,useId,useRef,useState} from "react";
import NativeApp from "./native/App.jsx";
import ReferralRewards from "./pages/ReferralRewards.jsx";
import Christmas2026,{WinterSnow} from "./pages/Christmas2026.jsx";
import AdaptiveGraphics from "./components/AdaptiveGraphics.jsx";
import BrowserSettings from "./pages/BrowserSettings.jsx";
import CookieConsent from "./privacy/CookieConsent.jsx";
import RecoveryPage from "./account/RecoveryPage.jsx";
import MeetPuppies from "./pages/MeetPuppies.jsx";
import RedeemPage from "./pages/RedeemPage.jsx";
import RewardsPage from "./pages/RewardsPage.jsx";
import PressKit from "./pages/PressKit.jsx";
import PupCreator from "./creator/PupCreator.jsx";
import {portraitSources} from "./native/web/portraitSources.js";
import CreatorSubmissions from "./admin/CreatorSubmissions.jsx";
import WebLoading from "./components/WebLoading.jsx";
import WebErrorPage from "./pages/WebErrorPage.jsx";
import RarityAdmin from './admin/RarityAdmin.jsx';
import WebAccountGate,{useWebAccount} from "./native/web/AccountGate.jsx";
import {loadWebPreferences,pointerThemeFor,effectivePointerSize,effectivePointerSizeKey,pointerSizeLimit,isAndroidPointerEnvironment,usesNativePointer,WEB_PREFERENCES_CHANGED} from "./native/web/preferences.js";
import {beginPuppyDiscord,verifyPuppySession,puppyAuthMessage,requestPuppyAuth} from "./native/web/puppyOAuth.js";
import {describeDevice,formatTime,sessionIsOnline} from "./admin/adminPresentation.js";
import {DISCORD_ICON_URL} from "./lib/discordIcon.js";
import AndroidAppBanner from "./components/AndroidAppBanner.jsx";
import AdViewer from "./ads/AdSlot.jsx";
import HomePlayDemo from "./pages/HomePlayDemo.jsx";
import {useDemoAccess} from "./hooks/useDemoAccess.js";
import {isPlayDemoRoute} from "./lib/playDemoRoute.js";
import NetworkCheckReporter from "./components/NetworkCheckReporter.jsx";
import AdminPortal from "./admin/AdminPortal.jsx";
import PupEyeBrand from "./components/PupEyeBrand.jsx";
import {PupEyeOverview,PupEyeAccountStatus} from "./pages/PupEyePages.jsx";
import AdminPrivacy from "./admin/AdminPrivacy.jsx";
import WebPrivacy from "./components/WebPrivacy.jsx";
import PrivacyCenter from "./privacy/PrivacyCenter.jsx";
import LegalReader from "./pages/LegalReader.jsx";
import PoliciesHub from "./pages/PoliciesHub.jsx";
import Leaderboard from "./pages/Leaderboard.jsx";
import CommunityChat from "./pages/CommunityChat.jsx";
import AdminChat from "./admin/AdminChat.jsx";
import LanguagePicker,{useLanguage} from "./components/LanguagePicker.jsx";
import ProfileAvatarEditor from "./account/ProfileAvatarEditor.jsx";
import {AccountInventoryPage} from "./pages/InventoryScreen.jsx";
import PupGiftRequests from "./account/PupGiftRequests.jsx";
import {avatarForAccount} from "./lib/pupWebApi.js";
import {suggestUsername,suggestDisplayName,generateStrongPassword} from "./lib/nameSuggestions.js";
import SiteAccountMenu,{ProfileAvatar,PUP_ACCOUNT_CHANGED} from "./account/SiteAccountMenu.jsx";
import {client} from "./lib/supabase.js";
import PasswordField from "./account/PasswordField.jsx";
import ConfirmSignOut from "./account/ConfirmSignOut.jsx";
import {friendInviteUrl} from "./lib/friendInvite.js";
import FooterSystemClock from "./components/FooterSystemClock.jsx";
import useEventSettings from "./hooks/useEventSettings.js";
import {christmasEnabled,winterEnabled} from "../supabase/functions/_shared/event-settings.js";

import "./styles/index.css";
import OfflineBanner from "./components/OfflineBanner.jsx";
import SiteSearch from "./components/SiteSearch.jsx";
import QolNotices from "./components/QolNotices.jsx";
import HelpPage from "./pages/HelpPage.jsx";
import PatchNotesPage from "./pages/PatchNotesPage.jsx";
import {routeAlias,rememberViewState,recallViewState} from "./qol/qol.js";
import {installWebsiteSoundEffects} from "./native/web/soundEffects.js";

const logo="/assets/logos/puppy_clicker.png";
function Header({page,eventSettings}){
 const {t:tr}=useLanguage();
 const [menuOpen,setMenuOpen]=useState(false);
 const navId=useId(),navRef=useRef(null),menuButton=useRef(null),moreRef=useRef(null);
 useEffect(()=>{const restored=e=>{if(e.persisted){setMenuOpen(false);if(moreRef.current)moreRef.current.open=false;}};window.addEventListener("pageshow",restored);return()=>window.removeEventListener("pageshow",restored);},[]);
 useEffect(()=>{
  const keyDown=event=>{
   if(event.key==="Escape"&&moreRef.current?.open){
    moreRef.current.open=false;
    moreRef.current.querySelector("summary")?.focus();
   }
  };
  const outside=event=>{
   if(moreRef.current?.open&&!moreRef.current.contains(event.target))moreRef.current.open=false;
  };
  document.addEventListener("keydown",keyDown);
  document.addEventListener("click",outside);
  return()=>{document.removeEventListener("keydown",keyDown);document.removeEventListener("click",outside);};
 },[]);
 useEffect(()=>{
  if(!menuOpen)return;
  const keyDown=event=>{
   if(event.key==="Escape"){
    setMenuOpen(false);
    menuButton.current?.focus();
   }
  };
  const pointerDown=event=>{
   if(!navRef.current?.contains(event.target)&&!menuButton.current?.contains(event.target)){
    setMenuOpen(false);
   }
  };
  const resized=()=>{if(window.innerWidth>=1280)setMenuOpen(false);};
  document.addEventListener("keydown",keyDown);
  document.addEventListener("click",pointerDown);
  window.addEventListener("resize",resized);
  return()=>{
   document.removeEventListener("keydown",keyDown);
   document.removeEventListener("click",pointerDown);
   window.removeEventListener("resize",resized);
  };
 },[menuOpen]);
 useEffect(()=>{
  if(!menuOpen)return;
  const originalOverflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  if(window.matchMedia("(hover: hover) and (pointer: fine)").matches)navRef.current?.querySelector('.site-nav-search,a[href]')?.focus({preventScroll:true});
  return()=>{document.body.style.overflow=originalOverflow;};
 },[menuOpen]);
 const navLink=([href,icon,label,current])=><a key={href} className="nav-link" href={href} aria-current={current?"page":undefined}><i className={"nav-ico fas "+icon} aria-hidden="true"/>{label}</a>;
 const mainLinks=[
  ["/","fa-house",tr("home"),page==="home"],
  ["/play","fa-paw",tr("play"),page==="play"],
  ["/pupdex","fa-dog",tr("puppies"),page==="pupdex"],
  ["/creator","fa-palette","Pup Creator",page==="creator"],
  ...(christmasEnabled(eventSettings)?[["/26xmas","fa-gift","Christmas 2026",page==="xmas26"]]:[]),
  ["/donate","fa-heart","Donate",page==="donate"],
 ];
 const menuGroups=[
  {label:"Rewards",links:[
   ["/rewards","fa-gift","Rewards HQ",page==="rewards"],
   ["/redeem","fa-ticket","Redeem a Code",page==="redeem"]]},
  {label:"Community",links:[
   ["/leaderboard","fa-trophy",tr("leaderboard"),page==="leaderboard"],
   ["/chat","fa-comments",tr("chat"),page==="chat"]]},
  {label:"Studio",links:[
   ["/patch-notes","fa-bullhorn","Patch Notes",page==="patch-notes"],
   ["/pupeye","fa-eye","PupEye",page==="pupeye"||page==="pupeye-status"],
   ["/press","fa-newspaper","Press Kit",page==="press"]]},
  {label:"Help & settings",links:[
   ["/help","fa-circle-question","Help & Support",page==="help"],
   ["/policies","fa-file-contract",tr("policies"),page==="policies"||page==="legal"],
   ["/settings","fa-gear","Browser Settings",page==="browser-settings"]]},
 ];
 const renderMenuGroups=()=>menuGroups.map(group=><div className="site-nav-group" key={group.label}><p className="site-nav-group-label">{group.label}</p>{group.links.map(navLink)}</div>);
 // Search lives at the top of the Menu itself: a full-width tile in the
 // drawer menu, and the first entry of the desktop More list. Only one is
 // visible at a given width; both open the same SiteSearch dialog and
 // close the menu first, returning focus to the Menu/More control.
 const openSiteSearch=returnFocus=>{
  setMenuOpen(false);
  if(moreRef.current)moreRef.current.open=false;
  window.dispatchEvent(new CustomEvent("puppy-open-site-search",{detail:{returnFocus}}));
 };
 const menuSearch=(className,returnFocus)=><button type="button" className={"site-search-trigger "+className}
  aria-label="Search Puppy Clicker" aria-haspopup="dialog"
  onClick={()=>openSiteSearch(returnFocus())}>
  <i className="nav-ico fas fa-magnifying-glass" aria-hidden="true"/><span>Search Puppy Clicker</span><kbd>Ctrl K</kbd>
 </button>;
 return <header className="site-header">
  <a className="site-brand" href="/" aria-label="Puppy Clicker home">
   <img src={logo} alt="" /><span><strong>Puppy Clicker</strong><small>Harley's Studios</small></span>
  </a>
  {menuOpen?<div className="site-nav-scrim" aria-hidden="true" onClick={()=>setMenuOpen(false)}/>:null}
  <nav ref={navRef} id={navId} className={"site-nav"+(menuOpen?" is-open":"")} aria-label="Website"
   onClick={event=>{if(event.target.closest("a[href]"))setMenuOpen(false);}}>
   {menuSearch("site-nav-search",()=>menuButton.current)}
   {mainLinks.map(navLink)}
   <details className="site-nav-more" ref={moreRef}>
    <summary>More <span aria-hidden="true">▾</span></summary>
    <div className="site-nav-more-list">
     {menuSearch("site-nav-search-more",()=>moreRef.current?.querySelector("summary"))}
     {renderMenuGroups()}
    </div>
   </details>
   <div className="site-nav-mobile-extras">{renderMenuGroups()}</div>
   <LanguagePicker compact/>
  </nav>
  <div className="site-header-tools">
   <button ref={menuButton} type="button" className="site-nav-toggle"
    aria-controls={navId} aria-expanded={menuOpen}
    aria-label={menuOpen?tr("closeMenu"):tr("openMenu")}
    onClick={()=>setMenuOpen(open=>!open)}>
    <span className="site-nav-toggle-icon" aria-hidden="true"><i className={"fas "+(menuOpen?"fa-xmark":"fa-bars")}/></span>
    <span className="site-nav-toggle-text">{tr("menu")}</span>
   </button>
   <SiteAccountMenu active={page==="account"||page==="pupeye-status"}/>
  </div>
  <SiteSearch/>
 </header>;
}
// Event settings stay null while loading and when the lookup fails, so show a
// fallback instead of "Checking…" forever when the lookup never succeeds.
function EventAvailabilityMessage({settings}){
 const [slow,setSlow]=useState(false);
 useEffect(()=>{if(settings)return;const timer=setTimeout(()=>setSlow(true),8000);return()=>clearTimeout(timer);},[settings]);
 if(settings)return "This event is currently disabled. Your collected gifts are preserved.";
 return slow?"We couldn't check event availability right now. Please refresh to try again.":"Checking event availability…";
}
function TryDemoLink(){
 const {t:tr}=useLanguage();
 const access=useDemoAccess();
 return access==="guest"?<a className="cta cta-secondary" href="/demo"><i className="fas fa-gamepad" aria-hidden="true"/> {tr("heroDemo")}</a>:null;
}
function DemoPage(){
 const access=useDemoAccess();
 useEffect(()=>{if(access==="member")window.location.replace("/play");},[access]);
 if(access!=="guest")return <WebLoading stage="account" detail="Checking your account before opening the game."/>;
 return <div className="landing"><HomePlayDemo standalone/></div>;
}
const FOOTER_BRANDS=[
 {name:"Harley's Studios",href:"/press",hrefLabel:"Press Kit",asset:"harleys_studios.png",alt:"Harley's Studios logo",subtitle:"The studio",description:"Harley's Studios is the developer and publisher behind Puppy Clicker."},
 {name:"Puppy Clicker",href:"/",hrefLabel:"Puppy Clicker home",asset:"puppy_clicker.png",alt:"Puppy Clicker game logo",subtitle:"The game",description:"Tap, collect and care for puppies, earn Treats and build your collection."},
 {name:"PupEye",href:"/pupeye",hrefLabel:"About PupEye",asset:"PupEye.png",alt:"PupEye anti-cheat logo",subtitle:"Fair play & anti-cheat",description:"PupEye helps protect Puppy Clicker through verified accounts, server-side gameplay checks and fair-play review."}
];
function BrandFooter(){
 const [brand,setBrand]=useState(null);
 const dialog=useRef(null),closeButton=useRef(null),trigger=useRef(null);
 const title=useId(),description=useId();
 useEffect(()=>{
  if(!brand)return;
  const node=dialog.current;
  if(!node)return;
  if(!node.open)node.showModal();
  closeButton.current?.focus();
  return()=>{if(node.open)node.close();trigger.current?.focus({preventScroll:true});};
 },[brand]);
 const close=()=>setBrand(null);
 return <footer className="site-footer" aria-label="Website footer">
  <div className="site-footer-brands" aria-label="Website brands">
   {FOOTER_BRANDS.map(item=><button key={item.asset} type="button" className="site-footer-brandmark"
    aria-label={"About "+item.name} aria-haspopup="dialog" onClick={event=>{trigger.current=event.currentTarget;setBrand(item);}}>
    <img src={"/assets/logos/"+item.asset} alt={item.alt} loading="lazy" decoding="async"/>
    <span>{item.name}</span>
   </button>)}
  </div>
  <div className="site-footer-bottom"><p>© {new Date().getFullYear()} Harley's Studios. All rights reserved.</p></div>
  <FooterSystemClock/>
  {brand?<dialog ref={dialog} className="site-footer-logo-dialog" aria-labelledby={title} aria-describedby={description}
   onCancel={event=>{event.preventDefault();close();}}
   onClick={event=>{if(event.target!==event.currentTarget)return;const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close();}}>
   <div className="site-footer-logo-dialog-art"><img src={"/assets/logos/"+brand.asset} alt={brand.alt}/></div>
   <p className="site-footer-logo-subtitle">{brand.subtitle}</p>
   <h2 id={title}>{brand.name}</h2>
   <p id={description}>{brand.description}</p>
   <a className="site-footer-logo-link pup-link-button" href={brand.href}>{brand.hrefLabel} <i className="fas fa-arrow-right" aria-hidden="true"/></a>
   <button ref={closeButton} type="button" className="site-footer-logo-close" onClick={close}>Close</button>
  </dialog>:null}
 </footer>;
}
function SupportPage(){
 return <div className="landing"><section className="portal-card"><p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> HELP & SUPPORT</p><h1>Support</h1><p>Find help, recover your account, or read the policies. Never share your password or Parental PIN with support.</p><p><a className="cta cta-primary" href="/help">Help &amp; Support topics</a> <a className="cta cta-secondary" href="/recovery">Account recovery</a> <a className="cta cta-secondary" href="/policies">Policies</a></p></section><section className="portal-card"><p className="eyebrow"><i className="fas fa-heart" aria-hidden="true"/> SUPPORT THE GAME</p><h2>Support Puppy Clicker</h2><p>Enjoying Puppy Clicker? Your voluntary support helps Harley's Studios maintain and improve the game.</p><p>Donations are optional and do not grant in-game items, currency, or gameplay advantages.</p><a className="cta cta-secondary" href="/donate">Donate on Ko-fi</a></section></div>;
}
function TransparencyPage(){
 return <div className="landing"><section className="portal-card"><p className="eyebrow"><i className="fas fa-clipboard-list" aria-hidden="true"/> TRANSPARENCY</p><h1>Transparency Reports</h1><p>One report per incident, listed by report ID.</p><p><a className="cta cta-secondary" href="#TR-2026-1207-001">TR-2026-1207-001 — Auth webhook leak &amp; spam — Dec 7, 2026 — Resolved</a></p></section><section className="portal-card" id="TR-2026-1207-001"><p className="eyebrow"><i className="fas fa-clipboard-list" aria-hidden="true"/> TRANSPARENCY REPORT</p><h2>Transparency Report</h2><p><strong>Report ID:</strong> TR-2026-1207-001<br/><strong>Incident date:</strong> December 7, 2026<br/><strong>Published:</strong> December 8, 2026<br/><strong>Status:</strong> Resolved</p><h3>What happened</h3><p>On December 7, 2026, someone used a leaked Discord webhook URL to post spam into our staff-only #auth-log channel. The posts pinged @everyone and linked to an unrelated Discord server. It happened twice, at about 5:05 PM and 5:11 PM Pacific. At about 5:16 PM the webhook was deleted and the spam stopped.</p><h3>How it happened</h3><p>The webhook URL had been written directly into our source code in an earlier update. We later moved it into Supabase Vault, where secrets belong, but the old copy stayed visible in the Git history of our public GitHub repository. That is where the attacker found it.</p><h3>What was not affected</h3><p>A Discord webhook is write-only: it can post messages, but it cannot read messages, pull data, or access accounts. No player data, accounts, saves, or other systems were accessed. The impact was limited to spam in a staff channel and a temporary gap in our Discord auth notifications while the webhook was replaced. Signing in and playing were never affected.</p><h3>Timeline (Pacific)</h3><p><strong>Dec 7, 5:05 PM</strong> — First spam posts appear in #auth-log.<br/><strong>Dec 7, 5:11 PM</strong> — Second spam burst.<br/><strong>Dec 7, 5:16 PM</strong> — Webhook deleted; spam stops; auth notifications to Discord pause.<br/><strong>Dec 7, evening</strong> — Investigation confirms the leaked webhook and where it came from.<br/><strong>Dec 8, 1:51 AM</strong> — New webhook created and stored as a brand-new secret in Supabase Vault; notifications restored and verified.<br/><strong>Dec 8, 1:54–1:59 AM</strong> — Spam posts removed, the channel history was re-sent through the new webhook with its original times, and recovery was marked complete.</p><h3>What we changed</h3><p>The replacement webhook URL lives only in Supabase Vault and was never written into code, chat, or this page. Our rule going forward: webhook URLs and other secrets are never committed to the repository, not even in server-only code.</p></section></div>;
}
function DonatePage(){
 // Ko-fi's embed is cross-origin and accepts no prefill parameters, so the
 // page cannot fill its fields. Instead, show the signed-in player's Pup
 // Account details ready to copy into Ko-fi's Display name / message fields,
 // so a donation can be matched to their account.
 const [account,setAccount]=useState(null);
 const [checked,setChecked]=useState(false);
 const [includeAccount,setIncludeAccount]=useState(true);
 const [copied,setCopied]=useState("");
 useEffect(()=>{
  let live=true;
  (async()=>{
   try{
    const {data}=await client.auth.getSession();
    if(data?.session){
     const verified=await verifyPuppySession(client);
     if(live)setAccount(verified);
    }
   }catch{}
   if(live)setChecked(true);
  })();
  return()=>{live=false;};
 },[]);
 const displayName=account?.displayName?.trim()||account?.username||"";
 const message=account?.username?"Pup Account: "+account.username:"";
 const copy=async(label,value)=>{
  try{await navigator.clipboard.writeText(value);setCopied(label);}
  catch{setCopied("");}
 };
 const prefillField=(label,value)=>value?<label className="donate-prefill-field"><span>{label}</span><input readOnly value={value} onFocus={event=>event.target.select()}/><button type="button" onClick={()=>copy(label,value)}>Copy</button></label>:null;
 return <div className="landing donate-page"><section className="portal-card donate-card"><p className="eyebrow"><i className="fas fa-heart" aria-hidden="true"/> SUPPORT THE GAME</p><h1>Donate to Puppy Clicker</h1><p>Enjoying Puppy Clicker? Your voluntary support helps Harley's Studios maintain and improve the game. Donations are optional and do not grant in-game items, currency, or gameplay advantages.</p>{checked&&account?<div className="donate-prefill"><label className="donate-prefill-toggle"><input type="checkbox" checked={includeAccount} onChange={event=>setIncludeAccount(event.target.checked)}/> Include my Pup Account info</label>{includeAccount?<><p>Ko-fi's form can't be prefilled from here, so copy these into its Display name and Your message fields:</p>{prefillField("Display name",displayName)}{prefillField("Your message",message)}{copied?<p role="status">Copied {copied}.</p>:null}</>:null}</div>:checked?<p className="donate-prefill"><a href="/account">Sign in to your Pup Account</a> and this page will show your account details ready to copy into Ko-fi's form.</p>:null}<p className="donate-guidance">Choose a one-time or monthly amount in the Ko-fi form below — any amount helps, and donating is always optional. The Ko-fi page name is <strong>HARLEY-THE-GAMER</strong>, Harley's Studios' Ko-fi page.</p><p className="donate-fallback">Checkout not loading below? <a href="https://ko-fi.com/harleytg_#checkoutModal" target="_blank" rel="noopener noreferrer">Open the Ko-fi checkout <i className="fas fa-arrow-up-right-from-square" aria-hidden="true"/></a></p><div className="donate-frame-wrap"><iframe className="donate-frame" title="Donate to Puppy Clicker on Ko-fi" src="https://ko-fi.com/harleytg_/?hidefeed=true&widget=true&embed=true&preview=true" loading="lazy" allow="payment *" referrerPolicy="strict-origin-when-cross-origin"/></div></section></div>;
}
function Home(){
 const {t:tr}=useLanguage();
 return <div className="landing">
  <section className="hero">
   <div className="hero-copy">
    <p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> {tr("heroLabel")}</p>
    <h1>{tr("heroLine1")}<br/><span>{tr("heroLine2")}</span></h1>
    <p className="hero-lede">{tr("heroIntro")}</p>
    <div className="hero-actions"><a className="cta cta-primary" href="/play"><i className="fas fa-dog" aria-hidden="true"/> {tr("heroPlay")}</a><TryDemoLink/><a className="cta cta-secondary" href="/account">Manage Pup Account</a></div>
    <p className="hero-note">Demo needs no account. Play uses your Pup Account so progress is saved.</p>
    <p className="hero-note">Already play on Android? Use your existing Pup Account to access your linked cloud progression. Gameplay access depends on your account's verified save.</p>
   </div>
   <div className="hero-art">
    <div className="art-glow"></div>
    <div className="hero-pup"><img {...portraitSources("classic","/assets/transparent/v1/v1_classic.png")} sizes="(max-width:650px) 235px, 370px" width="640" height="640" alt="Classic Puppy Clicker puppy" loading="eager" fetchPriority="high" decoding="async" /></div>
    <span className="art-tag tag-left"><i className="fas fa-cookie" aria-hidden="true"/> Earn Treats</span>
    <span className="art-tag tag-right"><i className="fas fa-heart" aria-hidden="true"/> Care for pups</span>
    <span className="hero-art-caption">One puppy world. Your progress.</span>
   </div>
  </section>
  <section className="home-section">
   <div className="section-intro"><p className="eyebrow">THE ADVENTURE</p><h2>More than a clicker game</h2><p>Discover every part of the Puppy Clicker experience.</p></div>
   <div className="feature-grid">
    <a className="feature-card" href="/demo"><div className="feature-icon"><i className="fas fa-cookie" aria-hidden="true"/></div><h3>Tap &amp; upgrade</h3><p>Earn Treats, improve your tapping power and build your puppy's economy.</p><span className="feature-card-link">Try the demo <i className="fas fa-arrow-right" aria-hidden="true"/></span></a>
    <a className="feature-card" href="/pupdex"><div className="feature-icon"><i className="fas fa-dog" aria-hidden="true"/></div><h3>Collect puppies</h3><p>Explore the roster, unlock companions and choose your active puppy.</p><span className="feature-card-link">Open the PupDex <i className="fas fa-arrow-right" aria-hidden="true"/></span></a>
    <a className="feature-card" href="/demo"><div className="feature-icon"><i className="fas fa-heart" aria-hidden="true"/></div><h3>Pup Care</h3><p>Feed, play, rest and bond with your puppy to keep them happy.</p><span className="feature-card-link">Try Pup Care in the demo <i className="fas fa-arrow-right" aria-hidden="true"/></span></a>
    <a className="feature-card" href="/rewards"><div className="feature-icon"><i className="fas fa-gift" aria-hidden="true"/></div><h3>Rewards &amp; minigames</h3><p>Complete goals, collect rewards and explore puppy-themed games.</p><span className="feature-card-link">Open Rewards HQ <i className="fas fa-arrow-right" aria-hidden="true"/></span></a>
   </div>
  </section>
  <section className="home-section split-cta" aria-labelledby="home-creator-title">
   <div className="home-account-copy">
    <p className="eyebrow"><i className="fas fa-palette" aria-hidden="true"/> PUP CREATOR STUDIO</p>
    <h2 id="home-creator-title">Create your own puppy</h2>
    <p>Choose a real V1 or V2 puppy from the Roster or PupDex, then make it your own with brushes, colors, layers and creative tools. Export your artwork or submit your design for review.</p>
    <div className="home-account-actions">
     <a href="/creator" className="cta cta-primary"><i className="fas fa-palette" aria-hidden="true"/> Open Pup Creator</a>
     <a href="/pupdex" className="cta cta-secondary">Explore PupDex</a>
    </div>
   </div>
   <div className="account-preview"><span aria-hidden="true"><i className="fas fa-palette"/></span><strong>Your puppy. Your design.</strong><p>Real roster templates · Paint &amp; customize · Export &amp; submit</p></div>
  </section>
  <MeetPuppies preview/>
  <section className="home-section split-cta">
   <div className="home-account-copy">
    <p className="eyebrow">YOUR GAME · YOUR ACCOUNT</p>
    <h2>Manage your Pup Account</h2>
    <p>Sign in with a Pup username or the Puppy Clicker Discord login, check your account, and update your display name without opening the game.</p>
    <div className="home-account-actions">
     <a href="/account" className="cta cta-secondary">Open Account Management</a>
     <a href="/account?mode=register" className="cta cta-primary">Create Pup Account</a>
    </div>
    <a href="/recovery" className="home-account-recovery pup-link-button">Forgot your login? Recover your Pup Account</a>
   </div>
   <div className="account-preview"><span aria-hidden="true"><i className="fas fa-paw"/></span><strong>Pup Account</strong><p>Verified login · Linked progress · Account settings</p></div>
  </section>
 </div>;
}
const accountRole=role=>({DEVELOPER:"Developer",ADMIN:"Administrator",PUP_MEMBER:"Pup Member"})[role]||"Player";
function AccountSessions({client,onSignOut}){
 const [sessions,setSessions]=useState(null);
 const [busy,setBusy]=useState("");
 const [message,setMessage]=useState("");
 const load=async()=>{
  try{
   const {data,error}=await client.auth.getSession();
   const token=data?.session?.access_token;
   if(error||!token)throw Error("PUP_ACCOUNT_SESSION_REQUIRED");
   const result=await requestPuppyAuth("sessions-list",{},token);
   setSessions(Array.isArray(result.sessions)?result.sessions:[]);
  }catch{setSessions([]);setMessage("Could not load your sessions right now. Please refresh and try again.");}
 };
 useEffect(()=>{void load();},[]);
 const revoke=async(session)=>{
  if(busy)return;
  setBusy(session?session.id:"others");setMessage("");
  try{
   const {data,error}=await client.auth.getSession();
   const token=data?.session?.access_token;
   if(error||!token)throw Error("PUP_ACCOUNT_SESSION_REQUIRED");
   const result=await requestPuppyAuth("sessions-revoke",session?{sessionId:session.id}:{scope:"others"},token);
   if(result.current){await onSignOut();return;}
   setMessage(session?"Session removed. That device must sign in again.":"Other sessions removed. Those devices must sign in again.");
   await load();
  }catch{setMessage("Could not remove that session. Please refresh and try again.");}
  finally{setBusy("");}
 };
 const others=(sessions||[]).filter(s=>!s.current&&!s.endedAt);
 return <section className="portal-card" aria-labelledby="account-sessions-heading">
  <h3 id="account-sessions-heading"><i className="fas fa-mobile-screen-button" aria-hidden="true"/> Sessions</h3>
  <p className="account-security-note"><strong>One session per account.</strong> Signing in on another device or browser ends your other sessions. If you change your display name, username or password, or link Discord, your other sessions are cleared too and those devices must sign in again. You can remove a session here at any time.</p>
  {sessions===null?<p role="status">Loading your sessions…</p>:sessions.length===0?<p>No website sessions recorded for your account yet.</p>:
   <div className="account-sessions-list">{sessions.map(s=>{const device=describeDevice(s.userAgent);const online=sessionIsOnline(s);return <div className="profile-row" key={s.id}>
    <span><small>{device.device} · {device.browser}{s.ip?" · "+s.ip:""}</small>
    <strong>{s.current?"This device":online?"Active now":"Session"} · Ref {s.ref}</strong>
    <small>{s.endedAt?"Ended "+formatTime(s.endedAt):"Last seen "+formatTime(s.lastSeenAt)}</small></span>
    {s.current?<span className="verified">Current</span>:s.endedAt?<span>Ended</span>:
     <button className="small-action" type="button" disabled={!!busy} onClick={()=>void revoke(s)}>{busy===s.id?"Removing…":"Remove"}</button>}
   </div>;})}</div>}
  {others.length>0?<button type="button" className="cta cta-secondary stretch" disabled={!!busy} onClick={()=>void revoke(null)}>{busy==="others"?"Removing…":"Remove all other sessions"}</button>:null}
  {message?<p className="portal-message" role="status">{message}</p>:null}
 </section>;
}
function AccountDashboard(){
 const {client,pupAccount,signOut}=useWebAccount();
 const [confirmSignOut,setConfirmSignOut]=useState(false);
 const [signOutBusy,setSignOutBusy]=useState(false);
 const [signOutError,setSignOutError]=useState("");
 const [profile,setProfile]=useState(pupAccount);
 const [displayName,setDisplayName]=useState(pupAccount.displayName||pupAccount.username||"");
 const [editing,setEditing]=useState(false);
 const [inviteStyle,setInviteStyle]=useState(()=>{try{return localStorage.getItem("pup-invite-link-style")==="v1"?"v1":"v2";}catch{return "v2";}});
 const [saving,setSaving]=useState(false);
 const [status,setStatus]=useState("");
 const [cloud,setCloud]=useState({loading:true,exists:null,updatedAt:null});
 const [refreshing,setRefreshing]=useState(false);
 const [credentialUsername,setCredentialUsername]=useState(pupAccount.username||"");
 const [credentialPassword,setCredentialPassword]=useState("");
 const [credentialConfirmation,setCredentialConfirmation]=useState("");
 const [credentialBusy,setCredentialBusy]=useState(false);
 const [credentialMessage,setCredentialMessage]=useState("");
 const [discordLinkBusy,setDiscordLinkBusy]=useState(false);
 const [discordLinkMessage,setDiscordLinkMessage]=useState("");
 useEffect(()=>{
  const url=new URL(globalThis.location.href);
  if(url.searchParams.get("discord")!=="linked")return;
  setDiscordLinkMessage("Discord connected to your existing Pup Account. Your game progress and Friend Code are unchanged.");
  url.searchParams.delete("discord");
  globalThis.history.replaceState(globalThis.history.state,"",url.pathname+url.search+url.hash);
 },[]);
 useEffect(()=>{
  const id=window.location.hash.slice(1);
  if(!["profile-settings","account-security","account-management"].includes(id))return;
  const frame=requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:"start"}));
  return ()=>cancelAnimationFrame(frame);
 },[]);
 const refresh=async()=>{
  setRefreshing(true);setStatus("");
  try{
   const account=await verifyPuppySession(client);
   setProfile(await avatarForAccount(account));
   if(!editing)setDisplayName(account.displayName||account.username||"");
   if(!credentialBusy)setCredentialUsername(account.username||"");
  }catch{
   setStatus("Could not refresh your account details. Please sign in again if the problem continues.");
   setRefreshing(false);
   return;
  }
  try{
   const {data,error}=await client.functions.invoke("pup-web-auth",{body:{action:"cloud-save-read"}});
   if(error||!data?.verified)throw Error("CLOUD_CHECK_FAILED");
   setCloud({loading:false,exists:data.cloud?.exists===true,
    updatedAt:data.cloud?.updatedAt||null});
  }catch{
   // Account identity remains verified even if the cloud endpoint is temporarily unavailable.
   setCloud({loading:false,exists:null,updatedAt:null});
  }finally{setRefreshing(false);}
 };
 useEffect(()=>{void refresh();},[]);
 const save=async event=>{
  event.preventDefault();
  if(saving)return;
  const name=displayName.trim();
  if(name.length<2||name.length>24||!/^[\p{L}\p{N} ._'’-]+$/u.test(name)){
   setStatus("Display name must be 2–24 characters, using letters, numbers, spaces or . _ ' -.");
   return;
  }
  setSaving(true);setStatus("");
  try{
   const {data,error}=await client.functions.invoke("pup-web-auth",{body:{action:"account-update",displayName:name}});
   if(error||!data?.updated)throw Error("ACCOUNT_UPDATE_FAILED");
   setProfile(old=>({...old,displayName:data.displayName||name}));
   setDisplayName(data.displayName||name);setEditing(false);
   setStatus("Display name saved to your Pup Account.");
    window.dispatchEvent(new Event(PUP_ACCOUNT_CHANGED));
  }catch{setStatus("Unable to save your display name. Please try again.");}
  finally{setSaving(false);}
 };

 const linkDiscord=async()=>{
  if(discordLinkBusy||profile.discordUserId)return;
  setDiscordLinkBusy(true);setDiscordLinkMessage("");
  try{
   // Linking is authorized for the signed-in account, never a browser-supplied player ID.
   const {data,error}=await client.auth.getUser();
   if(error||!data?.user)throw Error("PUP_ACCOUNT_SESSION_REQUIRED");
   const checked=await verifyPuppySession(client);
   if(checked.id!==pupAccount.id)throw Error("PUP_ACCOUNT_SESSION_REQUIRED");
   if(checked.discordUserId)throw Error("PUP_ACCOUNT_DISCORD_ALREADY_LINKED");
   const url=await beginPuppyDiscord({mode:"link",authUserId:data.user.id});
   window.location.assign(url);
  }catch(error){
   setDiscordLinkMessage(puppyAuthMessage(error));
   setDiscordLinkBusy(false);
  }
 };
 const saveCredentials=async event=>{
  event.preventDefault();
  if(credentialBusy)return;
  const fields=new FormData(event.currentTarget);
  // A password manager can populate inputs before React receives an onChange.
  const username=String(fields.get('username')??credentialUsername).trim();
  const password=String(fields.get('new-password')??credentialPassword);
  const confirmation=String(fields.get('confirm-password')??credentialConfirmation);
  if(!/^[A-Za-z0-9_-]{3,20}$/.test(username)){
   setCredentialMessage("Username must be 3–20 letters, numbers, underscores or hyphens.");return;
  }
  if(password.length<8||password.length>128){
   setCredentialMessage("Password must be between 8 and 128 characters.");return;
  }
  if(password!==confirmation){
   setCredentialMessage("Passwords do not match.");return;
  }
  setCredentialBusy(true);setCredentialMessage("");
  try{
   // Confirm the session owns this account and the username is available
   // before Supabase Auth changes the signed-in user's own password.
   const check=await client.functions.invoke("pup-web-auth",{
    body:{action:"credential-check",username}
   });
   if(check.error||check.data?.available!==true)
    throw Error(check.data?.error||"CREDENTIAL_CHECK_FAILED");
   const updated=await client.auth.updateUser({password});
   if(updated.error)throw Error("PASSWORD_UPDATE_FAILED");
   const linked=await client.functions.invoke("pup-web-auth",{
    body:{action:"credential-link",username}
   });
   if(linked.error||linked.data?.updated!==true)
    throw Error(linked.data?.error||"CREDENTIAL_LINK_FAILED");
   setProfile(old=>({...old,username,passwordLoginEnabled:true}));
   setCredentialMessage("Username and password login are now enabled for this Pup Account.");
    window.dispatchEvent(new Event(PUP_ACCOUNT_CHANGED));
   setStatus("");
  }catch{
   setCredentialMessage("Could not complete password login setup. Your existing account remains accessible through Discord. Verify your connection and retry.");
  }finally{
   setCredentialPassword("");setCredentialConfirmation("");setCredentialBusy(false);
  }
 };
 const inviteUrl=friendInviteUrl(inviteStyle==="v1"?profile.friendCode:profile.username);
 const chooseInviteStyle=style=>{setInviteStyle(style);try{localStorage.setItem("pup-invite-link-style",style);}catch{}};
 const shareFriendCode=async(value=inviteUrl,label="Invite link")=>{
  if(!value)return;
  try{
   if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);setStatus(label+" copied.");return;}
  }catch{}
  setStatus("Select and copy the "+label.toLowerCase()+" shown in Account details.");
 };
 const shareInvite=async()=>{
  if(!inviteUrl)return;
  if(typeof navigator.share==="function"){
   try{await navigator.share({title:"@"+profile.username+"’s Invite to Puppy Clicker",text:"Join my pack in Puppy Clicker! Create a free Pup Account.",url:inviteUrl});return;}
   catch(error){if(error?.name==="AbortError")return;}
  }
  await shareFriendCode();
 };
 const detail=(label,value,description)=> <div className="account-detail" key={label}>
  <dt>{label==="PupEye Anticheat"?<PupEyeBrand compact label={label}/>:label}</dt><dd>{value||"Not available"}</dd>{description?<small>{description}</small>:null}
 </div>;
 const connected=profile.discordUserId?"Connected":"Not connected";
 const standing=profile.status==="VERIFIED"||!profile.status?"Verified":profile.status;
 const connection=profile.webOnly===true?"Website Pup Account (not linked to Android)":
   profile.linkedFromPlay===true?"Linked to Android Pup Account":
  profile.linkedFromPlay===false?"Pup Account · Android connection unavailable":"Checking Android connection…";
 const gameplay=profile.gameplayWritable===true?"Enabled":
  profile.gameplayWritable===false?"Unavailable":"Checking…";
 const cloudLabel=cloud.loading?"Checking protected cloud save…":
  cloud.exists===true?"Cloud backup found":cloud.exists===false?"No cloud backup found":"Cloud status unavailable";
 return <div className="account-content">
  <div className="account-heading"><p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUP ACCOUNT</p><h1>Your account</h1><p>View your verified Puppy Clicker identity, profile picture and Android-linked account details. Only your signed-in account is shown.</p></div>
  <div className="account-grid">
   <div className="portal-stack account-primary-stack">
   <section className="portal-card profile-main" aria-label="Pup Account details">
    <div className="profile-head"><ProfileAvatar account={profile} className="profile-avatar-large"/><div><small>Signed in as</small><h2>{profile.displayName||profile.username}</h2><p>@{profile.username}</p></div><span className="verified"><i className="fas fa-check" aria-hidden="true"/> {standing}</span></div>
    <div className="portal-divider"></div>
    <h3><i className="fas fa-user" aria-hidden="true"/> Account details</h3>
    <dl className="account-details">
     {detail("Account username","@"+profile.username)}
     {detail("Display name",profile.displayName||profile.username)}
     {detail("Friend Code",profile.friendCode,"Share this code to connect with players in Trade Hub.")}
     {detail("Account standing",standing)}
     {detail("Role",profile.guildRole===undefined?"Checking…":accountRole(profile.guildRole))}
     {detail("Account connection",connection)}
     {detail("Gameplay access",gameplay)}
     {detail("PupEye Anticheat",profile.pupeyeWeb?.mode==="server-verified"?"Server protection active":"Checking protection…",
       "Browser gameplay and privileged actions use server-side account verification and abuse limits. Browser identification is not Android device attestation.")}
     {detail("Discord",connected)}
     {profile.discordProfile?<>
      {detail("Discord username",profile.discordProfile.username?"@"+profile.discordProfile.username:null)}
      {detail("Discord display name",profile.discordProfile.displayName)}
      {detail("Discord user ID",profile.discordProfile.id)}
      {profile.discordProfile.email?detail("Discord email",profile.discordProfile.email,
       "Returned through Discord OAuth. Not automatically a verified Supabase recovery email."):null}
     </>:null}
     {profile.recoveryEmail?detail("Verified recovery email",profile.recoveryEmail,"Confirmed by Supabase Auth. Used for password-reset links."):detail("Verified recovery email","Not configured","Visit /recovery to link and verify an email address.")}
     {profile.contactEmail?detail("Support contact email",profile.contactEmail,"Visible only to your signed-in account."):null}
    </dl>
     <p className="pup-admin-note">For account security, the website records recent signed-in visits, IP address (when available), browser information and page path for authorized staff review. These are website sessions, not Android installations. One session per account: signing in somewhere else ends your other sessions, and changing your display name, username or password, or linking Discord clears your other sessions too — you can view and remove your sessions in the Sessions card on this page.</p>
    <nav className="account-shortcut-grid" aria-label="Pup Account shortcuts">
     <a className="cta cta-secondary" href="/pupeye/status"><i className="fas fa-eye" aria-hidden="true"/> Check my PupEye status</a>
     <a className="cta cta-secondary" href="/pupeye">About PupEye</a>
     {["MODERATOR","MOD","ADMIN","DEVELOPER"].includes(profile.guildRole)&&<a className="cta cta-secondary" href="/account/admin/rarity">Puppy rarities</a>}
     {["ADMIN","DEVELOPER"].includes(profile.guildRole)&&<a className="cta cta-secondary" href="/account/admin"><i className="fas fa-shield-halved" aria-hidden="true"/> Open Admin Panel</a>}
     </nav>
    {inviteUrl&&<section className="profile-form" aria-label="Share Friend Code">
     <label htmlFor="pup-friend-invite"><i className="fas fa-paw" aria-hidden="true"/> Invite friends to Puppy Clicker</label>
     <input id="pup-friend-invite" type="url" readOnly value={inviteUrl} onFocus={e=>e.currentTarget.select()} aria-label="Friend invite link"/>
     <div className="account-shortcut-grid" role="group" aria-label="Invite link style">
      <button type="button" className={"cta "+(inviteStyle==="v2"?"cta-primary":"cta-secondary")} aria-pressed={inviteStyle==="v2"} onClick={()=>chooseInviteStyle("v2")}>v2 · Username link</button>
      <button type="button" className={"cta "+(inviteStyle==="v1"?"cta-primary":"cta-secondary")} aria-pressed={inviteStyle==="v1"} onClick={()=>chooseInviteStyle("v1")} disabled={!profile.friendCode}>v1 · Friend code link</button>
     </div>
     <small>{inviteStyle==="v2"?"Your link uses your username (@"+profile.username+").":"Your link uses your friend code ("+profile.friendCode+")."} Both styles work — existing links keep counting.</small>
     <div className="account-shortcut-grid">
      <button type="button" className="cta cta-primary" onClick={()=>void shareInvite()}>Share invite</button>
      <button type="button" className="cta cta-secondary" onClick={()=>void shareFriendCode()}>Copy invite link</button>
      <button type="button" className="cta cta-secondary" onClick={()=>void shareFriendCode(profile.friendCode,"Friend Code")}>Copy Friend Code</button>
     </div>
     <ReferralRewards key={profile.id} client={client} accountId={profile.id}/>
    </section>}
    <div className="portal-divider"></div>
    <h3 id="profile-settings"><i className="fas fa-pen" aria-hidden="true"/> Profile settings</h3>
     <ProfileAvatarEditor account={profile} onChanged={avatarUrl=>setProfile(old=>({...old,avatarUrl}))}/>
    {editing?<form onSubmit={save} className="profile-form"><label htmlFor="pupDisplayName">Display name</label><input id="pupDisplayName" name="nickname" value={displayName} maxLength={24} onChange={e=>setDisplayName(e.target.value)} autoComplete="nickname"/>
     <button className="account-auth-text-button" type="button" disabled={saving}
      onClick={()=>{try{setDisplayName(suggestDisplayName(displayName));setStatus('');}catch{setStatus('Secure name suggestions are unavailable in this browser.');}}}><i className="fas fa-dice" aria-hidden="true"/> Suggest display name</button>
     <div className="form-actions"><button className="cta cta-primary" disabled={saving} type="submit">{saving?"Saving…":"Save display name"}</button><button className="cta cta-secondary" type="button" onClick={()=>{setEditing(false);setDisplayName(profile.displayName||profile.username);}}>Cancel</button></div></form>:
     <div className="profile-row"><span><small>Display name</small><strong>{profile.displayName||profile.username}</strong></span><button className="small-action" type="button" onClick={()=>setEditing(true)}>Edit name</button></div>}
    {status?<p className="portal-message" role="status">{status}</p>:null}
   </section>
    <section className="portal-card"><h3><i className="fas fa-cloud" aria-hidden="true"/> Cloud game progress</h3><p>Your website and Android game use the same protected Pup Account save when linked. No backend credentials or private save identifiers are displayed.</p><p className="cloud-status" role="status">{cloudLabel}</p>
     {cloud.updatedAt?<p className="cloud-updated">Last cloud update: {new Date(cloud.updatedAt).toLocaleString()}</p>:null}
     <a href="/play" className="cta cta-primary stretch"><i className="fas fa-paw" aria-hidden="true"/> Continue playing</a>
    </section>

    <section className="portal-card" aria-labelledby="pup-inventory-account-heading">
     <h3 id="pup-inventory-account-heading"><i className="fas fa-suitcase" aria-hidden="true"/> Your inventory</h3>
     <p>Browse your collected puppies, accessories, upgrade tickets, purchased upgrades and current wallet from your protected game save.</p>
     <a href="/account/inventory" className="cta cta-primary stretch"><i className="fas fa-suitcase" aria-hidden="true"/> Open inventory</a>
    </section>
   </div>
   <div className="portal-stack account-secondary-stack">
    <section className="portal-card" aria-labelledby="discord-account-heading">
     <h3 id="discord-account-heading"><i className="fas fa-link" aria-hidden="true"/> Discord account</h3>
     {profile.discordUserId?<>
      <p><strong>Connected</strong> — {profile.discordProfile?.displayName||profile.discordProfile?.username||"Discord user"}.</p>
      <p className="account-security-note">Discord signs you in to this same Pup Account. Your Pup username and password remain available if enabled.</p>
     </>:<>
      <p>Link Discord to your existing Pup Account. Your puppies, cloud save, rewards, Friend Code and password login stay with this account.</p>
      <button type="button" className="cta cta-primary stretch" onClick={()=>void linkDiscord()} disabled={discordLinkBusy}>
       <img src={DISCORD_ICON_URL} alt="" width="22" height="22" style={{verticalAlign:"middle",marginRight:8}}/>
       {discordLinkBusy?"Connecting to Discord…":"Link Discord account"}
      </button>
      <p className="account-security-note">Authorize Puppy Clicker's Discord application. A Discord account linked to another Pup Account cannot be transferred here.</p>
     </>}
     {discordLinkMessage?<p className="portal-message" role="status">{discordLinkMessage}</p>:null}
    </section>
    <section className="portal-card">
     <h3 id="account-security"><i className="fas fa-lock" aria-hidden="true"/> Username &amp; password login</h3>
     <p>{profile.passwordLoginEnabled===true?"Password login is enabled for your Pup Account. You can change your password here.":"Add a username and password to the Pup Account you're already signed into with Discord. Your cloud progress, Friend Code, and game ownership are preserved."}</p>
     <form className="profile-form account-credentials" onSubmit={saveCredentials} autoComplete="on">
      <label htmlFor="pupCredentialUsername">Pup Account username</label>
      <input id="pupCredentialUsername" type="text" minLength={3} maxLength={20}
       spellCheck="false" autoCapitalize="none" autoCorrect="off" required
       value={credentialUsername} onChange={e=>setCredentialUsername(e.target.value)}
       name="username" autoComplete="username"/>
      <button className="account-auth-text-button" type="button" disabled={credentialBusy}
       onClick={()=>{try{setCredentialUsername(suggestUsername(credentialUsername));setCredentialMessage('');}catch{setCredentialMessage('Secure username suggestions are unavailable in this browser.');}}}><i className="fas fa-dice" aria-hidden="true"/> Generate username</button>
      <label htmlFor="pupCredentialPassword">{profile.passwordLoginEnabled?"New password":"Password"}</label>
      <PasswordField id="pupCredentialPassword" visibilityLabel="account password" name="new-password" minLength={8} maxLength={128}
       required value={credentialPassword} onChange={e=>setCredentialPassword(e.target.value)} onInput={e=>setCredentialPassword(e.currentTarget.value)}
       autoComplete="new-password"/>
      <p className="account-security-note">Use your browser or password manager's suggested strong password, or generate one below. Save it in your password manager before submitting.</p>
      <button type="button" className="account-auth-text-button" disabled={credentialBusy}
       onClick={()=>{try{const strong=generateStrongPassword();setCredentialPassword(strong);setCredentialConfirmation(strong);setCredentialMessage('Strong password generated. Save it to your password manager before updating.');}catch{setCredentialMessage('Secure password generation is unavailable in this browser.');}}}><i className="fas fa-lock" aria-hidden="true"/> Generate strong password</button>
      <label htmlFor="pupCredentialConfirm">Confirm password</label>
      <PasswordField id="pupCredentialConfirm" visibilityLabel="account confirmation password" name="confirm-password" minLength={8} maxLength={128}
       required value={credentialConfirmation} onChange={e=>setCredentialConfirmation(e.target.value)} onInput={e=>setCredentialConfirmation(e.currentTarget.value)}
       autoComplete="new-password"/>
      <button className="cta cta-primary stretch" type="submit" disabled={credentialBusy}>
       {credentialBusy?"Securing account…":profile.passwordLoginEnabled?"Update password login":"Enable password login"}
      </button>
     </form>
     {credentialMessage?<p className="portal-message" role="status">{credentialMessage}</p>:null}
     <p className="account-security-note">Use a unique password. Sign-in details are sent to Supabase Auth over HTTPS and are not stored in the website's source code or local preferences.</p>
    </section>
    <AccountSessions client={client} onSignOut={async()=>{try{await signOut();}catch{} window.location.assign("/");}}/>
    <PupGiftRequests/>
    <section className="portal-card account-management-card" aria-labelledby="account-management">
     <h3 id="account-management">Account management</h3>
     <p>Refresh your verified account connection, reset a forgotten password, or request account recovery.</p>
     <div className="account-management-actions">
      <a href="/recovery" className="cta cta-secondary"><i className="fas fa-lock" aria-hidden="true"/> Account recovery</a>
      <button type="button" className="cta cta-secondary" onClick={()=>void refresh()} disabled={refreshing}>{refreshing?"Refreshing…":"Refresh account details"}</button>
      <button type="button" className="cta cta-secondary" onClick={()=>{setSignOutError("");setConfirmSignOut(true);}}>Sign out</button>
     </div>
    </section>
   </div>
  </div>
  <ConfirmSignOut open={confirmSignOut} busy={signOutBusy} error={signOutError}
   onCancel={()=>{setConfirmSignOut(false);setSignOutError("");}}
   onConfirm={async()=>{
    if(signOutBusy)return;
    setSignOutBusy(true);setSignOutError("");
    try{
     const result=await signOut();
     if(result?.error)throw result.error;
     window.location.assign("/");
    }catch{
     setSignOutError("Couldn't sign out. Please retry.");
     setSignOutBusy(false);
    }
   }}/>
 </div>;
}
function AccountPortal(){return <WebAccountGate><AccountDashboard/></WebAccountGate>;}
function AdminPage(){return <WebAccountGate><AdminPortal/></WebAccountGate>;}
function DiscordCallbackPage(){
 // Process the browser PKCE callback using the verified website account gate.
 return <WebAccountGate><WebLoading stage="callback"/></WebAccountGate>;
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
 ['--puppy-secondary','secondary','auto']
];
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
   root.dataset.puppyCursorSize=effectivePointerSizeKey(prefs);
   // Cursor URL dimensions cannot be changed with CSS width/height.
   // Each slider step has a real PNG generated from the original Puppy pack.
   const fallbackSize=isAndroidPointerEnvironment()?cursorSize:Math.min(32,pointerSizeLimit());
   const signature=cursorTheme+':'+cursorSize+':'+fallbackSize;
   if(signature!==cursorSignature){
    cursorSignature=signature;
    for(const [property,state,fallback] of puppyCursorVariants){
     const hotspot=Math.floor(cursorSize/4); // canonical Android 16/64 hotspot
     const fallbackHotspot=Math.floor(fallbackSize/4);
     const source=`/assets/cursors/themes/puppy_pointer_${cursorTheme}_${state}_${cursorSize}.png`;
     const fallbackSource=`/assets/cursors/themes/puppy_pointer_${cursorTheme}_${state}_${fallbackSize}.png`;
     // Warm every state once per size/theme change, not on each mouse movement.
     if(pointerSizeLimit()<96){const img=new Image();img.src=source;}
     const fallbackImage=cursorSize===fallbackSize?'':`url('${fallbackSource}') ${fallbackHotspot} ${fallbackHotspot}, `;
     root.style.setProperty(property,`url('${source}') ${hotspot} ${hotspot}, ${fallbackImage}${fallback}`);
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
  const page=path==="/creator/submissions"?"creator-submissions":path==="/account/admin/creator"?"admin-creator":/^\/creator(?:\/v[12])?\/?$/.test(path)?"creator":/^\/26xmas\/?$/.test(path)?"xmas26":path==="/"?"home":path==="/pupeye"||path==="/pupeye/"?"pupeye":/^\/pupeye\/status\/?$/.test(path)?"pupeye-status":path==="/chat"?"chat":/^\/account\/admin\/rarity\/?$/.test(path)?"admin-rarity":path==="/account/admin/privacy"?"admin-privacy":path==="/account/admin/chat"?"admin-chat":path==="/leaderboard"?"leaderboard":path==="/account/privacy"?"privacy-center":path==="/privacy"?"privacy":/^\/policies\/?$/.test(path)?"policies":/^\/legal\/(privacy|terms)\/?$/.test(path)?"legal":/^\/press(?:kit)?\/?$/.test(path)?"press":/^\/(?:pupdex|puppies)\/?$/.test(path)?"pupdex":
  (/^\/account\/admin(?:\/(?:users|audit|bans|gifts|activity|pupeye-web|events))?\/?$/.test(path)||/^\/account\/bansys\/user=?\/?$/.test(path))?"admin":
  path==="/account/inventory"?"account-inventory":path==="/account"||path==="/register"?"account":path==="/support"?"support":path==="/transparency"?"transparency":/^\/donate\/?$/.test(path)?"donate":path==="/recovery"?"recovery":
  path==="/redeem"?"redeem":path==="/rewards"?"rewards":path==="/help"?"help":/^\/patch-notes\/?$/.test(path)?"patch-notes":
  path==="/settings"||path==="/browser/settings"?"browser-settings":
  callback?"callback":demo?"demo":path==="/play"?"play":"error";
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
 return <div className={"site-frame "+(page==="play"?"site-frame-game":"site-frame-page")}>
  {!gameRoute&&<a className="skip-link" href="#main-content">Skip to content</a>}
  {showHeader&&<Header eventSettings={eventSettings} page={callback||page==="admin"||page==="admin-chat"||page==="admin-privacy"||page==="privacy-center"||page==="account-inventory"?"account":page==="demo"?"play":page}/>}
  <main id="main-content" className={page==="play"?"game-mount":"page-mount"}>
   {page==="home"?<Home/>:page==="press"?<div className="landing"><PressKit/></div>:page==="support"?<SupportPage/>:page==="transparency"?<TransparencyPage/>:page==="donate"?<DonatePage/>:page==="pupeye"?<PupEyeOverview/>:page==="pupeye-status"?<WebAccountGate><PupEyeAccountStatus/></WebAccountGate>:
    page==="xmas26"?(christmasEnabled(eventSettings)?<Christmas2026 winterEffects={winterEnabled(eventSettings)}/>:<div className="landing"><section className="portal-card" role="status"><h1>Christmas 2026</h1><p><EventAvailabilityMessage settings={eventSettings}/></p></section></div>):page==="demo"?<DemoPage/>:page==="pupdex"?<div className="landing"><MeetPuppies/></div>:
    page==="creator-submissions"?<CreatorSubmissions/>:page==="admin-creator"?<WebAccountGate><CreatorSubmissions admin/></WebAccountGate>:page==="creator"?<PupCreator initialGeneration={/^\/creator\/v2\/?$/.test(path)?"v2":"v1"}/>:
    page==="account"?<AccountPortal/>:
    page==="account-inventory"?<WebAccountGate><AccountInventoryPage/></WebAccountGate>:
    page==="browser-settings"?<BrowserSettings/>:
    page==="privacy"?<WebPrivacy/>:
    page==="privacy-center"?<PrivacyCenter/>:
    page==="policies"?<PoliciesHub/>:page==="legal"?<LegalReader type={path.includes("/terms")?"terms":"privacy"}/>:
    page==="help"?<HelpPage/>:
    page==="patch-notes"?<PatchNotesPage/>:
    page==="redeem"?<RedeemPage/>:
    page==="rewards"?<RewardsPage/>:
    page==="leaderboard"?<Leaderboard/>:
    page==="chat"?<CommunityChat/>:
    page==="admin-rarity"?<WebAccountGate><RarityAdmin/></WebAccountGate>:
    page==="admin-chat"?<AdminChat/>:
    page==="admin-privacy"?<WebAccountGate><AdminPrivacy/></WebAccountGate>:
    page==="admin"?<AdminPage/>:
    page==="recovery"?<RecoveryPage/>:
    page==="callback"?<DiscordCallbackPage/>:
    page==="error"?<WebErrorPage code={errorRoute?Number(errorRoute[1]):404}/>:<NativeApp/>}
  </main>
  {page!=="play"&&<BrandFooter/>}
  {!gameRoute&&<OfflineBanner/>}
  {!gameRoute&&<QolNotices/>}
  {page==="play"?<AdaptiveGraphics/>:null}
  {!/^\/creator(?:\/|$)/.test(path)&&winterEnabled(eventSettings)&&winterSnow&&<WinterSnow/>}
  {!gameRoute&&<>
  <NetworkCheckReporter/>
  <AndroidAppBanner/>
  <AdViewer/>
  <CookieConsent/>
  </>}
 </div>;
}
