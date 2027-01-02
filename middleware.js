// Vercel middleware: (1) sitewide VPN gate, (2) restricted-area gate,
// (3) puppy-specific metadata into the initial HTML for social preview
// scrapers (Discord, Google Messages/RCS, etc. do not execute JS).
// Return the normal Vite document with its scripts intact for humans.
import {applyPuppySharePreview,getPuppySharePreview} from "./private/src/lib/puppySharePreview.js";

import {invitePreview,invitePathPreview,inviteCodeFromPath,lookupInviteUsername} from "./private/src/lib/friendInvitePreview.js";
import {pagePreviewFor,isMetadataPath} from "./private/src/lib/pageMetadata.js";
import {puppyService} from "./private/src/lib/supabaseConfig.js";
import {isRestrictedPath,restrictedResponse} from "./private/src/lib/restrictedArea.js";
import {vpnBlockedResponse} from "./private/src/lib/vpnBlockedPage.js";
import {deployInfo} from "./private/src/lib/deployInfo.js";
import {deployMetadataHtml,isLinkPreviewCrawler} from "./private/src/lib/deployMetadata.js";
import {
 detectVpn,readCookie,signGateCookie,verifyGateCookie,ipPrefix,
 NET_OK_COOKIE,NET_UNKNOWN_COOKIE,STAFF_BYPASS_COOKIE,
 NET_OK_TTL_MS,NET_UNKNOWN_TTL_MS,
} from "./private/src/lib/vpnGate.js";

// Every page + API route runs the VPN gate; static assets pass so the
// blocked screen itself can render (logo, CSS, JS are not gated).
export const config={matcher:["/assets/redeem-codes.json","/assets/v1/asset_ids.txt","/assets/v2/asset_ids.txt","/assets/discord_rewards/asset_ids.txt","/assets/cursors/README.md","/assets/rewards/README.md","/assets/logos/logos.readme","/((?!assets/|favicon.ico|sw.js|manifest.webmanifest|robots.txt|sitemap.xml|_vercel/).*)"]};

// Share-preview metadata is injected for every page path
// (isMetadataPath in pageMetadata.js): known routes their own
// preview, unknown routes a noindex error preview.

function clientIp(request){
 const raw=request.headers.get("x-vercel-forwarded-for")
  ||request.headers.get("x-forwarded-for")||request.headers.get("x-real-ip")||"";
 const ip=String(raw).split(",")[0].trim();
 if(!ip||ip.length>45)return null;
 // Public addresses only; private/reserved ranges are never checked
 // (local dev, health checks) and never blocked.
 if(ip.includes(":")){
  const lower=ip.toLowerCase();
  if(lower==="::1"||lower.startsWith("fe8")||lower.startsWith("fe9")
   ||lower.startsWith("fea")||lower.startsWith("feb")
   ||lower.startsWith("fc")||lower.startsWith("fd")||lower.startsWith("ff"))return null;
  return ip;
 }
 const parts=ip.split(".").map(Number);
 if(parts.length!==4||parts.some(n=>!Number.isInteger(n)||n<0||n>255))return null;
 const [a,b]=parts;
 if(a===0||a===10||a===127||a>=224)return null;
 if(a===169&&b===254)return null;
 if(a===172&&b>=16&&b<=31)return null;
 if(a===192&&b===168)return null;
 if(a===100&&b>=64&&b<=127)return null;
 return ip;
}

// Detected results cache ~2 minutes per edge instance so a blocked
// player mashing Check again cannot burn ProxyCheck quota; clean IPs
// get a signed 24h cookie bound to the IP instead.
const detectedCache=new Map();
const gateSecret=()=>process.env.VPN_GATE_SECRET||process.env.SUPABASE_SECRET_KEY
 ||process.env.SUPABASE_SERVICE_ROLE_KEY||null;

