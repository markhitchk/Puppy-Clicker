import React,{useEffect,useRef,useState} from "react";
import {normalizeContactEmail,sendRequiredEmailVerification}
 from "../lib/emailVerification.js";
import {needsVerifiedEmail,emailGateReleased,suggestedGateEmail,
 resendCooldownSeconds} from "../lib/emailGate.js";

// Required verified email card (Mark, option C: required for
// every Paw ID — new and existing, no skip/snooze). Shown inside
// 2 · Verify on fresh sign-in (above the optional Discord DM
// card) and instead of protected pages/game for restored
// sessions. Sending uses the same auth.updateUser mechanism as
// recovery enrollment; confirming the emailed link makes the
// address the verified recovery email, and "I verified — check
// again" force-refreshes the account so the gate releases
// without a reload. Sign out and /recovery (manual recovery /
// support) always stay reachable — the gate never traps anyone.
export default function RequiredEmailGate({account,client,onRecheck,
 onSignOut,initialSentEmail=null,headingLevel=3}){
 const prefill=suggestedGateEmail(account)
  ||normalizeContactEmail(initialSentEmail)||"";
 const [email,setEmail]=useState(prefill);
 const [sentTo,setSentTo]=useState(
  normalizeContactEmail(initialSentEmail));
 // A link already sent at sign-up starts the resend cooldown so
 // the card does not invite an immediate duplicate send.
 const [lastSentAt,setLastSentAt]=useState(
  normalizeContactEmail(initialSentEmail)?Date.now():0);
 const [busy,setBusy]=useState(false);
 const [checking,setChecking]=useState(false);
 const [message,setMessage]=useState(sentTo
  ?"Check your inbox: we sent a verification link to "+sentTo
   +". Open it to verify this email, then choose "
   +"“I verified — check again.”":"");
 const [error,setError]=useState("");
 const [now,setNow]=useState(Date.now());
 const inputRef=useRef(null);
 const cooldown=resendCooldownSeconds(lastSentAt,now);
 useEffect(()=>{
  if(!lastSentAt)return;
  const timer=setInterval(()=>setNow(Date.now()),1000);
  return ()=>clearInterval(timer);
 },[lastSentAt]);
 useEffect(()=>{inputRef.current?.focus?.();},[]);
 const send=async event=>{
  event?.preventDefault?.();
  if(busy||checking||cooldown>0)return;
  const normalized=normalizeContactEmail(email);
  if(!normalized){
   setError("Enter a valid email address — a verified email is "
    +"required for every Paw ID.");
   setMessage("");
   inputRef.current?.focus?.();
   return;
  }
  setBusy(true);setError("");setMessage("");
  try{
   const result=await sendRequiredEmailVerification(client,normalized);
   if(result.status==="sent"){
    setSentTo(result.email);
    setEmail(result.email);
    setLastSentAt(Date.now());
    setNow(Date.now());
    setMessage(result.message);
   }else{
    setError(result.message);
    if(result.reason==="rate-limited"){
     setLastSentAt(Date.now());
     setNow(Date.now());
    }
   }
  }finally{setBusy(false);}
 };
 const recheck=async()=>{
  if(busy||checking)return;
  setChecking(true);setError("");
  try{
   const fresh=await onRecheck?.();
   if(emailGateReleased(fresh)){
    setMessage("Email verified — thank you. You can continue.");
    return;
   }
   setMessage("");
   setError(fresh&&needsVerifiedEmail(fresh)
    ?"We still don't see a verified email for this Paw ID. "
     +"Open the verification link in your inbox (check spam too), "
     +"then check again. If the link expired, resend it above."
    :"We could not check your account just now. Try again in a "
     +"moment, or use account recovery for help.");
  }catch{
   setMessage("");
   setError("We could not check your account just now. Try again "
    +"in a moment, or use account recovery for help.");
  }finally{setChecking(false);}
 };
 const Heading="h"+headingLevel;
 const changedAddress=sentTo&&normalizeContactEmail(email)!==sentTo;
 return <section className="pawid-email-gate"
  aria-labelledby="pawid-email-gate-heading">
  <Heading id="pawid-email-gate-heading">
   {sentTo?"Verify your email":"Add your email"}</Heading>
  <p className="pup-auth-intro-text">A verified email is required
   for every Paw ID. It is where password-reset links and
   security notices go, so you can always get back into your
   account. We never sell your email, and it is shared only with
   the providers that run Paw ID sign-in and email delivery.</p>
  <form className="profile-form pawid-email-gate-form"
   onSubmit={send} noValidate>
   <label htmlFor="pawid-required-email">Email address</label>
   <input ref={inputRef} id="pawid-required-email" type="email"
    name="email" autoComplete="email" maxLength={254} required
    value={email} disabled={busy||checking}
    onChange={event=>{setEmail(event.target.value);setError("");}}
    aria-invalid={error?"true":undefined}
    aria-describedby="pawid-email-gate-note"/>
   <p id="pawid-email-gate-note" className="pup-auth-small">
    {sentTo&&!changedAddress
     ?"We emailed a verification link to "+sentTo
      +". Wrong address? Change it above and send a new link."
     :"We will email this address a verification link. "
      +"Open it to verify — the address only counts once confirmed."}
   </p>
   {message?<p className="portal-message" role="status">{message}</p>:null}
   {error?<p className="pawid-field-error" role="alert">
    <i className="fas fa-circle-exclamation" aria-hidden="true"/> {error}</p>:null}
   <button type="submit" className="pup-signin-submit"
    disabled={busy||checking||cooldown>0}
    aria-busy={busy?"true":undefined}>
    {busy?"Sending…"
     :cooldown>0?"Resend available in "+cooldown+"s"
     :sentTo&&!changedAddress?"Resend verification link"
     :"Send verification link"}
   </button>
  </form>
  <button type="button" className="pup-auth-popup-secondary"
   disabled={busy||checking} onClick={()=>void recheck()}
   aria-busy={checking?"true":undefined}>
   {checking?"Checking…":"I verified — check again"}
  </button>
  <div className="pawid-email-gate-links">
   <a className="pup-link-button" href="/recovery">
    Account recovery &amp; support</a>
   <span aria-hidden="true">|</span>
   <button type="button" className="pup-link-button"
    disabled={busy||checking} onClick={()=>onSignOut?.()}>
    Sign out</button>
  </div>
 </section>;
}
