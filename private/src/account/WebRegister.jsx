import React,{useEffect,useRef,useState} from "react";
import {requestPuppyAuth,puppyAuthMessage,puppyAuthHelp,verifyPuppySession,
 beginPuppyDiscord,getPendingDiscordSignup} from "../game/web/puppyOAuth.js";
import {getActivitySessionId} from "../lib/webActivity.js";
import DiscordSignupForm from "./DiscordSignupForm.jsx";
import DiscordDmSignup from "./DiscordDmSignup.jsx";
import {client} from "../lib/supabase.js";
import {suggestUsername,generateStrongPassword} from "../lib/nameSuggestions.js";
import JoinSourceFields from "./JoinSourceFields.jsx";
import PasswordField from "./PasswordField.jsx";
import {readInviteCode} from "../lib/friendInvite.js";
import {lookupInviteUsername} from "../lib/friendInvitePreview.js";
import {puppyService} from "../lib/supabaseConfig.js";
import {setPublicSessionMode,isPublicSessionMode,markPendingSessionChoice,clearPendingSessionChoice} from "../lib/sessionDuration.js";
import {AuthErrorPopup,DiscordButton,AuthOrDivider} from "./AuthFlow.jsx";
import {startSignupEmailVerification,normalizeContactEmail} from "../lib/emailVerification.js";

// Mirror the Supabase Auth password policy before submitting a new account.
export const DISCORD_LINK_FAILED_MESSAGE=
 "Your Paw ID was created, but the Discord account you verified by DM could not be linked. "
 +"You can link Discord from Account, in the Discord account card.";

const PASSWORD_SYMBOLS=new Set(["!","@","#","$","%","^","&","*","(",")","_","+","-","=","[","]","{","}",";","'","\\",":","\"","|","<",">","?",",",".","/","`","~"]);
const passwordRules=value=>[
 {label:"8–128 characters",passed:value.length>=8&&value.length<=128},
 {label:"Uppercase letter",passed:/[A-Z]/.test(value)},
 {label:"Lowercase letter",passed:/[a-z]/.test(value)},
 {label:"Number",passed:/[0-9]/.test(value)},
 {label:"Special character",passed:[...value].some(character=>PASSWORD_SYMBOLS.has(character))}
];

