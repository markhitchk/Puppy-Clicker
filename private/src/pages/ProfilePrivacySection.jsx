import React,{useEffect,useState} from "react";
import {client} from "../lib/supabase.js";
import {fetchMyProfile,saveMyProfile,profileErrorMessage} from "../lib/profileClient.js";

// "Public profile" privacy toggles for the Privacy Center. Every Paw ID
// account has a Puppy Clicker profile automatically; these switches
// decide what the public page and API expose. Renders nothing signed out.
const TOGGLES=[
 ["profile","Public profile","Anyone can view your Puppy Clicker profile page."],
 ["stats","Game statistics","Lifetime Treats, XP and level, prestige and puppies owned."],
 ["collection","Puppy collection","Featured puppy, favorite puppies and collection count."],
 ["achievements","Achievements","Achievements you have unlocked."],
 ["activity","Milestones","Derived milestones like PupDex completion. Never sign-in activity."],
 ["online","Online status","Show when you are playing Puppy Clicker right now."]
];
export default function ProfilePrivacySection(){
 const [profile,setProfile]=useState(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 useEffect(()=>{
  let live=true;
  (async()=>{
   try{
    const {data}=await client.auth.getSession();
    if(!data?.session)return;
    const mine=await fetchMyProfile();
    if(live)setProfile(mine);
   }catch{/* signed out or unavailable: section stays hidden */}
  })();
  return ()=>{live=false;};
 },[]);
 if(!profile)return null;
 const toggle=async key=>{
  if(busy)return;
  const next={...profile,privacy:{...profile.privacy,[key]:!profile.privacy[key]}};
  setProfile(next);setBusy(true);setMessage("");
  try{
   await saveMyProfile(next);
   setMessage("Profile privacy saved.");
  }catch(error){
   setProfile(profile);
   setMessage(profileErrorMessage(error?.code));
  }finally{setBusy(false);}
 };
 return <section className="portal-card privacy-card" aria-label="Public profile privacy">
  <h2><i className="fas fa-id-card" aria-hidden="true"/> Public profile</h2>
  <p>Your Puppy Clicker profile lives at{" "}
   <a href={"/u/"+encodeURIComponent(profile.username)}>/u/{profile.username}</a>.
   Customize it under <a href="/account/profile">Profile settings</a>.
   Turn a section off and it is removed from your public profile entirely.</p>
  <div className="profile-toggles">
   {TOGGLES.map(([key,label,detail])=><div className="profile-toggle" key={key}>
    <div><strong>{label}</strong><small>{detail}</small></div>
    <button type="button" aria-pressed={profile.privacy[key]===true}
     aria-label={label} disabled={busy} onClick={()=>void toggle(key)}>
     {profile.privacy[key]?"On":"Off"}</button>
   </div>)}
  </div>
  {message?<p role="status">{message}</p>:null}
 </section>;
}
