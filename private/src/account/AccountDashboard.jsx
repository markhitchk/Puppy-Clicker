import {getPlayerCacheSync,setPlayerCacheSync} from '../storage/playerCacheWeb.js';
import React,{useEffect,useState} from "react";
import ReferralRewards from "../pages/ReferralRewards.jsx";
import WebAccountGate,{useWebAccount} from "../game/web/AccountGate.jsx";
import {beginPuppyDiscord,verifyPuppySession,puppyAuthMessage,requestPuppyAuth,applySessionChoice} from "../game/web/puppyOAuth.js";
import {describeDevice,formatTime,sessionIsOnline} from "../admin/adminPresentation.js";
import {DISCORD_ICON_URL} from "../lib/discordIcon.js";
import PupEyeBrand from "../components/PupEyeBrand.jsx";
import ProfileAvatarEditor from "./ProfileAvatarEditor.jsx";
import PupGiftRequests from "./PupGiftRequests.jsx";
import ParentalControls,{parentalSubtitle} from "./ParentalControls.jsx";
import {avatarForAccount} from "../lib/pupWebApi.js";
import {suggestUsername,suggestDisplayName,generateStrongPassword} from "../lib/nameSuggestions.js";
import {ProfileAvatar,PUP_ACCOUNT_CHANGED} from "./SiteAccountMenu.jsx";
import {client} from "../lib/supabase.js";
import PasswordField from "./PasswordField.jsx";
import {PawIdLogoLockup} from "./AuthFlow.jsx";
import CrashBoundary from "../components/CrashBoundary.jsx";
import ConfirmSignOut from "./ConfirmSignOut.jsx";
import DiscordDmVerify from "./DiscordDmVerify.jsx";
import {friendInviteUrl} from "../lib/friendInvite.js";
import {accountRole} from "../lib/accountRole.js";
import {SESSION_CHOICES,normalizeSessionChoice,setPublicSessionMode} from "../lib/sessionDuration.js";
import {currentPasskeySupport,passkeySupportMessage,passkeyErrorMessage,
 registerPupPasskey,listPupPasskeys,deletePupPasskey} from "../lib/passkeys.js";

// One browser session can have two pup_web_sessions rows (presence
// heartbeat + pup_account policy row) sharing a browser_session_id, so
// the raw list showed "This device · Current" twice (Mark, 2026-12-28).
// Merge by ref: policy fields win, latest last-seen wins, and a session
// counts as ended only when every row for it has ended.
function dedupeSessions(list){
 const byRef=new Map();
 for(const s of list||[]){
  const key=s.ref||s.id;
  const prev=byRef.get(key);
  if(!prev){byRef.set(key,{...s});continue;}
  const merged={...prev,...s};
  merged.current=prev.current||s.current;
  merged.site=prev.site||s.site;
  merged.sessionPublic=prev.sessionPublic||s.sessionPublic;
  merged.sessionDays=prev.sessionDays??s.sessionDays;
  merged.sessionExpiresAt=prev.sessionExpiresAt??s.sessionExpiresAt;
  merged.lastSeenAt=[prev.lastSeenAt,s.lastSeenAt].filter(Boolean).sort().at(-1)||null;
  merged.endedAt=prev.endedAt&&s.endedAt?[prev.endedAt,s.endedAt].sort().at(-1):null;
  byRef.set(key,merged);
 }
 return [...byRef.values()].sort((a,b)=>
  (b.current-a.current)||((a.endedAt?1:0)-(b.endedAt?1:0))||
  String(b.lastSeenAt||"").localeCompare(String(a.lastSeenAt||"")));
}

