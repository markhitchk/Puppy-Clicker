// Per-page share/SEO metadata for every public route except the home page.
// The edge middleware injects these into the initial HTML (social scrapers
// do not run JS), using the same preview shape as puppySharePreview.js.
// Puppy share previews (/pupdex?pup=...) and invite previews
// (/account?invite=...) are more specific and take precedence over these.
import {SITE_OG_IMAGE_PATH,SHARE_CARD_WIDTH,SHARE_CARD_HEIGHT} from "./puppyShareCard.js";
const SITE_URL="https://puppy-clicker.vercel.app";
const LOGO=SITE_URL+SITE_OG_IMAGE_PATH;

const PAGES={
 // Home carries the same title/description as index.html; serving it
 // through the middleware too guarantees / gets the full metadata set
 // (canonical, og:url, robots, image size) even if the static head drifts.
 "/":{title:"Puppy Clicker 🐶 | Tap, Collect & Care for Puppies",description:"Play Puppy Clicker in your browser! Tap for Treats, collect and care for V1 and V2 puppies, design your own in Pup Creator Studio, and try the free demo."},
 "/creator":{title:"Pup Creator Studio 🎨 | Puppy Clicker",description:"Design your own puppy in Puppy Clicker’s Pup Creator Studio. Choose real V1 or V2 roster templates, paint with layers and creative tools, export your artwork, and submit designs for review."},
 "/creator/v1":{title:"Pup Creator Studio V1 🎨 | Puppy Clicker",description:"Design your own V1 puppy in Puppy Clicker’s Pup Creator Studio. Paint with layers and creative tools, export your artwork, and submit designs for review."},
 "/creator/v2":{title:"Pup Creator Studio V2 🎨 | Puppy Clicker",description:"Design your own V2 puppy in Puppy Clicker’s Pup Creator Studio. Paint with layers and creative tools, export your artwork, and submit designs for review."},
 "/transparency":{title:"Transparency | Puppy Clicker",description:"How Puppy Clicker handles safety, fairness, moderation and player trust at Harley's Studios."},
 "/auth/discord/callback":{title:"Paw ID Sign-In | Puppy Clicker",description:"Finishing your Paw ID sign-in with Discord for Puppy Clicker.",noindex:true},
 "/play":{title:"Play Puppy Clicker 🐾 | Puppy Clicker",description:"Tap for Treats, earn Pup Coins, collect and care for V1 and V2 puppies, and grow your collection in the free Puppy Clicker web game."},
 "/pupdex":{title:"PupDex 🐾 | Puppy Clicker",description:"Browse the PupDex — the complete Puppy Clicker roster of V1 and V2 puppies. Check rarities and stats, track which puppies you own, and find the next pup to collect and care for."},
 "/newyear":{title:"New Year 2027 Paw Drop | Puppy Clicker",description:"Midnight comes to you: claim 2,027 Treats and the Countdown puppy at your local midnight, free 2027 Party Hat and Star Glasses, and the 7-paw Golden Paw Hunt."},
 "/26xmas":{title:"Christmas 2026 🎄 | Puppy Clicker",description:"Celebrate Christmas 2026 in Puppy Clicker with the Santa Paws Advent Calendar: 25 festive gifts and a special Christmas Day jackpot."},
 "/pupeye":{title:"PupEye Anticheat | Puppy Clicker",description:"PupEye keeps Puppy Clicker fair. Learn how the anticheat protects the game, what it checks, and what it means for your account."},
 "/pupeye/status":{title:"My PupEye Status | Puppy Clicker",description:"Check your PupEye standing, restrictions, and account status in Puppy Clicker.",noindex:true},
 "/chat":{title:"Community Chat 💬 | Puppy Clicker",description:"Chat with other Puppy Clicker players in the community chat."},
 "/leaderboard":{title:"Leaderboard 🏆 | Puppy Clicker",description:"See the top Puppy Clicker players and how your Treats, clicks, and puppy collection stack up."},
 "/redeem":{title:"Redeem a Puppy Code 🎫 | Puppy Clicker",description:"Redeem a Puppy Code to add Treats, upgrade tickets and new puppies to your Paw ID reward inbox in Puppy Clicker."},
 "/rewards":{title:"Rewards HQ 🎁 | Puppy Clicker",description:"Your Puppy Clicker Rewards HQ: pending reward claims, redeemed Puppy Codes and your claim history, all in one place."},
 "/account":{title:"Paw ID | Puppy Clicker",description:"Sign in or create your free Paw ID (formerly Pup Account). One Paw ID works across Pup Clinker, Puppy Clicker and Kitty Tap, with each game keeping its own progress."},
 "/register":{title:"Paw ID | Puppy Clicker",description:"Create your free Paw ID (formerly Pup Account). One Paw ID works across Pup Clinker, Puppy Clicker and Kitty Tap, with each game keeping its own progress."},
 "/account/inventory":{title:"My Inventory | Puppy Clicker",description:"View the puppies and items in your Puppy Clicker inventory.",noindex:true},
 "/account/privacy":{title:"Privacy Center | Puppy Clicker",description:"Manage your Puppy Clicker privacy choices and account data.",noindex:true},
 "/account/profile":{title:"Customize Profile | Puppy Clicker",description:"Customize your public Puppy Clicker Paw ID profile: bio, banner, theme, featured puppy and achievements.",noindex:true},
 "/privacy":{title:"Website Activity Notice | Puppy Clicker",description:"What website activity Puppy Clicker records, who can see it, and how to manage your privacy."},
 "/legal/privacy":{title:"Privacy Policy | Puppy Clicker",description:"How Puppy Clicker collects, uses, and protects your information."},
 "/legal/terms":{title:"Terms of Use | Puppy Clicker",description:"The terms that govern playing Puppy Clicker and using your Paw ID."},
 "/support":{title:"Support | Puppy Clicker",description:"Help topics, account recovery, legal pages and optional donations for Puppy Clicker."},
 "/legal":{title:"Legal | Puppy Clicker",description:"Privacy Policy, Terms of Use, Privacy Center, website activity notice and PupEye — all Puppy Clicker legal pages in one place."},
 "/policies":{title:"Policies | Puppy Clicker",description:"Privacy Policy, Terms of Use, Privacy Center, website activity notice and PupEye — all Puppy Clicker legal pages in one place."},
 "/help":{title:"Help & Support | Puppy Clicker",description:"Help with Paw ID sign-in, recovery, cloud saves, rewards, Parental Controls, PupEye and Browser Settings."},
 "/patch-notes":{title:"Patch Notes & Updates | Puppy Clicker",description:"Puppy Clicker patch notes and updates — new features, events, quality-of-life improvements and bug fixes, newest first."},
 "/demo":{title:"Free Demo | Puppy Clicker",description:"Try Puppy Clicker free in your browser as a guest — tap for Treats and meet the puppies."},
 "/store":{title:"Store | Puppy Clicker",description:"Puppy Clicker Store: optional supporter packs and adopt-a-puppy tiers on Ko-fi, delivered in-game and account-bound. Everything can also be earned free in-game."},
 "/donate":{title:"Donate | Puppy Clicker",description:"Support Puppy Clicker with an optional Ko-fi donation. Donations help Harley's Studios maintain and improve the game."},
 "/recovery":{title:"Paw ID Recovery | Puppy Clicker",description:"Recover access to your Paw ID (formerly Pup Account) and get back to your puppies."},
 "/settings":{title:"Browser Settings ⚙ | Puppy Clicker",description:"Customize Puppy Clicker in this browser: theme, Puppy pointer, graphics, and notifications."},
 "/browser/settings":{title:"Browser Settings ⚙ | Puppy Clicker",description:"Customize Puppy Clicker in this browser: theme, Puppy pointer, graphics, and notifications."},
 "/press":{title:"Press Kit | Puppy Clicker",description:"Official Puppy Clicker press kit from Harley's Studios: game facts, descriptions, logos, and character artwork for journalists, creators, and community coverage."},
 "/presskit":{title:"Press Kit | Puppy Clicker",description:"Official Puppy Clicker press kit from Harley's Studios: game facts, descriptions, logos, and character artwork for journalists, creators, and community coverage."},
 "/creator/submissions":{title:"Creator Submissions | Puppy Clicker",description:"Track your Pup Creator Studio design submissions and their review status.",noindex:true},
 "/invite/system":{title:"🐾 @system’s Invite to Puppy Clicker",description:"Join @system in Puppy Clicker! Collect adorable puppies, earn Treats and grow your pack. Create your free Paw ID to get started."},
};
const ADMIN_META={title:"Admin Portal | Puppy Clicker",description:"Puppy Clicker staff administration.",noindex:true};
const SUPPORT_META={title:"Support Panel | Puppy Clicker",description:"Puppy Clicker staff support console.",noindex:true};
// /play?notifications and /play?notifications=1 deep-link straight into
// the notifications panel, so they carry their own share metadata.
const NOTIFICATIONS_META={title:"Notifications 🔔 | Puppy Clicker",description:"Open your Puppy Clicker notifications to claim gifts, puppies and rewards waiting for you, and catch up on system messages."};

