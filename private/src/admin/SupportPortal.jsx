import React,{useCallback,useEffect,useState} from "react";
import {useWebAccount} from "../game/web/AccountGate.jsx";
import UserAvatar from "../account/UserAvatar.jsx";
import WebLoading from "../components/WebLoading.jsx";
import {formatTime,friendlyError} from "./adminPresentation.js";
import {accountRole} from "../lib/accountRole.js";

// Support Panel v1: limited help-desk console for the SUPPORT role
// (ADMIN/DEVELOPER can open it too). Talks only to the dedicated
// /api/support API, which returns trimmed fields and enforces the action
// allowlist server-side. Look and classes match the Admin panel exactly.

const initialSection=()=>{
 const match=globalThis.location?.pathname?.match(/^\/account\/support\/(users|bans|signin)\/?$/);
 return match?.[1]||"users";
};
const authMethodLabel=method=>method==="discord"?"Discord":method==="password"?"Pup Account":"";
const detectedAuthLabel=user=>(user.detectedAuthMethods||[]).map(authMethodLabel).filter(Boolean).join(" + ");
const STAFF_TARGET_ROLES=["SUPPORT","ADMIN","DEVELOPER"];
const normalizeError=(code)=>{
 const errors={
  SIGN_IN_REQUIRED:"Sign in to your Pup Account to continue.",
  SUPPORT_ACCESS_REQUIRED:"You do not have access to the Puppy Clicker support panel.",
  SUPPORT_ACTION_NOT_ALLOWED:"That action is not available in the support panel.",
  ACCOUNT_NOT_ACTIVE:"This account is not active.",
  PUP_ACCOUNT_REQUIRED:"Your session is not linked to a verified Pup Account.",
  SUPPORT_BACKEND_NOT_CONFIGURED:"The support server is not configured on Vercel.",
  SUPPORT_DATA_UNAVAILABLE:"The support service could not load its data.",
  SUPPORT_UNAVAILABLE:"The support service is temporarily unavailable.",
  ACCOUNT_BANNED:"This account is banned from Puppy Clicker.",
  TARGET_NOT_FOUND:"That registered Pup Account could not be found.",
  INVALID_TARGET:"Choose a valid registered Pup Account.",
  INVALID_SUPPORT_MESSAGE:"Enter a message between 3 and 500 characters.",
  INVALID_SUPPORT_NOTE:"Enter a note between 3 and 1000 characters.",
  INVALID_SUPPORT_ESCALATION:"Enter an escalation reason of at least 5 characters.",
  INVALID_SUPPORT_REASON:"Enter a reason between 3 and 300 characters, or leave it blank.",
  CANNOT_NOTIFY_SELF:"You cannot send a support notification to yourself.",
  CANNOT_FORCE_SIGN_OUT_STAFF:"Staff accounts cannot be force signed out from the support panel.",
  SYSTEM_ACCOUNT_PROTECTED:"This is a protected official account. It cannot be notified or force signed out."
 };
 return errors[code]||(code?"Request failed: "+code:"The support service is temporarily unavailable.");
};
function Stat({label,value,loading=false}){
 return <div className={"pup-admin-stat"+(loading?" pup-admin-stat-loading":"")} aria-busy={loading||undefined}>
  <span>{label}</span><strong aria-hidden={loading||undefined}>{loading?"…":value}</strong>
  {loading?<span className="pup-admin-sr-only">Loading</span>:null}</div>;
}