function sessionSiteLabel(site){return site==="kitty"?"Kitty Tap":site==="puppy"?"Puppy Clicker":"Paw ID";}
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
   setSessions(dedupeSessions(Array.isArray(result.sessions)?result.sessions:[]));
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
   setMessage(session?"Session removed. That device must sign in again.":"Other sessions on this site removed. Those devices must sign in again.");
   await load();
  }catch{setMessage("Could not remove that session. Please refresh and try again.");}
  finally{setBusy("");}
 };
 const others=(sessions||[]).filter(s=>!s.current&&!s.endedAt&&(!s.site||s.site==="puppy"));
 const current=(sessions||[]).find(s=>s.current&&!s.endedAt)||null;
 const currentChoice=current?.sessionPublic?"public":current?.sessionDays?String(current.sessionDays):"30";
 const [choice,setChoice]=useState(null);
 const selectedChoice=choice??currentChoice;
 const changeDuration=async()=>{
  if(busy)return;
  setBusy("duration");setMessage("");
  try{
   // Shared conversion: captures the refresh token before flipping
   // storage mode and verifies the token landed in the target
   // storage. The old inline flip-then-bare-refreshSession() read the
   // empty target storage and silently failed on mode changes.
   const session=await applySessionChoice(client,selectedChoice);
   setChoice(null);
   setMessage(selectedChoice==="public"
    ?"Public mode on: your token now lives only in this tab and is removed instantly on close or sign-out (4 hours at most)."
    :"Session length updated. This session now ends "+new Date(session.expiresAt).toLocaleString()+".");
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
   if(token)await requestPuppyAuth("sessions-revoke",{scope:"site"},token).catch(()=>{});
  }catch{}
  setPublicSessionMode(false);
  await onSignOut();
 };
 return <>
  <p className="account-security-note"><strong>One session per site.</strong> You can stay signed in on Puppy Clicker and Kitty Tap at the same time; signing in on another device or browser ends your other session on this site. Changing your display name clears your other sessions on this site, and changing your username or password, or linking Discord, clears your other sessions on both sites — those devices must sign in again. You can remove a session here at any time.</p>
  {sessions===null?<p role="status">Loading your sessions…</p>:sessions.length===0?<p>No website sessions recorded for your account yet.</p>:<>
   <div className="account-sessions-list">{sessions.filter(s=>!s.endedAt).map(s=>{const device=describeDevice(s.userAgent);const online=sessionIsOnline(s);return <div className="profile-row" key={s.id}>
    <span><small>{device.device} · {device.browser}{s.ip?" · "+s.ip:""}</small>
    <strong>{s.current?"This device":online?"Active now":"Session"} · {sessionSiteLabel(s.site)} · Ref {s.ref}</strong>
    <small>{"Last seen "+formatTime(s.lastSeenAt)}</small></span>
    {s.current?<span className="verified">Current</span>:
     <button className="small-action" type="button" disabled={!!busy} onClick={()=>void revoke(s)}>{busy===s.id?"Removing…":"Remove"}</button>}
   </div>;})}</div>
   {sessions.some(s=>s.endedAt)?<details className="account-sessions-ended">
    <summary>Ended sessions ({sessions.filter(s=>s.endedAt).length})</summary>
    <div className="account-sessions-list">{sessions.filter(s=>s.endedAt).map(s=>{const device=describeDevice(s.userAgent);return <div className="profile-row" key={s.id}>
     <span><small>{device.device} · {device.browser}{s.ip?" · "+s.ip:""}</small>
     <strong>Session · {sessionSiteLabel(s.site)} · Ref {s.ref}</strong>
     <small>{"Ended "+formatTime(s.endedAt)}</small></span>
     <span>Ended</span>
    </div>;})}</div>
   </details>:null}
  </>}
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
  {others.length>0?<button type="button" className="cta cta-secondary stretch" disabled={!!busy} onClick={()=>void revoke(null)}>{busy==="others"?"Removing…":"Remove other sessions on this site"}</button>:null}
  {message?<p className="portal-message" role="status">{message}</p>:null}
 </>;
}
const ACCOUNT_SECTION_IDS=["account-details","profile-settings","cloud-progress","account-inventory","invite-friends","puppy-requests","discord-account","account-security","account-verification","account-sessions","parental"];
function AccountSection({id,icon,title,subtitle,tag,tagWarn,open,onToggle,headingId,children}){
 const heading=headingId||id+"-heading";
 return <section className={"portal-card account-section"+(open?" is-open":"")} id={id} aria-labelledby={heading}>
  <h3 className="account-section-heading" id={heading}>
   <button type="button" className="account-section-toggle" aria-expanded={open}
    aria-controls={id+"-body"} onClick={onToggle}>
    <span className="account-section-icon"><i className={"fas "+icon} aria-hidden="true"/></span>
    <span className="account-section-text"><strong>{title}</strong>{subtitle?<small>{subtitle}</small>:null}</span>
    {tag?<span className={"pup-session-tag"+(tagWarn?" warn":"")}>{tag}</span>:null}
    <i className="fas fa-chevron-down account-section-chevron" aria-hidden="true"/>
   </button>
  </h3>
  {/* Children stay mounted while closed so form input and the Parental
      PIN unlock survive close/reopen; inert + aria-hidden keep the
      collapsed body out of tab order and assistive tech. The collapse
      wrapper animates height (grid rows) in account.css. */}
  <div className="account-section-collapse" id={id+"-body"} aria-hidden={!open} inert={!open}>
   <div className="account-section-body"><CrashBoundary variant="section" label={title+" card"}>{children}</CrashBoundary></div>
  </div>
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
 const [inviteStyle,setInviteStyle]=useState(()=>getPlayerCacheSync('inviteLinkStyle',{fallback:null})==="v1"||(()=>{try{return localStorage.getItem("pup-invite-link-style")==="v1";}catch{return false;}})()?"v1":"v2");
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
 const [discordLinkRetry,setDiscordLinkRetry]=useState(()=>{
  try{return globalThis.sessionStorage?.getItem("paw-id-discord-link-failed")==="1";}catch{return false;}
 });
 const dismissDiscordLinkRetry=()=>{
  setDiscordLinkRetry(false);
  try{globalThis.sessionStorage?.removeItem("paw-id-discord-link-failed");}catch{}
 };
 const [passkeys,setPasskeys]=useState(null);
 const [passkeyBusy,setPasskeyBusy]=useState(false);
 const [passkeyMessage,setPasskeyMessage]=useState("");
 const passkeySupport=currentPasskeySupport();
 // Every card starts closed (phone and desktop). The one exception is a
 // deliberate section deep link such as /account#parental, which opens
 // only that card — seeded here so it is open on first paint, with no
 // load-time animation. Username & password login never auto-opens from
 // the hash: it starts closed like the others and opens on tap.
 const [openSections,setOpenSections]=useState(()=>{
  if(typeof window==="undefined")return [];
  const id=window.location.hash.slice(1);
  return id!=="account-security"&&ACCOUNT_SECTION_IDS.includes(id)?[id]:[];
 });
 useEffect(()=>{
  const url=new URL(globalThis.location.href);
  if(url.searchParams.get("discord")!=="linked")return;
  setDiscordLinkMessage("Discord connected to your existing Paw ID. Your game progress and Friend Code are unchanged.");
  url.searchParams.delete("discord");
  globalThis.history.replaceState(globalThis.history.state,"",url.pathname+url.search+url.hash);
 },[]);
 useEffect(()=>{
  const openFromHash=()=>{
   const id=window.location.hash.slice(1);
   if(![...ACCOUNT_SECTION_IDS,"account-management"].includes(id))return;
   if(ACCOUNT_SECTION_IDS.includes(id)&&id!=="account-security")
    setOpenSections(old=>old.includes(id)?old:[...old,id]);
   requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:"start"}));
  };
  openFromHash();
  window.addEventListener("hashchange",openFromHash);
  return ()=>window.removeEventListener("hashchange",openFromHash);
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
   const {data,error}=await client.functions.invoke("paw-id-auth",{body:{action:"cloud-save-read"}});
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
   globalThis.document?.getElementById?.("pupDisplayName")?.focus?.();
   return;
  }
  setSaving(true);setStatus("");
  try{
   const {data,error}=await client.functions.invoke("paw-id-auth",{body:{action:"account-update",displayName:name}});
   if(error||!data?.updated)throw Error("ACCOUNT_UPDATE_FAILED");
   setProfile(old=>({...old,displayName:data.displayName||name}));
   setDisplayName(data.displayName||name);setEditing(false);
   setStatus("Display name saved to your Paw ID.");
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
   const check=await client.functions.invoke("paw-id-auth",{
    body:{action:"credential-check",username}
   });
   if(check.error||check.data?.available!==true)
    throw Error(check.data?.error||"CREDENTIAL_CHECK_FAILED");
   const updated=await client.auth.updateUser({password});
   if(updated.error)throw Error("PASSWORD_UPDATE_FAILED");
   const linked=await client.functions.invoke("paw-id-auth",{
    body:{action:"credential-link",username}
   });
   if(linked.error||linked.data?.updated!==true)
    throw Error(linked.data?.error||"CREDENTIAL_LINK_FAILED");
   setProfile(old=>({...old,username,passwordLoginEnabled:true}));
   setCredentialMessage("Username and password login are now enabled for this Paw ID.");
    window.dispatchEvent(new Event(PUP_ACCOUNT_CHANGED));
   setStatus("");
  }catch{
   setCredentialMessage("Could not complete password login setup. Your existing account remains accessible through Discord. Verify your connection and retry.");
  }finally{
   setCredentialPassword("");setCredentialConfirmation("");setCredentialBusy(false);
  }
 };
 // Passkeys are per-site (lib/passkeys.js): Puppy Clicker and Kitty
 // Tap passkeys both list here, labelled by site, plus old
 // Supabase-native Puppy Clicker passkeys (legacy, no longer used
 // for sign-in) so they can be removed. Adding one here creates a
 // Puppy Clicker passkey and needs this production domain.
 const loadPasskeys=async()=>{
  try{setPasskeys(await listPupPasskeys(client));}
  catch{setPasskeys([]);}
 };
 useEffect(()=>{
  if(openSections.includes("account-security")&&passkeys===null)void loadPasskeys();
 },[openSections]);
 const addPasskey=async()=>{
  if(passkeyBusy)return;
  setPasskeyBusy(true);setPasskeyMessage("");
  try{
   // Registering is authorized for the signed-in account only, never
   // a browser-supplied player ID (same rule as Discord linking).
   const {data,error}=await client.auth.getUser();
   if(error||!data?.user)throw Error("PUP_ACCOUNT_SESSION_REQUIRED");
   const checked=await verifyPuppySession(client);
   if(checked.id!==pupAccount.id)throw Error("PUP_ACCOUNT_SESSION_REQUIRED");
   const created=await registerPupPasskey(client);
   await loadPasskeys();
   setPasskeyMessage("Puppy Clicker passkey added"+(created?.friendly_name?" ("+created.friendly_name+")":"")
    +". Next time, choose “Sign in with a passkey” on the Puppy Clicker sign-in page.");
  }catch(error){
   setPasskeyMessage(error?.passkeyCode?passkeyErrorMessage(error):puppyAuthMessage(error));
  }finally{setPasskeyBusy(false);}
 };
 const removePasskey=async(passkey)=>{
  if(passkeyBusy)return;
  setPasskeyBusy(true);setPasskeyMessage("");
  try{
   await deletePupPasskey(client,passkey);
   setPasskeys(old=>(old||[]).filter(p=>!(p.id===passkey.id&&p.source===passkey.source)));
   setPasskeyMessage("Passkey removed. Your password and Discord sign-in are unchanged.");
  }catch(error){
   setPasskeyMessage(passkeyErrorMessage(error));
  }finally{setPasskeyBusy(false);}
 };
 const inviteUrl=friendInviteUrl(inviteStyle==="v1"?profile.friendCode:profile.username);
 const chooseInviteStyle=style=>{setInviteStyle(style);setPlayerCacheSync('inviteLinkStyle',style);};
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
   try{await navigator.share({title:"@"+profile.username+"’s Invite to Puppy Clicker",text:"Join my pack in Puppy Clicker! Create a free Paw ID.",url:inviteUrl});return;}
   catch(error){if(error?.name==="AbortError")return;}
  }
  await shareFriendCode();
 };
 const detail=(label,value,description,action)=> <div className="account-detail" key={label}>
  <dt>{label==="PupEye Anticheat"?<PupEyeBrand compact label={label}/>:label}</dt>
  <dd><span>{value||"Not available"}</span>{action||null}</dd>{description?<small>{description}</small>:null}
 </div>;
 const connected=profile.discordUserId?"Connected":"Not connected";
 const standing=profile.status==="VERIFIED"||!profile.status?"Verified":profile.status;
 const connection=profile.webOnly===true?"Website Paw ID (not linked to Android)":
   profile.linkedFromPlay===true?"Linked to Android Paw ID":
  profile.linkedFromPlay===false?"Paw ID · Android connection unavailable":"Checking Android connection…";
 const gameplay=profile.gameplayWritable===true?"Enabled":
  profile.gameplayWritable===false?"Unavailable":"Checking…";
 const cloudLabel=cloud.loading?"Checking protected cloud save…":
  cloud.exists===true?"Cloud backup found":cloud.exists===false?"No cloud backup found":"Cloud status unavailable";
 const roleLabel=profile.guildRole===undefined?"Checking…":accountRole(profile.guildRole);
 const isModerator=["MODERATOR","MOD","ADMIN","DEVELOPER"].includes(profile.guildRole);
 const isAdmin=["ADMIN","DEVELOPER"].includes(profile.guildRole);
 const isSupport=["SUPPORT","ADMIN","DEVELOPER"].includes(profile.guildRole);
 const openSection=id=>setOpenSections(old=>old.includes(id)?old:[...old,id]);
 const toggleSection=id=>setOpenSections(old=>old.includes(id)?old.filter(item=>item!==id):[...old,id]);
 const sectionState=id=>({open:openSections.includes(id),onToggle:()=>toggleSection(id)});
 const cloudChip=cloud.loading?"Cloud checking":cloud.exists===true?"Cloud saved":cloud.exists===false?"No cloud backup":"Cloud unavailable";
 const pupeyeChip=profile.pupeyeWeb?.mode==="server-verified"?"PupEye active":"PupEye checking";
 const askSignOut=()=>{setSignOutError("");setConfirmSignOut(true);};
 return <div className="account-content account-bc">
  <div className="account-heading"><PawIdLogoLockup className="pawid-lockup--heading"/><h1>Your account</h1><p>View your verified Paw ID identity, profile picture and Android-linked account details. One Paw ID works across Pup Clinker, Puppy Clicker and Kitty Tap — each game keeps its own progress. Only your signed-in account is shown.</p></div>
  <div className="account-layout">
   <aside className="account-rail">
    <section className="portal-card account-profile-card" aria-label="Paw ID profile">
     <ProfileAvatar account={profile} className="profile-avatar-large account-profile-avatar"/>
     <h2>{profile.displayName||profile.username}</h2>
     <p className="account-profile-handle">@{profile.username} · {roleLabel}</p>
     <div className="account-status-chips">
      <span className="account-status-chip"><i className="fas fa-check" aria-hidden="true"/> {standing}</span>
      <span className="account-status-chip"><i className="fas fa-cloud" aria-hidden="true"/> {cloudChip}</span>
      <span className="account-status-chip"><i className="fas fa-eye" aria-hidden="true"/> {pupeyeChip}</span>
      <span className="account-status-chip"><i className="fas fa-link" aria-hidden="true"/> {profile.discordUserId?"Discord linked":"Discord not linked"}</span>
     </div>
     <div className="account-profile-actions">
      <a href="/play" className="cta cta-primary"><i className="fas fa-paw" aria-hidden="true"/> Continue playing</a>
      <a href="/account/inventory" className="cta cta-secondary"><i className="fas fa-suitcase" aria-hidden="true"/> Open inventory</a>
      <a href={"/u/"+encodeURIComponent(profile.username)} className="cta cta-secondary"><i className="fas fa-id-card" aria-hidden="true"/> Public profile</a>
      <a href="/account/profile" className="cta cta-secondary"><i className="fas fa-pen" aria-hidden="true"/> Customize profile</a>
     </div>
    </section>
    <nav className="portal-card account-rail-nav" aria-label="Account sections">
     <a href="#account-details" onClick={()=>openSection("account-details")}><i className="fas fa-user" aria-hidden="true"/> Profile &amp; details</a>
     {inviteUrl?<a href="#invite-friends" onClick={()=>openSection("invite-friends")}><i className="fas fa-paw" aria-hidden="true"/> Invite &amp; rewards</a>:null}
     <a href="#account-security" onClick={()=>openSection("account-security")}><i className="fas fa-lock" aria-hidden="true"/> Security</a>
     <a href="#account-sessions" onClick={()=>openSection("account-sessions")}><i className="fas fa-mobile-screen-button" aria-hidden="true"/> Sessions</a>
     <a href="#parental" onClick={()=>openSection("parental")}><i className="fas fa-child-reaching" aria-hidden="true"/> Parental Controls</a>
     <a href="#puppy-requests" onClick={()=>openSection("puppy-requests")}><i className="fas fa-gift" aria-hidden="true"/> Request a puppy</a>
     <a href="/pupeye/status"><i className="fas fa-eye" aria-hidden="true"/> PupEye status</a>
     {isSupport?<a href="/account/support"><i className="fas fa-headset" aria-hidden="true"/> Support Panel</a>:null}
     {isAdmin?<a href="/account/admin"><i className="fas fa-shield-halved" aria-hidden="true"/> Admin Panel</a>:null}
     <button type="button" className="account-rail-signout" onClick={askSignOut}><i className="fas fa-right-from-bracket" aria-hidden="true"/> Sign out</button>
    </nav>
   </aside>
   <div className="account-main">
    <p className="account-group-label">Profile</p>
    <AccountSection id="account-details" icon="fa-user" title="Account details"
     subtitle={(profile.friendCode?"Friend Code "+profile.friendCode+" · ":"")+connection+" · Gameplay "+gameplay.toLowerCase()}
     {...sectionState("account-details")}>
     <dl className="account-details">
      {detail("Account username","@"+profile.username)}
      {detail("Display name",profile.displayName||profile.username)}
      {detail("Friend Code",profile.friendCode,"Share this code to connect with players in Trade Hub.",
       profile.friendCode?<button type="button" className="small-action account-copy-code" onClick={()=>void shareFriendCode(profile.friendCode,"Friend Code")} aria-label="Copy Friend Code"><i className="fas fa-copy" aria-hidden="true"/></button>:null)}
      {detail("Account standing",standing)}
      {detail("Role",roleLabel)}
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
      {profile.recoveryEmail?detail("Verified recovery email",profile.recoveryEmail,"Confirmed by Supabase Auth. Used for password-reset links."):detail("Verified recovery email","Not configured — required","A verified email is required for every Paw ID. Verify one at /recovery.")}
      {profile.contactEmail?detail("Support contact email",profile.contactEmail,profile.recoveryEmail?"Visible only to your signed-in account.":"Not verified yet — a verified email is required for every Paw ID. Verify it at /recovery so it can receive password-reset links."):null}
     </dl>
     <p className="pup-admin-note">For account security, the website records recent signed-in visits, IP address (when available), browser information and page path for authorized staff review. These are website sessions, not Android installations. One session per site: you can stay signed in on Puppy Clicker and Kitty Tap at the same time, signing in somewhere else ends your other session on this site, and changing your username or password, or linking Discord clears your other sessions on both sites — you can view and remove your sessions in the Sessions card on this page.</p>
    </AccountSection>
    <AccountSection id="profile-settings" icon="fa-pen" title="Profile settings"
     subtitle={"Picture URL · display name "+(profile.displayName||profile.username)}
     {...sectionState("profile-settings")}>
     <ProfileAvatarEditor account={profile} onChanged={avatarUrl=>setProfile(old=>({...old,avatarUrl}))}/>
     {editing?<form onSubmit={save} className="profile-form"><label htmlFor="pupDisplayName">Display name</label><input id="pupDisplayName" name="nickname" value={displayName} maxLength={24} onChange={e=>setDisplayName(e.target.value)} autoComplete="nickname"/>
      <button className="account-auth-text-button" type="button" disabled={saving}
       onClick={()=>{try{setDisplayName(suggestDisplayName(displayName));setStatus('');}catch{setStatus('Secure name suggestions are unavailable in this browser.');}}}><i className="fas fa-dice" aria-hidden="true"/> Suggest display name</button>
      <div className="form-actions"><button className="cta cta-primary" disabled={saving} aria-busy={saving?"true":undefined} type="submit">{saving?"Saving…":"Save display name"}</button><button className="cta cta-secondary" type="button" onClick={()=>{setEditing(false);setDisplayName(profile.displayName||profile.username);}}>Cancel</button></div></form>:
      <div className="profile-row"><span><small>Display name</small><strong>{profile.displayName||profile.username}</strong></span><button className="small-action" type="button" onClick={()=>setEditing(true)}>Edit name</button></div>}
     {status?<p className="portal-message" role="status">{status}</p>:null}
    </AccountSection>
    <AccountSection id="cloud-progress" icon="fa-cloud" title="Cloud game progress"
     subtitle={cloudLabel+(cloud.updatedAt?" · last update "+new Date(cloud.updatedAt).toLocaleString():"")}
     tag={cloud.exists===true?"Saved":cloud.loading?"Checking":null}
     {...sectionState("cloud-progress")}>
     <p>Your website and Android game use the same protected Paw ID save when linked. No backend credentials or private save identifiers are displayed.</p>
     <p className="cloud-status" role="status">{cloudLabel}</p>
     {cloud.updatedAt?<p className="cloud-updated">Last cloud update: {new Date(cloud.updatedAt).toLocaleString()}</p>:null}
     <a href="/play" className="cta cta-primary stretch"><i className="fas fa-paw" aria-hidden="true"/> Continue playing</a>
    </AccountSection>
    <AccountSection id="account-inventory" icon="fa-suitcase" title="Your inventory" headingId="pup-inventory-account-heading"
     subtitle="Puppies, accessories, tickets, upgrades and wallet"
     {...sectionState("account-inventory")}>
     <p>Browse your collected puppies, accessories, upgrade tickets, purchased upgrades and current wallet from your protected game save.</p>
     <a href="/account/inventory" className="cta cta-primary stretch"><i className="fas fa-suitcase" aria-hidden="true"/> Open inventory</a>
    </AccountSection>
    <p className="account-group-label">Invite &amp; rewards</p>
    {inviteUrl?<AccountSection id="invite-friends" icon="fa-paw" title="Invite friends"
     subtitle={"Share your "+(inviteStyle==="v2"?"username":"friend code")+" link and earn invite rewards"}
     {...sectionState("invite-friends")}>
     <div className="profile-form" aria-label="Share Friend Code">
      <label htmlFor="pup-friend-invite">Invite friends to Puppy Clicker</label>
      <input id="pup-friend-invite" type="url" readOnly value={inviteUrl} onFocus={e=>e.currentTarget.select()} aria-label="Friend invite link"/>
      <div className="account-shortcut-grid account-invite-styles" role="group" aria-label="Invite link style">
       <button type="button" className={"cta "+(inviteStyle==="v2"?"cta-primary":"cta-secondary")} aria-pressed={inviteStyle==="v2"} onClick={()=>chooseInviteStyle("v2")}>v2 · Username link</button>
       <button type="button" className={"cta "+(inviteStyle==="v1"?"cta-primary":"cta-secondary")} aria-pressed={inviteStyle==="v1"} onClick={()=>chooseInviteStyle("v1")} disabled={!profile.friendCode}>v1 · Friend code link</button>
      </div>
      <small>{inviteStyle==="v2"?"Your link uses your username (@"+profile.username+").":"Your link uses your friend code ("+profile.friendCode+")."} Both styles work — existing links keep counting.</small>
      <div className="account-shortcut-grid">
       <button type="button" className="cta cta-primary" onClick={()=>void shareInvite()}><i className="fas fa-share-nodes" aria-hidden="true"/> Share invite</button>
       <button type="button" className="cta cta-secondary" onClick={()=>void shareFriendCode()}><i className="fas fa-copy" aria-hidden="true"/> Copy invite link</button>
       <button type="button" className="cta cta-secondary" onClick={()=>void shareFriendCode(profile.friendCode,"Friend Code")}>Copy Friend Code</button>
      </div>
      {status?<p className="portal-message" role="status">{status}</p>:null}
      <ReferralRewards key={profile.id} client={client} accountId={profile.id}/>
     </div>
    </AccountSection>:null}
    <AccountSection id="puppy-requests" icon="fa-gift" title="Request a puppy"
     subtitle="Staff review · send a request and see your history"
     {...sectionState("puppy-requests")}>
     <PupGiftRequests embedded/>
    </AccountSection>
    <p className="account-group-label">Security</p>
    <AccountSection id="discord-account" icon="fa-link" title="Discord account" headingId="discord-account-heading"
     subtitle={profile.discordUserId?"Connected · "+(profile.discordProfile?.username?"@"+profile.discordProfile.username:profile.discordProfile?.displayName||"Discord user"):"Not linked yet"}
     tag={profile.discordUserId?"Linked":null}
     {...sectionState("discord-account")}>
     {discordLinkRetry&&!profile.discordUserId?<div className="portal-message pawid-discord-link-failed" role="alert">
      <p><i className="fas fa-triangle-exclamation" aria-hidden="true"/> Your Paw ID was created, but the Discord account you verified by DM was not linked. Use <strong>Link Discord account</strong> below to try again.</p>
      <button type="button" className="pup-link-button" onClick={dismissDiscordLinkRetry}>Dismiss</button>
     </div>:null}
     {profile.discordUserId?<>
      <p><strong>Connected</strong> — {profile.discordProfile?.displayName||profile.discordProfile?.username||"Discord user"}.</p>
      <p className="account-security-note">Discord signs you in to this same Paw ID. Your Paw ID username and password remain available if enabled.</p>
     </>:<>
      <p>Link Discord to your existing Paw ID. Your puppies, cloud save, rewards, Friend Code and password login stay with this account.</p>
      <button type="button" className="cta cta-primary stretch" onClick={()=>void linkDiscord()} disabled={discordLinkBusy}>
       <img src={DISCORD_ICON_URL} alt="" width="22" height="22" style={{verticalAlign:"middle",marginRight:8}}/>
       {discordLinkBusy?"Connecting to Discord…":"Link Discord account"}
      </button>
      <p className="account-security-note">Authorize Puppy Clicker's Discord application. A Discord account linked to another Paw ID cannot be transferred here.</p>
     </>}
     {discordLinkMessage?<p className="portal-message" role="status">{discordLinkMessage}</p>:null}
    </AccountSection>
    <AccountSection id="account-security" icon="fa-lock" title="Username & password login"
     subtitle={profile.passwordLoginEnabled===true?"Password login enabled":"Password login not enabled yet"}
     {...sectionState("account-security")}>
     <p>{profile.passwordLoginEnabled===true?"Password login is enabled for your Paw ID. You can change your password here.":"Add a username and password to the Paw ID you're already signed into with Discord. Your cloud progress, Friend Code, and game ownership are preserved."}</p>
     <form className="profile-form account-credentials" onSubmit={saveCredentials} autoComplete="on">
      <label htmlFor="pupCredentialUsername">Paw ID Username</label>
      <input id="pupCredentialUsername" type="text" minLength={3} maxLength={20}
       spellCheck="false" autoCapitalize="none" autoCorrect="off" required
       value={credentialUsername} onChange={e=>setCredentialUsername(e.target.value)}
       name="username" autoComplete="username"/>
      <button className="account-auth-text-button" type="button" disabled={credentialBusy}
       onClick={()=>{try{setCredentialUsername(suggestUsername(credentialUsername));setCredentialMessage('');}catch{setCredentialMessage('Secure username suggestions are unavailable in this browser.');}}}><i className="fas fa-dice" aria-hidden="true"/> Generate username</button>
      <label htmlFor="pupCredentialPassword">{profile.passwordLoginEnabled?"New Paw ID Password":"Paw ID Password"}</label>
      <PasswordField id="pupCredentialPassword" visibilityLabel="account password" name="new-password" minLength={8} maxLength={128}
       required value={credentialPassword} onChange={e=>setCredentialPassword(e.target.value)} onInput={e=>setCredentialPassword(e.currentTarget.value)}
       autoComplete="new-password"/>
      <p className="account-security-note">Use your browser or password manager's suggested strong password, or generate one below. Save it in your password manager before submitting.</p>
      <button type="button" className="account-auth-text-button" disabled={credentialBusy}
       onClick={()=>{try{const strong=generateStrongPassword();setCredentialPassword(strong);setCredentialConfirmation(strong);setCredentialMessage('Strong password generated. Save it to your password manager before updating.');}catch{setCredentialMessage('Secure password generation is unavailable in this browser.');}}}><i className="fas fa-lock" aria-hidden="true"/> Generate strong password</button>
      <label htmlFor="pupCredentialConfirm">Confirm Paw ID Password</label>
      <PasswordField id="pupCredentialConfirm" visibilityLabel="account confirmation password" name="confirm-password" minLength={8} maxLength={128}
       required value={credentialConfirmation} onChange={e=>setCredentialConfirmation(e.target.value)} onInput={e=>setCredentialConfirmation(e.currentTarget.value)}
       autoComplete="new-password"/>
      <button className="cta cta-primary stretch" type="submit" disabled={credentialBusy}>
       {credentialBusy?"Securing account…":profile.passwordLoginEnabled?"Update password login":"Enable password login"}
      </button>
     </form>
     {credentialMessage?<p className="portal-message" role="status">{credentialMessage}</p>:null}
     <p className="account-security-note">Use a unique password. Sign-in details are sent to Supabase Auth over HTTPS and are not stored in the website's source code or local preferences.</p>
     <h3><i className="fas fa-fingerprint" aria-hidden="true"/> Passkeys</h3>
     <p>Passkeys are per-site: add a <strong>Puppy Clicker</strong> passkey here to sign in at puppy-clicker.vercel.app with fingerprint, face, PIN or a security key. Kitty Tap passkeys are separate and keep working at kittytap.vercel.app. Each passkey below belongs to this Paw ID and is labelled with its site. Passkeys added here before they moved are marked <strong>old</strong> — they no longer sign you in, so remove them and add a new Puppy Clicker passkey below. Your password and Discord sign-in keep working either way.</p>
     {passkeys===null
      ?<p className="account-security-note">Checking your passkeys…</p>
      :passkeys.length
       ?<div className="pup-passkey-list">{passkeys.map(passkey=><div className="pup-passkey-row" key={(passkey.source||"puppy")+":"+passkey.id}>
         <div><strong>{passkey.friendly_name||"Passkey"}</strong>
          <p>{(passkey.source==="legacy"?"Puppy Clicker · old passkey — no longer used for sign-in; remove it and add a new Puppy Clicker passkey below":passkey.source==="kitty"?"Kitty Tap · kittytap.vercel.app":"Puppy Clicker · puppy-clicker.vercel.app")+" · "}{passkey.created_at?"Added "+new Date(passkey.created_at).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"}):"Added"}
           {passkey.last_used_at?" · Last used "+new Date(passkey.last_used_at).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"}):" · Not used yet"}</p></div>
         <button type="button" className="account-auth-text-button" disabled={passkeyBusy}
          onClick={()=>void removePasskey(passkey)}>Remove</button>
        </div>)}</div>
       :<p className="account-security-note">No passkeys yet for this Paw ID.</p>}
     <button type="button" className="cta cta-primary stretch" disabled={passkeyBusy||!passkeySupport.supported}
      onClick={()=>void addPasskey()}>
      {passkeyBusy?"Waiting for passkey…":"Add a Puppy Clicker passkey on this device"}
     </button>
     {!passkeySupport.supported
      ?<p className="account-security-note">{passkeySupportMessage(passkeySupport)}</p>:null}
     {passkeyMessage?<p className="portal-message" role="status">{passkeyMessage}</p>:null}
    </AccountSection>
    <AccountSection id="account-verification" icon="fa-shield-halved" title="Security — verification codes" headingId="account-verification-heading"
     subtitle={(profile.discordUserId?"Discord DM ready":"Discord DM not linked")+" · "+(profile.recoveryEmail?"verified email ready":"verified email required")}
     tag={profile.discordUserId?"Discord DM ready":null} tagWarn={!profile.discordUserId}
     {...sectionState("account-verification")}>
     <h3>2 · Verify</h3>
     <p>Verify it's you with a Discord DM, or set up other methods for sign-in on Puppy Clicker.</p>
     <div className="pup-security-methods">
      <div className="pup-security-method"><div><strong>Discord DM</strong>
       <p>{profile.discordUserId
        ?"Discord is linked to your Paw ID — verify by DM any time below."
        :"Link Discord above to verify by DM. Creating an account with Discord does this too."}</p></div>
       <span className={"pup-session-tag"+(profile.discordUserId?"":" warn")}>{profile.discordUserId?"Ready":"Not linked"}</span></div>
      <DiscordDmVerify client={client} requestAuth={requestPuppyAuth} linked={!!profile.discordUserId} verifiedAt={profile.discordDmVerifiedAt||null} siteName="Puppy Clicker"/>
      <div className="pup-security-method"><div><strong>Email</strong>
       <p>{profile.recoveryEmail
        ?"Your verified email receives password-reset links and security notices."
        :"A verified email is required for every Paw ID. Verify yours at /recovery — a support contact email alone does not count."}</p></div>
       <span className={"pup-session-tag"+(profile.recoveryEmail?"":" warn")}>{profile.recoveryEmail?"Ready":"Required"}</span></div>
      <div className="pup-security-method"><div><strong>Authenticator app</strong>
       <p>Google Authenticator, Authy or similar. One-time setup arrives with verification codes.</p></div>
       <span className="pup-session-tag warn">Coming soon</span></div>
      <div className="pup-security-method"><div><strong>Text message (SMS)</strong>
       <p>No phone number on this account.</p></div>
       <span className="pup-session-tag warn">Not set up</span></div>
     </div>
    </AccountSection>
    <a className="portal-card account-link-row" href="/recovery">
     <span className="account-section-icon"><i className="fas fa-envelope" aria-hidden="true"/></span>
     <span className="account-section-text"><strong>Recovery email</strong>
     <small>{profile.recoveryEmail?profile.recoveryEmail:"Required — verify your email in /recovery"}</small></span>
     <span className={"pup-session-tag"+(profile.recoveryEmail?"":" warn")}>{profile.recoveryEmail?"Ready":"Required"}</span>
     <i className="fas fa-chevron-right account-row-chevron" aria-hidden="true"/>
    </a>
    <AccountSection id="account-sessions" icon="fa-mobile-screen-button" title="Sessions" headingId="account-sessions-heading"
     subtitle="One session per site · this device and stay-signed-in length"
     {...sectionState("account-sessions")}>
     <AccountSessions client={client} onSignOut={async()=>{try{await signOut();}catch{} window.location.assign("/");}}/>
    </AccountSection>
    <AccountSection id="parental" icon="fa-child-reaching" title="Parental Controls"
     subtitle={parentalSubtitle(profile.parentalSettings,profile.parentalPinSet)}
     tag={profile.parentalPinSet?"PIN set":null} tagWarn={!profile.parentalPinSet}
     {...sectionState("parental")}>
     <ParentalControls client={client} settings={profile.parentalSettings} pinSet={profile.parentalPinSet}
      onChanged={(parentalSettings,parentalPinSet)=>setProfile(old=>({...old,parentalSettings,parentalPinSet}))}/>
    </AccountSection>
    <p className="account-group-label">PupEye &amp; staff</p>
    <nav className="portal-card account-shortcut-card" aria-label="Paw ID shortcuts">
     <a className="account-link-row account-link-row-flat" href="/pupeye/status">
      <span className="account-section-icon"><i className="fas fa-eye" aria-hidden="true"/></span>
      <span className="account-section-text"><strong>Check my PupEye status</strong><small>Server protection {profile.pupeyeWeb?.mode==="server-verified"?"active":"checking"}</small></span>
      <i className="fas fa-chevron-right account-row-chevron" aria-hidden="true"/></a>
     <a className="account-link-row account-link-row-flat" href="/pupeye">
      <span className="account-section-icon"><i className="fas fa-circle-info" aria-hidden="true"/></span>
      <span className="account-section-text"><strong>About PupEye</strong><small>Fair play &amp; anti-cheat</small></span>
      <i className="fas fa-chevron-right account-row-chevron" aria-hidden="true"/></a>
     {isModerator?<a className="account-link-row account-link-row-flat" href="/account/admin/rarity">
      <span className="account-section-icon"><i className="fas fa-dog" aria-hidden="true"/></span>
      <span className="account-section-text"><strong>Puppy rarities</strong><small>Moderator and above</small></span>
      <i className="fas fa-chevron-right account-row-chevron" aria-hidden="true"/></a>:null}
     {isSupport?<a className="account-link-row account-link-row-flat" href="/account/support">
      <span className="account-section-icon"><i className="fas fa-headset" aria-hidden="true"/></span>
      <span className="account-section-text"><strong>Open Support Panel</strong><small>Support staff only</small></span>
      <i className="fas fa-chevron-right account-row-chevron" aria-hidden="true"/></a>:null}
     {isAdmin?<a className="account-link-row account-link-row-flat" href="/account/admin">
      <span className="account-section-icon"><i className="fas fa-shield-halved" aria-hidden="true"/></span>
      <span className="account-section-text"><strong>Open Admin Panel</strong><small>Admin/Developer only</small></span>
      <i className="fas fa-chevron-right account-row-chevron" aria-hidden="true"/></a>:null}
    </nav>
    <p className="account-group-label">Account</p>
    <section className="portal-card account-management-card" aria-labelledby="account-management">
     <h3 id="account-management">Account management</h3>
     <p>Refresh your verified account connection, reset a forgotten password, or request account recovery.</p>
     <div className="account-management-actions">
      <a href="/recovery" className="cta cta-secondary"><i className="fas fa-lock" aria-hidden="true"/> Account recovery</a>
      <button type="button" className="cta cta-secondary" onClick={()=>void refresh()} disabled={refreshing}>{refreshing?"Refreshing…":"Refresh account details"}</button>
      <button type="button" className="cta cta-secondary account-signout-button" onClick={askSignOut}><i className="fas fa-right-from-bracket" aria-hidden="true"/> Sign out</button>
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
