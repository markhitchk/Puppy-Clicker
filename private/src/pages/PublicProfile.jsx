import React,{useEffect,useMemo,useState} from "react";
import PuppyCollectionCard from "../components/PuppyCollectionCard.jsx";
import {profilePet} from "../lib/profilePets.js";
import WebEmptyState from "../components/WebEmptyState.jsx";
import {fetchPublicProfile} from "../lib/profileClient.js";
import {puppyDetailsHref} from "../lib/puppyLinks.js";
import {copyText} from "../qol/qol.js";

// Public Paw ID profile for Puppy Clicker (/u/:username). Every Paw ID has
// one automatically; sections render only when the API includes them
// (the owner's privacy toggles decide), so a hidden section leaves no
// trace here. Puppy names/art/wording only.
const compact=value=>typeof value==="number"
 ?new Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:2}).format(value)
 :"—";
const full=value=>typeof value==="number"
 ?new Intl.NumberFormat("en-US").format(value):"—";
const memberSince=value=>{
 const date=value?new Date(value):null;
 if(!date||Number.isNaN(date.getTime()))return null;
 return "Member since "+date.toLocaleDateString("en-US",
  {month:"short",year:"numeric",timeZone:"UTC"});
};

function ProfilePuppyCard({refPuppy,favorite=false}){
 const pet=profilePet(refPuppy.id,refPuppy.rarity);
 const name=refPuppy.name||pet.name;
 return <PuppyCollectionCard puppy={{id:refPuppy.id}} name={name}
  image={pet.image} group={pet.group}
  rarity={refPuppy.rarity} favorite={favorite}
  href={puppyDetailsHref({id:refPuppy.id})}
  label={"View "+name+" puppy details"}/>;
}

