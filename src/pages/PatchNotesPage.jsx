import React,{useMemo,useState} from "react";
import {copyText,normalizeText} from "../qol/qol.js";

// Patch notes for Puppy Clicker — the full history, day one to now,
// newest first. Add a new entry at the top of PATCH_NOTES per release.
export const PATCH_NOTES=[
 {id:"2026-12-14",date:"December 14, 2026",title:"Patch Notes page, Play screen fixes + Font Awesome icons",items:["Every icon in the game and on the website is now a Font Awesome icon instead of an emoji \u2014 password Show/Hide eye, wallet, tabs, Shop, Casino, Rewards, Settings and more, matching on web and Android.","New Patch Notes page \u2014 every update from day one to now, in one place, with search and a Copy latest patch notes button.", "What's new notice buttons restyled to match the site \u2014 no more plain gray buttons.", "Advent and announcement banners on Play are now one compact line on mobile and desktop, so they no longer squeeze or cover Play items.", "Dismissing the Christmas banner is remembered until your gift count or the day changes."]},
 {id:"2026-12-13",date:"December 13, 2026",title:"Advent Claim All, free Santa Hat + website QoL pack",items:["Play shows a Christmas banner when Advent gifts are waiting \u2014 tap it to open the Christmas page.", "Advent calendar Claim All: collect every available door at once, including earlier opened doors. Catch-up extended through December 31, 11:59 PM Pacific.", "Free Santa Hat accessory in the Shop \u2014 Claim free to own it forever.", "Casino-locked accounts now get Treats instead of Casino Chips from Advent and referral rewards. Nap Time boosts away/AFK payouts, up to 8 hours.", "Notification inbox Claim All, announcement banner on Play, save-conflict and session-expiry notices with Stay Signed In, demo-progress preview on sign-in.", "Shop next-affordable helper and Recent purchases, chat load-older and unblock, notification quiet hours, keyboard shortcuts (1\u20135 tabs, N notifications), deep links like /play?tab=shop, better installable-app icons."]},
 {id:"2026-12-12",date:"December 12, 2026",title:"Christmas Day Elf or Reindeer gift",items:["Choose a free Elf puppy or Reindeer puppy on the Christmas page, December 25\u201331 Pacific.", "One choice per Pup Account created before December 25; you can't pick a puppy you already own.", "Your pick arrives in your reward inbox with a Merry Christmas from HarleyTG message \u2014 and the gift never expires."]},
 {id:"2026-12-10",date:"December 10, 2026",title:"Desktop layout, chat, cursors + snow fixes",items:["Desktop homepage cards and Play Energy + Care row fixed; close buttons made consistent and larger.", "Cloud-save conflict fix \u2014 web play no longer gets stuck retrying after another device updates your save.", "Community chat messages no longer expire after 30 days.", "December and January Today's Goals schedules added.", "Desktop Browser Settings tidied into paired rows, paw cursor on the tap area, and winter snow actually falls \u2014 controlled by the site's Reduced motion setting."]},
 {id:"2026-12-09",date:"December 9, 2026",title:"Skill tree, Rewards cleanup, Pup Care + achievements",items:["New unified 26-node skill tree replaces Shop upgrades and flat prestige skills \u2014 progress carried over, with Tap/Auto/Shop/Ticket branches and a Reset option.", "Adventures & games moved from Rewards to the More menu.", "Rewards tab cleaned up: summary strip, claimable first, Claim All, tidier groups.", "Pup Care fixed: puppies get hungry, tired, sad and dirty over time, including while away.", "Achievements expanded from 9 to 50."]},
 {id:"2026-12-08",date:"December 8, 2026",title:"Transparency page",items:["New Transparency page with one card per report.", "Security hardening behind the scenes."]},
 {id:"2026-12-06",date:"December 6, 2026",title:"QoL Round 2 + guest leaderboard",items:["New Policies and Support hubs, clearer Privacy/Terms summaries, updated Press and Creator pages.", "Terms and Privacy Version 2 with what-changed notes.", "Guests can view the public leaderboard without signing in.", "Banned addresses blocked consistently across registration, sign-in, gameplay, chat, creator and Trade Hub."]},
 {id:"2026-12-05",date:"December 5, 2026",title:"Donate page, winter snow, sitewide QoL + web sound",items:["New Donate page with built-in Ko-fi panel and a Donate menu button.", "Winter snowfall with real snowflakes that pile up and melt; one global Winter switch in Browser Settings.", "Sitewide QoL: Ctrl/Cmd+K search, What's New notices, friendlier 404, search moved into the Menu.", "PupDex favorites, filters, sorting and recently viewed; comfort presets including Performance Mode; clearer save/offline status.", "Web sound effects for taps, rewards, purchases, Gacha and Casino, with volume controls."]},
 {id:"2026-12-04",date:"December 4, 2026",title:"Parental Controls",items:["Parental Controls live: PIN-protected settings, Easy Mode with higher earnings, lower prices and no waiting.", "Parents can hide donation messages and lock Casino or Gacha. Easy Mode accounts stay off the leaderboard.", "PupDex desktop search/filters fixed; completion count covers the full 101-puppy catalog."]},
 {id:"2026-12-03",date:"December 3, 2026",title:"One game UI, glass restyle + girl puppies",items:["Website and Android unified onto the same game UI with grouped Play/Puppies/Shop/Rewards/More tabs.", "Play went full-bleed on desktop; whole game restyled to the site's glass/neon look.", "Accessories fit puppies properly \u2014 Bandana at the neck, Bow at the ear, Crown on top. Gacha and Play overlaps fixed.", "Exchange renamed Trade Hub and moved into More.", "Girl puppy versions launched for a 10-puppy starter pack with a Boy/Girl toggle across every screen.", "One session per account: signing in elsewhere ends other sessions, with a Sessions card to manage them."]},
 {id:"2026-12-02",date:"December 2, 2026",title:"New menus, 70 new puppies, Redeem + Rewards HQ",items:["Header and account menus rebuilt with icons and grouped links; Browser Settings presets and export/import.", "70 new V2 puppies joined PupDex \u2014 Ember, Nova, Rosie, Clover, Santa Paws, Dragon, Unicorn, Robot, Pirate, Elf, Reindeer and more \u2014 101 total, each with personality, fun fact and favorite thing.", "New Redeem page and Rewards HQ: redeem Puppy Codes (95 total), pending claims and history.", "Advent doors tell you what you got; notifications gained an optional Compact style."]},
 {id:"2026-12-01",date:"December 1, 2026",title:"Cursor fix, clearer errors, invites + Press Kit",items:["Puppy pointer fixed on Android and sized from your device.", "Plain-language errors like Wrong username or password, with a support reference. Clear Account Suspended / Account Banned screens.", "Advent present opening got a shake, lid-pop and sparkle reveal.", "In-app browsers (Snapchat, Instagram, TikTok, Discord\u2026) now show a needs-a-real-browser wall with steps.", "New Press Kit page with fact sheet and downloadable art.", "Invite links can use your username or friend code; shared links show their own previews."]},
 {id:"2026-11-28",date:"November 28, 2026",title:"Ko-fi support + mobile Play polish",items:["Ko-fi support page added.", "Mobile puppy artwork no longer clips outside the Play stage; slimmer Play header and bottom nav.", "Registration errors show in the Pup Account popup on mobile; new Gacha artwork."]},
 {id:"2026-11-27",date:"November 27, 2026",title:"Account notices",items:["Branded email notices for account suspensions and bans.", "Playtest bug fixes."]},
 {id:"2026-11-25",date:"November 25, 2026",title:"Pup Creator Studio",items:["Pup Creator Studio released with community puppy publishing.", "Homepage showcase and share previews for Creator; smoother Safari/iPhone performance."]},
 {id:"2026-11-24",date:"November 24, 2026",title:"Navigation + lost-puppy 404",items:["Browser Back/Forward stays inside gameplay tabs.", "Dedicated Gacha and Casino tabs; desktop Roster and Shop separated.", "404 page got a lost-puppy mascot."]},
 {id:"2026-11-22",date:"November 22, 2026",title:"Unified rewards + PupEye Web V2",items:["Unified rewards and PupEye Web V2 released.", "Play reward-claim sync fixed; repeated Pup Care requests prevented."]},
 {id:"2026-11-21",date:"November 21, 2026",title:"Invites + sharing",items:["Invite links with personalized previews and native sharing.", "Discovery expanded to more social platforms."]},
 {id:"2026-11-20",date:"November 20, 2026",title:"Christmas 2026 + Advent Calendar",items:["Christmas 2026 event hub launched with the Advent Calendar, trees, snow, lights and gift cards.", "Advent gifts connect to your Pup Account reward inbox.", "Optional winter theme with site-wide snowfall and reduced-motion support.", "Collection cards redesigned with rarity markers; in-game Settings searchable."]},
 {id:"2026-11-19",date:"November 19, 2026",title:"PupDex + rarity system",items:["Puppy rarity system and PupDex launched, with holographic cards and an asset viewer.", "Full-resolution puppy artwork \u2014 no more blurry upscales.", "Cookie consent, Privacy Center controls, and data clearing that protects cloud progress.", "Custom Puppy pointer size slider and click halo."]},
 {id:"2026-11-13",date:"November 13, 2026",title:"Customizable Puppy pointer",items:["Puppy mouse pointer controls \u2014 system or Puppy pointer, your choice.", "Pointer sizing fixed on desktop and mobile; compact desktop navigation."]},
 {id:"2026-11-05",date:"November 5, 2026",title:"PupEye guide + shared inventory",items:["Public PupEye guide and private account status page; fair-play detection live.", "Pup Account and Play share one inventory.", "Optional invite source at registration."]},
 {id:"2026-11-03",date:"November 3, 2026",title:"Rewards, notifications + performance",items:["Daily reward goals, Next Reward counter and goal rollover fixed.", "Admin gifts arrive in the notification inbox; dismissed notifications stay dismissed.", "Sign-out confirmations, password-manager support, random name generation.", "Adaptive WebGPU/WebGL effects and a durable queue so progress isn't lost."]},
 {id:"2026-10-31",date:"October 31, 2026",title:"Community + chat moderation",items:["Moderated community launched with leaderboard and bilingual policies.", "Chat auto-moderation with manual review, avatars and @mentions.", "Discord linking for existing Pup Accounts; GDPR Privacy Center.", "Puppy-specific share previews for Discord and messages."]},
 {id:"2026-10-30",date:"October 30, 2026",title:"Playable demo",items:["Interactive Play demo on the homepage \u2014 no sign-in needed for guests."]},
 {id:"2026-10-29",date:"October 29, 2026",title:"Accounts, avatars + gifts",items:["Editable profile avatar uploads in menu and account dropdown.", "Player gift requests with staff review, plus administrator gifts.", "Sanctioned accounts can sign in to see a clear standing notice.", "Puppy detail deep links and full-page desktop layout; paw cursor site-wide."]},
 {id:"2026-10-28",date:"October 28, 2026",title:"Website rebuild + cross-play",items:["Website rebuilt from the mobile game with desktop UI, home page and account portal.", "Android Pup Account cross-play on web, including Discord sign-in.", "Account Recovery page with email, Discord and staff-assisted options.", "Play redesigned to fit without scrolling."]},
 {id:"2026-10-24",date:"October 24, 2026",title:"Android parity: Prestige, Casino + onboarding",items:["Web game merged into the main site \u2014 Play, Care, roster, Shop and Rewards match Android.", "Prestige center with permanent skills and five-tab navigation.", "Six-game Casino hub with Casino Chips.", "Six-stage onboarding, persistent notification inbox and monthly goals."]},
 {id:"2026-10-23",date:"October 23, 2026",title:"Web edition + cloud saves",items:["Puppy Clicker web edition implemented.", "Cloud saves protected through Supabase \u2014 groundwork for account progress."]},
 {id:"2026-09-26",date:"September 26, 2026",title:"Day one \u2014 the site begins",items:["The Puppy Clicker website repo is created.", "Shared game assets migrated in as the foundation for bringing the Android game to the web."]},
];

