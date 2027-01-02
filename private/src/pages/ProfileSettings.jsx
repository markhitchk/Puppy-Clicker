import React,{useEffect,useState} from "react";
import WebAccountGate from "../game/web/AccountGate.jsx";
import ProfileAvatarEditor from "../account/ProfileAvatarEditor.jsx";
import {fetchMyProfile,saveMyProfile,profileErrorMessage} from "../lib/profileClient.js";
import {profilePet} from "../lib/profilePets.js";

// /account/profile — customize this site's public profile. Privacy
// toggles live in the Privacy Center (/account/privacy).
const BANNERS=[["classic","Classic"],["dex","PupDex"],["stars","Stars"],["treats","Treats"]];
const THEMES=[["cyan","Cyan"],["pink","Pink"],["gold","Gold"],["purple","Purple"]];
function SettingsBody(){
 const [profile,setProfile]=useState(null);
 const [status,setStatus]=useState("loading");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 useEffect(()=>{
  let live=true;
  fetchMyProfile()
   .then(p=>{if(live){setProfile(p);setStatus("ready");}})
   .catch(()=>{if(live)setStatus("error");});
  return ()=>{live=false;};
 },[]);
 if(status==="loading")return <div className="profile-page">
  <p role="status" className="profile-empty">Loading your profile…</p></div>;
 if(status!=="ready"||!profile)return <div className="profile-page">
  <section className="profile-feedback">
   <h1>Profile settings unavailable</h1>
   <p>We could not load your profile settings. Please try again.</p>
  </section></div>;
 const set=(key,value)=>{setProfile(p=>({...p,[key]:value}));setMessage("");};
 const toggleAchievement=id=>{
  const current=profile.featuredAchievements||[];
  const next=current.includes(id)?current.filter(x=>x!==id)
   :current.length>=3?current:[...current,id];
  set("featuredAchievements",next);
 };
 const save=async event=>{
  event.preventDefault();
  if(busy)return;
  setBusy(true);setMessage("");
  try{
   await saveMyProfile(profile);
   setMessage("Your Puppy Clicker profile has been saved.");
  }catch(error){setMessage(profileErrorMessage(error?.code));}
  finally{setBusy(false);}
 };
 return <div className="profile-page" data-theme={profile.theme}>
  <p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · PLAYER PROFILE</p>
  <section className="profile-card profile-section">
   <h1>Customize your profile</h1>
   <p className="profile-empty">Every Paw ID account has a public Puppy Clicker
    profile at <a href={"/u/"+encodeURIComponent(profile.username)}>
    /u/{profile.username}</a>. These choices apply to Puppy Clicker only.
    Choose what is public in the <a href="/account/privacy">Privacy Center</a>.</p>
   <ProfileAvatarEditor account={{avatarUrl:profile.avatarUrl,username:profile.username,
     displayName:profile.displayName}}
    onChanged={url=>set("avatarUrl",url)}/>
   <form className="profile-form" onSubmit={save}>
    <div>
     <label htmlFor="profile-bio">Bio</label>
     <textarea id="profile-bio" rows={3} maxLength={280} value={profile.bio}
      onChange={e=>set("bio",e.target.value)}
      placeholder="Tell other players about you and your pack…"/>
     <small>{profile.bio.length}/280 · plain text, no links</small>
    </div>
    <div>
     <label>Banner</label>
     <div className="profile-swatches">
      {BANNERS.map(([id,label])=><button key={id} type="button"
        className="profile-swatch" aria-pressed={profile.banner===id}
        onClick={()=>set("banner",id)}>{label}</button>)}
     </div>
    </div>
    <div>
     <label>Theme accent</label>
     <div className="profile-swatches">
      {THEMES.map(([id,label])=><button key={id} type="button"
        className="profile-swatch" aria-pressed={profile.theme===id}
        onClick={()=>set("theme",id)}>{label}</button>)}
     </div>
    </div>
    <div>
     <label htmlFor="profile-featured-pet">Featured puppy</label>
     <select id="profile-featured-pet" value={profile.featuredPetId||""}
      onChange={e=>set("featuredPetId",e.target.value||null)}>
      <option value="">My active puppy (automatic)</option>
      {profile.ownedPetIds.map(id=><option key={id} value={id}>
       {profilePet(id).name}</option>)}
     </select>
     <small>Only puppies you own can be featured.</small>
    </div>
    <div>
     <label>Featured achievements (up to 3)</label>
     {profile.unlockedAchievements.length?<div className="profile-ach-picker">
      {profile.unlockedAchievements.map(a=><button key={a.id} type="button"
        aria-pressed={(profile.featuredAchievements||[]).includes(a.id)}
        onClick={()=>toggleAchievement(a.id)}>
        {a.emoji} {a.title}</button>)}
     </div>:<p className="profile-empty">Unlock achievements in game to feature them here.</p>}
    </div>
    {message?<p role="status" className="portal-message">{message}</p>:null}
    <div className="profile-actions">
     <button type="submit" className="cta cta-primary" disabled={busy}>
      {busy?"Saving…":"Save profile"}</button>
     <a className="cta cta-secondary"
      href={"/u/"+encodeURIComponent(profile.username)}>View public profile</a>
     <a className="cta cta-secondary" href="/account/privacy">Privacy choices</a>
    </div>
   </form>
  </section>
 </div>;
}
export default function ProfileSettings(){
 return <WebAccountGate><SettingsBody/></WebAccountGate>;
}
