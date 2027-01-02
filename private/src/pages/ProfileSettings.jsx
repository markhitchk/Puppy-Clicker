import React,{useEffect,useState} from "react";
import {profilePet} from "../lib/profilePets.js";
import ProfileAvatarEditor from "../account/ProfileAvatarEditor.jsx";
import {useMyProfile,profileErrorText} from "../lib/profileClient.js";

// Customize your Puppy Clicker public profile (/account/profile). Every Paw
// ID already has a profile; saving here just stores customization (the
// row is created lazily on first edit). Privacy toggles live in the
// Privacy Center (/account/privacy).
const puppyName=id=>profilePet(id).name;
const BANNERS=[["classic","Classic"],["dex","PupDex"],["stars","Stars"],["treats","Treats"]];
const THEMES=[["cyan","Cyan","#00E5FF"],["pink","Pink","#FF5C9D"],
 ["gold","Gold","#FFD166"],["purple","Purple","#7B5CFF"]];

export default function ProfileSettings(){
 const {profile,setProfile,loading,error,load,save}=useMyProfile();
 const [bio,setBio]=useState("");
 const [banner,setBanner]=useState("classic");
 const [theme,setTheme]=useState("cyan");
 const [featuredPetId,setFeaturedPetId]=useState("");
 const [featuredAchievements,setFeaturedAchievements]=useState([]);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [saveError,setSaveError]=useState("");
 useEffect(()=>{
  if(!profile)return;
  setBio(profile.bio||"");setBanner(profile.banner||"classic");
  setTheme(profile.theme||"cyan");
  setFeaturedPetId((profile.ownedPetIds||[]).includes(profile.featuredPetId)
   ?profile.featuredPetId:"");
  const unlockedIds=new Set((profile.unlockedAchievements||[]).map(a=>a.id));
  setFeaturedAchievements((profile.featuredAchievements||[])
   .filter(id=>unlockedIds.has(id)));
 },[profile]);

 if(loading)return <div className="profile-page">
  <section className="profile-card" role="status"><p>Loading your profile…</p></section>
 </div>;
 if(error||!profile)return <div className="profile-page">
  <section className="profile-card">
   <p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PAW ID · PROFILE</p>
   <h1>Customize profile</h1>
   <p role="alert">{error||profileErrorText()}</p>
   <button type="button" className="cta cta-primary" onClick={()=>void load()}>Retry</button>
  </section>
 </div>;

 const toggleAchievement=id=>{
  setMessage("");setSaveError("");
  setFeaturedAchievements(current=>current.includes(id)
   ?current.filter(x=>x!==id)
   :current.length>=3?current:[...current,id]);
 };
 const submit=async event=>{
  event.preventDefault();
  if(busy)return;
  setBusy(true);setMessage("");setSaveError("");
  try{
   await save({bio,banner,theme,
    featuredPetId:featuredPetId||null,featuredAchievements,
    privacy:profile.privacy});
   setMessage("Your Puppy Clicker profile has been saved.");
  }catch(e){setSaveError(e?.message||profileErrorText());}
  finally{setBusy(false);}
 };

 return <div className="profile-page" data-profile-theme={theme}>
  <section className="profile-card">
   <p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PAW ID · PROFILE</p>
   <h1>Customize profile</h1>
   <p>Your public Puppy Clicker profile is live at{" "}
    <a href={"/u/"+encodeURIComponent(profile.username)}>
     puppy-clicker.vercel.app/u/{profile.username}</a>.
    Everyone with a Paw ID has one — these choices just make it yours.
    Choose what shows in the{" "}
    <a href="/account/privacy">Privacy Center</a>.</p>
   <ProfileAvatarEditor
    account={{username:profile.username,displayName:profile.displayName,
     avatarUrl:profile.avatarUrl}}
    onChanged={avatarUrl=>setProfile(old=>old?{...old,avatarUrl}:old)}/>
   <form className="profile-settings-form" onSubmit={submit}>
    <label htmlFor="profile-bio">Bio</label>
    <textarea id="profile-bio" rows={3} maxLength={280} value={bio}
     onChange={event=>{setBio(event.target.value);setMessage("");}}
     placeholder="Tell other players about you and your puppies…"/>
    <small className="profile-counter">{bio.length}/280 · plain text, no links</small>

    <fieldset className="profile-picker">
     <legend>Banner</legend>
     <div className="profile-swatch-row">
      {BANNERS.map(([id,label])=><button key={id} type="button"
       className={"profile-banner-swatch profile-banner-"+id}
       aria-pressed={banner===id} onClick={()=>setBanner(id)}>{label}</button>)}
     </div>
    </fieldset>

    <fieldset className="profile-picker">
     <legend>Theme accent</legend>
     <div className="profile-swatch-row">
      {THEMES.map(([id,label,color])=><button key={id} type="button"
       className="profile-theme-swatch" aria-pressed={theme===id}
       onClick={()=>setTheme(id)}>
       <span className="profile-theme-dot" style={{background:color}} aria-hidden="true"/>
       {label}</button>)}
     </div>
    </fieldset>

    <label htmlFor="profile-featured-puppy">Featured puppy</label>
    <select id="profile-featured-puppy" value={featuredPetId}
     onChange={event=>setFeaturedPetId(event.target.value)}>
     <option value="">Automatic (your active puppy)</option>
     {(profile.ownedPetIds||[]).map(id=>
      <option key={id} value={id}>{puppyName(id)}</option>)}
    </select>
    {!(profile.ownedPetIds||[]).length
     ?<small>Play Puppy Clicker to collect puppies you can feature.</small>:null}

    <fieldset className="profile-picker">
     <legend>Featured achievements (up to 3)</legend>
     {(profile.unlockedAchievements||[]).length
      ?<div className="profile-achievement-picker">
        {profile.unlockedAchievements.map(achievement=>{
         const selected=featuredAchievements.includes(achievement.id);
         return <button key={achievement.id} type="button" aria-pressed={selected}
          disabled={!selected&&featuredAchievements.length>=3}
          onClick={()=>toggleAchievement(achievement.id)}>
          <span aria-hidden="true">{achievement.emoji}</span> {achievement.title}
         </button>;
        })}
       </div>
      :<p className="profile-empty">No achievements unlocked yet — play to earn some.</p>}
    </fieldset>

    {message?<p role="status" className="profile-success">{message}</p>:null}
    {saveError?<p role="alert" className="profile-alert">{saveError}</p>:null}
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