export default function PublicProfile(){
 const username=useMemo(()=>{
  const match=window.location.pathname.match(/^\/u\/([^/]+)\/?$/);
  try{return match?decodeURIComponent(match[1]):"";}
  catch{return match?match[1]:"";}
 },[]);
 const [profile,setProfile]=useState(null);
 const [state,setState]=useState("loading");
 const [copied,setCopied]=useState(false);
 useEffect(()=>{
  let active=true;
  setState("loading");setProfile(null);
  fetchPublicProfile(username).then(loaded=>{
   if(!active)return;
   setProfile(loaded);setState("ready");
   document.title="@"+loaded.username+" | Puppy Clicker";
  }).catch(error=>{
   if(!active)return;
   setState(error?.status===404?"unavailable":"error");
  });
  return()=>{active=false;};
 },[username]);

 const share=async()=>{
  const url=window.location.origin+"/u/"+encodeURIComponent(profile.username);
  const payload={title:"@"+profile.username+" | Puppy Clicker",
   text:"See @"+profile.username+"'s Puppy Clicker profile!",url};
  try{
   if(navigator.share){await navigator.share(payload);return;}
   throw Error("share unavailable");
  }catch(error){
   if(error?.name==="AbortError")return;
   if(await copyText(url).catch(()=>false)){
    setCopied(true);
    setTimeout(()=>setCopied(false),2000);
   }
  }
 };

 if(state==="loading")return <div className="profile-page">
  <section className="profile-card profile-skeleton" role="status"
   aria-label="Loading profile">
   <p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · PLAYER PROFILE</p>
   <div className="profile-skeleton-banner"/>
   <div className="profile-skeleton-line is-wide"/>
   <div className="profile-skeleton-line"/>
   <p>Loading profile…</p>
  </section>
 </div>;
 if(state!=="ready"||!profile)return <div className="profile-page">
  <section className="profile-card">
   <p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · PLAYER PROFILE</p>
   <WebEmptyState icon="fa-dog"
    title={state==="unavailable"?"This profile is unavailable":"Profile could not be loaded"}
    message={state==="unavailable"
     ?"This Paw ID profile does not exist, is private, or is not available on Puppy Clicker."
     :"Please try again in a moment."}
    actionHref="/pupdex" actionLabel="Meet the puppies"/>
  </section>
 </div>;

 const stats=profile.stats;
 const collection=profile.collection;
 const achievements=profile.achievements;
 const featuredAchievements=achievements
  ?(achievements.featured||[])
   .map(id=>achievements.unlocked.find(a=>a.id===id)).filter(Boolean):[];
 const restAchievements=achievements
  ?achievements.unlocked.filter(a=>!featuredAchievements.includes(a)):[];
 const bannerPuppy=collection?.featured||collection?.favorites?.[0]||null;
 const bannerArt=bannerPuppy?profilePet(bannerPuppy.id,bannerPuppy.rarity).image:null;
 const since=memberSince(profile.createdAt);
 return <div className="profile-page" data-profile-theme={profile.theme||"cyan"}>
  <section className="profile-card profile-hero">
   <div className={"profile-banner profile-banner-"+(profile.banner||"classic")}
    aria-hidden="true">
    {bannerArt?<img src={bannerArt} alt=""/>:null}
   </div>
   <p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · PLAYER PROFILE</p>
   <div className="profile-identity">
    <span className="profile-avatar-ring">
     {profile.avatarUrl
      ?<img src={profile.avatarUrl} alt="" referrerPolicy="no-referrer"/>
      :<span className="profile-avatar-initial" aria-hidden="true">
        {Array.from(profile.displayName||profile.username)[0]?.toUpperCase()
         ||<i className="fas fa-paw" aria-hidden="true"/>}
       </span>}
     {profile.online===true
      ?<span className="profile-online-dot" role="img" aria-label="Online now"/>:null}
    </span>
    <div className="profile-identity-text">
     <h1>{profile.displayName}</h1>
     <p className="profile-handle">@{profile.username} · Paw ID
      {profile.online===true?<span className="profile-online-text"> · Online now</span>:null}
     </p>
     {since?<p className="profile-since">{since}</p>:null}
    </div>
   </div>
   {profile.bio?<p className="profile-bio">{profile.bio}</p>
    :<p className="profile-bio profile-bio-empty">This player has not written a bio yet.</p>}
   <div className="profile-actions">
    <button type="button" className="cta cta-primary" onClick={()=>void share()}>
     <i className={"fas "+(copied?"fa-check":"fa-share-nodes")} aria-hidden="true"/>
     {copied?"Link copied":"Share profile"}</button>
    <a className="cta cta-secondary" href="/play">
     <i className="fas fa-paw" aria-hidden="true"/> Play Puppy Clicker</a>
   </div>
  </section>

  {stats?<section className="profile-card" aria-labelledby="profile-stats-title">
   <h2 id="profile-stats-title">Puppy Clicker stats</h2>
   <div className="profile-stat-grid">
    <div className="profile-stat"><span>Lifetime Treats</span>
     <strong title={full(stats.lifetimeTreats)}>{compact(stats.lifetimeTreats)}</strong></div>
    <div className="profile-stat"><span>Player XP</span>
     <strong title={full(stats.playerXp)}>{compact(stats.playerXp)}</strong>
     <small>Level {stats.level}</small></div>
    <div className="profile-stat"><span>Prestige</span>
     <strong title={full(stats.prestige)}>{compact(stats.prestige)}</strong></div>
    <div className="profile-stat"><span>Puppies owned</span>
     <strong>{stats.petsOwned}/{stats.petsTotal}</strong></div>
    <div className="profile-stat"><span>Total taps</span>
     <strong title={full(stats.totalTaps)}>{compact(stats.totalTaps)}</strong></div>
   </div>
  </section>:null}

  {collection?<section className="profile-card" aria-labelledby="profile-collection-title">
   <h2 id="profile-collection-title">Puppy collection</h2>
   <p className="profile-section-note">{collection.owned} of {collection.total} puppies collected</p>
   {collection.featured?<>
    <h3>Featured puppy</h3>
    <div className="profile-featured">
     <ProfilePuppyCard refPuppy={collection.featured}
      favorite={collection.favorites.some(f=>f.id===collection.featured.id)}/>
    </div>
   </>:null}
   <h3>Favorite puppies</h3>
   {collection.favorites.length
    ?<div className="profile-favorite-grid">
      {collection.favorites.map(refPuppy=>
       <ProfilePuppyCard key={refPuppy.id} refPuppy={refPuppy} favorite/>)}
     </div>
    :<p className="profile-empty">No favorite puppies yet.</p>}
  </section>:null}

  {achievements?<section className="profile-card" aria-labelledby="profile-achievements-title">
   <h2 id="profile-achievements-title">Achievements</h2>
   <p className="profile-section-note">
    {achievements.unlocked.length} of {achievements.total} unlocked</p>
   {achievements.unlocked.length?<ul className="profile-achievement-list">
    {[...featuredAchievements,...restAchievements].map(achievement=>
     <li key={achievement.id}
      className={featuredAchievements.includes(achievement)?"is-featured":""}>
      <span className="profile-achievement-emoji" aria-hidden="true">{achievement.emoji}</span>
      <span><strong>{achievement.title}</strong>
       {featuredAchievements.includes(achievement)
        ?<small className="profile-featured-tag">Featured</small>:null}
       <small>{achievement.description}</small></span>
     </li>)}
   </ul>:<p className="profile-empty">No achievements unlocked yet.</p>}
  </section>:null}

  {profile.activity?.length?<section className="profile-card"
   aria-labelledby="profile-activity-title">
   <h2 id="profile-activity-title">Milestones</h2>
   <ul className="profile-milestone-list">
    {profile.activity.map(milestone=><li key={milestone.id}>
     <strong>{milestone.title}</strong><span>{milestone.detail}</span>
    </li>)}
   </ul>
  </section>:null}
 </div>;
}