const ERROR_META={title:"Page Not Found | Puppy Clicker",description:"That Puppy Clicker page could not be found. Head home to tap for Treats and collect puppies.",noindex:true};
// Legacy/shortcut aliases (qol.js routeAlias) canonicalize to their real page.
export const METADATA_ALIASES=Object.freeze({"/puppies":"/pupdex","/puppy":"/pupdex","/roster":"/pupdex","/codes":"/redeem","/code":"/redeem","/reward":"/rewards","/browser-settings":"/settings","/browser/settings":"/settings","/signin":"/account","/sign-in":"/account","/login":"/account","/presskit":"/press","/shop":"/store","/policies":"/legal"});

const cleanPath=pathname=>String(pathname??"").replace(/\/+$/,"")||"/";
export function pageMetadataFor(pathname){
 const path=cleanPath(pathname);
 if(PAGES[path])return PAGES[path];
 if(METADATA_ALIASES[path])return PAGES[METADATA_ALIASES[path]];
 if(path==="/account/admin"||path.startsWith("/account/admin/")||path==="/account/bansys/user")return ADMIN_META;
 if(path==="/account/support"||path.startsWith("/account/support/"))return SUPPORT_META;
 return null;
}

// Every non-API page path gets server-served metadata: known routes their
// own, unknown routes a noindex error preview. Files and well-known
// endpoints are not pages and pass through untouched.
export function isMetadataPath(pathname){
 const path=cleanPath(pathname);
 if(path.startsWith("/api/")||path.startsWith("/.well-known/"))return false;
 // Public profiles: usernames may contain dots, so /u/<name> is a page
 // even when the last segment looks like a filename.
 if(/^\/u\/[^/]+$/.test(path))return true;
 const last=path.split("/").pop()||"";
 if(last.includes("."))return false;
 return true;
}