export default function SupportPortal(){
 const {client,pupAccount}=useWebAccount();
 const [section,setSection]=useState(initialSection);
 const [staff,setStaff]=useState(null);
 const [users,setUsers]=useState([]);
 const [bans,setBans]=useState([]);
 const [signin,setSignin]=useState(null);
 const [query,setQuery]=useState("");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [error,setError]=useState("");
 const [ready,setReady]=useState(false);
 const [tabLoading,setTabLoading]=useState(false);
 const [statsLoaded,setStatsLoaded]=useState({});
 const [actionFor,setActionFor]=useState(null); // {user,type}
 const [actionText,setActionText]=useState("");

 const request=useCallback(async(body)=>{
  const {data,error:sessionError}=await client.auth.getSession();
  const token=data?.session?.access_token;
  if(sessionError||!token)throw Error("SIGN_IN_REQUIRED");
  const response=await fetch("/api/support",{
   method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},
   credentials:"same-origin",cache:"no-store",body:JSON.stringify(body)
  });
  let result;
  try{result=await response.json();}catch{throw Error("SUPPORT_UNAVAILABLE");}
  if(!response.ok||result.ok!==true)throw Error(result.error||"SUPPORT_UNAVAILABLE");
  return result;
 },[client]);

 const refresh=useCallback(async(tab,silent=false)=>{
  if(!["users","bans"].includes(tab))return;
  if(!silent){setTabLoading(true);setError("");}
  try{
   const result=await request({action:tab});
   if(tab==="users")setUsers(result.users||[]);
   if(tab==="bans")setBans(result.bans||[]);
  }catch(e){setError(normalizeError(e.message));}
  finally{if(!silent)setTabLoading(false);
   setStatsLoaded(old=>old[tab]?old:{...old,[tab]:true});}
 },[request]);

 useEffect(()=>{
  let alive=true;
  request({action:"staff-info"}).then(info=>{
   if(!alive)return;
   setStaff(info);setReady(true);
  }).catch(e=>{
   if(!alive)return;
   setError(normalizeError(e.message));setReady(true);
  });
  return ()=>{alive=false;};
 },[request]);

 useEffect(()=>{
  if(!staff)return;
  void refresh("users",section!=="users");
  void refresh("bans",section!=="bans");
 },[staff,section,refresh]);

 const navigate=tab=>{
  setSection(tab);setMessage("");setError("");
  const next="/account/support/"+tab;
  if(globalThis.history?.replaceState)globalThis.history.replaceState(null,"",next);
 };

 async function openSignin(user){
  navigate("signin");setSignin(null);setTabLoading(true);
  try{
   const result=await request({action:"signin",targetPlayerId:user.id});
   setSignin(result);
  }catch(e){setError(normalizeError(e.message));}
  finally{setTabLoading(false);}
 }

 async function runAction(event){
  event.preventDefault();
  if(busy||!actionFor)return;
  const {user,type}=actionFor;
  const bodies={
   notify:{action:"notify",targetPlayerId:user.id,message:actionText.trim()},
   note:{action:"note",targetPlayerId:user.id,note:actionText.trim()},
   escalate:{action:"escalate",targetPlayerId:user.id,reason:actionText.trim()},
   "force-signout":{action:"force-signout",targetPlayerId:user.id,
    ...(actionText.trim()?{reason:actionText.trim()}:{})}
  };
  const done={
   notify:"Support notification sent to @"+user.username+".",
   note:"Support note saved for @"+user.username+".",
   escalate:"Escalated @"+user.username+" to Admin.",
   "force-signout":"@"+user.username+" has been signed out everywhere."
  };
  setBusy(true);setError("");setMessage("");
  try{
   await request(bodies[type]);
   setMessage(done[type]);setActionFor(null);setActionText("");
  }catch(e){setError(normalizeError(e.message));}
  finally{setBusy(false);}
 }

 if(!ready)return <WebLoading key="support" screen="admin"/>;
 if(!staff)return <section className="pup-admin-container pup-admin-locked">
  <h1><i className="fas fa-lock" aria-hidden="true"/> Support restricted</h1>
  <p role="alert">{error}</p>
  <a className="pup-admin-link pup-link-button" href="/account">Return to your Pup Account</a>
 </section>;

 const visibleUsers=users.filter(u=>
  [u.username,u.displayName,u.friendCode,u.role].some(v=>
   String(v||"").toLowerCase().includes(query.trim().toLowerCase())));
 const activeBans=bans.filter(b=>b.status==="active"&&
  (!b.expiresAt||new Date(b.expiresAt)>new Date())).length;
 const actionLabels={notify:"Send support notification",note:"Add support note",
  escalate:"Escalate to Admin","force-signout":"Force sign out"};

 return <div className="pup-admin-container">
  <header className="pup-admin-head">
   <div><p className="pup-admin-kicker"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · SUPPORT CONSOLE</p>
    <h1>Support</h1><p>Look up Pup Accounts, check standing and sign-in errors, and help players. Restrictions and roles stay with Admin.</p>
   </div>
   <div className="pup-admin-identity"><span>{accountRole(staff.role)}</span>
    <strong>{staff.username||pupAccount.username}</strong>
    <a className="pup-link-button" href="/account"><i className="fas fa-arrow-left" aria-hidden="true"/> Account</a>
   </div>
  </header>
  <div className="pup-admin-stats">
   <Stat label="Registered Pup Accounts" value={users.length} loading={!statsLoaded.users}/>
   <Stat label="Active restrictions" value={activeBans} loading={!statsLoaded.bans}/>
   <Stat label="Accounts needing help" value={users.filter(u=>u.status!=="active").length} loading={!statsLoaded.users}/>
  </div>
  <nav className="pup-admin-tabs" aria-label="Support sections">
   {[["users",<><i className="fas fa-magnifying-glass" aria-hidden="true"/> Player Lookup</>],
     ["bans",<><i className="fas fa-shield-halved" aria-hidden="true"/> Restrictions</>],
     ["signin",<><i className="fas fa-right-to-bracket" aria-hidden="true"/> Sign-in Help</>]].map(([tab,label])=>
    <button key={tab} type="button" className={section===tab?"is-selected":""}
     aria-current={section===tab?"page":undefined} onClick={()=>navigate(tab)}>{label}</button>)}
   {["ADMIN","DEVELOPER"].includes(staff.role)?
    <a className="pup-admin-link pup-link-button" href="/account/admin"><i className="fas fa-shield-halved" aria-hidden="true"/> Admin Panel</a>:null}
   <button type="button" className="pup-admin-refresh" disabled={busy||tabLoading}
    onClick={()=>void refresh(section==="signin"?"users":section)}>
    <i className="fas fa-rotate-right" aria-hidden="true"/> Refresh</button>
  </nav>
  {error?<p className="pup-admin-error" role="alert">{error}</p>:null}
  {message?<p className="pup-admin-success" role="status">{message}</p>:null}
  {tabLoading?<WebLoading screen="admin" variant="inline" title={"Loading "+section+"…"}/>:null}

  {actionFor?<section className="pup-admin-panel" aria-label={actionLabels[actionFor.type]}>
   <h2>{actionLabels[actionFor.type]} — @{actionFor.user.username}</h2>
   <form onSubmit={event=>void runAction(event)}>
    <label>{actionFor.type==="notify"?"Message to the player (shows in their notification inbox as Puppy Clicker Support)":
      actionFor.type==="note"?"Support note (saved to the staff audit log)":
      actionFor.type==="escalate"?"Why does Admin need to look at this?":
      "Reason (optional, saved to the staff audit log)"}
     <textarea rows={3} maxLength={actionFor.type==="notify"?500:1000}
      required={actionFor.type!=="force-signout"}
      minLength={actionFor.type==="escalate"?5:3}
      value={actionText} onChange={event=>setActionText(event.target.value)}
      placeholder={actionFor.type==="force-signout"?"Stuck session on a shared computer":""}/>
    </label>
    {actionFor.type==="force-signout"?<p className="pup-admin-note">
     This signs the player out on web and Android right away. They can sign
     back in normally. Staff accounts cannot be force signed out here.</p>:null}
    <div className="pup-admin-ban-actions">
     <button type="button" className="pup-admin-link pup-link-button"
      onClick={()=>{setActionFor(null);setActionText("");}}>Cancel</button>
     <button type="submit" disabled={busy}>{busy?"Saving…":actionLabels[actionFor.type]}</button>
    </div>
   </form>
  </section>:null}

  {section==="users"?<section className="pup-admin-panel" aria-label="Player lookup">
   <div className="pup-admin-section-heading"><h2>Player Lookup</h2>
    <input aria-label="Search players" placeholder="Search username or friend code…"
     value={query} onChange={e=>setQuery(e.target.value)} type="search"/>
   </div>
   <p className="pup-admin-note">Registered Pup Accounts only. Support sees standing, sign-in method and a masked contact email — never IP addresses, devices or locations. Never ask a player for their password or Parental PIN.</p>
   <div className="pup-admin-table-wrap"><table className="pup-admin-table">
    <thead><tr><th>Player</th><th>Standing</th><th>Role</th><th>Sign-in</th><th>Contact email</th><th>Last active</th><th>Actions</th></tr></thead>
    <tbody>{visibleUsers.map(user=>
     <tr key={user.id}>
      <td><div className="pup-admin-player"><UserAvatar src={user.avatarUrl} name={user.displayName||user.username} className="pup-admin-avatar"/>
       <div><strong>{user.displayName||user.username}</strong><small>@{user.username}</small><small>{user.friendCode||"—"}</small>{user.isProtected?<small><span className="pup-admin-status neutral"><i className="fas fa-shield-halved" aria-hidden="true"/> Protected</span></small>:null}</div></div></td>
      <td><span className={"pup-admin-status "+(user.status==="active"?"":"danger")}>{user.status||"unknown"}</span>
       {user.restriction?<><small>{user.restriction.reason}</small>
        <small>{user.restriction.expiresAt?"Until "+formatTime(user.restriction.expiresAt):"Permanent"}</small></>:null}</td>
      <td>{accountRole(user.role)}</td>
      <td><strong>{authMethodLabel(user.registrationMethod)||detectedAuthLabel(user)||"Method not recorded"}</strong>
       {user.registrationMethod&&detectedAuthLabel(user)&&<small>Linked: {detectedAuthLabel(user)}</small>}
       <small>Joined {formatTime(user.createdAt)}</small></td>
      <td>{user.contactEmailMasked||"Not provided"}</td>
      <td>{user.lastActiveAt?formatTime(user.lastActiveAt):"Not recorded"}</td>
      <td><div className="pup-admin-row-actions">
       <button type="button" disabled={busy} onClick={()=>void openSignin(user)}>Sign-in help</button>
       <button type="button" disabled={busy||user.id===staff.playerUuid||user.isProtected}
        title={user.isProtected?"Protected official account":""}
        onClick={()=>{setActionFor({user,type:"notify"});setActionText("");}}>Notify</button>
       <button type="button" disabled={busy}
        onClick={()=>{setActionFor({user,type:"note"});setActionText("");}}>Add note</button>
       <button type="button" disabled={busy}
        onClick={()=>{setActionFor({user,type:"escalate"});setActionText("");}}>Escalate</button>
       <button type="button" disabled={busy||user.id===staff.playerUuid||user.isProtected||STAFF_TARGET_ROLES.includes(user.role)}
        title={user.isProtected?"Protected official account":""}
        onClick={()=>{setActionFor({user,type:"force-signout"});setActionText("");}}>Force sign out</button>
      </div></td>
     </tr>)}
    </tbody></table></div>
   {!visibleUsers.length&&!tabLoading?<p className="pup-admin-empty">No matching Pup Accounts.</p>:null}
   <p className="pup-admin-note">Up to 100 registered accounts. Every support action is saved to the staff audit log.</p>
  </section>:null}

  {section==="bans"?<section className="pup-admin-panel" aria-label="Restriction history">
   <h2>Restriction history</h2>
   <p className="pup-admin-note">View only — support cannot create, change or lift restrictions. For a ban appeal, escalate the player to Admin from Player Lookup.</p>
   <div className="pup-admin-table-wrap"><table className="pup-admin-table">
    <thead><tr><th>Ban ID</th><th>Player</th><th>Type &amp; reason</th><th>Issued</th><th>Ends</th><th>Status</th></tr></thead>
    <tbody>{bans.map(b=><tr key={b.id}>
     <td><strong>{b.id}</strong></td>
     <td>{b.targets?.join(", ")||"—"}</td>
     <td><strong>{b.kind==="suspension"?"Suspension":"Ban"}</strong><small>{b.reason||"Not provided"}</small></td>
     <td>{formatTime(b.issuedAt)}</td>
     <td>{b.expiresAt?formatTime(b.expiresAt):"Permanent"}</td>
     <td><span className={b.status==="active"?"pup-admin-status danger":"pup-admin-status"}>{b.status}</span></td>
    </tr>)}</tbody></table></div>
   {!bans.length&&!tabLoading?<p className="pup-admin-empty">No restrictions found.</p>:null}
  </section>:null}

  {section==="signin"?<section className="pup-admin-panel" aria-label="Sign-in help">
   <h2>Sign-in Help</h2>
   {!signin&&!tabLoading?<p className="pup-admin-note">Pick <strong>Sign-in help</strong> next to a player in Player Lookup to see their recent sign-in attempts and errors here.</p>:null}
   {signin?<>
    <p className="pup-admin-note">Recent sign-in activity for <strong>@{signin.username}</strong>, newest first. The support ref matches the reference shown on the player's error screen.</p>
    <div className="pup-admin-table-wrap"><table className="pup-admin-table">
     <thead><tr><th>When</th><th>Event</th><th>Result</th><th>Error</th><th>Support ref</th></tr></thead>
     <tbody>{signin.events.map(e=><tr key={e.id}>
      <td>{formatTime(e.createdAt)}</td>
      <td><strong>{e.eventCode.replaceAll("_"," ")}</strong>
       {e.provider?<small>{e.provider==="discord"?"Discord":"Pup Account"}</small>:null}</td>
      <td><span className={"pup-admin-status "+(e.outcome==="failure"?"danger":"")}>{e.outcome||"—"}</span></td>
      <td>{e.errorCode?<><strong>{e.errorCode}</strong><small>{friendlyError(e.errorCode)}</small></>:"—"}</td>
      <td>{e.supportRef?<code>{e.supportRef}</code>:"—"}</td>
     </tr>)}</tbody></table></div>
    {!signin.events.length?<p className="pup-admin-empty">No sign-in activity recorded for this player.</p>:null}
   </>:null}
  </section>:null}
 </div>;
}