export function patchNotesText(entry){
 const lines=["🐶 Puppy Clicker — Patch Notes ("+entry.date+")","",entry.title,""];
 for(const item of entry.items)lines.push("• "+item);
 lines.push("","Play at puppy-clicker.vercel.app 🐾");
 return lines.join("\n");
}

export default function PatchNotesPage(){
 const [query,setQuery]=useState(""),[copied,setCopied]=useState("");
 const entries=useMemo(()=>{
  const q=normalizeText(query);
  if(!q)return PATCH_NOTES;
  return PATCH_NOTES.filter(entry=>normalizeText(entry.date+" "+entry.title+" "+entry.items.join(" ")).includes(q));
 },[query]);
 const copyLatest=async()=>setCopied(await copyText(patchNotesText(PATCH_NOTES[0]))?"Latest patch notes copied — ready to paste anywhere.":"Copy unavailable in this browser.");
 return <div className="account-content">
  <div className="account-heading"><p className="eyebrow">PATCH NOTES</p><h1>What's new in Puppy Clicker?</h1>
  <p>Every update from day one — September 26, 2026 — to now, newest first, all in one place.</p></div>
  <section className="portal-card">
   <label htmlFor="patch-notes-search">Search patch notes</label>
   <input id="patch-notes-search" className="help-search-input" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Christmas, skill tree, Claim All…"/>
   <button type="button" className="cta cta-secondary" onClick={copyLatest}>Copy latest patch notes</button>
   {copied?<p role="status">{copied}</p>:null}
  </section>
  {entries.map(entry=><article className="portal-card" key={entry.id} id={"patch-"+entry.id}>
   <p className="eyebrow">{entry.date}</p><h2>{entry.title}</h2>
   <ul>{entry.items.map(item=><li key={item}>{item}</li>)}</ul>
  </article>)}
  {!entries.length?<section className="portal-card" role="status"><h2>No patch notes match</h2>
   <p>Try “Christmas”, “skill tree”, or clear the search.</p>
   <button type="button" className="cta cta-secondary" onClick={()=>setQuery("")}>Clear search</button></section>:null}
 </div>;
}
