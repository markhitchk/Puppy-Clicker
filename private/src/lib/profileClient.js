import {client} from "./supabase.js";

// Shared client for /api/profile (Puppy Clicker). Public reads need no
// auth; owner reads/writes carry the Paw ID session token. Error codes
// are mapped to friendly text here so raw codes never reach players.
const MESSAGES={
 BIO_TOO_LONG:"Your bio is too long (280 characters max).",
 BIO_LINKS_NOT_ALLOWED:"Links are not allowed in your bio.",
 BIO_INVALID:"Your bio contains characters that are not allowed.",
 BANNER_INVALID:"Pick one of the banner styles.",
 THEME_INVALID:"Pick one of the theme colors.",
 FEATURED_PET_NOT_OWNED:"Your featured puppy must be one you own.",
 FEATURED_ACHIEVEMENTS_INVALID:"Pick up to 3 achievements you have unlocked.",
 PRIVACY_INVALID:"Privacy choices could not be saved. Try again.",
 PROFILE_UNAVAILABLE:"This profile is unavailable.",
 SIGN_IN_REQUIRED:"Sign in again to continue."
};
export const profileErrorMessage=code=>
 MESSAGES[code]||"Something went wrong. Please try again.";

async function token(){
 const {data}=await client.auth.getSession();
 const value=data?.session?.access_token;
 if(!value)throw Object.assign(Error("SIGN_IN_REQUIRED"),{code:"SIGN_IN_REQUIRED"});
 return value;
}
export async function fetchPublicProfile(username){
 const res=await fetch("/api/profile?username="+encodeURIComponent(username),
  {credentials:"same-origin"});
 const body=await res.json().catch(()=>null);
 if(res.status===404||body?.error==="PROFILE_UNAVAILABLE")return null;
 if(!res.ok||body?.ok!==true)
  throw Object.assign(Error(body?.error||"PROFILE_UNAVAILABLE"),
   {code:body?.error||"PROFILE_UNAVAILABLE"});
 return body.profile;
}
export async function fetchMyProfile(){
 const res=await fetch("/api/profile?mine=1",{
  headers:{Authorization:"Bearer "+await token()},
  credentials:"same-origin",cache:"no-store"});
 const body=await res.json().catch(()=>null);
 if(!res.ok||body?.ok!==true)
  throw Object.assign(Error(body?.error||"PROFILE_UNAVAILABLE"),
   {code:body?.error||"PROFILE_UNAVAILABLE"});
 return body.profile;
}
export async function saveMyProfile(profile){
 const res=await fetch("/api/profile",{
  method:"POST",cache:"no-store",credentials:"same-origin",
  headers:{"Content-Type":"application/json",
   Authorization:"Bearer "+await token()},
  body:JSON.stringify({action:"update",
   bio:profile.bio,banner:profile.banner,theme:profile.theme,
   featuredPetId:profile.featuredPetId||null,
   featuredAchievements:profile.featuredAchievements||[],
   privacy:profile.privacy})});
 const body=await res.json().catch(()=>null);
 if(!res.ok||body?.ok!==true)
  throw Object.assign(Error(body?.error||"PROFILE_UNAVAILABLE"),
   {code:body?.error||"PROFILE_UNAVAILABLE"});
 return body;
}
export const compactNumber=value=>{
 if(typeof value!=="number"||!Number.isFinite(value))return "—";
 return new Intl.NumberFormat("en-US",
  {notation:"compact",maximumFractionDigits:2}).format(value);
};
export const fullNumber=value=>
 typeof value==="number"&&Number.isFinite(value)
  ?new Intl.NumberFormat("en-US").format(value):"—";
export const memberSince=createdAt=>{
 const date=createdAt?new Date(createdAt):null;
 if(!date||Number.isNaN(date.getTime()))return null;
 return "Member since "+date.toLocaleDateString("en-US",
  {month:"short",year:"numeric",timeZone:"UTC"});
};