// Returns a puppySharePreview-shaped object for every page route,
// home included. Unknown routes get a noindex Page Not Found preview
// with HTTP 404.
export function pagePreviewFor(pathname,search=""){
 const path=cleanPath(pathname);
 const notifications=path==="/play"?new URLSearchParams(String(search??"")).get("notifications"):null;
 let meta=null,canonical=path,status=200;
 if(/^\/u\/[^/]+$/.test(path)){
  // Public Paw ID profile. Metadata stays generic (no account lookup),
  // so private or missing profiles leak nothing; the page itself shows
  // the unavailable state. Valid usernames are indexable; anything else
  // still serves 200 with noindex instead of a middleware 404.
  let username=path.slice(3);
  try{username=decodeURIComponent(username);}catch{/* keep raw */}
  if(/^[A-Za-z0-9_.-]{1,40}$/.test(username)){
   meta={title:"@"+username+" | Puppy Clicker",
    description:"See @"+username+"'s Puppy Clicker Paw ID profile: puppies, stats and achievements."};
   canonical="/u/"+encodeURIComponent(username);
  }else{
   meta={title:"Player Profile | Puppy Clicker",
    description:"Puppy Clicker Paw ID player profiles: puppies, stats and achievements.",
    noindex:true};
   canonical=path;
  }
 }
 if(!meta){
  meta=notifications===""||notifications==="1"?NOTIFICATIONS_META:pageMetadataFor(pathname);
  canonical=meta===NOTIFICATIONS_META||PAGES[path]?path:METADATA_ALIASES[path]||path;
 }
 if(!meta){
  meta=ERROR_META;canonical=path;
  status=/^\/(?:error\/)?(400|401|403|404|408|409|429|500|502|503|504)$/.test(path)?Number(path.split("/").pop()):404;
 }
 return {
  title:meta.title,
  description:meta.description,
  image:LOGO,
  imageAlt:"Puppy Clicker game logo",
  url:SITE_URL+canonical+(meta===NOTIFICATIONS_META?"?notifications":""),
  card:"summary_large_image",
  imageWidth:SHARE_CARD_WIDTH,
  imageHeight:SHARE_CARD_HEIGHT,
  noindex:Boolean(meta.noindex),
  status
 };
}
export const METADATA_PATHS=Object.freeze([...Object.keys(PAGES),...Object.keys(METADATA_ALIASES),"/account/admin","/account/support","/account/bansys/user"]);
