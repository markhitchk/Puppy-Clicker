import {useCallback,useEffect,useRef,useState} from "react";
import {client} from "./supabase.js";

// Paw ID public-profile API client (Puppy Clicker). Every Paw ID account has
// a profile on this site automatically — the API serves virtual defaults
// when no customization row exists yet — so these helpers never need an
// opt-in step. Error codes are mapped to friendly text here; raw codes
// are never shown to players.
export const PROFILE_PRIVACY_TOGGLES=[
 ["profile","Public profile","Anyone can view your Puppy Clicker profile page. Turning this off hides the whole profile."],
 ["stats","Game stats","Show your Treats, XP, level, prestige and taps."],
 ["collection","Puppy collection","Show your featured puppy, favorites and how many puppies you own."],
 ["achievements","Achievements","Show the achievements you have unlocked."],
 ["activity","Activity milestones","Show derived milestones like PupDex completion and prestige. No timestamps are ever shown."],
 ["online","Online status","Show a dot when you are currently on Puppy Clicker. Off by default."]
];

const PROFILE_ERROR_TEXT={
 BIO_LINKS_NOT_ALLOWED:"Links and email addresses are not allowed in your bio.",
 BIO_INVALID:"Your bio must be plain text, 280 characters or fewer.",
 BIO_TOO_LONG:"Your bio must be plain text, 280 characters or fewer.",
 BANNER_INVALID:"That banner choice is not available.",
 THEME_INVALID:"That theme choice is not available.",
 FEATURED_PET_NOT_OWNED:"You can only feature a puppy you own.",
 FEATURED_ACHIEVEMENTS_INVALID:"Pick up to three achievements you have unlocked to feature.",
 PRIVACY_INVALID:"Those privacy choices are not valid. Refresh and try again.",
 PROFILE_UNAVAILABLE:"This profile is unavailable.",
 SIGN_IN_REQUIRED:"Sign in again to continue."
};
export const profileErrorText=code=>
 PROFILE_ERROR_TEXT[code]||"Your profile could not be loaded. Please try again.";

async function profileRequest(path,options={}){
 const response=await fetch(path,{credentials:"same-origin",...options});
 const body=await response.json().catch(()=>null);
 if(!response.ok||body?.ok!==true){
  const error=new Error(profileErrorText(body?.error));
  error.code=body?.error||"PROFILE_UNAVAILABLE";
  error.status=response.status;
  throw error;
 }
 return body;
}

export async function fetchPublicProfile(username){
 const body=await profileRequest(
  "/api/profile?username="+encodeURIComponent(username));
 return body.profile;
}

async function authHeaders(){
 if(!client)throw Object.assign(new Error(profileErrorText("SIGN_IN_REQUIRED")),
  {code:"SIGN_IN_REQUIRED"});
 const {data,error}=await client.auth.getSession();
 const token=data?.session?.access_token;
 if(error||!token)throw Object.assign(
  new Error(profileErrorText("SIGN_IN_REQUIRED")),{code:"SIGN_IN_REQUIRED"});
 return {Authorization:"Bearer "+token};
}

export async function fetchMyProfile(){
 const body=await profileRequest("/api/profile?mine=1",{
  cache:"no-store",headers:await authHeaders()});
 return body.profile;
}

export async function updateMyProfile(changes){
 await profileRequest("/api/profile",{
  method:"POST",cache:"no-store",
  headers:{"Content-Type":"application/json",...await authHeaders()},
  body:JSON.stringify({action:"update",...changes})});
 return fetchMyProfile();
}

// Shared owner-profile hook for /account/profile and the Privacy Center
// toggles, so both surfaces load and save through the same API shape.
export function useMyProfile(){
 const [profile,setProfile]=useState(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const mounted=useRef(true);
 const profileRef=useRef(null);
 useEffect(()=>{profileRef.current=profile;},[profile]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const load=useCallback(async()=>{
  setLoading(true);setError("");
  try{
   const mine=await fetchMyProfile();
   if(mounted.current)setProfile(mine);
  }catch(e){
   if(mounted.current)setError(e?.message||profileErrorText());
  }finally{
   if(mounted.current)setLoading(false);
  }
 },[]);
 useEffect(()=>{void load();},[load]);
 const save=useCallback(async changes=>{
  const current=profileRef.current||{};
  const updated=await updateMyProfile({
   bio:current.bio||"",banner:current.banner||"classic",
   theme:current.theme||"cyan",
   featuredPetId:current.featuredPetId||null,
   featuredAchievements:current.featuredAchievements||[],
   privacy:current.privacy,...changes});
  if(mounted.current)setProfile(updated);
  return updated;
 },[]);
 return {profile,setProfile,loading,error,load,save};
}
