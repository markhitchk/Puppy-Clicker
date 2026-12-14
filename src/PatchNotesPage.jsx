import React,{useMemo,useState} from "react";
import {copyText,normalizeText} from "./qol/qol.js";

// Patch notes / updates for Puppy Clicker. Newest first. Add a new
// entry at the top of PATCH_NOTES for each release; the page, search
// filter and "copy latest" button pick it up automatically.
export const PATCH_NOTES=[
 {id:"2026-12-14",date:"December 14, 2026",title:"Advent banner fix + notice buttons",sections:[
  {heading:"🎁 Advent banner (mobile + desktop)",items:[
   "The Christmas/Advent banner on Play is now one slim line instead of two, so it no longer squeezes or covers your puppy, energy bar, and tap button.",
   "Announcement banners got the same compact treatment.",
   "Dismissing the banner with ✕ now sticks — it won't come back on tab switches or reloads. It only returns when your waiting-gift count changes or a new day starts."]},
  {heading:"🔘 Notice buttons restyled",items:[
   "The “What's new”, Getting started, Install, and Performance Mode popups no longer use plain gray browser buttons.",
   "Main actions (Got it, Install, Use Performance Mode) are now cyan like the rest of the site; secondary actions are dark navy with a cyan border."]}]},
 {id:"2026-12-13",date:"December 13, 2026",title:"Website QoL pack + Christmas treats",sections:[
  {heading:"🎄 Christmas",items:[
   "Play now announces waiting Advent gifts, with Claim All on the Advent calendar — catch-up runs through December 31.",
   "Free Santa Hat accessory in the Shop — claim it before December 31.",
   "Casino-locked accounts now receive Treats instead of Casino Chips from Advent and referral rewards.",
   "Nap Time: offline/AFK payouts now include your active care bonus."]},
  {heading:"✨ Quality of life",items:[
   "Notification inbox Claim All — redeem every waiting reward in one tap.",
   "Announcement banner on Play for new features and freebies.",
   "Shop shows your next affordable upgrade and your recent purchases.",
   "Chat can load older messages, and blocked players can be unblocked.",
   "Notification quiet hours, keyboard shortcuts (1–5 for tabs, N for notifications), and deep links like /play?tab=shop.",
   "Save-conflict and session-expiry warnings, plus a demo-progress preview on sign-in."]}]},
 {id:"2026-12-12",date:"December 12, 2026",title:"Christmas Day Elf/Reindeer gift",sections:[
  {heading:"🎁 A gift from HarleyTG",items:[
   "On Christmas Day, choose a free Elf puppy or Reindeer puppy. The choice is open December 25–31 (Pacific), one per account, and the gift itself never expires.",
   "Your pick is delivered to your reward inbox — claim it in game notifications."]}]},
 {id:"2026-12-09",date:"December 9, 2026",title:"Skill tree + Rewards rework",sections:[
  {heading:"🌳 One unified skill tree",items:[
   "Shop upgrades and prestige skills merged into a single 26-node skill tree with colored branches, rank badges, and a Reset (respec) option.",
   "Prestige branches root in Tap, Auto, Smart Shopper, and Ticket Sense, bought with Skill Points from prestige."]},
  {heading:"🎁 Rewards tab",items:[
   "Rewards is cleaner: summary strip, claimable rewards first, Claim All, and collapsed groups.",
   "Adventures & games moved from Rewards to the More menu."]}]},
 {id:"2026-12-05",date:"December 5, 2026",title:"Sitewide QoL update",sections:[
  {heading:"🔎 Find things faster",items:[
   "Search anywhere with Ctrl+K — pages, settings topics, and puppies.",
   "Clearer save/offline status, with queued taps shown while they sync.",
   "Favorites and filters in PupDex.",
   "Comfort presets in Browser Settings, including Performance Mode for weaker devices."]}]},
];

export function patchNotesText(entry){
 const lines=["🐶 Puppy Clicker — Patch Notes ("+entry.date+")",""];
 for(const section of entry.sections){
  lines.push(section.heading);
  for(const item of section.items)lines.push("• "+item);
  lines.push("");
 }
 lines.push("Play at puppy-clicker.vercel.app 🐾");
 return lines.join("\n");
}

export default function PatchNotesPage(){
 const [query,setQuery]=useState(""),[copied,setCopied]=useState("");
 const entries=useMemo(()=>{
  const q=normalizeText(query);
  if(!q)return PATCH_NOTES;
  return PATCH_NOTES.filter(entry=>normalizeText(entry.date+" "+entry.title+" "+entry.sections.map(s=>s.heading+" "+s.items.join(" ")).join(" ")).includes(q));
 },[query]);
 const copyLatest=async()=>setCopied(await copyText(patchNotesText(PATCH_NOTES[0]))?"Latest patch notes copied — ready to paste anywhere.":"Copy unavailable in this browser.");
 return <div className="account-content">
  <div className="account-heading"><p className="eyebrow">PATCH NOTES & UPDATES</p><h1>What's new in Puppy Clicker?</h1>
  <p>Every website and game update, newest first. This page also lives at <a href="/updates">/updates</a>.</p></div>
  <section className="portal-card">
   <label htmlFor="patch-notes-search">Search patch notes</label>
   <input id="patch-notes-search" className="help-search-input" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Advent, skill tree, Claim All…"/>
   <button type="button" className="cta cta-secondary" onClick={copyLatest}>Copy latest patch notes</button>
   {copied?<p role="status">{copied}</p>:null}
  </section>
  {entries.map(entry=><article className="portal-card" key={entry.id} id={"patch-"+entry.id}>
   <p className="eyebrow">{entry.date}</p><h2>{entry.title}</h2>
   {entry.sections.map(section=><div key={section.heading}>
    <h3>{section.heading}</h3>
    <ul>{section.items.map(item=><li key={item}>{item}</li>)}</ul>
   </div>)}
  </article>)}
  {!entries.length?<section className="portal-card" role="status"><h2>No patch notes match</h2>
   <p>Try “Christmas”, “skill tree”, or clear the search.</p>
   <button type="button" className="cta cta-secondary" onClick={()=>setQuery("")}>Clear search</button></section>:null}
 </div>;
}
