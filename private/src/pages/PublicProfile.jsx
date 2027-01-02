import React,{useEffect,useState} from "react";
import {fetchPublicProfile,compactNumber,fullNumber,memberSince} from "../lib/profileClient.js";
import {profilePet} from "../lib/profilePets.js";

// Public Paw ID player profile for Puppy Clicker (/u/:username). Every
// Paw ID account has one automatically; the API returns virtual defaults
// when the player has never customized, and omits private sections.
function PetCard({id,rarity}){
 const pet=profilePet(id,rarity);
 return <article className="profile-pet-card">
  <span className="profile-heart" aria-hidden="true"><i className="fas fa-heart"/></span>
  <span className="profile-pet-group">{pet.group}</span>
  <div className="profile-pet-art">
   {pet.image?<img src={pet.image} alt={pet.name} loading="lazy"/>
    :<i className="fas fa-paw" aria-hidden="true"/>}
  </div>
  <h3>{pet.name}</h3>
  {pet.rarityLabel?<span className="profile-rarity" data-rarity={pet.rarity}>
   <i aria-hidden="true"/>{pet.rarityLabel}</span>:null}
 </article>;
}
function Stat({label,value,detail}){
 return <div className="profile-stat">
  <small>{label}</small>
  <strong title={fullNumber(value)} aria-label={`${label}: ${fullNumber(value)}`}>
   {compactNumber(value)}</strong>
  {detail?<span>{detail}</span>:null}
 </div>;
}
export default function PublicProfile(){
 const username=decodeURIComponent(
  window.location.pathname.replace(/^\/u\//,"").replace(/\/$/,""));
 const [state,setState]=useState({status:"loading",profile:null});
 const [copied,setCopied]=useState(false);
 useEffect(()=>{
  let live=true;
  fetchPublicProfile(username)
   .then(profile=>{if(live)setState(profile
     ?{status:"ready",profile}:{status:"unavailable",profile:null});})
   .catch(()=>{if(live)setState({status:"error",profile:null});});
  return ()=>{live=false;};
 },[username]);
 const share=async()=>{
  const url=window.location.origin+"/u/"+encodeURIComponent(username);
  try{
   if(navigator.share){
    await navigator.share({title:`@${username} on Puppy Clicker`,url});
    return;
   }
   throw Error("no native share");
  }catch{
   try{await navigator.clipboard.writeText(url);setCopied(true);}
   catch{/* clipboard unavailable; the address bar still has the link */}
  }
 };
 if(state.status==="loading")return <div className="profile-page">
  <p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · PLAYER PROFILE</p>
  <div className="profile-skeleton" role="status" aria-label="Loading profile">
   <div style={{height:220}}/><div style={{height:120}}/><div style={{height:180}}/>
  </div></div>;
 if(state.status!=="ready")return <div className="profile-page">
  <p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · PLAYER PROFILE</p>
  <section className="profile-feedback">
   <h1>{state.status==="error"?"Profile could not load":"Profile unavailable"}</h1>
   <p>{state.status==="error"
    ?"Something went wrong loading this profile. Please try again."
    :"This player profile is private, unavailable, or does not exist."}</p>
   <p><a className="cta cta-primary" href="/play">Play Puppy Clicker</a></p>
  </section></div>;
 const p=state.profile;
 const since=memberSince(p.createdAt);
 const featured=p.collection?.featured
  ?profilePet(p.collection.featured.id,p.collection.featured.rarity):null;
 const featuredName=p.collection?.featured?.name||featured?.name;
 const achievements=p.achievements
  ?[...p.achievements.unlocked].sort((a,b)=>
    (p.achievements.featured.includes(b.id)?1:0)-
    (p.achievements.featured.includes(a.id)?1:0)):null;
 return <div className="profile-page" data-theme={p.theme||"cyan"}>
  <p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · PLAYER PROFILE</p>
  <section className="profile-card">
   <div className="profile-banner" data-banner={p.banner||"classic"} aria-hidden="true"/>
   <div className="profile-head">
    <div className="profile-avatar-ring">
     {p.avatarUrl?<img src={p.avatarUrl} alt="" referrerPolicy="no-referrer"/>
      :<span aria-hidden="true">{(p.displayName||p.username||"?")[0].toUpperCase()}</span>}
    </div>
    <div className="profile-name-row">
     <div>
      <h1>{p.displayName}</h1>
      <p className="profile-handle">@{p.username} · Paw ID
       {since?<> · {since}</>:null}
       {p.online===true?<span className="profile-online"> · ● Online now</span>:null}
      </p>
     </div>
     <div className="profile-actions">
      <button type="button" className="cta cta-secondary" onClick={()=>void share()}>
       <i className="fas fa-share-nodes" aria-hidden="true"/> {copied?"Link copied":"Share profile"}
      </button>
      <a className="cta cta-primary" href="/play">
       <i className="fas fa-paw" aria-hidden="true"/> Play</a>
     </div>
    </div>
    {p.bio?<p className="profile-bio">{p.bio}</p>:null}
   </div>
  </section>
  {p.stats?<section className="profile-card profile-section" aria-label="Player stats">
   <h2>Player stats</h2>
   <div className="profile-stats">
    <Stat label="Lifetime Treats" value={p.stats.lifetimeTreats}/>
    <Stat label="Player XP" value={p.stats.playerXp} detail={`Level ${p.stats.level}`}/>
    <Stat label="Prestige" value={p.stats.prestige}/>
    <Stat label="Puppies owned" value={p.stats.petsOwned}
     detail={`of ${p.stats.petsTotal} in the PupDex`}/>
   </div>
  </section>:null}
  {p.collection?<section className="profile-card profile-section" aria-label="Puppy collection">
   <h2>Puppy collection · {p.collection.owned}/{p.collection.total}</h2>
   {featured?<div className="profile-featured">
    <div className="profile-featured-art">
     {featured.image?<img src={featured.image} alt={featuredName}/>
      :<i className="fas fa-paw" aria-hidden="true"/>}
    </div>
    <div>
     <p className="eyebrow">FEATURED PUPPY</p>
     <h3>{featuredName}</h3>
     <p className="profile-empty">{featured.group}
      {featured.rarityLabel?<> · {featured.rarityLabel}</>:null}</p>
    </div>
   </div>:<p className="profile-empty">No puppies collected yet — every pack starts somewhere.</p>}
   {p.collection.favorites?.length?<>
    <h3>Favorite puppies</h3>
    <div className="profile-favorites">
     {p.collection.favorites.map(f=><PetCard key={f.id} id={f.id} rarity={f.rarity}/>)}
    </div></>:null}
  </section>:null}
  {achievements?<section className="profile-card profile-section" aria-label="Achievements">
   <h2>Achievements · {achievements.length}/{p.achievements.total}</h2>
   {achievements.length?<div className="profile-achievements">
    {achievements.map(a=><article key={a.id}
      className={"profile-achievement"+(p.achievements.featured.includes(a.id)?" is-featured":"")}>
     <span className="profile-ach-emoji" aria-hidden="true">{a.emoji}</span>
     <div><strong>{a.title}</strong><small>{a.description}</small></div>
    </article>)}
   </div>:<p className="profile-empty">No achievements unlocked yet.</p>}
  </section>:null}
  {p.activity?.length?<section className="profile-card profile-section" aria-label="Recent milestones">
   <h2>Milestones</h2>
   <ul className="profile-activity">
    {p.activity.map(item=><li key={item.id}>
     <strong>{item.title}</strong><small>{item.detail}</small></li>)}
   </ul>
  </section>:null}
 </div>;
}
