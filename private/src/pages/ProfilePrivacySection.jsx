import React,{useState} from "react";
import {useMyProfile,PROFILE_PRIVACY_TOGGLES,profileErrorText}
 from "../lib/profileClient.js";

// "Public profile" privacy toggles for the Privacy Center. Every Paw ID
// has a Puppy Clicker profile automatically; these switches decide what it
// shows. Saving preserves customization by sending the loaded profile's
// other fields back unchanged.
export default function ProfilePrivacySection(){
 const {profile,loading,error,save}=useMyProfile();
 const [busyKey,setBusyKey]=useState("");
 const [saveError,setSaveError]=useState("");
 const [message,setMessage]=useState("");

 if(loading)return <section className="portal-card privacy-card"
  aria-labelledby="privacy-profile-title">
  <h2 id="privacy-profile-title"><i className="fas fa-id-card" aria-hidden="true"/> Public profile</h2>
  <p role="status">Loading your profile choices…</p>
 </section>;
 if(error||!profile)return <section className="portal-card privacy-card"
  aria-labelledby="privacy-profile-title">
  <h2 id="privacy-profile-title"><i className="fas fa-id-card" aria-hidden="true"/> Public profile</h2>
  <p role="alert" className="privacy-alert">
   {error||"Your profile choices are unavailable right now."}</p>
 </section>;

 const toggle=async(key,enabled)=>{
  if(busyKey)return;
  setBusyKey(key);setSaveError("");setMessage("");
  try{
   // Privacy-only update: the API merges it over the stored row, so
   // customization is preserved exactly as saved.
   await save({privacy:{...profile.privacy,[key]:enabled}});
   setMessage("Profile privacy saved.");
  }catch(e){setSaveError(e?.message||profileErrorText());}
  finally{setBusyKey("");}
 };

 return <section className="portal-card privacy-card"
  aria-labelledby="privacy-profile-title">
  <h2 id="privacy-profile-title"><i className="fas fa-id-card" aria-hidden="true"/> Public profile</h2>
  <p>Every Paw ID has a public Puppy Clicker profile at{" "}
   <a href={"/u/"+encodeURIComponent(profile.username)}>
    puppy-clicker.vercel.app/u/{profile.username}</a>.
   Choose what it shows — turning the public profile off hides it completely.
   Customize your bio, banner and featured puppy in{" "}
   <a href="/account/profile">profile settings</a>.</p>
  {PROFILE_PRIVACY_TOGGLES.map(([key,label,detail])=>
   <div className="privacy-consent-row" key={key}>
    <div>
     <strong>{label}</strong>
     <p>{detail}</p>
     <p className="privacy-consent-state">
      {profile.privacy?.[key]?"Shown on your profile":"Hidden"}</p>
    </div>
    <label className="privacy-switch">
     <input type="checkbox" role="switch" aria-label={label}
      checked={profile.privacy?.[key]===true}
      disabled={Boolean(busyKey)}
      onChange={event=>void toggle(key,event.target.checked)}/>
     <span aria-hidden="true"/>
    </label>
   </div>)}
  {busyKey?<p role="status" className="privacy-small">Saving…</p>:null}
  {message?<p role="status" className="privacy-success">{message}</p>:null}
  {saveError?<p role="alert" className="privacy-alert">{saveError}</p>:null}
  <p>
   <a className="pup-link-button" href="/account/profile">Customize profile</a>{" "}
   <a className="pup-link-button"
    href={"/u/"+encodeURIComponent(profile.username)}>View public profile</a>
  </p>
 </section>;
}
