import {useEffect,useId,useRef,useState} from "react";
import LanguagePicker,{useLanguage} from "./LanguagePicker.jsx";
import SiteAccountMenu from "../account/SiteAccountMenu.jsx";
import {christmasEnabled} from "../../supabase/functions/_shared/event-settings.js";
import SiteSearch from "./SiteSearch.jsx";
import {ChristmasGarland,ChristmasWreath} from "./ChristmasDecor.jsx";
import {NewYearGarland} from "./NewYearDecor.jsx";
import {localTimeZone,navVisible} from "../../supabase/functions/_shared/new-year.js";

const logo="/assets/logos/puppy_clicker.png";
export default function Header({page,eventSettings,christmasDecor=false,newYearDecor=false}){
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
 const homeLink=["/","fa-house",tr("home"),page==="home"];
 const playLink=["/play","fa-paw",tr("play"),page==="play"];
 const pupdexLink=["/pupdex","fa-dog",tr("puppies"),page==="pupdex"];
 const creatorLink=["/creator","fa-palette","Pup Creator",page==="creator"];
 const seasonalLinks=[
  ...(christmasEnabled(eventSettings)?[["/26xmas","fa-gift","Christmas 2026",page==="xmas26"]]:[]),
  ...(navVisible(Date.now(),localTimeZone())?[["/newyear","fa-star","New Year 2027",page==="newyear"]]:[]),
 ];
 const storeLink=["/store","fa-bag-shopping","Store",page==="store"];
 const donateLink=["/donate","fa-heart","Donate",page==="donate"];
 const mainLinks=[homeLink,playLink,pupdexLink,creatorLink,...seasonalLinks,storeLink,donateLink];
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
   ["/legal","fa-file-contract",tr("legal"),page==="legal-hub"||page==="legal"],
   ["/settings","fa-gear","Browser Settings",page==="browser-settings"]]},
 ];
 // Mobile Menu v2 (Menu 1): Play-first grouped panel. Desktop nav and the
 // desktop More dropdown keep the structure above untouched; this block is
 // only shown in the drawer layout (below 1280px), where the flat main
 // links, mobile extras and header language picker are hidden instead.
 const mobileRow=([href,icon,label,current],seasonal=false)=><a key={href}
  className={"site-nav-mobile-row"+(seasonal?" site-nav-mobile-row-seasonal":"")}
  href={href} aria-current={current?"page":undefined}>
  <i className={"nav-ico fas "+icon} aria-hidden="true"/>
  <span className="site-nav-mobile-row-label">{label}</span>
  {seasonal?<span className="site-nav-limited-chip">{tr("limited")}</span>:null}
  <i className="fas fa-chevron-right site-nav-mobile-chevron" aria-hidden="true"/>
 </a>;
 const mobileTile=([href,icon,label,current])=><a key={href} className="site-nav-mobile-tile"
  href={href} aria-current={current?"page":undefined}>
  <i className={"nav-ico fas "+icon} aria-hidden="true"/><span>{label}</span>
 </a>;
 const mobileMenuGroups=[
  {label:tr("menuMain"),links:[homeLink,creatorLink,...seasonalLinks.map(link=>[...link,true]),donateLink]},
  {label:"Rewards",links:[menuGroups[0].links[1]]},
  ...menuGroups.slice(1),
 ];
 const mobileMenu=<div className="site-nav-mobile-menu">
  <a className="site-nav-play-cta" href={playLink[0]} aria-current={playLink[3]?"page":undefined}>
   <i className={"nav-ico fas "+playLink[1]} aria-hidden="true"/>
   <span className="site-nav-play-cta-text"><strong>{playLink[2]}</strong><small>{tr("playJumpBack")}</small></span>
   <i className="fas fa-chevron-right site-nav-mobile-chevron" aria-hidden="true"/>
  </a>
  <div className="site-nav-mobile-tiles">
   {[pupdexLink,storeLink,menuGroups[0].links[0]].map(mobileTile)}
  </div>
  {mobileMenuGroups.map(group=><div className="site-nav-mobile-group" key={group.label} role="group" aria-label={group.label}>
   <p className="site-nav-group-label" aria-hidden="true">{group.label}</p>
   <div className="site-nav-mobile-rows">
    {group.links.map(link=>mobileRow(link.slice(0,4),link[4]))}
   </div>
  </div>)}
 </div>;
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
 return <header className={"site-header"+(christmasDecor?" has-christmas-decor":"")}>
  <a className="site-brand" href="/" aria-label="Puppy Clicker home">
   <span className="site-brand-logo-wrap"><img src={logo} alt="" />{christmasDecor&&<ChristmasWreath/>}</span><span><strong>Puppy Clicker</strong><small>Harley's Studios</small></span>
  </a>
  {menuOpen?<div className="site-nav-scrim" aria-hidden="true" onClick={()=>setMenuOpen(false)}/>:null}
  <nav ref={navRef} id={navId} className={"site-nav"+(menuOpen?" is-open":"")} aria-label="Website"
   onClick={event=>{if(event.target.closest("a[href]"))setMenuOpen(false);}}>
   {menuSearch("site-nav-search",()=>menuButton.current)}
   {mobileMenu}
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
  {newYearDecor?<NewYearGarland/>:christmasDecor&&<ChristmasGarland/>}
 </header>;
}
// Event settings stay null while loading and when the lookup fails, so show a
// fallback instead of "Checking…" forever when the lookup never succeeds.
