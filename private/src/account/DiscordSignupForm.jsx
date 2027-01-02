import React,{useState} from "react";
import {requestPuppyAuth,verifyPuppySession,puppyAuthMessage,puppyAuthHelp,
 clearPendingDiscordSignup} from "../game/web/puppyOAuth.js";
import {getActivitySessionId} from "../lib/webActivity.js";
import {client} from "../lib/supabase.js";
import {suggestUsername} from "../lib/nameSuggestions.js";
import JoinSourceFields from "./JoinSourceFields.jsx";
import {readInviteCode} from "../lib/friendInvite.js";
import {setPublicSessionMode,isPublicSessionMode,markPendingSessionChoice,clearPendingSessionChoice} from "../lib/sessionDuration.js";
import {AuthErrorPopup} from "./AuthFlow.jsx";
import {startSignupEmailVerification,normalizeContactEmail} from "../lib/emailVerification.js";

const TERMS="/legal/terms";
const PRIVACY="/legal/privacy";

export default function DiscordSignupForm({signup,onAuthenticated,onSignIn}){
 const {profile,ticket}=signup;
 const inviteCode=signup.inviteCode||readInviteCode();
 const proposed=(profile.username||"").replace(/[^A-Za-z0-9_-]/g,"").slice(0,20);
 const [username,setUsername]=useState(proposed.length>=3?proposed:"");
 const discordEmail=normalizeContactEmail(profile.email);
 const [typedEmail,setTypedEmail]=useState("");
 const [emailError,setEmailError]=useState("");
 const [joinSource,setJoinSource]=useState("");
 const [joinDetails,setJoinDetails]=useState("");
 const [terms,setTerms]=useState(false);
 const [privacy,setPrivacy]=useState(false);
 const [busy,setBusy]=useState(false),[registered,setRegistered]=useState(false);
 const [message,setMessage]=useState("");
 const [messageCode,setMessageCode]=useState("");
 const [errorPopup,setErrorPopup]=useState(null);
 const register=async event=>{
  event.preventDefault();
  if(busy||registered)return;
  const enteredName=String(new FormData(event.currentTarget).get('username')??username).trim();
  if(!/^[A-Za-z0-9_-]{3,20}$/.test(enteredName)){
   setMessage(puppyAuthMessage("PUP_USERNAME_INVALID"));setMessageCode("PUP_USERNAME_INVALID");return;
  }
  // A verified email is required for every Paw ID (option C):
  // the Discord email is used when Discord returned one;
  // otherwise a typed address is required here.
  const enteredEmail=discordEmail
   ||normalizeContactEmail(String(new FormData(event.currentTarget).get('email')??typedEmail));
  if(!enteredEmail){
   setEmailError("Enter your email address — a verified email is required for every Paw ID.");
   globalThis.document?.getElementById?.("discord-signup-email")?.focus?.();
   return;
  }
  setEmailError("");
  if(!terms||!privacy){setMessage(puppyAuthMessage("PUP_LEGAL_ACCEPTANCE_REQUIRED"));setMessageCode("PUP_LEGAL_ACCEPTANCE_REQUIRED");return;}
  setBusy(true);setMessage("");setMessageCode("");
  // Provisional-public until the dedicated "Stay signed in for" screen.
  const wasPublic=isPublicSessionMode();
  setPublicSessionMode(true);
  markPendingSessionChoice("register-discord");
  try{
   const result=await requestPuppyAuth("discord-register",{
    ticket,username:enteredName,termsAccepted:terms,privacyAccepted:privacy,
    // Discord email: backend stores it as the contact email.
    // Typed email: sent as contactEmail too (current backend
    // ignores it — verification below is what enrolls it, and
    // the required-email gate prefills from it either way).
    useDiscordEmail:!!discordEmail,contactEmail:enteredEmail,
    joinSource:joinSource||null,
    joinDetails:joinSource?joinDetails.trim()||null:null,inviteCode
   });
   if(result.registered!==true)throw Error("PUP_SIGNUP_UNAVAILABLE");
   setRegistered(true);
   clearPendingDiscordSignup();
   if(result.token_hash&&result.otp_type==="magiclink"){
    const {error}=await client.auth.verifyOtp({token_hash:result.token_hash,type:"magiclink"});
    if(error)throw Error("PUP_WEB_SESSION_INVALID");
    const account=await verifyPuppySession(client);
    const {data}=await client.auth.getUser();
    if(!data?.user)throw Error("PUP_WEB_SESSION_INVALID");
    // Email the verification link for the required address so it
    // can become the recovery email. A failed send never fails
    // sign-up itself; the required-email gate catches the
    // account in 2 · Verify either way.
    const signupEmailVerification=await startSignupEmailVerification(
     client,enteredEmail,
     {currentEmail:data.user.email,recoveryEmail:account.recoveryEmail});
    onAuthenticated?.(data.user,{...account,
     contactEmail:account.contactEmail||enteredEmail,
     signupEmailVerification});
    return;
   }
   clearPendingSessionChoice();setPublicSessionMode(wasPublic);
   setMessage("Paw ID created. Select Sign in with Discord to finish connecting. Paw IDs allow one session per site — you can stay signed in on Puppy Clicker and Kitty Tap at the same time, but signing in on another device or browser ends the session here.");
  }catch(e){
   clearPendingSessionChoice();setPublicSessionMode(wasPublic);
   const code=typeof e?.message==="string"?e.message:"";
   setMessage(puppyAuthMessage(e));
   setMessageCode(code);
   setErrorPopup({title:/_UNAVAILABLE$|_FAILED$/.test(code)?"Server error — please try again shortly":"Create account could not complete",
    message:puppyAuthMessage(e),code});
  }finally{setBusy(false);}
 };
 const cancel=()=>{
  clearPendingDiscordSignup();
  clearPendingSessionChoice();
  onSignIn?.();
 };
 return <div className="discord-signup">
  <div className="discord-signup-profile">
   <div className="discord-signup-avatar">
    {profile.avatarUrl?<img src={profile.avatarUrl} alt="Discord avatar" referrerPolicy="no-referrer"/>:<span aria-hidden="true"><i className="fas fa-gamepad"/></span>}
   </div>
   <div className="discord-signup-identity">
    <span className="discord-signup-tag">Discord identity verified</span>
    <strong>{profile.displayName||profile.username}</strong>
    <small>@{profile.username}</small>
   </div>
  </div>
  <p>Complete your Paw ID registration. One Paw ID works across Pup Clinker, Puppy Clicker and Kitty Tap — each game keeps its own progress. Your Discord identity will be securely linked to this new account. Existing accounts are never replaced.</p>
  <p className="account-security-note"><strong>Already have a Paw ID</strong> (for example from Kitty Tap)? Do not create a new account — Paw ID is one account across both sites. <button type="button" className="account-auth-text-button" disabled={busy||registered} onClick={cancel}>Sign in with your existing Paw ID</button> and link Discord under Account → Security.</p>
  <form className="profile-form" onSubmit={register}>
   <label htmlFor="discord-signup-username">Paw ID username</label>
   <input id="discord-signup-username" type="text" name="username" autoComplete="username" value={username}
    minLength={3} maxLength={20} pattern="[A-Za-z0-9_-]{3,20}" required
    onChange={e=>setUsername(e.target.value)} disabled={busy||registered}
    autoCapitalize="none" autoCorrect="off" spellCheck="false"/>
   <button type="button" className="account-auth-text-button" disabled={busy||registered}
    onClick={()=>{try{setUsername(suggestUsername(username));setMessage('');setMessageCode('');}catch{setMessage('Secure name suggestions are not available in this browser.');setMessageCode('');}}}><i className="fas fa-dice" aria-hidden="true"/> Generate username</button>
   <p className="account-security-note">Discord sign-in does not require a password. You can add a Paw ID password later under Account Management.</p>
   <div className="discord-signup-email">
    <strong>Email address (required)</strong>
    {discordEmail?<>
     <p>{discordEmail} <span>· from Discord</span></p>
     <p>A verified email is required for every Paw ID, so we will use this Discord address and email it a verification link after sign-up. Confirm the link to finish setting up your account — it is where password-reset links and security notices go, and we never sell it. Need a different address? You can change it at the Verify step.</p>
    </>:<>
     <p>Discord did not return an email address. A verified email is required for every Paw ID — enter yours and we will email it a verification link after sign-up. It is where password-reset links and security notices go, and we never sell it.</p>
     <label htmlFor="discord-signup-email">Email address</label>
     <input id="discord-signup-email" type="email" name="email" autoComplete="email"
      maxLength={254} required value={typedEmail} disabled={busy||registered}
      onChange={e=>{setTypedEmail(e.target.value);setEmailError("");}}
      onInput={e=>{setTypedEmail(e.currentTarget.value);setEmailError("");}}
      aria-invalid={emailError?"true":undefined}
      aria-describedby={emailError?"discord-signup-email-error":undefined}/>
     {emailError?<p id="discord-signup-email-error" className="pawid-field-error" role="alert"><i className="fas fa-circle-exclamation" aria-hidden="true"/> {emailError}</p>:null}
    </>}
    <small>The address only counts once you confirm the verification link we send.</small>
   </div>
   {inviteCode&&<p className="account-security-note">Invite link detected. If verified, the inviter can see your public username, signup date and referral reward status and may earn a gift when you qualify.</p>}
   <JoinSourceFields idPrefix="discord-register" inviteCode={inviteCode} source={joinSource} onSourceChange={setJoinSource}
    details={joinDetails} onDetailsChange={setJoinDetails} disabled={busy||registered}/>
   <label className="account-auth-consent">
    <input type="checkbox" required checked={terms} disabled={busy||registered}
     onChange={e=>setTerms(e.target.checked)}/>
    <span>I agree to the <a className="pup-link-button" href={TERMS} target="_blank" rel="noopener noreferrer">Terms of Use</a>.</span>
   </label>
   <label className="account-auth-consent">
    <input type="checkbox" required checked={privacy} disabled={busy||registered}
     onChange={e=>setPrivacy(e.target.checked)}/>
    <span>I acknowledge the <a className="pup-link-button" href={PRIVACY} target="_blank" rel="noopener noreferrer">Privacy Policy</a>, including processing my Discord account information.</span>
   </label>
   <button className="pup-signin-submit" type="submit"
    disabled={busy||registered||!client}>{busy?"Creating Paw ID…":registered?"Account created":"Continue"}</button>
   <p className="pup-auth-small">After Continue: <strong>Verify</strong> (verified email required; Discord DM optional), then <strong>Stay signed in</strong>. Registering with Discord also turns on Discord DM verification for your Paw ID.</p>
  </form>
  {message?<p role={messageCode?"alert":"status"} className="portal-message">{message}</p>:null}
  {message&&messageCode&&puppyAuthHelp(messageCode)?<p><a className="pup-link-button" href={puppyAuthHelp(messageCode).href}>{puppyAuthHelp(messageCode).label} <i className="fas fa-arrow-right" aria-hidden="true"/></a></p>:null}
  {message&&messageCode?<p className="account-security-note">Support ref: {(getActivitySessionId()||"").slice(0,8)} — quote this if you contact support.</p>:null}
  <button type="button" className="account-auth-text-button" disabled={busy} onClick={cancel}>Back to sign in</button>
  {errorPopup?<AuthErrorPopup title={errorPopup.title} message={errorPopup.message}
   help={errorPopup.code?puppyAuthHelp(errorPopup.code):null}
   supportRef={errorPopup.code?(getActivitySessionId()||"").slice(0,8):""}
   primaryLabel={errorPopup.code==="PUP_USERNAME_TAKEN"?"Try a different username":"Try again"}
   secondaryLabel="Sign in instead" onSecondary={()=>{setErrorPopup(null);onSignIn?.();}}
   onClose={()=>setErrorPopup(null)}/>:null}
 </div>;
}