// Returns {blocked} or {blocked:false, setCookie} — fail-open on any
// doubt: no IP, provider down, quota out, or unknown detection.
// Shared IP cache in Supabase (quota saver): every edge instance
// reads/writes one table, so an IP costs at most one ProxyCheck call
// per 3 days (clean) or 1 hour (detected) across the whole site.
// Fail-open: any cache error just falls through to the next layer.
async function sharedCacheGet(ip){
 const url=process.env.SUPABASE_URL||puppyService.url;
 const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return null;
 try{
  const res=await fetch(url+"/rest/v1/rpc/pup_vpn_cache_get",{
   method:"POST",
   headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},
   body:JSON.stringify({p_ip:ip}),signal:AbortSignal.timeout(1200)});
  if(!res.ok)return null;
  const rows=await res.json();
  const row=Array.isArray(rows)?rows[0]:rows;
  return row&&typeof row.detected==="boolean"?row.detected:null;
 }catch{return null;}
}
async function sharedCachePut(ip,detected,ttlSeconds){
 const url=process.env.SUPABASE_URL||puppyService.url;
 const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return;
 try{
  await fetch(url+"/rest/v1/rpc/pup_vpn_cache_put",{
   method:"POST",
   headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},
   body:JSON.stringify({p_ip:ip,p_detected:detected,p_ttl_seconds:ttlSeconds}),
   signal:AbortSignal.timeout(1200)});
 }catch{/* cache write is best-effort */}
}

// Usage counter for the Admin VPN API tab: one bump per real
// ProxyCheck call (clean/detected/unknown). Cache hits count inside
// pup_vpn_cache_get; cookie hits are not counted (no DB call).
async function usageBump(kind){
 const url=process.env.SUPABASE_URL||puppyService.url;
 const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return;
 try{
  await fetch(url+"/rest/v1/rpc/pup_vpn_usage_bump",{
   method:"POST",
   headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},
   body:JSON.stringify({p_kind:kind}),signal:AbortSignal.timeout(1200)});
 }catch{/* counting is best-effort */}
}

async function gateCookie(secret,kind,subject,ttlMs,name){
 if(!secret)return null;
 const value=await signGateCookie(secret,kind,subject,Date.now()+ttlMs);
 return value?name+"="+encodeURIComponent(value)
  +"; Path=/; Max-Age="+Math.floor(ttlMs/1000)
  +"; HttpOnly; Secure; SameSite=Lax":null;
}

// Quota saver layers, cheapest first: staff cookie, signed clean
// cookie (3d, IP-prefix bound), signed unknown-backoff cookie (1h),
// in-memory detected cache, shared Supabase cache, and only then
// ProxyCheck — and only on page loads, never on API calls.
async function vpnGate(request,isApi){
 const ip=clientIp(request);
 if(!ip)return {blocked:false};
 const secret=gateSecret();
 const cookie=request.headers.get("cookie");
 const prefix=ipPrefix(ip);
 if(secret){
  if(await verifyGateCookie(secret,"staff","staff",readCookie(cookie,STAFF_BYPASS_COOKIE)))
   return {blocked:false};
  if(await verifyGateCookie(secret,"net-ok",prefix,readCookie(cookie,NET_OK_COOKIE)))
   return {blocked:false};
  if(await verifyGateCookie(secret,"net-unknown",prefix,readCookie(cookie,NET_UNKNOWN_COOKIE)))
   return {blocked:false};
 }
 const cached=detectedCache.get(ip);
 if(cached&&cached>Date.now())return {blocked:true};
 const shared=await sharedCacheGet(ip);
 if(shared===true){
  if(detectedCache.size>500)detectedCache.clear();
  detectedCache.set(ip,Date.now()+120000);
  return {blocked:true};
 }
 if(shared===false){
  const setCookie=await gateCookie(secret,"net-ok",prefix,NET_OK_TTL_MS,NET_OK_COOKIE);
  return {blocked:false,setCookie};
 }
 // API traffic never spends ProxyCheck quota; the page gate is the
 // check, API calls only read cookies/caches above.
 if(isApi)return {blocked:false};
 const result=await detectVpn(ip,{key:process.env.PROXYCHECK_API_KEY});
 if(result.status==="detected"){
  if(detectedCache.size>500)detectedCache.clear();
  detectedCache.set(ip,Date.now()+120000);
  await Promise.all([sharedCachePut(ip,true,3600),usageBump("detected")]);
  return {blocked:true};
 }
 if(result.status==="not_detected"){
  await Promise.all([sharedCachePut(ip,false,Math.floor(NET_OK_TTL_MS/1000)),usageBump("clean")]);
  const setCookie=await gateCookie(secret,"net-ok",prefix,NET_OK_TTL_MS,NET_OK_COOKIE);
  return {blocked:false,setCookie};
 }
 await usageBump("unknown");
 // Unknown (provider down / quota out): back off for an hour instead
 // of retrying on every request. Still fail-open.
 const setCookie=await gateCookie(secret,"net-unknown",prefix,NET_UNKNOWN_TTL_MS,NET_UNKNOWN_COOKIE);
 return {blocked:false,setCookie};
}

