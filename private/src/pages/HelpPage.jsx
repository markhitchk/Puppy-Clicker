import React,{useMemo,useState} from "react";
import {copyText,normalizeText} from "../qol/qol.js";

export const HELP_TOPICS=[
 {id:"sign-in",title:"Sign-in help",platform:"Web Edition",body:"Use your Paw ID username and password, or Discord if it is linked. Wrong sign-in always reads “Wrong username or password.” One session per site: you can stay signed in on Puppy Clicker and Kitty Tap at the same time; signing in elsewhere on this site ends its other session.",href:"/account",action:"Open Paw ID"},
 {id:"recovery",title:"Forgot password / recovery",platform:"Web Edition",body:"Use Account Recovery. There is no self-serve PIN reset for Parental Controls; a parent creates the PIN on first open.",href:"/recovery",action:"Open recovery"},
 {id:"save",title:"Save, offline and queued taps",platform:"Web Edition",body:"The game shows Saved, Saving, Offline — progress queued, or Save needs attention. Queued taps are stored on this device and retry automatically; do not clear site data while sync is pending.",href:"/play",action:"Open Play"},
 {id:"rewards",title:"Rewards and Puppy Codes",platform:"Web Edition",body:"Redeem codes land in your Reward Inbox. Rewards HQ shows pending claims and history; claim in the game to add rewards to your save.",href:"/rewards",action:"Open Rewards HQ"},
 {id:"parental",title:"Parental Controls (for parents)",platform:"Web + Android",body:"Easy Mode, multipliers, discounts, casino/gacha locks and donation-message hiding are enforced server-side. Ads only appear behind the optional AdViewer button. Parents manage Parental Controls with the Parental PIN in the Paw ID.",href:"/account#parental",action:"Open Parental Controls"},
 {id:"ban",title:"Bans, suspensions and appeals",platform:"Web + Android",body:"Bans are global across web and Android. Temporary suspensions show as Account Suspended; permanent bans as Account Banned. Check PupEye status, then appeal through official Discord support with your support reference.",href:"/pupeye/status",action:"Check PupEye status"},
 {id:"android",title:"Android App help",platform:"Android App",body:"Android is the source of truth for gameplay. Use the same Paw ID to keep cloud progress. For app-only problems, choose Puppy Clicker Android App in Discord support so staff get the right details.",href:"/account",action:"Use your Paw ID"},
 {id:"browser",title:"Browser comfort and performance",platform:"Web Edition",body:"Browser Settings controls theme, Winter snow, reduced motion, high contrast, interface size, pointer, notifications and Performance Mode presets for this browser only.",href:"/settings",action:"Open Browser Settings"},
];
export default function HelpPage(){
 const initial=new URLSearchParams(window.location.search).get("topic")||"";
 const [query,setQuery]=useState(""),[copied,setCopied]=useState("");
 const topics=useMemo(()=>{
  const q=normalizeText(query);
  return HELP_TOPICS.filter(t=>!q||normalizeText(t.title+" "+t.platform+" "+t.body).includes(q));
 },[query]);
 const diagnostics=async()=>{
  const text=["Puppy Clicker support diagnostics","Page: "+window.location.pathname,
   "Browser: "+navigator.userAgent,"Language: "+navigator.language,
   "Online: "+(navigator.onLine?"yes":"no"),"Time: "+new Date().toISOString()].join("\n");
  setCopied(await copyText(text)?"Safe diagnostics copied. Paste them into your support message.":"Copy unavailable in this browser.");
 };
 return <div className="account-content">
  <div className="account-heading"><p className="eyebrow">HELP & SUPPORT</p><h1>How can we help?</h1>
  <p>Web Edition and Android App help are separated below. Never share your password or Parental PIN with support.</p></div>
  <section className="portal-card">
   <label htmlFor="help-search">Search help</label>
   <input id="help-search" className="help-search-input" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Sign-in, save, parental, ban…"/>
   <nav className="help-jump-chips" aria-label="Help topics">{HELP_TOPICS.map(t=><a key={t.id} className="pup-link-button" href={"#help-"+t.id}>{t.title}</a>)}</nav>
   <p>Still stuck? Copy safe diagnostics (page, browser, language, online status and time — no password or account data) and paste them into your support message to <a href="mailto:harleytg.hq@gmail.com">harleytg.hq@gmail.com</a> or official Discord support.</p>
   <button type="button" className="cta cta-secondary" onClick={diagnostics}>Copy safe diagnostics</button>
   {copied?<p role="status">{copied}</p>:null}
  </section>
  {topics.map(topic=><section className="portal-card" key={topic.id} id={"help-"+topic.id}
    aria-current={initial===topic.id?"true":undefined}>
   <p className="eyebrow">{topic.platform}</p><h2>{topic.title}</h2><p>{topic.body}</p>
   <a className="cta cta-secondary" href={topic.href}>{topic.action}</a>
  </section>)}
  {!topics.length?<section className="portal-card" role="status"><h2>No help topics match</h2>
   <p>Try “sign-in”, “save”, or clear the search.</p>
   <button type="button" className="cta cta-secondary" onClick={()=>setQuery("")}>Clear search</button></section>:null}
 </div>;
}
