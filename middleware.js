// Vercel middleware renders puppy-specific metadata into the initial HTML.
// Social preview scrapers (Discord, Google Messages/RCS, etc.) do not execute JS.
// Return the normal Vite document with its scripts intact for human visitors.
import {applyPuppySharePreview,getPuppySharePreview} from "./private/src/lib/puppySharePreview.js";

import {invitePreview,lookupInviteUsername} from "./private/src/lib/friendInvitePreview.js";
import {pagePreviewFor} from "./private/src/lib/pageMetadata.js";
import {puppyService} from "./private/src/lib/supabaseConfig.js";
import {isRestrictedPath,restrictedResponse,RESTRICTED_MATCHER} from "./private/src/lib/restrictedArea.js";

export const config={matcher:[...RESTRICTED_MATCHER,"/pupdex","/puppies","/account","/register","/play","/26xmas","/pupeye","/pupeye/status","/chat","/leaderboard","/account/inventory","/account/privacy","/privacy","/legal/privacy","/legal/terms","/policies","/support","/donate","/redeem","/rewards","/demo","/help","/patch-notes","/recovery","/settings","/browser/settings","/creator/submissions","/press","/presskit","/account/admin","/account/admin/creator","/account/admin/rarity","/account/admin/privacy","/account/admin/chat","/account/admin/users","/account/admin/audit","/account/admin/bans","/account/admin/gifts","/account/admin/activity","/account/admin/pupeye-web","/account/admin/events","/account/admin/alt-review","/account/bansys/user"]};

export default async function middleware(request){
 const url=new URL(request.url);
 // Restricted trees/files (private/, config, env, code catalogs, ...) get a
 // real 403 error page, never the SPA shell or the file itself.
 if(isRestrictedPath(url.pathname))return restrictedResponse(request.method);
 if(url.pathname==="/puppies"||url.pathname==="/puppies/"){
  url.pathname="/pupdex";
  return Response.redirect(url,308);
 }
 const isAccount=url.pathname==="/account"||url.pathname==="/account/";
 let preview=isAccount?invitePreview(url.search):getPuppySharePreview(url.search);
 if(isAccount&&preview){
  const username=await lookupInviteUsername(url.search,{url:process.env.SUPABASE_URL||puppyService.url,key:process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY});
  preview=invitePreview(url.search,username);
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
 const pagePreview=preview?null:pagePreviewFor(url.pathname);
 const output=applyPuppySharePreview(html,preview||pagePreview);
 const resultHeaders=new Headers({
  "Content-Type":"text/html; charset=utf-8",
  "Cache-Control":"private, no-store",
  "X-Content-Type-Options":"nosniff"
 });
 if((isAccount&&preview)||pagePreview?.noindex)resultHeaders.set("X-Robots-Tag","noindex, follow");
 for(const key of ["content-security-policy","referrer-policy","x-frame-options"]){
  const value=response.headers.get(key);
  if(value)resultHeaders.set(key,value);
 }
 return new Response(request.method==="HEAD"?null:output,{status:200,headers:resultHeaders});
}