// Reused inside the same Paw ID sign-in / registration panel on
// /account, /register (legacy link), and the signed-out /play gate.
export default function WebRegister({onAuthenticated,onSignIn,onError,onDmPhaseChange,initialUsername=""}){
 const [username,setUsername]=useState(()=>String(initialUsername||"").trim());
 const [password,setPassword]=useState("");
 const [confirm,setConfirm]=useState("");
 const [contactEmail,setContactEmail]=useState("");
 const [inviteCode]=useState(()=>readInviteCode());
 const [joinSource,setJoinSource]=useState("");
 const [joinDetails,setJoinDetails]=useState("");
 const [terms,setTerms]=useState(false);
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
 const [discordDmToken,setDiscordDmToken]=useState(null);
 // Inline field errors: shown under the field they belong to, with
 // focus moved there, instead of one message at the bottom of the form.
 const [fieldErrors,setFieldErrors]=useState({});
 const formRef=useRef(null);
 const clearFieldError=key=>setFieldErrors(old=>old[key]?{...old,[key]:""}:old);
 const showFieldErrors=errors=>{
  setFieldErrors(errors);
  const first=["username","password","confirm","email","terms"]
   .find(key=>errors[key]);
  const id={username:"reg-name",password:"reg-pass",confirm:"reg-confirm",
   email:"reg-email",terms:"reg-terms"}[first];
  const el=id?formRef.current?.querySelector("#"+id):null;
  el?.focus?.();
 };
 const [errorPopup,setErrorPopup]=useState(null);
 // Register messages stay inline in this form. They are deliberately NOT
 // forwarded to the account gate: the gate turns its error state into a
 // "Paw ID verification could not complete" dialog, which is wrong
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
  catch(error){
   const code=typeof error?.message==="string"?error.message:"";
   setMessage(puppyAuthMessage(error));setMessageCode(code);setDiscordBusy(false);
   setErrorPopup({title:/_UNAVAILABLE$|_FAILED$/.test(code)?"Server error — please try again shortly":"Create account could not complete",
    message:puppyAuthMessage(error),code});
  }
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
  const enteredEmail=String(fields.get("email")??contactEmail).trim();
  const errors={};
  if(!name)errors.username="Choose a username for your Paw ID.";
  else if(!/^[A-Za-z0-9_-]{3,20}$/.test(name))
   errors.username=puppyAuthMessage("PUP_USERNAME_INVALID");
  if(!enteredPassword)errors.password="Choose a password.";
  else if(passwordRules(enteredPassword).some(rule=>!rule.passed))
   errors.password=puppyAuthMessage("PUP_PASSWORD_COMPLEXITY_REQUIRED");
  if(!enteredConfirm)errors.confirm="Type your password again to confirm it.";
  else if(enteredPassword!==enteredConfirm)
   errors.confirm="Passwords do not match. Re-type the confirmation so both passwords are the same.";
  // A verified email is required for every Paw ID (option C): the
  // address is collected here, the verification link is sent after
  // sign-up, and the email gate holds the account until confirmed.
  if(!enteredEmail)
   errors.email="Enter your email address — a verified email is required for every Paw ID.";
  else if(!normalizeContactEmail(enteredEmail))
   errors.email=puppyAuthMessage("PUP_CONTACT_EMAIL_INVALID");
  if(!terms||!privacy)
   errors.terms=puppyAuthMessage("PUP_LEGAL_ACCEPTANCE_REQUIRED");
  if(Object.values(errors).some(Boolean)){
   showFieldErrors(errors);
   failPlain("Please fix the highlighted fields, then continue.");
   return;
  }
  setFieldErrors({});
  setBusy(true);
  // Provisional-public until the dedicated "Stay signed in for" screen
  // after registration confirms a choice (token tab-only until then).
  const wasPublic=isPublicSessionMode();
  setPublicSessionMode(true);
  markPendingSessionChoice("register");
  try{
   const result=await requestPuppyAuth("register",{
    username:name,password:enteredPassword,contactEmail:normalizeContactEmail(enteredEmail),
    termsAccepted:terms,privacyAccepted:privacy,
    joinSource:joinSource||null,joinDetails:joinSource?joinDetails.trim()||null:null,inviteCode,
    discordDmToken:discordDmToken||null
   });
   if(!result.registered)throw Error("PUP_SIGNUP_UNAVAILABLE");
   if(!result.access_token||!result.refresh_token){
    // No session issued: the manual sign-in afterwards arms the
    // choice screen itself, so do not leave it armed here.
    clearPendingSessionChoice();setPublicSessionMode(wasPublic);
   }
   setRegistered(true);
   const discordLinkFailed=discordDmToken!==null&&result.discordLinked===false;
   setPassword("");setConfirm("");
   setMessage("Paw ID created. You can now sign in with this username and password. Paw IDs allow one session per site — you can stay signed in on Puppy Clicker and Kitty Tap at the same time, but signing in on another device or browser ends the session here."
    +(discordLinkFailed?" "+DISCORD_LINK_FAILED_MESSAGE:"")
    +(!(result.access_token&&result.refresh_token)
     ?" After signing in, verify your email to finish setting up your Paw ID — a verified email is required for every Paw ID.":""));
   if(result.access_token&&result.refresh_token){
    const {error:sessionError}=await client.auth.setSession({
     access_token:result.access_token,refresh_token:result.refresh_token
    });
    if(!sessionError){
     try{
      const account=await verifyPuppySession(client);
      const {data}=await client.auth.getUser();
      if(data?.user){
       // Email the verification link for the required address
       // given at sign-up so it can become the recovery email.
       // A failed send never fails sign-up itself; the required-
       // email gate catches the account in 2 · Verify either way.
       const signupEmailVerification=await startSignupEmailVerification(
        client,enteredEmail,{currentEmail:data.user.email,
         recoveryEmail:account.recoveryEmail});
       if(onAuthenticated)onAuthenticated(data.user,
        {...account,signupEmailVerification,
         signupDiscordLinkFailed:discordLinkFailed});
       else window.location.assign("/account");
      }
     }catch{
      // The account was created; a manual sign-in can retry verification.
     }
    }
   }
  }catch(error){
   clearPendingSessionChoice();setPublicSessionMode(wasPublic);
   const code=typeof error?.message==="string"?error.message:"";
   setMessage(puppyAuthMessage(error));
   setMessageCode(code);
   setErrorPopup({title:/_UNAVAILABLE$|_FAILED$/.test(code)?"Server error — please try again shortly":"Create account could not complete",
    message:puppyAuthMessage(error),code});
   if(/USERNAME_TAKEN$/.test(code))showFieldErrors({username:"That username is already taken. Choose a different one."});
   else if(code==="DISCORD_DM_TOKEN_INVALID")
    failPlain(puppyAuthMessage(error)+" Your details are still filled in below.");
  }finally{setBusy(false);}
 }
 return <div className="account-auth-register android-auth-register">
  <p className="account-auth-description">Create a new Paw ID to play on the web. One Paw ID works across Pup Clinker, Puppy Clicker and Kitty Tap — each game keeps its own progress. Already play on Android? Use <strong>Sign In</strong> to keep your existing account and cloud progress. Both legal policies require acceptance.</p>
  {discordSignup?<DiscordSignupForm signup={discordSignup} onAuthenticated={onAuthenticated} onSignIn={onSignIn}/>:<>
  <form ref={formRef} className="profile-form" onSubmit={register} aria-label="Create Paw ID" autoComplete="on" noValidate>
   <label htmlFor="reg-name">Paw ID Username</label>
   <input id="reg-name" type="text" name="username" autoComplete="username" required minLength={3} maxLength={20}
    pattern="[A-Za-z0-9_-]{3,20}" value={username} onChange={e=>{setUsername(e.target.value);clearFieldError("username");}}
    aria-invalid={fieldErrors.username?"true":undefined}
    aria-describedby={"reg-name-hint"+(fieldErrors.username?" reg-name-error":"")}
    disabled={busy||registered} spellCheck="false" autoCapitalize="none" autoCorrect="off"/>
   <p id="reg-name-hint" className="account-security-note">3–20 characters: letters, numbers, underscores or hyphens.</p>
   {fieldErrors.username?<p id="reg-name-error" className="pawid-field-error" role="alert"><i className="fas fa-circle-exclamation" aria-hidden="true"/> {fieldErrors.username}</p>:null}
   <button className="account-auth-text-button" type="button" disabled={busy||registered}
    onClick={()=>{try{setUsername(suggestUsername(username));clearFieldError("username");setMessage("");setMessageCode("");}catch{failPlain("Secure name suggestions are not available in this browser.");}}}><i className="fas fa-dice" aria-hidden="true"/> Generate username</button>
   <label htmlFor="reg-pass">Paw ID Password</label>
   <PasswordField id="reg-pass" visibilityLabel="registration password" name="new-password" autoComplete="new-password" required minLength={8}
    maxLength={128} value={password} onChange={e=>{setPassword(e.target.value);clearFieldError("password");}} onInput={e=>{setPassword(e.currentTarget.value);clearFieldError("password");}} disabled={busy||registered}
    aria-invalid={fieldErrors.password?"true":undefined} aria-describedby={fieldErrors.password?"reg-pass-error":undefined}/>
   {fieldErrors.password?<p id="reg-pass-error" className="pawid-field-error" role="alert"><i className="fas fa-circle-exclamation" aria-hidden="true"/> {fieldErrors.password}</p>:null}
   <p className="account-security-note">Tap the password field to use Google Password Manager, Samsung Pass, Bitwarden, 1Password, or your browser's suggested strong password. You can also generate one here.</p>
   <button className="account-auth-text-button" type="button" disabled={busy||registered}
    onClick={()=>{try{const suggested=generateStrongPassword();setPassword(suggested);setConfirm(suggested);failPlain("Strong password generated. Save it in your password manager before completing registration.");}catch{failPlain("Secure password generation is unavailable in this browser.");}}}><i className="fas fa-lock" aria-hidden="true"/> Generate strong password</button>
   <div className="account-password-rules" aria-label="Password requirements">
    {passwordRules(password).map(rule=><span key={rule.label}
     className={"account-password-rule"+(rule.passed?" satisfied":"")}>
     {rule.passed?<i className="fas fa-check" aria-hidden="true"/>:<i className="fas fa-circle" aria-hidden="true" style={{opacity:.45}}/>} {rule.label}
    </span>)}
   </div>
   <label htmlFor="reg-confirm">Confirm Paw ID Password</label>
   <PasswordField id="reg-confirm" visibilityLabel="registration confirmation password" name="confirm-password" autoComplete="new-password" required minLength={8}
    maxLength={128} value={confirm} onChange={e=>{setConfirm(e.target.value);clearFieldError("confirm");}} onInput={e=>{setConfirm(e.currentTarget.value);clearFieldError("confirm");}} disabled={busy||registered}
    aria-invalid={fieldErrors.confirm||(confirm&&password&&confirm!==password)?"true":undefined} aria-describedby="reg-confirm-status"/>
   <p id="reg-confirm-status" aria-live="polite">{fieldErrors.confirm
    ?<span className="pawid-field-error"><i className="fas fa-circle-exclamation" aria-hidden="true"/> {fieldErrors.confirm}</span>
    :confirm&&password?(confirm===password
     ?<span className="pawid-field-ok"><i className="fas fa-check" aria-hidden="true"/> Passwords match.</span>
     :<span className="pawid-field-error"><i className="fas fa-circle-exclamation" aria-hidden="true"/> Passwords do not match yet.</span>):null}</p>
   <label htmlFor="reg-email">Email address (required)</label>
   <input id="reg-email" type="email" name="email" autoComplete="email" maxLength={254} required
    value={contactEmail} onChange={e=>{setContactEmail(e.target.value);clearFieldError("email");}} onInput={e=>{setContactEmail(e.currentTarget.value);clearFieldError("email");}} disabled={busy||registered}
    aria-invalid={fieldErrors.email?"true":undefined} aria-describedby={"reg-email-hint"+(fieldErrors.email?" reg-email-error":"")}/>
   {fieldErrors.email?<p id="reg-email-error" className="pawid-field-error" role="alert"><i className="fas fa-circle-exclamation" aria-hidden="true"/> {fieldErrors.email}</p>:null}
   <p id="reg-email-hint" className="account-security-note">A verified email is required for every Paw ID. We will email this address a verification link after sign-up; confirm it to finish setting up your account. It is where password-reset links and security notices go, and we never sell it.</p>
   {inviteCode&&<p className="account-security-note" role={inviteCheck==="invalid"?"alert":undefined}>{inviteCheck==="valid"?(inviterName.toLowerCase()==="system"?<><i className="fas fa-champagne-glasses" aria-hidden="true"/> You were invited by <strong>@system</strong>, the official Puppy Clicker account. This invite earns no referral rewards, and @system cannot see your account.</>:<><i className="fas fa-champagne-glasses" aria-hidden="true"/> You were invited by <strong>@{inviterName}</strong>. They can see your public username, signup date and referral reward status and may earn a gift when you qualify.</>):inviteCheck==="invalid"?<><i className="fas fa-triangle-exclamation" aria-hidden="true"/> This invite link does not match an active Puppy Clicker player, so no invite reward can be linked to it. You can still create your account.</>:"Invite link detected — checking it now…"}</p>}
    <JoinSourceFields idPrefix="pup-register" inviteCode={inviteCode} source={joinSource} onSourceChange={setJoinSource}
    details={joinDetails} onDetailsChange={setJoinDetails} disabled={busy||registered}/>
   <label className="account-auth-consent">
    <input id="reg-terms" type="checkbox" required checked={terms} onChange={e=>{setTerms(e.target.checked);clearFieldError("terms");}} disabled={busy||registered}
     aria-invalid={fieldErrors.terms&&!terms?"true":undefined} aria-describedby={fieldErrors.terms?"reg-terms-error":undefined}/>
    <span>I agree to the <a className="pup-link-button" href="/legal/terms" target="_blank" rel="noopener noreferrer">Terms of Use</a>.</span>
   </label>
   <label className="account-auth-consent">
    <input id="reg-privacy" type="checkbox" required checked={privacy} onChange={e=>{setPrivacy(e.target.checked);clearFieldError("terms");}} disabled={busy||registered}
     aria-invalid={fieldErrors.terms&&!privacy?"true":undefined} aria-describedby={fieldErrors.terms?"reg-terms-error":undefined}/>
    <span>I acknowledge the <a className="pup-link-button" href="/legal/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>, including website connection and account security records.</span>
   </label>
   {fieldErrors.terms?<p id="reg-terms-error" className="pawid-field-error" role="alert"><i className="fas fa-circle-exclamation" aria-hidden="true"/> {fieldErrors.terms}</p>:null}
   <button className="pup-signin-submit" type="submit" disabled={busy||registered||!client} aria-busy={busy?"true":undefined}>
    {busy?<><i className="fas fa-spinner fa-spin" aria-hidden="true"/> Creating account…</>:registered?<><i className="fas fa-check" aria-hidden="true"/> Account created</>:"Continue"}
   </button>
   <p className="pup-auth-small">After Continue: <strong>Verify</strong> (verified email required; Discord DM optional), then <strong>Stay signed in</strong>.</p>
  </form>
  <DiscordDmSignup requestAuth={requestPuppyAuth} onVerified={setDiscordDmToken} onPhaseChange={onDmPhaseChange}/>
  <AuthOrDivider/>
  <DiscordButton disabled={discordBusy||registered} onClick={()=>void registerWithDiscord()}>
   {discordBusy?"Connecting to Discord…":"Register with Discord"}
  </DiscordButton>
  <p className="pup-auth-small">Registering with Discord also turns on Discord DM verification codes for your account when verification arrives.</p>
  </>}
  {message?<p className="portal-message" role={messageCode?"alert":"status"} aria-live="polite">{message}</p>:null}
  {message&&messageCode&&puppyAuthHelp(messageCode)?<p><a className="pup-link-button" href={puppyAuthHelp(messageCode).href}>{puppyAuthHelp(messageCode).label} <i className="fas fa-arrow-right" aria-hidden="true"/></a></p>:null}
  {message&&messageCode?<p className="account-security-note">Support ref: {(getActivitySessionId()||"").slice(0,8)} — quote this if you contact support.</p>:null}
  {registered&&onSignIn?<button type="button" className="account-auth-text-button" onClick={onSignIn}>Sign in with your new account</button>:null}
  {errorPopup?<AuthErrorPopup title={errorPopup.title} message={errorPopup.message}
   help={errorPopup.code?puppyAuthHelp(errorPopup.code):null}
   supportRef={errorPopup.code?(getActivitySessionId()||"").slice(0,8):""}
   primaryLabel={errorPopup.code==="PUP_USERNAME_TAKEN"?"Try a different username":"Try again"}
   secondaryLabel="Sign in instead" onSecondary={()=>{setErrorPopup(null);onSignIn?.();}}
   onClose={()=>setErrorPopup(null)}/>:null}
 </div>;
}
