import React,{useEffect,useState} from "react";
import ReferralRewards from "../pages/ReferralRewards.jsx";
import WebAccountGate,{useWebAccount} from "../game/web/AccountGate.jsx";
import {beginPuppyDiscord,verifyPuppySession,puppyAuthMessage,requestPuppyAuth} from "../game/web/puppyOAuth.js";
import {describeDevice,formatTime,sessionIsOnline} from "../admin/adminPresentation.js";
import {DISCORD_ICON_URL} from "../lib/discordIcon.js";
import PupEyeBrand from "../components/PupEyeBrand.jsx";
import ProfileAvatarEditor from "./ProfileAvatarEditor.jsx";
import PupGiftRequests from "./PupGiftRequests.jsx";
import {avatarForAccount} from "../lib/pupWebApi.js";
import {suggestUsername,suggestDisplayName,generateStrongPassword} from "../lib/nameSuggestions.js";
import {ProfileAvatar,PUP_ACCOUNT_CHANGED} from "./SiteAccountMenu.jsx";
import {client} from "../lib/supabase.js";
import PasswordField from "./PasswordField.jsx";
import ConfirmSignOut from "./ConfirmSignOut.jsx";
import {friendInviteUrl} from "../lib/friendInvite.js";
import {accountRole} from "../lib/accountRole.js";
import {SESSION_CHOICES,normalizeSessionChoice,setPublicSessionMode,rememberSessionChoice} from "../lib/sessionDuration.js";

