import React from "react";
import {SESSION_CHOICES,normalizeSessionChoice} from "../lib/sessionDuration.js";

// Shared stepped sign-in flow pieces (web only): step bar
// (1 Sign in -> 2 Verify -> 3 Session; the Verify step was
// restored 2027-01-01 at Mark's request — Discord DM is
// verification-only, never sign-in), the disabled verification
// step, the dedicated post-auth "Stay signed in for" screen, the
// signed-in summary, the shared auth error pop-up and the
// blurple Discord button.

// Clean-divider logo lockup (design C): Puppy Clicker and Paw ID
// side by side at the same height, split by a thin cyan divider.
export function PawIdLogoLockup({className=""}){
 return <div className={"pawid-lockup "+className}>
  <img className="pawid-lockup-game" src="/assets/logos/puppy_clicker.png" alt="Puppy Clicker" />
  <span className="pawid-lockup-divider" aria-hidden="true"/>
  <img className="pawid-lockup-pawid" src="/assets/logos/paw_id.svg" alt="Paw ID" />
 </div>;
}

export function AuthStepBar({step=1,labels=["1 · Sign in","2 · Verify","3 · Session"]}){
 return <div className="pup-auth-steps" aria-label={"Step "+step+" of "+labels.length}>
  {labels.map((label,index)=>{
   const n=index+1;
   const state=n<step?"done":n===step?"now":label.includes("Verify")?"soon":"";
   return <span key={label} className={"pup-auth-step "+state} aria-current={n===step?"step":undefined}>
    <i aria-hidden="true"/>{label}
   </span>;
  })}
 </div>;
}

// Verification (OTP) step: present in the flow, disabled until OTP
// ships. Continue and Discord sign-in skip it; nothing routes here in
// the live flow yet. Method gating when it turns on: Discord DM only
// when the account was created with Discord or Discord auth is linked
// to the Paw ID, email only with a contact/recovery email,
// authenticator after one-time setup, SMS only with a phone on file.
export function VerifyComingSoon({discordLinked=false,contactEmail=null}){
 const methods=[
  {id:"discord",name:"Discord DM",available:discordLinked,tag:discordLinked?"Default":"Not linked",
   text:discordLinked
    ?"Code sent by the Puppy Clicker bot to your Discord — available because you created your account with Discord or linked Discord auth to your Paw ID."
    :"Create your account with Discord, or add Discord auth to your Paw ID in Account → Security, to use this."},
  {id:"email",name:"Email",available:!!contactEmail,tag:contactEmail&&!discordLinked?"Default":null,
   text:contactEmail
    ?"Code sent to the contact email on your account."
    :"Add a contact email in Account → Security to use this."},
  {id:"authenticator",name:"Authenticator app",available:false,tag:null,
   text:"Enter the current code from Google Authenticator, Authy or similar. Set up once in Account → Security."},
  {id:"sms",name:"Text message (SMS)",available:false,tag:"Not set up",
   text:"No phone number on this account."}
 ];
 return <div className="pup-auth-verify-disabled" aria-disabled="true">
  <h3>Verify it's you</h3>
  <p className="pup-auth-soon-badge">Coming soon · disabled for now</p>
  <AuthStepBar step={2}/>
  <p className="pup-auth-intro-text">When verification turns on, we'll send a 6-digit code to a method set up on your account. For now this step is skipped.</p>
  {methods.map(method=><div key={method.id} className={"pup-session-row"+(method.available&&method.tag==="Default"?" on":"")+(method.available?"":" unavailable")}>
   <span className="pup-session-radio" aria-hidden="true"/>
   <div><strong>{method.name}</strong><p>{method.text}</p></div>
   {method.tag?<span className={"pup-session-tag"+(method.available?"":" warn")}>{method.tag}</span>:null}
  </div>)}
  <button type="button" className="pup-signin-submit" disabled>Send code · coming soon</button>
  <p className="pup-auth-small">Linking Discord later turns Discord DM codes on automatically — no extra setup.</p>
 </div>;
}

const SESSION_CONSEQUENCES={
 public:"Token is removed instantly when you close the tab or sign out. 4 hours at most.",
 "1":"Sign in again tomorrow.",
 "7":"Good for a shared home computer.",
 "30":"Stay signed in on this device for a month.",
 "365":"Only on your own phone or computer — never on a library or shared computer."
};
export function sessionChoiceShortLabel(choice){
 return normalizeSessionChoice(choice)==="public"?"Public computer"
  :SESSION_CHOICES.find(c=>c.value===normalizeSessionChoice(choice))?.label||"30 days";
}

