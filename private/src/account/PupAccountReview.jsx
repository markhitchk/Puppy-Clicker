import React,{useState} from "react";
import ConfirmSignOut from "./ConfirmSignOut.jsx";

const formatDate=value=>{
 if(!value)return null;
 const date=new Date(value);
 return Number.isNaN(date.getTime())?null:date.toLocaleString(undefined,{dateStyle:"long",timeStyle:"short"});
};

/** Read-only notice for accounts PupEye has flagged for Support review.
 * The session is retained; the server still rejects gameplay. */
export default function PupAccountReview({account,onRefresh,onSignOut}){
 const review=account?.review||{};
 const username=account?.username||"player";
 const [confirmSignOut,setConfirmSignOut]=useState(false);
 const [signOutBusy,setSignOutBusy]=useState(false);
 const [signOutError,setSignOutError]=useState("");
 return <main className="pup-banned-wrap" data-testid="pup-account-review">
  <section className="pup-banned-card" aria-labelledby="pup-review-title">
   <div className="pup-banned-symbol" aria-hidden="true"><i className="fas fa-magnifying-glass"/></div>
   <p className="pup-banned-eyebrow">PUPPY CLICKER · ACCOUNT STANDING</p>
   <h1 id="pup-review-title">Account Under Review</h1>
   <p className="pup-banned-player">Pup Account <strong>@{username}</strong></p>
   <p className="pup-banned-description">PupEye flagged this account for a Support review, so gameplay and protected account actions are paused until a moderator checks it. This is not a ban, and your puppies and progress are safe.</p>
   <dl className="pup-banned-details">
    <div><dt>Status</dt><dd>Under review</dd></div>
    <div><dt>Reason</dt><dd>{review.reason||"PupEye requires Support review before Puppy Clicker can continue."}</dd></div>
    <div><dt>Flagged</dt><dd>{formatDate(review.since)||"Not available"}</dd></div>
   </dl>
   <p className="pup-banned-note">Reviews are normally finished within a day. If it has been longer, contact official Puppy Clicker support and quote your username. You can also check again later — this page updates as soon as the review is cleared.</p>
   <div className="pup-banned-actions">
    <button type="button" className="pup-banned-primary" onClick={onRefresh}><i className="fas fa-rotate-right" aria-hidden="true"/> Check review status</button>
    <a href="/recovery" className="pup-banned-secondary">Account recovery</a>
    <button type="button" className="pup-banned-secondary" onClick={()=>{setSignOutError("");setConfirmSignOut(true);}}>Sign out</button>
   </div>
  </section>
  <ConfirmSignOut open={confirmSignOut} busy={signOutBusy} error={signOutError}
   onCancel={()=>{setConfirmSignOut(false);setSignOutError("");}}
   onConfirm={async()=>{
    if(signOutBusy)return;
    setSignOutBusy(true);setSignOutError("");
    try{
     const result=await onSignOut();
     if(result?.error)throw result.error;
     window.location.assign("/");
    }catch{
     setSignOutError("Couldn't sign out. Please retry.");
     setSignOutBusy(false);
    }
   }}/>
 </main>;
}