function AccountSessions({client,onSignOut}){
 const [sessions,setSessions]=useState(null);
 const [busy,setBusy]=useState("");
 const [message,setMessage]=useState("");
 const load=async()=>{
  try{
   const {data,error}=await client.auth.getSession();
   const token=data?.session?.access_token;
   if(error||!token)throw Error("PUP_ACCOUNT_SESSION_REQUIRED");
   const result=await requestPuppyAuth("sessions-list",{},token);
   setSessions(Array.isArray(result.sessions)?result.sessions:[]);
  }catch{setSessions([]);setMessage("Could not load your sessions right now. Please refresh and try again.");}
 };
 useEffect(()=>{void load();},[]);
 const revoke=async(session)=>{
  if(busy)return;
  setBusy(session?session.id:"others");setMessage("");
  try{
   const {data,error}=await client.auth.getSession();
   const token=data?.session?.access_token;
   if(error||!token)throw Error("PUP_ACCOUNT_SESSION_REQUIRED");
   const result=await requestPuppyAuth("sessions-revoke",session?{sessionId:session.id}:{scope:"others"},token);
   if(result.current){await onSignOut();return;}
   setMessage(session?"Session removed. That device must sign in again.":"Other sessions removed. Those devices must sign in again.");
   await load();
  }catch{setMessage("Could not remove that session. Please refresh and try again.");}
  finally{setBusy("");}
 };
 const others=(sessions||[]).filter(s=>!s.current&&!s.endedAt);
 const current=(sessions||[]).find(s=>s.current&&!s.endedAt)||null;
 const currentChoice=current?.sessionPublic?"public":current?.sessionDays?String(current.sessionDays):"30";
 const [choice,setChoice]=useState(null);
 const selectedChoice=choice??currentChoice;
 const changeDuration=async()=>{
  if(busy)return;
  setBusy("duration");setMessage("");
  try{
   const {data,error}=await client.auth.getSession();
   const token=data?.session?.access_token;
   if(error||!token)throw Error("PUP_ACCOUNT_SESSION_REQUIRED");
   const result=await requestPuppyAuth("sessions-duration",{sessionChoice:selectedChoice},token);
   // Move the stored token to match: public = sessionStorage only,
   // otherwise persistent storage. Refresh rewrites it via auth storage.
   setPublicSessionMode(selectedChoice==="public");
   rememberSessionChoice(selectedChoice);
   try{await client.auth.refreshSession();}catch{}
   setChoice(null);
   setMessage(selectedChoice==="public"
    ?"Public mode on: your token now lives only in this tab and is removed instantly on close or sign-out (4 hours at most)."
    :"Session length updated. This session now ends "+new Date(result.session.expiresAt).toLocaleString()+".");
   await load();
  }catch{setMessage("Could not update your session length. Please refresh and try again.");}
  finally{setBusy("");}
 };
 const signOutRemoveToken=async()=>{
  if(busy)return;
  setBusy("remove-token");
  try{
   const {data}=await client.auth.getSession();
   const token=data?.session?.access_token;
   if(token)await requestPuppyAuth("sessions-revoke",{scope:"all"},token).catch(()=>{});
  }catch{}
  setPublicSessionMode(false);
  await onSignOut();
 };
 return <section className="portal-card" aria-labelledby="account-sessions-heading">
  <h3 id="account-sessions-heading"><i className="fas fa-mobile-screen-button" aria-hidden="true"/> Sessions</h3>
  <p className="account-security-note"><strong>One session per account.</strong> Signing in on another device or browser ends your other sessions. If you change your display name, username or password, or link Discord, your other sessions are cleared too and those devices must sign in again. You can remove a session here at any time.</p>
  {sessions===null?<p role="status">Loading your sessions…</p>:sessions.length===0?<p>No website sessions recorded for your account yet.</p>:
   <div className="account-sessions-list">{sessions.map(s=>{const device=describeDevice(s.userAgent);const online=sessionIsOnline(s);return <div className="profile-row" key={s.id}>
    <span><small>{device.device} · {device.browser}{s.ip?" · "+s.ip:""}</small>
    <strong>{s.current?"This device":online?"Active now":"Session"} · Ref {s.ref}</strong>
    <small>{s.endedAt?"Ended "+formatTime(s.endedAt):"Last seen "+formatTime(s.lastSeenAt)}</small></span>
    {s.current?<span className="verified">Current</span>:s.endedAt?<span>Ended</span>:
     <button className="small-action" type="button" disabled={!!busy} onClick={()=>void revoke(s)}>{busy===s.id?"Removing…":"Remove"}</button>}
   </div>;})}</div>}
  <div className="profile-row"><span>
   <small><i className="fas fa-clock" aria-hidden="true"/> Stay signed in for</small>
   <strong>{current?.sessionPublic?"Public computer / library":current?.sessionDays?current.sessionDays===365?"1 year":current.sessionDays+" day"+(current.sessionDays===1?"":"s"):"No expiry set (older session)"}</strong>
   <small>{current?.sessionExpiresAt?"Ends "+formatTime(current.sessionExpiresAt):"Pick a length to set an expiry for this session."}</small></span></div>
  <label htmlFor="account-session-choice">Session length</label>
  <select id="account-session-choice" value={selectedChoice} disabled={!!busy}
   onChange={e=>setChoice(normalizeSessionChoice(e.target.value))}>
   {SESSION_CHOICES.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}
  </select>
  <p className="account-security-note">{selectedChoice==="public"
   ?"Public mode keeps your token only in this browser tab, removed instantly on close or sign-out, with a 4-hour server cap."
   :"On a library or shared computer, choose the public option instead — do not use 30 days or 1 year there."}</p>
  <button type="button" className="cta cta-secondary stretch" disabled={!!busy||selectedChoice===currentChoice}
   onClick={()=>void changeDuration()}>{busy==="duration"?"Updating…":"Update session length"}</button>
  {current?.sessionPublic?<button type="button" className="cta stretch" disabled={!!busy}
   onClick={()=>void signOutRemoveToken()}><i className="fas fa-right-from-bracket" aria-hidden="true"/> {busy==="remove-token"?"Removing token…":"Sign out & remove token now"}</button>:null}
  {others.length>0?<button type="button" className="cta cta-secondary stretch" disabled={!!busy} onClick={()=>void revoke(null)}>{busy==="others"?"Removing…":"Remove all other sessions"}</button>:null}
  {message?<p className="portal-message" role="status">{message}</p>:null}
 </section>;
}
function AccountDashboard(){
 const {client,pupAccount,signOut}=useWebAccount();
 const [confirmSignOut,setConfirmSignOut]=useState(false);
 const [signOutBusy,setSignOutBusy]=useState(false);
 const [signOutError,setSignOutError]=useState("");
 const [profile,setProfile]=useState(pupAccount);
 const [displayName,setDisplayName]=useState(pupAccount.displayName||pupAccount.username||"");
 const [editing,setEditing]=useState(false);
 const [inviteStyle,setInviteStyle]=useState(()=>{try{return localStorage.getItem("pup-invite-link-style")==="v1"?"v1":"v2";}catch{return "v2";}});
 const [saving,setSaving]=useState(false);
 const [status,setStatus]=useState("");
 const [cloud,setCloud]=useState({loading:true,exists:null,updatedAt:null});
 const [refreshing,setRefreshing]=useState(false);
 const [credentialUsername,setCredentialUsername]=useState(pupAccount.username||"");
 const [credentialPassword,setCredentialPassword]=useState("");
 const [credentialConfirmation,setCredentialConfirmation]=useState("");
 const [credentialBusy,setCredentialBusy]=useState(false);
 const [credentialMessage,setCredentialMessage]=useState("");
 const [discordLinkBusy,setDiscordLinkBusy]=useState(false);
 const [discordLinkMessage,setDiscordLinkMessage]=useState("");
 useEffect(()=>{
  const url=new URL(globalThis.location.href);
  if(url.searchParams.get("discord")!=="linked")return;
  setDiscordLinkMessage("Discord connected to your existing Pup Account. Your game progress and Friend Code are unchanged.");
  url.searchParams.delete("discord");
  globalThis.history.replaceState(globalThis.history.state,"",url.pathname+url.search+url.hash);
 },[]);
 useEffect(()=>{
  const id=window.location.hash.slice(1);
  if(!["profile-settings","account-security","account-management"].includes(id))return;
  const frame=requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:"start"}));
  return ()=>cancelAnimationFrame(frame);
 },[]);
 const refresh=async()=>{
  setRefreshing(true);setStatus("");
  try{
   const account=await verifyPuppySession(client);
   setProfile(await avatarForAccount(account));
   if(!editing)setDisplayName(account.displayName||account.username||"");
   if(!credentialBusy)setCredentialUsername(account.username||"");
  }catch{
   setStatus("Could not refresh your account details. Please sign in again if the problem continues.");
   setRefreshing(false);
   return;
  }
  try{
   const {data,error}=await client.functions.invoke("pup-web-auth",{body:{action:"cloud-save-read"}});
   if(error||!data?.verified)throw Error("CLOUD_CHECK_FAILED");
   setCloud({loading:false,exists:data.cloud?.exists===true,
    updatedAt:data.cloud?.updatedAt||null});
  }catch{
   // Account identity remains verified even if the cloud endpoint is temporarily unavailable.
   setCloud({loading:false,exists:null,updatedAt:null});
  }finally{setRefreshing(false);}
 };
 useEffect(()=>{void refresh();},[]);
 const save=async event=>{
  event.preventDefault();
  if(saving)return;
  const name=displayName.trim();
  if(name.length<2||name.length>24||!/^[\p{L}\p{N} ._'’-]+$/u.test(name)){
   setStatus("Display name must be 2–24 characters, using letters, numbers, spaces or . _ ' -.");
   return;
  }
  setSaving(true);setStatus("");
  try{
   const {data,error}=await client.functions.invoke("pup-web-auth",{body:{action:"account-update",displayName:name}});
   if(error||!data?.updated)throw Error("ACCOUNT_UPDATE_FAILED");
   setProfile(old=>({...old,displayName:data.displayName||name}));
   setDisplayName(data.displayName||name);setEditing(false);
   setStatus("Display name saved to your Pup Account.");
    window.dispatchEvent(new Event(PUP_ACCOUNT_CHANGED));
  }catch{setStatus("Unable to save your display name. Please try again.");}
  finally{setSaving(false);}
 };

 const linkDiscord=async()=>{
  if(discordLinkBusy||profile.discordUserId)return;
  setDiscordLinkBusy(true);setDiscordLinkMessage("");
  try{
   // Linking is authorized for the signed-in account, never a browser-supplied player ID.
   const {data,error}=await client.auth.getUser();
   if(error||!data?.user)throw Error("PUP_ACCOUNT_SESSION_REQUIRED");
   const checked=await verifyPuppySession(client);
   if(checked.id!==pupAccount.id)throw Error("PUP_ACCOUNT_SESSION_REQUIRED");
   if(checked.discordUserId)throw Error("PUP_ACCOUNT_DISCORD_ALREADY_LINKED");
   const url=await beginPuppyDiscord({mode:"link",authUserId:data.user.id});
   window.location.assign(url);
  }catch(error){
   setDiscordLinkMessage(puppyAuthMessage(error));
   setDiscordLinkBusy(false);
  }
 };
 const saveCredentials=async event=>{
  event.preventDefault();
  if(credentialBusy)return;
  const fields=new FormData(event.currentTarget);
  // A password manager can populate inputs before React receives an onChange.
  const username=String(fields.get('username')??credentialUsername).trim();
  const password=String(fields.get('new-password')??credentialPassword);
  const confirmation=String(fields.get('confirm-password')??credentialConfirmation);
  if(!/^[A-Za-z0-9_-]{3,20}$/.test(username)){
   setCredentialMessage("Username must be 3–20 letters, numbers, underscores or hyphens.");return;
  }
  if(password.length<8||password.length>128){
   setCredentialMessage("Password must be between 8 and 128 characters.");return;
  }
  if(password!==confirmation){
   setCredentialMessage("Passwords do not match.");return;
  }
  setCredentialBusy(true);setCredentialMessage("");
  try{
   // Confirm the session owns this account and the username is available
   // before Supabase Auth changes the signed-in user's own password.
   const check=await client.functions.invoke("pup-web-auth",{
    body:{action:"credential-check",username}
   });
   if(check.error||check.data?.available!==true)
    throw Error(check.data?.error||"CREDENTIAL_CHECK_FAILED");
   const updated=await client.auth.updateUser({password});
   if(updated.error)throw Error("PASSWORD_UPDATE_FAILED");
   const linked=await client.functions.invoke("pup-web-auth",{
    body:{action:"credential-link",username}
   });
   if(linked.error||linked.data?.updated!==true)
    throw Error(linked.data?.error||"CREDENTIAL_LINK_FAILED");
   setProfile(old=>({...old,username,passwordLoginEnabled:true}));
   setCredentialMessage("Username and password login are now enabled for this Pup Account.");
    window.dispatchEvent(new Event(PUP_ACCOUNT_CHANGED));
   setStatus("");
  }catch{
   setCredentialMessage("Could not complete password login setup. Your existing account remains accessible through Discord. Verify your connection and retry.");
  }finally{
   setCredentialPassword("");setCredentialConfirmation("");setCredentialBusy(false);
  }
 };
 const inviteUrl=friendInviteUrl(inviteStyle==="v1"?profile.friendCode:profile.username);
 const chooseInviteStyle=style=>{setInviteStyle(style);try{localStorage.setItem("pup-invite-link-style",style);}catch{}};
 const shareFriendCode=async(value=inviteUrl,label="Invite link")=>{
  if(!value)return;
  try{
   if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);setStatus(label+" copied.");return;}
  }catch{}
  setStatus("Select and copy the "+label.toLowerCase()+" shown in Account details.");
 };
 const shareInvite=async()=>{
  if(!inviteUrl)return;
  if(typeof navigator.share==="function"){
   try{await navigator.share({title:"@"+profile.username+"’s Invite to Puppy Clicker",text:"Join my pack in Puppy Clicker! Create a free Pup Account.",url:inviteUrl});return;}
   catch(error){if(error?.name==="AbortError")return;}
  }
  await shareFriendCode();
 };
 const detail=(label,value,description)=> <div className="account-detail" key={label}>
  <dt>{label==="PupEye Anticheat"?<PupEyeBrand compact label={label}/>:label}</dt><dd>{value||"Not available"}</dd>{description?<small>{description}</small>:null}
 </div>;
 const connected=profile.discordUserId?"Connected":"Not connected";
 const standing=profile.status==="VERIFIED"||!profile.status?"Verified":profile.status;
 const connection=profile.webOnly===true?"Website Pup Account (not linked to Android)":
   profile.linkedFromPlay===true?"Linked to Android Pup Account":
  profile.linkedFromPlay===false?"Pup Account · Android connection unavailable":"Checking Android connection…";
 const gameplay=profile.gameplayWritable===true?"Enabled":
  profile.gameplayWritable===false?"Unavailable":"Checking…";
 const cloudLabel=cloud.loading?"Checking protected cloud save…":
  cloud.exists===true?"Cloud backup found":cloud.exists===false?"No cloud backup found":"Cloud status unavailable";
 return <div className="account-content">
  <div className="account-heading"><p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUP ACCOUNT</p><h1>Your account</h1><p>View your verified Puppy Clicker identity, profile picture and Android-linked account details. Only your signed-in account is shown.</p></div>
  <div className="account-grid">
   <div className="portal-stack account-primary-stack">
   <section className="portal-card profile-main" aria-label="Pup Account details">
    <div className="profile-head"><ProfileAvatar account={profile} className="profile-avatar-large"/><div><small>Signed in as</small><h2>{profile.displayName||profile.username}</h2><p>@{profile.username}</p></div><span className="verified"><i className="fas fa-check" aria-hidden="true"/> {standing}</span></div>
    <div className="portal-divider"></div>
    <h3><i className="fas fa-user" aria-hidden="true"/> Account details</h3>
    <dl className="account-details">
     {detail("Account username","@"+profile.username)}
     {detail("Display name",profile.displayName||profile.username)}
     {detail("Friend Code",profile.friendCode,"Share this code to connect with players in Trade Hub.")}
     {detail("Account standing",standing)}
     {detail("Role",profile.guildRole===undefined?"Checking…":accountRole(profile.guildRole))}
     {detail("Account connection",connection)}
     {detail("Gameplay access",gameplay)}
     {detail("PupEye Anticheat",profile.pupeyeWeb?.mode==="server-verified"?"Server protection active":"Checking protection…",
       "Browser gameplay and privileged actions use server-side account verification and abuse limits. Browser identification is not Android device attestation.")}
     {detail("Discord",connected)}
     {profile.discordProfile?<>
      {detail("Discord username",profile.discordProfile.username?"@"+profile.discordProfile.username:null)}
      {detail("Discord display name",profile.discordProfile.displayName)}
      {detail("Discord user ID",profile.discordProfile.id)}
      {profile.discordProfile.email?detail("Discord email",profile.discordProfile.email,
       "Returned through Discord OAuth. Not automatically a verified Supabase recovery email."):null}
     </>:null}
     {profile.recoveryEmail?detail("Verified recovery email",profile.recoveryEmail,"Confirmed by Supabase Auth. Used for password-reset links."):detail("Verified recovery email","Not configured","Visit /recovery to link and verify an email address.")}
     {profile.contactEmail?detail("Support contact email",profile.contactEmail,"Visible only to your signed-in account."):null}
    </dl>
     <p className="pup-admin-note">For account security, the website records recent signed-in visits, IP address (when available), browser information and page path for authorized staff review. These are website sessions, not Android installations. One session per account: signing in somewhere else ends your other sessions, and changing your display name, username or password, or linking Discord clears your other sessions too — you can view and remove your sessions in the Sessions card on this page.</p>
    <nav className="account-shortcut-grid" aria-label="Pup Account shortcuts">
     <a className="cta cta-secondary" href="/pupeye/status"><i className="fas fa-eye" aria-hidden="true"/> Check my PupEye status</a>
     <a className="cta cta-secondary" href="/pupeye">About PupEye</a>
     {["MODERATOR","MOD","ADMIN","DEVELOPER"].includes(profile.guildRole)&&<a className="cta cta-secondary" href="/account/admin/rarity">Puppy rarities</a>}
     {["ADMIN","DEVELOPER"].includes(profile.guildRole)&&<a className="cta cta-secondary" href="/account/admin"><i className="fas fa-shield-halved" aria-hidden="true"/> Open Admin Panel</a>}
     </nav>
    {inviteUrl&&<section className="profile-form" aria-label="Share Friend Code">
     <label htmlFor="pup-friend-invite"><i className="fas fa-paw" aria-hidden="true"/> Invite friends to Puppy Clicker</label>
     <input id="pup-friend-invite" type="url" readOnly value={inviteUrl} onFocus={e=>e.currentTarget.select()} aria-label="Friend invite link"/>
     <div className="account-shortcut-grid" role="group" aria-label="Invite link style">
      <button type="button" className={"cta "+(inviteStyle==="v2"?"cta-primary":"cta-secondary")} aria-pressed={inviteStyle==="v2"} onClick={()=>chooseInviteStyle("v2")}>v2 · Username link</button>
      <button type="button" className={"cta "+(inviteStyle==="v1"?"cta-primary":"cta-secondary")} aria-pressed={inviteStyle==="v1"} onClick={()=>chooseInviteStyle("v1")} disabled={!profile.friendCode}>v1 · Friend code link</button>
     </div>
     <small>{inviteStyle==="v2"?"Your link uses your username (@"+profile.username+").":"Your link uses your friend code ("+profile.friendCode+")."} Both styles work — existing links keep counting.</small>
     <div className="account-shortcut-grid">
      <button type="button" className="cta cta-primary" onClick={()=>void shareInvite()}>Share invite</button>
      <button type="button" className="cta cta-secondary" onClick={()=>void shareFriendCode()}>Copy invite link</button>
      <button type="button" className="cta cta-secondary" onClick={()=>void shareFriendCode(profile.friendCode,"Friend Code")}>Copy Friend Code</button>
     </div>
     <ReferralRewards key={profile.id} client={client} accountId={profile.id}/>
    </section>}
    <div className="portal-divider"></div>
    <h3 id="profile-settings"><i className="fas fa-pen" aria-hidden="true"/> Profile settings</h3>
     <ProfileAvatarEditor account={profile} onChanged={avatarUrl=>setProfile(old=>({...old,avatarUrl}))}/>
    {editing?<form onSubmit={save} className="profile-form"><label htmlFor="pupDisplayName">Display name</label><input id="pupDisplayName" name="nickname" value={displayName} maxLength={24} onChange={e=>setDisplayName(e.target.value)} autoComplete="nickname"/>
     <button className="account-auth-text-button" type="button" disabled={saving}
      onClick={()=>{try{setDisplayName(suggestDisplayName(displayName));setStatus('');}catch{setStatus('Secure name suggestions are unavailable in this browser.');}}}><i className="fas fa-dice" aria-hidden="true"/> Suggest display name</button>
     <div className="form-actions"><button className="cta cta-primary" disabled={saving} type="submit">{saving?"Saving…":"Save display name"}</button><button className="cta cta-secondary" type="button" onClick={()=>{setEditing(false);setDisplayName(profile.displayName||profile.username);}}>Cancel</button></div></form>:
     <div className="profile-row"><span><small>Display name</small><strong>{profile.displayName||profile.username}</strong></span><button className="small-action" type="button" onClick={()=>setEditing(true)}>Edit name</button></div>}
    {status?<p className="portal-message" role="status">{status}</p>:null}
   </section>
    <section className="portal-card"><h3><i className="fas fa-cloud" aria-hidden="true"/> Cloud game progress</h3><p>Your website and Android game use the same protected Pup Account save when linked. No backend credentials or private save identifiers are displayed.</p><p className="cloud-status" role="status">{cloudLabel}</p>
     {cloud.updatedAt?<p className="cloud-updated">Last cloud update: {new Date(cloud.updatedAt).toLocaleString()}</p>:null}
     <a href="/play" className="cta cta-primary stretch"><i className="fas fa-paw" aria-hidden="true"/> Continue playing</a>
    </section>

    <section className="portal-card" aria-labelledby="pup-inventory-account-heading">
     <h3 id="pup-inventory-account-heading"><i className="fas fa-suitcase" aria-hidden="true"/> Your inventory</h3>
     <p>Browse your collected puppies, accessories, upgrade tickets, purchased upgrades and current wallet from your protected game save.</p>
     <a href="/account/inventory" className="cta cta-primary stretch"><i className="fas fa-suitcase" aria-hidden="true"/> Open inventory</a>
    </section>
   </div>
   <div className="portal-stack account-secondary-stack">
    <section className="portal-card" aria-labelledby="discord-account-heading">
     <h3 id="discord-account-heading"><i className="fas fa-link" aria-hidden="true"/> Discord account</h3>
     {profile.discordUserId?<>
      <p><strong>Connected</strong> — {profile.discordProfile?.displayName||profile.discordProfile?.username||"Discord user"}.</p>
      <p className="account-security-note">Discord signs you in to this same Pup Account. Your Pup username and password remain available if enabled.</p>
     </>:<>
      <p>Link Discord to your existing Pup Account. Your puppies, cloud save, rewards, Friend Code and password login stay with this account.</p>
      <button type="button" className="cta cta-primary stretch" onClick={()=>void linkDiscord()} disabled={discordLinkBusy}>
       <img src={DISCORD_ICON_URL} alt="" width="22" height="22" style={{verticalAlign:"middle",marginRight:8}}/>
       {discordLinkBusy?"Connecting to Discord…":"Link Discord account"}
      </button>
      <p className="account-security-note">Authorize Puppy Clicker's Discord application. A Discord account linked to another Pup Account cannot be transferred here.</p>
     </>}
     {discordLinkMessage?<p className="portal-message" role="status">{discordLinkMessage}</p>:null}
    </section>
    <section className="portal-card">
     <h3 id="account-security"><i className="fas fa-lock" aria-hidden="true"/> Username &amp; password login</h3>
     <p>{profile.passwordLoginEnabled===true?"Password login is enabled for your Pup Account. You can change your password here.":"Add a username and password to the Pup Account you're already signed into with Discord. Your cloud progress, Friend Code, and game ownership are preserved."}</p>
     <form className="profile-form account-credentials" onSubmit={saveCredentials} autoComplete="on">
      <label htmlFor="pupCredentialUsername">Pup Account username</label>
      <input id="pupCredentialUsername" type="text" minLength={3} maxLength={20}
       spellCheck="false" autoCapitalize="none" autoCorrect="off" required
       value={credentialUsername} onChange={e=>setCredentialUsername(e.target.value)}
       name="username" autoComplete="username"/>
      <button className="account-auth-text-button" type="button" disabled={credentialBusy}
       onClick={()=>{try{setCredentialUsername(suggestUsername(credentialUsername));setCredentialMessage('');}catch{setCredentialMessage('Secure username suggestions are unavailable in this browser.');}}}><i className="fas fa-dice" aria-hidden="true"/> Generate username</button>
      <label htmlFor="pupCredentialPassword">{profile.passwordLoginEnabled?"New password":"Password"}</label>
      <PasswordField id="pupCredentialPassword" visibilityLabel="account password" name="new-password" minLength={8} maxLength={128}
       required value={credentialPassword} onChange={e=>setCredentialPassword(e.target.value)} onInput={e=>setCredentialPassword(e.currentTarget.value)}
       autoComplete="new-password"/>
      <p className="account-security-note">Use your browser or password manager's suggested strong password, or generate one below. Save it in your password manager before submitting.</p>
      <button type="button" className="account-auth-text-button" disabled={credentialBusy}
       onClick={()=>{try{const strong=generateStrongPassword();setCredentialPassword(strong);setCredentialConfirmation(strong);setCredentialMessage('Strong password generated. Save it to your password manager before updating.');}catch{setCredentialMessage('Secure password generation is unavailable in this browser.');}}}><i className="fas fa-lock" aria-hidden="true"/> Generate strong password</button>
      <label htmlFor="pupCredentialConfirm">Confirm password</label>
      <PasswordField id="pupCredentialConfirm" visibilityLabel="account confirmation password" name="confirm-password" minLength={8} maxLength={128}
       required value={credentialConfirmation} onChange={e=>setCredentialConfirmation(e.target.value)} onInput={e=>setCredentialConfirmation(e.currentTarget.value)}
       autoComplete="new-password"/>
      <button className="cta cta-primary stretch" type="submit" disabled={credentialBusy}>
       {credentialBusy?"Securing account…":profile.passwordLoginEnabled?"Update password login":"Enable password login"}
      </button>
     </form>
     {credentialMessage?<p className="portal-message" role="status">{credentialMessage}</p>:null}
     <p className="account-security-note">Use a unique password. Sign-in details are sent to Supabase Auth over HTTPS and are not stored in the website's source code or local preferences.</p>
    </section>
    <section className="portal-card" aria-labelledby="account-verification-heading">
     <h3 id="account-verification-heading"><i className="fas fa-shield-halved" aria-hidden="true"/> Security — verification codes <span className="pup-session-tag warn">Coming soon</span></h3>
     <p>Set up how Puppy Clicker can verify it's you at sign-in. Methods you have here will show on the Verify step when it turns on — for now that step is skipped.</p>
     <div className="pup-security-methods">
      <div className="pup-security-method"><div><strong>Discord DM</strong>
       <p>{profile.discordUserId
        ?"Discord is linked to your Pup Account — DM codes will be on automatically."
        :"Link Discord above to turn Discord DM codes on. Creating an account with Discord does this too."}</p></div>
       <span className={"pup-session-tag"+(profile.discordUserId?"":" warn")}>{profile.discordUserId?"Ready":"Not linked"}</span></div>
      <div className="pup-security-method"><div><strong>Email</strong>
       <p>{profile.contactEmail||profile.recoveryEmail
        ?"An email is on your account — email codes will use it when verification arrives."
        :"No contact email yet. Add one during registration or ask support to update it."}</p></div>
       <span className={"pup-session-tag"+(profile.contactEmail||profile.recoveryEmail?"":" warn")}>{profile.contactEmail||profile.recoveryEmail?"Ready":"Not set up"}</span></div>
      <div className="pup-security-method"><div><strong>Authenticator app</strong>
       <p>Google Authenticator, Authy or similar. One-time setup arrives with verification codes.</p></div>
       <span className="pup-session-tag warn">Coming soon</span></div>
      <div className="pup-security-method"><div><strong>Text message (SMS)</strong>
       <p>No phone number on this account.</p></div>
       <span className="pup-session-tag warn">Not set up</span></div>
     </div>
    </section>
    <AccountSessions client={client} onSignOut={async()=>{try{await signOut();}catch{} window.location.assign("/");}}/>
    <PupGiftRequests/>
    <section className="portal-card account-management-card" aria-labelledby="account-management">
     <h3 id="account-management">Account management</h3>
     <p>Refresh your verified account connection, reset a forgotten password, or request account recovery.</p>
     <div className="account-management-actions">
      <a href="/recovery" className="cta cta-secondary"><i className="fas fa-lock" aria-hidden="true"/> Account recovery</a>
      <button type="button" className="cta cta-secondary" onClick={()=>void refresh()} disabled={refreshing}>{refreshing?"Refreshing…":"Refresh account details"}</button>
      <button type="button" className="cta cta-secondary" onClick={()=>{setSignOutError("");setConfirmSignOut(true);}}>Sign out</button>
     </div>
    </section>
   </div>
  </div>
  <ConfirmSignOut open={confirmSignOut} busy={signOutBusy} error={signOutError}
   onCancel={()=>{setConfirmSignOut(false);setSignOutError("");}}
   onConfirm={async()=>{
    if(signOutBusy)return;
    setSignOutBusy(true);setSignOutError("");
    try{
     const result=await signOut();
     if(result?.error)throw result.error;
     window.location.assign("/");
    }catch{
     setSignOutError("Couldn't sign out. Please retry.");
     setSignOutBusy(false);
    }
   }}/>
 </div>;
}
export default function AccountPortal(){return <WebAccountGate><AccountDashboard/></WebAccountGate>;}
