import {useEffect,useRef,useState} from "react";
import MeetPuppies from "./MeetPuppies.jsx";
import {portraitSources} from "../game/web/portraitSources.js";
import WebLoading from "../components/WebLoading.jsx";
import HomePlayDemo from "./HomePlayDemo.jsx";
import {useDemoAccess} from "../hooks/useDemoAccess.js";
import {useLanguage} from "../components/LanguagePicker.jsx";
import {ChristmasEventChip,ChristmasLightsArc,ChristmasTreeDecor} from "../components/ChristmasDecor.jsx";
import {NewYearEventChip,NewYearLightsArc} from "../components/NewYearDecor.jsx";

function TryDemoLink(){
 const {t:tr}=useLanguage();
 const access=useDemoAccess();
 return access==="guest"?<a className="cta cta-secondary" href="/demo"><i className="fas fa-gamepad" aria-hidden="true"/> {tr("heroDemo")}</a>:null;
}
function PlayKittyTapLink(){
 const [open,setOpen]=useState(false);
 const linkRef=useRef(null),stayRef=useRef(null),dialogRef=useRef(null);
 useEffect(()=>{if(open)stayRef.current?.focus();},[open]);
 const close=()=>{setOpen(false);linkRef.current?.focus();};
 const onClick=event=>{
  // Keep the real href for ctrl/cmd/middle-click, new-tab and no-JS use;
  // only a plain left-click gets the leaving confirmation.
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();setOpen(true);
 };
 const onKeyDown=event=>{
  if(event.key==="Escape"){event.preventDefault();close();return;}
  if(event.key!=="Tab")return;
  const focusable=dialogRef.current?.querySelectorAll("button,a[href]");
  if(!focusable?.length)return;
  const first=focusable[0],last=focusable[focusable.length-1];
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 };
 return <>
  <a ref={linkRef} className="cta cta-kitty" href="https://kittytap.vercel.app/" onClick={onClick}><i className="fas fa-cat" aria-hidden="true"/> Play Kitty Tap →</a>
  {open?<div className="leaving-backdrop" onClick={event=>{if(event.target===event.currentTarget)close();}} onKeyDown={onKeyDown}>
   <section ref={dialogRef} className="leaving-dialog" role="dialog" aria-modal="true" aria-labelledby="leaving-kitty-title" aria-describedby="leaving-kitty-body">
    <h2 id="leaving-kitty-title">Leave Puppy Clicker?</h2>
    <p id="leaving-kitty-body">You're heading to Kitty Tap (kittytap.vercel.app). Your Paw ID works there too — progress is separate.</p>
    <div className="leaving-actions">
     <button ref={stayRef} type="button" className="cta cta-secondary" onClick={close}>Stay here</button>
     <a className="cta cta-kitty" href="https://kittytap.vercel.app/"><i className="fas fa-cat" aria-hidden="true"/> Go to Kitty Tap →</a>
    </div>
   </section>
  </div>:null}
 </>;
}
export function DemoPage({christmasDecor=false,newYearDecor=false}){
 const access=useDemoAccess();
 useEffect(()=>{if(access==="member")window.location.replace("/play");},[access]);
 if(access!=="guest")return <WebLoading key="account" screen="account" detail="Checking your account before opening the game."/>;
 return <div className="landing"><HomePlayDemo standalone christmasDecor={christmasDecor} newYearDecor={newYearDecor}/></div>;
}
export default function Home({christmasDecor=false,newYearDecor=false}){
 const {t:tr}=useLanguage();
 return <div className="landing">
  <section className="hero">
   <div className="hero-copy">
    <p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> {tr("heroLabel")}</p>
    <h1>{tr("heroLine1")}<br/><span>{tr("heroLine2")}</span></h1>
    <p className="hero-lede">{tr("heroIntro")}</p>
    <div className="hero-actions"><a className="cta cta-primary" href="/play"><i className="fas fa-dog" aria-hidden="true"/> {tr("heroPlay")}</a><TryDemoLink/><a className="cta cta-secondary" href="/account">Manage Paw ID</a><PlayKittyTapLink/></div>
    {newYearDecor?<p className="pup-ny-chip-row"><NewYearEventChip/></p>:christmasDecor&&<p className="pup-xmas-chip-row"><ChristmasEventChip/></p>}
    <p className="hero-note">Demo needs no account. Play uses your Paw ID so progress is saved.</p>
    <p className="hero-note">Already play on Android? Use your existing Paw ID to access your linked cloud progression. Gameplay access depends on your account's verified save.</p>
   </div>
   <div className="hero-art">
    {newYearDecor?<NewYearLightsArc className="pup-ny-hero-arc"/>:christmasDecor&&<ChristmasLightsArc className="pup-xmas-hero-arc"/>}
    <div className="art-glow"></div>
    <div className="hero-pup"><img {...portraitSources("classic","/assets/transparent/v1/v1_classic.png")} sizes="(max-width:650px) 235px, 370px" width="640" height="640" alt="Classic Puppy Clicker puppy" loading="eager" fetchPriority="high" decoding="async" /></div>
    <span className="art-tag tag-left"><i className="fas fa-cookie" aria-hidden="true"/> Earn Treats</span>
    <span className="art-tag tag-right"><i className="fas fa-heart" aria-hidden="true"/> Care for pups</span>
    {!newYearDecor&&christmasDecor&&<ChristmasTreeDecor className="pup-xmas-hero-tree"/>}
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
    <h2>Manage your Paw ID</h2>
    <p>Sign in with a Paw ID username or the Puppy Clicker Discord login, check your account, and update your display name without opening the game.</p>
    <div className="home-account-actions">
     <a href="/account" className="cta cta-secondary">Open Account Management</a>
     <a href="/account?mode=register" className="cta cta-primary">Create Paw ID</a>
    </div>
    <a href="/recovery" className="home-account-recovery pup-link-button">Forgot your login? Recover your Paw ID</a>
   </div>
   <div className="account-preview"><span aria-hidden="true"><i className="fas fa-paw"/></span><strong>Paw ID</strong><p>Verified login · Linked progress · Account settings</p></div>
  </section>
 </div>;
}