export default async function middleware(request){
 const url=new URL(request.url);
 // Restricted trees/files (private/, config, env, code catalogs, ...) get a
 // real 403 error page, never the SPA shell or the file itself.
 if(isRestrictedPath(url.pathname))return restrictedResponse(request.method);
 // Sitewide VPN gate (Mark, 2026-12-28): own giant-VPN error screen,
 // never 403 wording. API calls from a blocked IP get the catalog
 // error as JSON so the game cannot be used around the page block.
 // The network-check endpoint stays reachable so a signed-in staff
 // session can be issued its bypass cookie.
 // Public deploy endpoint (Mark, 2026-12-28): which build is live.
 // Exempt from the VPN gate so uptime checks always work; shows
 // deployment id/commit only, nothing secret. Pure pretty-printed
 // JSON for humans and the update checker; link-preview/search
 // crawlers get the Deployment Status metadata head instead
 // (option A, Mark, 2026-12-29), same payload in the body.
 if(url.pathname==="/deploy"||url.pathname==="/deploy/"){
  if(isLinkPreviewCrawler(request.headers.get("user-agent"))){
   const payload={ok:true,...deployInfo(),time:new Date().toISOString()};
   return new Response(request.method==="HEAD"?null:deployMetadataHtml(payload),{
    status:200,headers:{"Content-Type":"text/html; charset=utf-8",
     "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",
     "X-Robots-Tag":"noindex, nofollow","Vary":"User-Agent"}});
  }
  return new Response(JSON.stringify({ok:true,...deployInfo(),time:new Date().toISOString()},null,2),{
   status:200,headers:{"Content-Type":"application/json; charset=utf-8",
    "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",
    "Vary":"User-Agent"}});
 }
 const isApi=url.pathname.startsWith("/api/");
 // Link-preview/search crawlers (Discordbot, Twitterbot,
 // facebookexternalhit, Slackbot, TelegramBot, WhatsApp, LinkedInBot,
 // Googlebot, Bingbot, ...) fetch from datacenter IPs that the VPN
 // gate flags as detected, and the gate's serial Supabase cache +
 // ProxyCheck lookups made embeds slow or 403 "VPN detected" with no
 // OG tags. Crawlers only ever read public page HTML, so GET/HEAD
 // page routes with a crawler UA skip the VPN gate entirely and get
 // the metadata document fast. APIs, auth and every non-GET/HEAD
 // request stay gated exactly as before; a spoofed crawler UA can
 // only read the same public HTML a browser gets, nothing more.
 const isCrawlerPage=(request.method==="GET"||request.method==="HEAD")
  &&!isApi&&isMetadataPath(url.pathname)
  &&isLinkPreviewCrawler(request.headers.get("user-agent"));
 const isNetworkCheck=url.pathname==="/api/network-check";
 // Ko-fi webhook: Ko-fi's servers carry no cookies and must not be
 // VPN-gated; the handler is token-gated against Supabase Vault instead.
 // Exact public path only — never exempt by ?svc= query.
 const isKofiWebhook=url.pathname==="/api/kofi-webhook";
 if(isCrawlerPage){
  // fall through to metadata serving below, no gate, no cookie
 }else if(!isNetworkCheck&&!isKofiWebhook){
  const gate=await vpnGate(request,isApi);
  if(gate.blocked){
   if(isApi)return new Response(JSON.stringify({ok:false,error:"VPN_BLOCKED"}),{
    status:403,headers:{"Content-Type":"application/json; charset=utf-8",
     "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
   const ref=Math.random().toString(36).slice(2,10);
   return vpnBlockedResponse(request.method,ref);
  }
  if(isApi||!isMetadataPath(url.pathname)){
   if(gate.setCookie)return new Response(null,{headers:{
    "x-middleware-next":"1","Set-Cookie":gate.setCookie}});
   return undefined;
  }
  // Metadata page: fall through, attaching the clean-IP cookie below.
  request.__pupNetOkCookie=gate.setCookie||null;
 }else if(isApi){
  return undefined;
 }
 if(url.pathname==="/puppies"||url.pathname==="/puppies/"){
  url.pathname="/pupdex";
  return Response.redirect(url,308);
 }
 const isAccount=url.pathname==="/account"||url.pathname==="/account/";
 const inviteCode=inviteCodeFromPath(url.pathname);
 let preview=isAccount?invitePreview(url.search)
  :inviteCode?invitePathPreview(inviteCode)
  :getPuppySharePreview(url.search);
 if((isAccount||inviteCode)&&preview){
  const search=inviteCode?"?mode=register&invite="+encodeURIComponent(inviteCode):url.search;
  const username=await lookupInviteUsername(search,{url:process.env.SUPABASE_URL||puppyService.url,key:process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY});
  preview=inviteCode?invitePathPreview(inviteCode,username):invitePreview(url.search,username);
 }else if(preview){
  try{
   const catalog=await fetch(puppyService.url+"/rest/v1/rpc/pup_rarity_public",{
    method:"POST",headers:{apikey:puppyService.key,"Content-Type":"application/json"},body:"{}",cache:"no-store",
    signal:AbortSignal.timeout(2500)
   });
   const rows=catalog.ok?await catalog.json():[];
   if(!Array.isArray(rows)||!rows.some(p=>p.puppy_id===preview.id&&p.published))preview=null;
  }catch{preview=null;}
 }
 const documentUrl=new URL("/index.html",url);
 const headers=new Headers({accept:"text/html"});
 // Forward Vercel preview authentication only to the same deployment origin.
 const cookie=request.headers.get("cookie");
 if(cookie)headers.set("cookie",cookie);
 const response=await fetch(documentUrl,{headers,redirect:"follow"});
 if(!response.ok)return response;
 const html=await response.text();
 const pagePreview=preview?null:pagePreviewFor(url.pathname,url.search);
 const output=applyPuppySharePreview(html,preview||pagePreview);
 const resultHeaders=new Headers({
  "Content-Type":"text/html; charset=utf-8",
  "Cache-Control":"private, no-store",
  "X-Content-Type-Options":"nosniff",
  "Vary":"User-Agent"
 });
 if(request.__pupNetOkCookie)resultHeaders.set("Set-Cookie",request.__pupNetOkCookie);
 if(((isAccount||inviteCode)&&preview)||pagePreview?.noindex)resultHeaders.set("X-Robots-Tag","noindex, follow");
 for(const key of ["content-security-policy","referrer-policy","x-frame-options"]){
  const value=response.headers.get(key);
  if(value)resultHeaders.set(key,value);
 }
 return new Response(request.method==="HEAD"?null:output,{status:pagePreview?.status||200,headers:resultHeaders});
}
