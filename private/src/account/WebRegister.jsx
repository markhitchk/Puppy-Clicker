import React,{useEffect,useState} from "react";
import {requestPuppyAuth,puppyAuthMessage,puppyAuthHelp,verifyPuppySession,
 beginPuppyDiscord,getPendingDiscordSignup} from "../game/web/puppyOAuth.js";
import {getActivitySessionId} from "../lib/webActivity.js";
import DiscordSignupForm from "./DiscordSignupForm.jsx";
import {DISCORD_ICON_URL} from "../lib/discordIcon.js";
import {client} from "../lib/supabase.js";
import {suggestUsername,generateStrongPassword} from "../lib/nameSuggestions.js";
import JoinSourceFields from "./JoinSourceFields.jsx";
import PasswordField from "./PasswordField.jsx";
import {readInviteCode} from "../lib/friendInvite.js";
import {lookupInviteUsername} from "../lib/friendInvitePreview.js";
import {puppyService} from "../lib/supabaseConfig.js";
import {SESSION_CHOICES,normalizeSessionChoice,rememberedSessionChoice,setPublicSessionMode,rememberSessionChoice} from "../lib/sessionDuration.js";

// Mirror the Supabase Auth password policy before submitting a new account.
const PASSWORD_SYMBOLS=new Set(["!","@","#","$","%","^","&","*","(",")","_","+","-","=","[","]","{","}",";","'","\\",":","\"","|","<",">","?",",",".","/","`","~"]);
const passwordRules=value=>[
 {label:"8–128 characters",passed:value.length>=8&&value.length<=128},
 {label:"Uppercase letter",passed:/[A-Z]/.test(value)},
 {label:"Lowercase letter",passed:/[a-z]/.test(value)},
 {label:"Number",passed:/[0-9]/.test(value)},
 {label:"Special character",passed:[...value].some(character=>PASSWORD_SYMBOLS.has(character))}
];

