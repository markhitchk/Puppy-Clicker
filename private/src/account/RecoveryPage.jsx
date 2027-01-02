import PasswordField from "./PasswordField.jsx";
import React,{useEffect,useState} from "react";
import {client} from "../lib/supabase.js";
import {beginPuppyDiscord,verifyPuppySession,applySessionChoice,puppyAuthMessage} from "../game/web/puppyOAuth.js";
import {AuthStepBar,StaySignedInScreen,SignedInDone,DiscordButton,PawIdLogoLockup} from "./AuthFlow.jsx";
import {pendingSessionChoice,clearPendingSessionChoice,rememberedSessionChoice,setPublicSessionMode} from "../lib/sessionDuration.js";

import {completeRecoveryCallback,emailLinkMessage} from "../game/web/recoveryCallback.js";

const ISSUES=[
 ["lost_password","Forgot my Paw ID password"],
 ["lost_discord","Lost access to Discord"],
 ["lost_both","Cannot access either login"],
 ["device_change","New phone or lost Android device"],
 ["other","Other account access issue"]
];
const supportStates={
 pending:"Waiting for staff review",
 in_review:"Under staff review",
 resolved:"Resolved",
 rejected:"Closed after review"
};
export default function RecoveryPage(){
 const [checking,setChecking]=useState(true);
 const [account,setAccount]=useState(null);
 const [discordBusy,setDiscordBusy]=useState(false);
 const [authMessage,setAuthMessage]=useState("");
 const [newPassword,setNewPassword]=useState("");
 const [confirmPassword,setConfirmPassword]=useState("");
 const [resetBusy,setResetBusy]=useState(false);
 const [resetMessage,setResetMessage]=useState("");
 const [username,setUsername]=useState("");
 const [contactEmail,setContactEmail]=useState("");
 const [issueType,setIssueType]=useState("lost_password");
 const [details,setDetails]=useState("");
 const [website,setWebsite]=useState("");
 const [sending,setSending]=useState(false);
 const [requestMessage,setRequestMessage]=useState("");
 const [reference,setReference]=useState("");
 const [lookupReference,setLookupReference]=useState("");
 const [lookupEmail,setLookupEmail]=useState("");
 const [lookupBusy,setLookupBusy]=useState(false);
 const [lookupStatus,setLookupStatus]=useState("");
 const [recoveryEmailInput,setRecoveryEmailInput]=useState("");
 const [emailResetAddress,setEmailResetAddress]=useState("");
 const [emailBusy,setEmailBusy]=useState(false);
 const [emailEnrollBusy,setEmailEnrollBusy]=useState(false);
 const [emailMessage,setEmailMessage]=useState("");
 const [emailResetMessage,setEmailResetMessage]=useState("");
 const [pendingChoice,setPendingChoice]=useState(()=>pendingSessionChoice());
 const [sessionChoice,setSessionChoice]=useState(()=>rememberedSessionChoice());
 const [doneInfo,setDoneInfo]=useState(null);
 const [stayBusy,setStayBusy]=useState(false),[stayError,setStayError]=useState("");
 const [switchedAccount,setSwitchedAccount]=useState(false);
 const confirmSessionChoice=async()=>{
  if(stayBusy)return;
  setStayBusy(true);setStayError("");
  try{
   const session=await applySessionChoice(client,sessionChoice);
   setPendingChoice(null);
   setDoneInfo({choice:sessionChoice,expiresAt:session?.expiresAt||null});
  }catch(e){
   setStayError(puppyAuthMessage(e)+" Your session is still signed in on this tab only — try again, or continue for now.");
  }finally{setStayBusy(false);}
 };
 useEffect(()=>{
  let active=true,starting=true;
  const readSession=async()=>{
   if(!client){if(active){setChecking(false);setAuthMessage("Paw ID service is temporarily unavailable.");}return;}
   try{
    const session=await client.auth.getUser();
    if(session.error||!session.data?.user)throw Error("NO_SESSION");
    const verified=await verifyPuppySession(client);
    if(active)setAccount(verified);
   }catch{
    if(active)setAccount(null);
   }finally{
    if(active)setChecking(false);
   }
  };
  const start=async()=>{
   try{
    const result=await completeRecoveryCallback(client);
    if(active&&result.status==='complete'){
     // The callback armed the pending session choice after first
     // render, so refresh it here or the Stay-signed-in screen
     // would not show until a reload.
     setPendingChoice(pendingSessionChoice());
     setSwitchedAccount(result.switchedAccount===true);
     setAuthMessage(emailLinkMessage(result.type)+(result.switchedAccount
      ?" Note: this link signed you in to a different Paw ID than the one previously signed in on this browser. Check the verified username below — if that was not you, sign out instead of continuing."
      :""));
    }
   }catch{
    if(active)setAuthMessage("The email link could not be verified. It may have expired or already been used — request a new link below and open the latest email. You can also use Discord recovery.");
   }
   if(active){starting=false;await readSession();}
  };
  void start();
  const {data}=client?.auth.onAuthStateChange(()=>{
   setTimeout(()=>{if(active&&!starting)void readSession();},0);
  })||{};
  return()=>{active=false;data?.subscription?.unsubscribe();};
 },[]);
 const discordRecovery=async()=>{
  if(discordBusy)return;
  setDiscordBusy(true);setAuthMessage("");
  try{
   globalThis.sessionStorage?.setItem("puppy-web-discord-return-v1","/recovery");
   const url=await beginPuppyDiscord();
   window.location.assign(url);
  }catch{
   setAuthMessage("Unable to open Discord authorization. Check your connection and try again.");
   setDiscordBusy(false);
  }
 };
 const resetPassword=async event=>{
  event.preventDefault();
  if(resetBusy||!account)return;
  if(newPassword.length<8||newPassword.length>128){
   setResetMessage("Use a password between 8 and 128 characters.");
   globalThis.document?.getElementById?.("recoverNewPassword")?.focus?.();return;
  }
  if(newPassword!==confirmPassword){
   setResetMessage("Passwords must match. Re-type the confirmation so both passwords are the same.");
   globalThis.document?.getElementById?.("recoverConfirmPassword")?.focus?.();return;
  }
  setResetBusy(true);setResetMessage("");
  try{
   // Recheck the live Paw ID link; any unrelated Supabase session
   // must never be permitted to use this account recovery surface.
   await verifyPuppySession(client);
   const {error}=await client.auth.updateUser({password:newPassword});
   if(error)throw error;
   setResetMessage("Password updated. You can now sign in using your Paw ID username.");
  }catch{
   setResetMessage("The password could not be updated. Please sign in again with Discord or contact support.");
  }finally{
   setNewPassword("");setConfirmPassword("");setResetBusy(false);
  }
 };
 const enrollEmail=async event=>{
  event.preventDefault();
  if(emailEnrollBusy||!account||!client)return;
  const email=recoveryEmailInput.trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254){
   setEmailMessage("Enter a valid email address.");return;
  }
  setEmailEnrollBusy(true);setEmailMessage("");
  try{
   // Account session must already belong to this verified Paw ID.
   await verifyPuppySession(client);
   const {error}=await client.auth.updateUser({email},{
    emailRedirectTo:"https://puppy-clicker.vercel.app/recovery"
   });
   if(error)throw error;
   setEmailMessage("Email verification requested. Follow the confirmation email, then return here. Recovery will only use the address after it is verified.");
   setRecoveryEmailInput("");
  }catch{
   setEmailMessage("Could not start email verification. The address may already be used by another account, or verification emails may be rate-limited — wait a little while and try again, or contact support.");
  }finally{setEmailEnrollBusy(false);}
 };
 const requestEmailReset=async event=>{
  event.preventDefault();
  if(emailBusy||!client)return;
  const address=emailResetAddress.trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)||address.length>254){
   setEmailResetMessage("Enter a valid email address.");return;
  }
  setEmailBusy(true);setEmailResetMessage("");
  try{
   await client.auth.resetPasswordForEmail(address,{
    redirectTo:"https://puppy-clicker.vercel.app/recovery"
   });
   // Do not reveal whether a user or verified email exists.
   setEmailResetMessage("If this address is a verified recovery email, we will send a password-reset link. Check your inbox and spam folder.");
  }catch{
   setEmailResetMessage("If this address is a verified recovery email, a password-reset link may be sent. If you receive nothing, use Discord or request manual recovery.");
  }finally{setEmailBusy(false);}
 };
 const submitRequest=async event=>{
  event.preventDefault();
  if(sending)return;
  if(!/^[A-Za-z0-9_-]{3,20}$/.test(username.trim())){
   setRequestMessage("Enter a valid Paw ID username.");return;
  }
  if(details.trim().length<20||details.trim().length>1000){
   setRequestMessage("Describe the access problem in 20–1000 characters.");return;
  }
  setSending(true);setRequestMessage("");
  try{
   if(!client)throw Error("SERVICE_UNAVAILABLE");
   const {data,error}=await client.functions.invoke("pup-recovery",{body:{
    action:"request",username:username.trim(),contactEmail:contactEmail.trim(),
    issueType,details:details.trim(),website
   }});
   if(error||data?.accepted!==true)throw Error(data?.error||"REQUEST_FAILED");
   if(!data.reference)throw Error("REQUEST_NOT_ACCEPTED");
   setReference(data.reference);
   setLookupReference(data.reference);setLookupEmail(contactEmail.trim());
   setRequestMessage("Your request was stored for manual staff review. Save this reference. No automatic email is sent.");
   setDetails("");
  }catch(e){
   setRequestMessage(e?.message==="RECOVERY_RATE_LIMITED"
    ?"Request limit reached. Please try again after 24 hours."
    :"Could not submit the request. Check the information and try again.");
  }finally{setSending(false);}
 };
 const checkStatus=async event=>{
  event.preventDefault();
  if(lookupBusy)return;
  setLookupBusy(true);setLookupStatus("");
  try{
   if(!client)throw Error("SERVICE_UNAVAILABLE");
   const {data,error}=await client.functions.invoke("pup-recovery",{body:{
    action:"status",reference:lookupReference.trim().toUpperCase(),
    contactEmail:lookupEmail.trim()
   }});
   if(error)throw Error("LOOKUP_FAILED");
   setLookupStatus(data?.found
    ?supportStates[data.status]||"Status unavailable"
    :"No matching reference and contact email were found.");
  }catch{setLookupStatus("Unable to check request status. Try again.");}
  finally{setLookupBusy(false);}
 };
 return <div className="account-content recovery-content">
  <div className="account-heading">
   <PawIdLogoLockup className="pawid-lockup--heading"/>
   <h1>Recover your Paw ID</h1>
   <p>Paw ID (formerly Pup Account). One Paw ID works across Pup Clinker, Puppy Clicker and Kitty Tap — each game keeps its own progress.</p>
   <p>Restore account access without creating a new player or losing your linked Android game progress.</p>
   <AuthStepBar step={account&&(pendingChoice||doneInfo)?3:1} labels={["1 · Find account","2 · Verify","3 · Session"]}/>
   <p className="recovery-footnote">Verification codes are coming soon and are skipped for now — recovery uses your linked Discord, a verified email link, or manual staff review. After recovering you'll choose how long to stay signed in.</p>
  </div>
  {account&&(pendingChoice||doneInfo)?<section className="portal-card" aria-label="Stay signed in" style={{marginBottom:20}}>
   {doneInfo
    ?<SignedInDone username={account.username} choice={doneInfo.choice} expiresAt={doneInfo.expiresAt}
      startLabel="Continue recovery" onStart={()=>setDoneInfo(null)}/>
    :<>
     <StaySignedInScreen choice={sessionChoice} onChoice={setSessionChoice}
      onContinue={()=>void confirmSessionChoice()} busy={stayBusy} error={stayError}/>
     {stayError?<p><button type="button" className="pup-link-button" disabled={stayBusy}
      onClick={()=>{clearPendingSessionChoice();setPendingChoice(null);setStayError("");}}>Continue for now</button></p>:null}
     {switchedAccount?<p><button type="button" className="pup-link-button" disabled={stayBusy}
      onClick={()=>{clearPendingSessionChoice();setPendingChoice(null);setSwitchedAccount(false);setPublicSessionMode(false);setAccount(null);setAuthMessage("Signed out. Sign in with your own Paw ID when you are ready.");void client.auth.signOut({scope:"local"});}}>This is not my account — sign out instead</button></p>:null}
    </>}
  </section>:null}
  <section className="portal-card" aria-label="What do you need?" style={{marginBottom:20}}>
   <h2>What do you need?</h2>
   <div className="account-actions">
    <a className="cta cta-secondary" href="#recovery-email">Forgot password</a>
    <a className="cta cta-secondary" href="#recovery-discord">Forgot username</a>
    <a className="cta cta-secondary" href="#recovery-status">Check my request</a>
    <a className="cta cta-secondary" href="/account?mode=register">No account yet? Create one</a>
   </div>
   <p className="recovery-footnote">Forgot your password? Use a verified recovery email, or sign in with linked Discord below and reset it there. Forgot your username? Signing in with your linked Discord shows it. Already sent a manual request? Check it with your reference — staff review each request, and you can check its status any time.</p>
  </section>
  <div className="recovery-grid">
   <section className="portal-card" id="recovery-discord">
    <div className="recovery-step">01 · FASTEST OPTION</div>
    <h2><i className="fas fa-paw" aria-hidden="true"/> Recover with Discord</h2>
    {checking?<p role="status">Checking your current Paw ID session…</p>:
     account?<div className="recovery-verified">
      <p className="recovery-success"><i className="fas fa-check" aria-hidden="true"/> Verified account: <strong>@{account.username}</strong></p>
      <p>Your username is shown above. Password reset is available only for this verified Paw ID.</p>
      <div className="recovery-email-enrollment">
       <h3><i className="fas fa-envelope-open-text" aria-hidden="true"/> Verified recovery email</h3>
       <p>{account.recoveryEmail
        ?"Verified recovery email: "+account.recoveryEmail
        :"No verified recovery email is connected yet. A verified email is required for every Paw ID — a support contact email alone cannot receive a password reset."}</p>
       <form className="profile-form" onSubmit={enrollEmail}>
        <label htmlFor="pupRecoveryEmail">Recovery email to verify (for password-reset links)</label>
        <p className="recovery-footnote">This address must be verified before it can receive password-reset links. It is not the same as a support contact email.</p>
        <input id="pupRecoveryEmail" type="email" autoComplete="email"
         value={recoveryEmailInput} onChange={e=>setRecoveryEmailInput(e.target.value)}
         maxLength={254} placeholder="your-email@example.com" required/>
        <button className="cta cta-secondary stretch" disabled={emailEnrollBusy}
         type="submit">{emailEnrollBusy?"Requesting verification…":"Send email verification"}</button>
       </form>
       {emailMessage?<p className="portal-message" role="status">{emailMessage}</p>:null}
       <p className="recovery-footnote">Your new email must be confirmed before recovery links work. Check your inbox and spam folder for the confirmation link.</p>
      </div>
      {account.passwordLoginEnabled?
       <form className="profile-form" onSubmit={resetPassword}>
        <label htmlFor="recoverNewPassword">New password</label>
        <PasswordField id="recoverNewPassword" visibilityLabel="recovery password" minLength={8} maxLength={128}
         required autoComplete="new-password" value={newPassword}
         onChange={e=>setNewPassword(e.target.value)}/>
        <label htmlFor="recoverConfirmPassword">Confirm new password</label>
        <PasswordField id="recoverConfirmPassword" visibilityLabel="recovery confirmation password" minLength={8} maxLength={128}
         required autoComplete="new-password" value={confirmPassword}
         onChange={e=>setConfirmPassword(e.target.value)}
         aria-describedby="recover-confirm-status"/>
        <p id="recover-confirm-status" aria-live="polite">{confirmPassword&&newPassword?(confirmPassword===newPassword
         ?<span className="pawid-field-ok"><i className="fas fa-check" aria-hidden="true"/> Passwords match.</span>
         :<span className="pawid-field-error"><i className="fas fa-circle-exclamation" aria-hidden="true"/> Passwords do not match yet.</span>):null}</p>
        <button className="cta cta-primary stretch" type="submit" disabled={resetBusy} aria-busy={resetBusy?"true":undefined}>
         {resetBusy?"Updating password…":"Reset Paw ID password"}
        </button>
       </form>:
       <p>Password login is not set up yet. <a className="recovery-link pup-link-button" href="/account">Add it under Account Management</a> after verifying your account.</p>}
      {resetMessage?<p className="portal-message" role="status">{resetMessage}</p>:null}
      <a className="cta cta-secondary stretch" href="/account">Manage account settings</a>
     </div>:
     <>
      <p>If your Discord is still linked, sign in securely and we'll show your Paw ID username and let you reset your password.</p>
      <DiscordButton disabled={discordBusy} onClick={()=>void discordRecovery()}>
       {discordBusy?"Opening Discord…":"Recover with Discord"}
      </DiscordButton>
      <p className="recovery-footnote">You must authorize the same Discord identity already linked to your Paw ID. Discord is never automatically linked to an unrelated account.</p>
     </>}
    {authMessage?<p className="portal-message" role="alert">{authMessage}</p>:null}
   </section>
   <section className="portal-card" id="recovery-email">
    <div className="recovery-step">02 · VERIFIED EMAIL</div>
    <h2><i className="fas fa-envelope" aria-hidden="true"/> Recover with email</h2>
    <p>Already linked and verified a recovery email on your account? Request a one-time password-reset link. A support contact email from an earlier request is not automatically eligible.</p>
    <form className="profile-form" onSubmit={requestEmailReset}>
     <label htmlFor="pupRecoveryResetEmail">Verified recovery email (already linked to your account)</label>
     <p className="recovery-footnote">Use the address you previously verified for password resets — not a support contact email from a manual request.</p>
     <input id="pupRecoveryResetEmail" type="email" autoComplete="email"
      value={emailResetAddress} onChange={e=>setEmailResetAddress(e.target.value)}
      maxLength={254} placeholder="verified-email@example.com" required/>
     <button type="submit" className="cta cta-primary stretch" disabled={emailBusy}>
      {emailBusy?"Sending request…":"Email password reset link"}
     </button>
    </form>
    {emailResetMessage?<p className="portal-message" role="status">{emailResetMessage}</p>:null}
    <p className="recovery-footnote">Only verified recovery email addresses can recover passwords. Reset links expire and requests are limited. A reset link never transfers game ownership.</p>
   </section>
   <section className="portal-card" id="recovery-manual">
    <div className="recovery-step">03 · NO ACCESS TO DISCORD OR EMAIL?</div>
    <h2><i className="fas fa-life-ring" aria-hidden="true"/> Request manual recovery</h2>
    <p>Can't access your password or linked Discord account? Submit a private support request. Staff must independently verify account ownership before making changes.</p>
    {reference?<div className="recovery-receipt" role="status">
      <small>YOUR RECOVERY REFERENCE</small>
      <strong>{reference}</strong>
      <p>Save this number to check your request. This is not a login code and does not grant account access.</p>
     </div>:null}
    <form className="profile-form" onSubmit={submitRequest}>
     <label htmlFor="recoverUsername">Paw ID username</label>
     <input id="recoverUsername" value={username} onChange={e=>setUsername(e.target.value)}
      required maxLength={20} autoCapitalize="none" autoComplete="username" placeholder="Your previous or current username"/>
     <label htmlFor="recoverContactEmail">Contact email for a manual staff response</label>
     <p className="recovery-footnote">Staff use this only to reply about this request. It cannot receive password-reset links and does not prove account ownership.</p>
     <input id="recoverContactEmail" type="email" value={contactEmail}
      onChange={e=>setContactEmail(e.target.value)} required maxLength={254}
      autoComplete="email" placeholder="you@example.com"/>
     <label htmlFor="recoverIssue">What happened?</label>
     <select id="recoverIssue" value={issueType} onChange={e=>setIssueType(e.target.value)}>
      {ISSUES.map(([value,label])=><option key={value} value={value}>{label}</option>)}
     </select>
     <label htmlFor="recoverDetails">Describe the problem</label>
     <textarea id="recoverDetails" value={details} onChange={e=>setDetails(e.target.value)}
      rows={5} minLength={20} maxLength={1000} required
      placeholder="Tell support what happened and what account access you still have. Do not include passwords or recovery codes."/>
     <div className="recovery-honeypot" aria-hidden="true">
      <label htmlFor="recoverWebsite">Website</label>
      <input id="recoverWebsite" value={website} onChange={e=>setWebsite(e.target.value)}
       tabIndex={-1} autoComplete="off"/>
     </div>
     <button className="cta cta-secondary stretch" type="submit" disabled={sending}>
      {sending?"Submitting securely…":"Submit recovery request"}
     </button>
    </form>
    {requestMessage?<p className="portal-message" role="status">{requestMessage}</p>:null}
    <p className="recovery-footnote">A contact email is not proof of ownership. No automated reset links or support emails are sent. Do not submit passwords, one-time codes, or private save files.</p>
   </section>
  </div>
  <section className="portal-card recovery-status-card" id="recovery-status">
   <div><div className="recovery-step">04 · REQUEST STATUS</div>
    <h2>Check recovery request</h2>
    <p>Use the reference provided when you submitted the request and the contact email you entered.</p></div>
   <form className="profile-form" onSubmit={checkStatus}>
    <label htmlFor="recoveryReference">Recovery reference</label>
    <input id="recoveryReference" value={lookupReference}
     onChange={e=>setLookupReference(e.target.value)} placeholder="PUP-RC-…"
     autoCapitalize="characters" autoComplete="off" required/>
    <label htmlFor="recoveryLookupEmail">Contact email you used on the request</label>
    <p className="recovery-footnote">The same contact email from your manual request — not your verified recovery email.</p>
    <input id="recoveryLookupEmail" type="email" value={lookupEmail}
     onChange={e=>setLookupEmail(e.target.value)} autoComplete="email" required/>
    <button className="cta cta-primary stretch" type="submit" disabled={lookupBusy}>
     {lookupBusy?"Checking…":"Check request status"}
    </button>
    {lookupStatus?<p className="portal-message" role="status">{lookupStatus}</p>:null}
   </form>
  </section>
 </div>;
}
