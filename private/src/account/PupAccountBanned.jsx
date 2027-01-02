import React from "react";
import WebError from "../components/WebError.jsx";

const formatDate=value=>{
 if(!value)return null;
 const date=new Date(value);
 return Number.isNaN(date.getTime())?null:date.toLocaleString(undefined,{dateStyle:"long",timeStyle:"short"});
};

/** Read-only notice. Supabase retains the session; the server still rejects gameplay. */
export default function PupAccountBanned({account}){
 const ban=account?.ban||{};
 const temporary=!!ban.expiresAt;
 const username=account?.username||"player";
 return <div className="pup-banned-wrap" data-testid="pup-account-banned">
  <WebError variant="banned" eyebrow="PUPPY CLICKER · ACCOUNT STANDING"
   title={temporary?"Account Suspended":"Account Banned"}
   image={<img src="/assets/errors/stern-puppy.svg" alt="A stern puppy with crossed arms" width="128" height="128" style={{display:"block",width:"min(128px, 100%)",height:"auto",margin:"0 auto 8px"}}/>}
   >
   <p className="pup-banned-player">Paw ID <strong>@{username}</strong></p>
   <p className="pup-banned-description">Your account is still signed in, but access to Puppy Clicker gameplay and protected account actions is {temporary?"paused until this suspension ends":"permanently restricted"}.</p>
   <dl className="pup-banned-details">
    <div><dt>Reason</dt><dd>{ban.reason||"Account restricted by Puppy Clicker moderation."}</dd></div>
    <div><dt>Ban ID</dt><dd>{ban.id||"Not available"}</dd></div>
    <div><dt>Issued</dt><dd>{formatDate(ban.issuedAt)||"Not available"}</dd></div>
    <div><dt>Expires</dt><dd>{ban.expiresAt?formatDate(ban.expiresAt)||"Not available":"Permanent ban"}</dd></div>
   </dl>
   <p className="pup-banned-note">This restriction is enforced across Puppy Clicker on the web and Android. Contact official Puppy Clicker support to appeal.</p>
  </WebError>
 </div>;
}