// Reused inside the same Pup Account sign-in / registration panel on
// /account, /register (legacy link), and the signed-out /play gate.
export default function WebRegister({onAuthenticated,onSignIn,onError}){
 const [username,setUsername]=useState("");
 const [password,setPassword]=useState("");
 const [confirm,setConfirm]=useState("");
 const [contactEmail,setContactEmail]=useState("");
 const [inviteCode]=useState(()=>readInviteCode());
 const [joinSource,setJoinSource]=useState("");
 const [joinDetails,setJoinDetails]=useState("");
 const [terms,setTerms]=useState(false);
 const [sessionChoice,setSessionChoice]=useState(()=>rememberedSessionChoice());
 const [privacy,setPrivacy]=useState(false);
 const [busy,setBusy]=useState(false);
 const [registered,setRegistered]=useState(false);
 const [message,setMessage]=useState("");
 const [messageCode,setMessageCode]=useState("");
 // Server errors carry their catalog code so the form can show the same
 // self-help link and support ref the sign-in form shows. Client-side
 // validation messages have no code and show neither.
 const failWith=(code)=>{setMessage(puppyAuthMessage(code));setMessageCode(code);};
 const failPlain=(text)=>{setMessage(text);setMessageCode("");};
 const [discordSignup]=useState(()=>getPendingDiscordSignup());
 const [discordBusy,setDiscordBusy]=useState(false);
 // Register messages stay inline in this form. They are deliberately NOT
 // forwarded to the account gate: the gate turns its error state into a
 // "Pup Account verification could not complete" dialog, which is wrong
 // for form validation such as mismatched passwords.
 const [inviteCheck,setInviteCheck]=useState(()=>inviteCode?"checking":"none");
 const [inviterName,setInviterName]=useState("");
 useEffect(()=>{
  if(!inviteCode)return;
  let live=true;
  (async()=>{
   let username=null;
   try{
    username=await lookupInviteUsername("?mode=register&invite="+encodeURIComponent(inviteCode),
     {url:puppyService.url,key:puppyService.key});
   }catch{username=null;}
   if(!live)return;
   if(username){setInviterName(username);setInviteCheck("valid");}
   else setInviteCheck("invalid");
  })();
  return()=>{live=false;};
 },[inviteCode]);
 const registerWithDiscord=async()=>{
  if(discordBusy)return;
  setDiscordBusy(true);setMessage("");setMessageCode("");
  try{window.location.assign(await beginPuppyDiscord());}
  catch(error){setMessage(puppyAuthMessage(error));setMessageCode(typeof error?.message==="string"?error.message:"");setDiscordBusy(false);}
 };

 async function register(event){
  event.preventDefault();
  if(busy||registered)return;
  setMessage("");setMessageCode("");
  if(!client){failWith("PUP_SIGNUP_UNAVAILABLE");return;}
  // Read the actual form values: password managers may autofill without
  // emitting a React change event before submission.
  const fields=new FormData(event.currentTarget);
  const name=String(fields.get("username")??username).trim();
  const enteredPassword=String(fields.get("new-password")??password);
  const enteredConfirm=String(fields.get("confirm-password")??confirm);
  if(!/^[A-Za-z0-9_-]{3,20}$/.test(name)){
   failWith("PUP_USERNAME_INVALID");return;
  }
  if(passwordRules(enteredPassword).some(rule=>!rule.passed)){
   failWith("PUP_PASSWORD_COMPLEXITY_REQUIRED");return;
  }
  if(enteredPassword!==enteredConfirm){failPlain("Passwords do not match.");return;}
  if(contactEmail.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())){
   failWith("PUP_CONTACT_EMAIL_INVALID");return;
  }
  if(!terms||!privacy){failWith("PUP_LEGAL_ACCEPTANCE_REQUIRED");return;}
  setBusy(true);
  try{
   setPublicSessionMode(sessionChoice==="public");
   rememberSessionChoice(sessionChoice);
   const result=await requestPuppyAuth("register",{
    username:name,password:enteredPassword,contactEmail:contactEmail.trim()||null,
    sessionChoice,
    termsAccepted:terms,privacyAccepted:privacy,
    joinSource:joinSource||null,joinDetails:joinSource?joinDetails.trim()||null:null,inviteCode
   });
   if(!result.registered)throw Error("PUP_SIGNUP_UNAVAILABLE");
   setRegistered(true);
   setPassword("");setConfirm("");
   setMessage("Pup Account created. You can now sign in with this username and password. Pup Accounts have one session at a time — signing in on another device or browser ends the session here.");
   if(result.access_token&&result.refresh_token){
    const {error:sessionError}=await client.auth.setSession({
     access_token:result.access_token,refresh_token:result.refresh_token
    });
    if(!sessionError){
     try{
      const account=await verifyPuppySession(client);
      const {data}=await client.auth.getUser();
      if(data?.user){
       if(onAuthenticated)onAuthenticated(data.user,account);
       else window.location.assign("/account");
      }
     }catch{
      // The account was created; a manual sign-in can retry verification.
     }
    }
   }
  }catch(error){
   setMessage(puppyAuthMessage(error));
   setMessageCode(typeof error?.message==="string"?error.message:"");
  }finally{setBusy(false);}
 }
 return <div className="account-auth-register android-auth-register">
  <div className="android-auth-title"><span className="android-auth-step">PUP ACCOUNT · SET UP YOUR ACCOUNT</span><h2>Create Pup Account</h2><p>Choose a username and password, or continue with Discord. Both legal policies require acceptance.</p></div>
  <section className="android-auth-provider">
   <div className="android-auth-provider-heading"><img src={DISCORD_ICON_URL} alt="" onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src="/assets/logos/discord.png";}} /><div><strong>Discord</strong><small>Alternative account registration or sign-in</small></div></div>
   <p>Register using your Discord identity and optionally import your verified Discord email as a support contact.</p>
   {!discordSignup?<button type="button" className="cta cta-secondary stretch" onClick={()=>void registerWithDiscord()} disabled={discordBusy}><img className="pup-discord-button-icon" src={DISCORD_ICON_URL} alt="" onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src="/assets/logos/discord.png";}} />{discordBusy?"Connecting to Discord…":"Register with Discord"}</button>:null}
  </section>
  {discordSignup?<DiscordSignupForm signup={discordSignup} onAuthenticated={onAuthenticated} onSignIn={onSignIn}/>:
  <section className="android-auth-provider">
   <div className="android-auth-provider-heading"><img src="/assets/logos/puppy_clicker.png" alt="" /><div><strong>Pup Account</strong><small>Username and password registration</small></div></div>
  <p className="account-auth-description">Create a new Pup Account to play on the web. Already play on Android? Use <strong>Sign In</strong> to keep your existing account and cloud progress.</p>
  <form className="profile-form" onSubmit={register} aria-label="Create Pup Account" autoComplete="on" noValidate>
   <label htmlFor="reg-name">Pup username</label>
   <input id="reg-name" type="text" name="username" autoComplete="username" required minLength={3} maxLength={20}
    pattern="[A-Za-z0-9_-]{3,20}" value={username} onChange={e=>setUsername(e.target.value)}
    disabled={busy||registered} spellCheck="false" autoCapitalize="none" autoCorrect="off"/>
   <button className="account-auth-text-button" type="button" disabled={busy||registered}
    onClick={()=>{try{setUsername(suggestUsername(username));setMessage("");setMessageCode("");}catch{failPlain("Secure name suggestions are not available in this browser.");}}}><i className="fas fa-dice" aria-hidden="true"/> Generate username</button>
   <label htmlFor="reg-pass">Password</label>
   <PasswordField id="reg-pass" visibilityLabel="registration password" name="new-password" autoComplete="new-password" required minLength={8}
    maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} onInput={e=>setPassword(e.currentTarget.value)} disabled={busy||registered}/>
   <p className="account-security-note">Tap the password field to use Google Password Manager, Samsung Pass, Bitwarden, 1Password, or your browser's suggested strong password. You can also generate one here.</p>
   <button className="account-auth-text-button" type="button" disabled={busy||registered}
    onClick={()=>{try{const suggested=generateStrongPassword();setPassword(suggested);setConfirm(suggested);failPlain("Strong password generated. Save it in your password manager before completing registration.");}catch{failPlain("Secure password generation is unavailable in this browser.");}}}><i className="fas fa-lock" aria-hidden="true"/> Generate strong password</button>
   <div className="account-password-rules" aria-label="Password requirements">
    {passwordRules(password).map(rule=><span key={rule.label}
     className={"account-password-rule"+(rule.passed?" satisfied":"")}>
     {rule.passed?<i className="fas fa-check" aria-hidden="true"/>:<i className="fas fa-circle" aria-hidden="true" style={{opacity:.45}}/>} {rule.label}
    </span>)}
   </div>
   <label htmlFor="reg-confirm">Confirm password</label>
   <PasswordField id="reg-confirm" visibilityLabel="registration confirmation password" name="confirm-password" autoComplete="new-password" required minLength={8}
    maxLength={128} value={confirm} onChange={e=>setConfirm(e.target.value)} onInput={e=>setConfirm(e.currentTarget.value)} disabled={busy||registered}/>
   <label htmlFor="reg-email">Support contact email (optional)</label>
   <input id="reg-email" type="email" name="email" autoComplete="email" maxLength={254}
    value={contactEmail} onChange={e=>setContactEmail(e.target.value)} disabled={busy||registered}/>
   <p className="account-security-note">This contact address is unverified and used for manual support only, not automatic password recovery.</p>
   {inviteCode&&<p className="account-security-note" role={inviteCheck==="invalid"?"alert":undefined}>{inviteCheck==="valid"?<><i className="fas fa-champagne-glasses" aria-hidden="true"/> You were invited by <strong>@{inviterName}</strong>. They can see your public username, signup date and referral reward status and may earn a gift when you qualify.</>:inviteCheck==="invalid"?<><i className="fas fa-triangle-exclamation" aria-hidden="true"/> This invite link does not match an active Puppy Clicker player, so no invite reward can be linked to it. You can still create your account.</>:"Invite link detected — checking it now…"}</p>}
    <JoinSourceFields idPrefix="pup-register" inviteCode={inviteCode} source={joinSource} onSourceChange={setJoinSource}
    details={joinDetails} onDetailsChange={setJoinDetails} disabled={busy||registered}/>
   <label htmlFor="reg-session-choice"><i className="fas fa-clock" aria-hidden="true"/> Stay signed in for</label>
   <select id="reg-session-choice" value={sessionChoice} disabled={busy||registered}
    onChange={e=>setSessionChoice(normalizeSessionChoice(e.target.value))}>
    {SESSION_CHOICES.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}
   </select>
   <p className="account-security-note">{sessionChoice==="public"
    ?"Public mode: your token is kept only for this browser tab and removed instantly when you close it or sign out (4 hours at most)."
    :"On a library or shared computer, choose the public option instead — do not use 30 days or 1 year there."}</p>
   <label className="account-auth-consent">
    <input type="checkbox" required checked={terms} onChange={e=>setTerms(e.target.checked)} disabled={busy||registered}/>
    <span>I agree to the <a className="pup-link-button" href="/legal/terms" target="_blank" rel="noopener noreferrer">Terms of Use</a>.</span>
   </label>
   <label className="account-auth-consent">
    <input type="checkbox" required checked={privacy} onChange={e=>setPrivacy(e.target.checked)} disabled={busy||registered}/>
    <span>I acknowledge the <a className="pup-link-button" href="/legal/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>, including website connection and account security records.</span>
   </label>
   <button className="cta cta-primary stretch" type="submit" disabled={busy||registered||!client}>
    {busy?"Creating account…":registered?"Account created":"Create Pup Account"}
   </button>
  </form></section>}
  {message?<p className="portal-message" role={messageCode?"alert":"status"} aria-live="polite">{message}</p>:null}
  {message&&messageCode&&puppyAuthHelp(messageCode)?<p><a className="pup-link-button" href={puppyAuthHelp(messageCode).href}>{puppyAuthHelp(messageCode).label} <i className="fas fa-arrow-right" aria-hidden="true"/></a></p>:null}
  {message&&messageCode?<p className="account-security-note">Support ref: {(getActivitySessionId()||"").slice(0,8)} — quote this if you contact support.</p>:null}
  {registered&&onSignIn?<button type="button" className="account-auth-text-button" onClick={onSignIn}>Sign in with your new account</button>:null}
 </div>;
}