export function StaySignedInScreen({choice,onChoice,onContinue,busy=false,error=""}){
 const selected=normalizeSessionChoice(choice);
 return <div className="pup-auth-stay">
  <h3>Stay signed in for</h3>
  <AuthStepBar step={3}/>
  <p className="pup-auth-intro-text">How long should this browser keep you signed in? You can change this later in Account → Sessions.</p>
  <div role="radiogroup" aria-label="Stay signed in for">
   {SESSION_CHOICES.map(c=><button key={c.value} type="button" role="radio"
     aria-checked={selected===c.value} disabled={busy}
     className={"pup-session-row"+(selected===c.value?" on":"")}
     onClick={()=>onChoice(c.value)}>
    <span className="pup-session-radio" aria-hidden="true"/>
    <div><strong>{c.value==="public"?"Public computer / library":c.label}</strong>
     <p>{SESSION_CONSEQUENCES[c.value]}</p></div>
    {c.value==="public"?<span className="pup-session-tag warn">Shared</span>
     :c.value==="30"?<span className="pup-session-tag">Default</span>:null}
   </button>)}
  </div>
  {selected==="public"
   ?<p className="pup-auth-warnbox"><strong>Public mode is on.</strong> Nothing is saved on this computer after you close the tab. Close the tab or sign out when you're done — don't just walk away.</p>
   :<p className="pup-auth-warning"><i className="fas fa-triangle-exclamation" aria-hidden="true"/> On a library or shared computer, choose the public option instead — do not use 30 days or 1 year there.</p>}
  {error?<p className="pup-auth-inline-error" role="alert">{error}</p>:null}
  <button type="button" className="pup-signin-submit" disabled={busy} onClick={onContinue}>
   {busy?"Saving…":"Continue · "+sessionChoiceShortLabel(selected)}
  </button>
  <p className="pup-auth-small">Paw IDs have one session at a time — signing in somewhere else ends this session.</p>
 </div>;
}

export function SignedInDone({username,choice,expiresAt,onStart,startLabel="Start playing"}){
 const selected=normalizeSessionChoice(choice);
 const end=selected==="public"
  ?"When this tab closes (4 hours at most)"
  :expiresAt?new Date(expiresAt).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"}):null;
 return <div className="pup-auth-done">
  <div className="pup-auth-check" aria-hidden="true"><i className="fas fa-check"/></div>
  <h3>You're signed in</h3>
  <p className="pup-auth-intro-text">Welcome back — your puppies and progress are ready.</p>
  <div className="pup-auth-summary">
   {username?<div><span>Account</span><strong>@{username}</strong></div>:null}
   <div><span>Stay signed in</span><strong>{sessionChoiceShortLabel(selected)}</strong></div>
   {end?<div><span>Session ends</span><strong>{end}</strong></div>:null}
  </div>
  <button type="button" className="pup-signin-submit" onClick={onStart}>{startLabel}</button>
 </div>;
}

// Shared error pop-up for sign in, create account and Discord callback
// errors. Message/help/support ref come from the one shared catalog;
// this component never invents error wording.
export function AuthErrorPopup({title,message,help=null,supportRef="",primaryLabel="Try again",
 secondaryLabel="",secondaryHref="",onPrimary,onSecondary,onClose}){
 return <div className="pup-auth-popup-scrim" role="presentation">
  <section className="pup-auth-popup" role="alertdialog" aria-modal="true" aria-labelledby="pup-auth-popup-title">
   <button type="button" className="pup-auth-popup-close" aria-label="Close" onClick={onClose}>
    <i className="fas fa-xmark" aria-hidden="true"/>
   </button>
   <div className="pup-auth-popup-icon" aria-hidden="true"><i className="fas fa-exclamation"/></div>
   <h3 id="pup-auth-popup-title">{title}</h3>
   <p>{message}</p>
   {help?<p><a className="pup-link-button" href={help.href}>{help.label} <i className="fas fa-arrow-right" aria-hidden="true"/></a></p>:null}
   {supportRef?<p className="pup-auth-popup-ref">Support ref: {supportRef} — quote this if you contact support.</p>:null}
   <div className="pup-auth-popup-actions">
    <button type="button" className="pup-signin-submit" onClick={onPrimary||onClose}>{primaryLabel}</button>
    {secondaryLabel?(secondaryHref
     ?<a className="pup-auth-popup-secondary" href={secondaryHref}>{secondaryLabel}</a>
     :<button type="button" className="pup-auth-popup-secondary" onClick={onSecondary}>{secondaryLabel}</button>):null}
   </div>
  </section>
 </div>;
}

// Inline Discord logo (Clyde) so the mark always renders white on
// blurple — the remote icon and its /assets/logos/discord.png fallback
// do not reliably load.
export function DiscordLogoIcon(){
 return <svg className="pup-discord-login-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.317 4.37a19.79 19.79 0 00-4.885-1.515.074.074 0 00-.079.037c-.211.375-.445.865-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.058a.082.082 0 00.031.056 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028c.462-.63.873-1.295 1.226-1.994a.076.076 0 00-.041-.106 13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 01.078-.011c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.128 12.3 12.3 0 01-1.873.891.077.077 0 00-.041.107c.36.698.772 1.363 1.225 1.993a.076.076 0 00.084.029 19.84 19.84 0 006.002-3.03.077.077 0 00.032-.055c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.029zM8.02 15.331c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.211 0 2.176 1.095 2.157 2.419 0 1.333-.956 2.419-2.157 2.419zm7.975 0c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.211 0 2.176 1.095 2.157 2.419 0 1.333-.946 2.419-2.157 2.419z"/></svg>;
}
export function DiscordButton({children,onClick,disabled=false}){
 return <button type="button" className="pup-discord-blurple" disabled={disabled} onClick={onClick}>
  <DiscordLogoIcon/>
  <span>{children}</span>
 </button>;
}

// Passkey sign-in button, shown beside Discord on the sign-in step.
// The ceremony itself (origin/support gating, session gates) lives in
// lib/passkeys.js; this is only the shared look.
export function PasskeyButton({children,onClick,disabled=false}){
 return <button type="button" className="pup-passkey-button" disabled={disabled} onClick={onClick}>
  <i className="fas fa-fingerprint" aria-hidden="true"/>
  <span>{children}</span>
 </button>;
}

export function AuthOrDivider(){
 return <div className="pup-auth-or" aria-hidden="true"><span>or</span></div>;
}
