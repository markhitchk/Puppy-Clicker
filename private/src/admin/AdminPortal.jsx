import React,{useCallback,useEffect,useState} from "react";
import {useWebAccount} from "../game/web/AccountGate.jsx";
import UserAvatar from "../account/UserAvatar.jsx";
import RarityAdmin from "./RarityAdmin.jsx";
import AdminPuppyGifts from "./AdminPuppyGifts.jsx";
import {banTargetFromLocation,banAccountUrl} from "../lib/banRoute.js";
import AdminActivity from "./AdminActivity.jsx";
import PupEyeBrand from "../components/PupEyeBrand.jsx";
import WebLoading from "../components/WebLoading.jsx";
import CrashBoundary from "../components/CrashBoundary.jsx";
import AdminRestrictionDialog from "./AdminRestrictionDialog.jsx";
import AdminEnforcementNotice from "./AdminEnforcementNotice.jsx";
import AdminAltReview from "./AdminAltReview.jsx";
import AdminMigrations from "./AdminMigrations.jsx";
import AdminKofiOrders from "./AdminKofiOrders.jsx";
import {noticeFromHistory} from "../lib/enforcementEmail.js";
import {EVENT_SETTINGS} from "../../supabase/functions/_shared/event-settings.js";
import {formatTime,describeDevice,presentAuditEvent} from "./adminPresentation.js";
import {StaffHero,StaffNavPanel,StaffStat as Stat} from "./StaffShell.jsx";

const initialSection=()=> {
 const match=globalThis.location?.pathname?.match(/^\/account\/admin\/(users|bans|audit|gifts|rarity|activity|pupeye-web|events|alt-review|migrations|kofi|api|deploy)\/?$/);
 return match?.[1] || "users";
};
const joinSourceNames={invite_link:"Invite link (automatic)",friend:"Friend or player",discord:"Discord",youtube:"YouTube",tiktok:"TikTok",
 instagram:"Instagram",reddit:"Reddit",google:"Google Search",play_store:"Google Play Store",other:"Other",snapchat:"Snapchat",facebook:"Facebook",x:"X (Twitter)",twitch:"Twitch"};
const authMethodLabel=method=>method==="discord"?"Discord":method==="password"?"Pup Account":"";
const detectedAuthLabel=user=>(user.detectedAuthMethods||[]).map(authMethodLabel).filter(Boolean).join(" + ");
const lastIp=user=>user.connection?.ip||user.network?.ip||null;
const lastUserAgent=user=>(user.connection?user.connection.userAgent:user.network?.userAgent)||null;
const normalizeError=(code)=>{
 const errors={
  SIGN_IN_REQUIRED:"Sign in to your Pup Account to continue.",
  STAFF_ACCESS_REQUIRED:"You do not have access to the Puppy Clicker administration dashboard.",
  ACCOUNT_NOT_ACTIVE:"This account is not active.",
  PUP_ACCOUNT_REQUIRED:"Your session is not linked to a verified Pup Account.",
  ADMIN_BACKEND_NOT_CONFIGURED:"The administration server is not configured on Vercel.",
  ADMIN_DATA_UNAVAILABLE:"The administration service could not load its data.",
  LAST_DEVELOPER_PROTECTED:"The final active Developer cannot be demoted.",
  DEVELOPER_ROLE_PROTECTED:"Developer accounts must be demoted through a separate owner-reviewed workflow.",
  ACCOUNT_BANNED:"This account is banned from Puppy Clicker.",
  INVALID_IP_ADDRESS:"Enter a valid IP address.",
  BAN_NOT_FOUND:"That ban could not be found.",
  CANNOT_SANCTION_STAFF:"You cannot restrict this staff account or your own account.",
  SUSPENSION_EXPIRY_REQUIRED:"Choose when this suspension should end.",
  INVALID_BAN_EXPIRY:"Choose an end time in the future, within five years.",
  INVALID_BAN_REASON:"Enter a public reason between 3 and 300 characters.",
  CANNOT_UNBAN_STAFF:"Only a Developer can lift restrictions on staff.",
  SYSTEM_ACCOUNT_PROTECTED:"This is a protected official account. It cannot be suspended, banned, re-roled, migrated or erased.",
  DEVELOPER_ROLE_REQUIRED:"Only Developers can change staff roles.",
  REGISTERED_PUP_ACCOUNT_REQUIRED:"This player does not have a registered Pup Account.",
  MANAGE_FROM_ORIGINAL_SYSTEM:"This ban must be managed in the original PupEye support system.",
  ROLE_CHANGED_CONCURRENTLY:"This account's role was changed. Refresh and try again.",
  MIGRATION_NOT_FOUND:"That migration was not found.",
  MIGRATION_SOURCE_NOT_FOUND:"That old account was not found.",
  MIGRATION_TARGET_NOT_FOUND:"That new account was not found.",
  MIGRATION_SAME_ACCOUNT:"The old and new accounts are the same account.",
  MIGRATION_PROOF_INSUFFICIENT:"Ownership proof is not strong enough yet. A support email alone is not proof.",
  MIGRATION_PROOF_NOTE_REQUIRED:"Add a short note describing how ownership was verified.",
  MIGRATION_CONFIRMATION_REQUIRED:"Type the old account username to confirm.",
  MIGRATION_CONFIRMATION_MISMATCH:"Typed confirmation does not match the old username.",
  MIGRATION_STATE_INVALID:"This migration cannot do that from its current state.",
  MIGRATION_BLOCKED:"This migration is blocked. Check the preview conflicts.",
  MIGRATION_EXPIRED:"This migration has expired. Create a new one.",
  MIGRATION_ALREADY_ACTIVE:"A migration for one of these accounts is already in progress.",
  MIGRATION_UNAVAILABLE:"Account migration is temporarily unavailable. Try again.",
  KOFI_ADMIN_UNAVAILABLE:"Ko-fi orders are temporarily unavailable. Try again.",
  KOFI_ORDER_NOT_FOUND:"That Ko-fi order was not found.",
  KOFI_PRODUCT_NOT_FOUND:"That Ko-fi product was not found.",
  KOFI_PRODUCT_CODE_INVALID:"That direct link code is not valid.",
  KOFI_REVOKE_REASON_REQUIRED:"Enter a revocation reason (3-500 characters).",
  KOFI_USERNAME_REQUIRED:"Enter the exact Pup Account username.",
  KOFI_RECIPIENT_REQUIRED:"That Pup Account could not be resolved. Check the username.",
  KOFI_CLOUD_SAVE_REQUIRED:"That account has no cloud save yet, so the order stays pending.",
  KOFI_BALANCE_LIMIT:"That grant would pass a balance limit; the order stays pending.",
  DEVELOPER_REQUIRED:"Only Developers can do that Ko-fi action.",
  STAFF_REQUIRED:"Staff access is required for Ko-fi orders."
 };
 return errors[code] || (code?"Request failed: "+code:"The administration service is temporarily unavailable.");
};
function Connection({user}){
 const connection=user.connection,network=user.network;
 if(!connection&&!network)return <small>No website connection recorded yet</small>;
 const device=describeDevice(connection?.userAgent||network?.userAgent);
 return <><strong>{device.device}</strong><small>{device.browser} · {connection?.ip||network?.ip||'IP unavailable'}</small>
  <small>{connection?.recentlyActive?'Active now · ':''}{formatTime(connection?.lastSeenAt||network?.checkedAt)}</small>
  {connection?.path?<small>Page: {connection.path}</small>:null}
  {typeof network?.vpn==='boolean'?<small>VPN {network.vpn?'detected':'not detected'}</small>:null}</>;
}

export default function AdminPortal(){
 const {client,pupAccount} = useWebAccount();
 const banTarget=banTargetFromLocation(globalThis.location);
 const [section,setSection] = useState(initialSection);
 const [staff,setStaff] = useState(null);
 const [users,setUsers] = useState([]);
 const [eventSettings,setEventSettings]=useState(null);
 const [announcement,setAnnouncement]=useState(null);
 const [ipLocations,setIpLocations]=useState({});
 const [bans,setBans] = useState([]);
 const [ipBans,setIpBans]=useState([]);
 const [ipForm,setIpForm]=useState({address:"",reason:"",duration:""});
 const [events,setEvents] = useState([]);
 const [webPupEyeEvents,setWebPupEyeEvents] = useState([]);
 const [fairplayCases,setFairplayCases]=useState([]);
 const [altReviewCases,setAltReviewCases]=useState([]);
 const [altReviewScan,setAltReviewScan]=useState(null);
 const [migrations,setMigrations]=useState([]);
 const [vpnUsage,setVpnUsage]=useState(null);
 const [strictPlayers,setStrictPlayers]=useState([]);
 const [caseReview,setCaseReview]=useState({});
 const [query,setQuery] = useState("");
 const [busy,setBusy] = useState(false);
 const [message,setMessage] = useState("");
 const [error,setError] = useState("");
 const [ready,setReady] = useState(false);
 const [showRestriction,setShowRestriction] = useState(null);
 const [emailNotice,setEmailNotice]=useState(null);
 const [reason,setReason]=useState("");
 const [expiry,setExpiry]=useState("");
 const [activity,setActivity] = useState({sessions:[],events:[],androidDevices:[],summary:{}});
 const [activityFilter,setActivityFilter] = useState(()=>new URLSearchParams(globalThis.location?.search||'').get('filter')==='errors'?'errors':'all');
 const [selectedRole,setSelectedRole] = useState({});
 const [tabLoading,setTabLoading] = useState(false);
 const [statsLoaded,setStatsLoaded] = useState({});

 const request=useCallback(async(body)=>{
  const {data,error:sessionError} = await client.auth.getSession();
  const token=data?.session?.access_token;
  if(sessionError || !token)throw Error("SIGN_IN_REQUIRED");
  const response=await fetch("/api/admin",{
   method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},
   credentials:"same-origin",cache:"no-store",body:JSON.stringify(body)
  });
  let result;
  try{result=await response.json();}catch{throw Error("ADMIN_UNAVAILABLE");}
  if(!response.ok || result.ok!==true)throw Error(result.error || "ADMIN_UNAVAILABLE");
  return result;
 },[client]);

 async function lookupLocation(user){
  const ip=lastIp(user);if(!ip)return;
  const key=user.id+"|"+ip;
  setIpLocations(old=>({...old,[key]:{loading:true}}));
  try{
   const result=await request({action:"user-ip-location",targetPlayerId:user.id});
   setIpLocations(old=>({...old,[key]:result.ip===ip?{location:result.location||null}:{error:true}}));
  }catch{setIpLocations(old=>({...old,[key]:{error:true}}));}
 }
 async function banIp(event){
  event.preventDefault();
  setBusy(true);setError("");setMessage("");
  try{
   const expiresAt=ipForm.duration?new Date(Date.now()+Number(ipForm.duration)*86400000).toISOString():"";
   const result=await request({action:"ban-ip",ipAddress:ipForm.address.trim(),reason:ipForm.reason.trim(),expiresAt});
   setMessage(result.unchanged?"That IP address is already banned.":"IP address banned.");
   setIpForm({address:"",reason:"",duration:""});
   await refresh("bans",true);
  }catch(e){setError(normalizeError(e.message));}
  finally{setBusy(false);}
 }
 async function unbanIp(row){
  setBusy(true);setError("");setMessage("");
  try{
   await request({action:"unban-ip",banId:row.id});
   setMessage("IP ban lifted for "+row.ip_address+".");
   await refresh("bans",true);
  }catch(e){setError(normalizeError(e.message));}
  finally{setBusy(false);}
 }
 const ipBanStatus=(row)=>row.revoked_at?"Revoked":(row.expires_at&&Date.parse(row.expires_at)<=Date.now()?"Expired":"Active");
 const refresh=useCallback(async(tab,silent=false)=>{
  if(!['users','bans','audit','activity','pupeye-web','events','alt-review','migrations','api','deploy'].includes(tab))return;
  if(!silent){setTabLoading(true);setError("");}
  try {
   const result=await request({action:tab==="events"?"event-settings":tab==="alt-review"?"alt-review-list":tab==="migrations"?"migration-list":tab==="api"||tab==="deploy"?"vpn-usage":tab,filter:activityFilter});
   if(tab==="events"){setEventSettings(result.settings);try{const a=await request({action:"announcement"});setAnnouncement(a.announcement?{title:a.announcement.title||"",body:a.announcement.body||"",url:a.announcement.url||"",enabled:a.announcement.enabled===true,endsAt:a.announcement.ends_at?a.announcement.ends_at.slice(0,16):""}:null);}catch{}}
   if(tab==="users")setUsers(result.users||[]);
   if(tab==="bans"){setBans(result.bans||[]);const ipResult=await request({action:"ip-bans"});setIpBans(ipResult.ipBans||[]);}
   if(tab==="audit")setEvents(result.events||[]);
   if(tab==="alt-review"){setAltReviewCases(result.altReviewCases||[]);setAltReviewScan(result.altReviewScan||null);}
   if(tab==="migrations")setMigrations(result.migrations||[]);
   if(tab==="api"||tab==="deploy")setVpnUsage(result);
   if(tab==="activity")setActivity(result);
   if(tab==="pupeye-web"){
    setWebPupEyeEvents(result.events||[]);
    const cases=await request({action:"fairplay-cases"});
    setFairplayCases(cases.cases||[]);setStrictPlayers(cases.players||[]);
   }
  }catch(e){setError(normalizeError(e.message));}
  finally{if(!silent)setTabLoading(false);setStatsLoaded(old=>old[tab]?old:{...old,[tab]:true});}
 },[request,activityFilter]);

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
  void refresh(section);
  if(section!=='activity')void refresh('activity',true);
  const timer=setInterval(()=>{
   if(document.visibilityState==='hidden'||busy)return;
   void refresh(section,true);
   if(section!=='activity')void refresh('activity',true);
  },30000);
  return ()=>clearInterval(timer);
 },[staff,section,refresh,busy]);
 useEffect(()=>{
  if(!staff)return;
  if(section!=='users')void refresh('users',true);
  if(section!=='bans')void refresh('bans',true);
  if(section!=='audit')void refresh('audit',true);
 },[staff]);

 async function updateEventSetting(eventId,enabled){
  if(busy)return;
  setBusy(true);setError("");setMessage("");
  try{const result=await request({action:"event-setting-update",eventId,enabled});setEventSettings(result.settings);setMessage("Event settings saved.");window.dispatchEvent(new Event("pup-event-settings-changed"));}
  catch(e){setError(normalizeError(e.message));}
  finally{setBusy(false);}
 }
 async function saveAnnouncement(){
  if(busy||!announcement)return;
  setBusy(true);setError("");setMessage("");
  try{const result=await request({action:"announcement-update",title:announcement.title,body:announcement.body,url:announcement.url,enabled:announcement.enabled,endsAt:announcement.endsAt?new Date(announcement.endsAt).toISOString():""});
   const a=result.announcement;setAnnouncement({title:a.title||"",body:a.body||"",url:a.url||"",enabled:a.enabled===true,endsAt:a.ends_at?a.ends_at.slice(0,16):""});
   setMessage(a.enabled?"Announcement is live on the Play screen.":"Announcement saved (not showing).");}
  catch(e){setError(normalizeError(e.message));}
  finally{setBusy(false);}
 }
 const navigate=(tab,filter)=>{
  setSection(tab);setMessage("");setError("");
  if(tab==="activity"&&filter)setActivityFilter(filter);
  const next="/account/admin/"+tab+(tab==="activity"&&(filter||activityFilter)==="errors"?"?filter=errors":"");
  if(globalThis.history?.replaceState)globalThis.history.replaceState(null,"",next);
 };
 const run=async(body,success)=>{
  if(busy)return;
  setBusy(true);setError("");setMessage("");
  try{
   const result=await request(body);
   if(result.created===true&&result.notice)setEmailNotice(result.notice);
   setMessage(success);
   setShowRestriction(null);setReason("");setExpiry("");
   await Promise.all([refresh("users",true),refresh("bans",true),refresh("audit",true)]);
   return true;
  }catch(e){setError(normalizeError(e.message));return false;}
  finally{setBusy(false);}
 };
 const reviewFairplayCase=async item=>{
  const review=caseReview[item.id]||{};
  const resolution=review.resolution||"dismiss";
  const note=String(review.note||"").trim();
  if(note.length<5){setError("Enter a review reason of at least five characters.");return;}
  if(busy)return;
  setBusy(true);setError("");setMessage("");
  try{
   await request({action:"fairplay-review",caseId:item.id,resolution,note});
   setMessage("PupEye case reviewed. This did not create a global ban.");
   setCaseReview(old=>{const next={...old};delete next[item.id];return next;});
   await Promise.all([refresh("pupeye-web",true),refresh("audit",true)]);
  }catch(e){setError(normalizeError(e.message));}
  finally{setBusy(false);}
 };
 const altReviewRequest=async(body,success)=>{
  if(busy)return;
  setBusy(true);setError("");setMessage("");
  try{
   const result=await request(body);
   if(result.altReviewCases)setAltReviewCases(result.altReviewCases);
   if(result.altReviewScan)setAltReviewScan(result.altReviewScan);
   if(result.notice)setEmailNotice(result.notice);
   setMessage(success);
   await refresh("audit",true);
  }catch(e){setError(normalizeError(e.message));}
  finally{setBusy(false);}
 };
 const migrationRequest=async(body,success)=>{
  if(busy)return;
  setBusy(true);setError("");setMessage("");
  try{
   const result=await request(body);
   if(result.migration)setMigrations(old=>{
    const next=old.filter(m=>m.id!==result.migration.id);
    return [result.migration,...next].sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
   });
   setMessage(success);
   await refresh("audit",true);
  }catch(e){setError(normalizeError(e.message));await refresh("migrations",true);}
  finally{setBusy(false);}
 };
 const restrictUser=body=>run(body,body.action==='suspend-account'?'Account suspended until the selected end time.':'Account ban created.');
 const liftRestriction=user=>{
  if(!window.confirm('Lift the current restriction on @'+user.username+'?'))return;
  const note=user.restriction.strict?window.prompt('Explain why the PupEye enforcement should be lifted (minimum 5 characters):',''):null;
  if(user.restriction.strict&&(!note||note.trim().length<5))return;
  void run({action:'unban-account',banId:user.restriction.id,...(note?{note:note.trim()}: {})},'Restriction lifted.');
 };
 const banUser=async(event,target)=>{
  event.preventDefault();
  if(!target)return;
  const date=expiry?Date.parse(expiry):null;
  if(expiry&&!Number.isFinite(date)){setError('Choose a valid end date and time.');return;}
  const success=await run({action:'ban-account',targetPlayerId:target.id,
   reason:reason.trim(),expiresAt:date===null?null:new Date(date).toISOString()},
   'Account ban created. Gameplay is blocked on web and Android; the signed-in ban notice remains available.');
  if(success&&banTarget!==null)setMessage('Account ban created. Review the generated email notice below.');
 };
 const confirmedRole=(user)=>{
  const next=selectedRole[user.id] || user.role;
  if(next===user.role)return;
  if(!window.confirm("Change "+user.username+"'s role to "+next+"?"))return;
  void run({action:"role-update",targetPlayerId:user.id,role:next},"Role updated.");
 };
 const revoke=(ban)=>{
  if(!window.confirm("Lift restriction "+(ban.public_ban_id||ban.id)+"?"))return;
  void run({action:"unban-account",banId:ban.id},"Restriction lifted.");
 };
 if(!ready)return <WebLoading key="admin" screen="admin"/>;
 if(!staff)return <section className="pup-admin-container pup-admin-locked">
  <h1><i className="fas fa-lock" aria-hidden="true"/> Administration restricted</h1>
  <p role="alert">{error}</p>
  <a className="pup-admin-link pup-link-button" href="/account">Return to your Pup Account</a>
 </section>;
 // The ban editor has its own staff-only page, not a login dialog.
 if(banTarget!==null){
  const target=users.find(u=>u.username?.toLowerCase()===banTarget.toLowerCase());
  const restricted=target&&(target.isProtected||target.id===staff.playerUuid||target.role==="DEVELOPER"||
   staff.role==="ADMIN"&&target.role==="ADMIN");
  return <div className="pup-admin-container pup-admin-ban-page">
   <a className="pup-admin-link pup-link-button" href="/account/admin/users"><i className="fas fa-arrow-left" aria-hidden="true"/> Registered Pup Accounts</a>
   <section className="pup-admin-panel pup-admin-ban-editor">
    <p className="pup-admin-kicker">PUPPY CLICKER · STAFF ACCOUNT ACTION</p>
    {emailNotice?<><p role="status" className="pup-admin-success">Account ban created. Email notice prepared, not sent.</p><AdminEnforcementNotice notice={emailNotice}/><a className="pup-link-button" href="/account/admin/bans">View restriction history</a></>:
     tabLoading&&!target?<WebLoading screen="admin" variant="inline" title="Loading registered Pup Account…"/>:
     !target?<><h1>Account not found</h1>
      <p role="alert">{error||"Choose a valid registered Pup Account from the user directory."}</p></>:
     <><h1>Ban @{target.username}</h1>
      <p>This is a registered Pup Account. The player ban is enforced on web and Android.</p>
      {restricted?<p role="alert" className="pup-admin-error">{target.isProtected?<><i className="fas fa-shield-halved" aria-hidden="true"/> Protected official account — it cannot be suspended or banned.</>:"This staff account cannot be banned by your role."}</p>:null}
      <form onSubmit={event=>void banUser(event,target)}>
       <label>Reason
        <textarea required minLength={3} maxLength={300} value={reason}
         onChange={event=>setReason(event.target.value)} placeholder="Explain the account restriction to the player"/>
       </label>
       <label>Expires at (optional)
        <input type="datetime-local" value={expiry} onChange={event=>setExpiry(event.target.value)}/>
       </label>
       <p className="pup-admin-note">Leave the expiration blank for a permanent ban.</p>
       {error?<p className="pup-admin-error" role="alert">{error}</p>:null}
       {message?<p className="pup-admin-success" role="status">{message}</p>:null}
       <div className="pup-admin-ban-actions">
        <a href="/account/admin/users" className="pup-admin-link pup-link-button">Cancel</a>
        <button type="submit" className="pup-admin-danger-button"
         disabled={restricted||busy||reason.trim().length<3}>{busy?"Saving…":"Confirm ban"}</button>
       </div>
      </form></>}
   </section>
  </div>;
 }
 const visibleUsers=users.filter(u=>
   [u.username,u.displayName,u.playerId,u.friendCode,u.joinSource,u.joinDetails,u.registrationMethod,authMethodLabel(u.registrationMethod),detectedAuthLabel(u),u.invitedBy].some(v=>
     String(v||"").toLowerCase().includes(query.trim().toLowerCase())));
 const activeBans=bans.filter(b=>b.status==="active"&&!b.revoked_at&&
    (!b.expires_at || new Date(b.expires_at)>new Date())).length;
 return <div className="pup-admin-container">
  <StaffHero kicker="PUPPY CLICKER · STAFF CONSOLE" title="Administration"
   subtitle="Protect Pup Accounts, review activity, and manage player standing."
   username={staff.username||pupAccount.username}
   avatarSrc={pupAccount.avatarUrl||pupAccount.discordProfile?.avatarUrl}
   roleLabel={staff.role==="DEVELOPER"?"Developer":"Administrator"} roleTone="admin"/>
  <div className="pup-admin-stats">
   <Stat label="Registered Pup Accounts" value={users.length} loading={!statsLoaded.users}/>
   <Stat label="Active restrictions" value={activeBans} loading={!statsLoaded.bans}/>
   <Stat label="Accounts online" value={activity.summary?.onlineAccounts??'—'} loading={!statsLoaded.activity}/>
   <Stat label="Browser sessions online" value={activity.summary?.onlineSessions??'—'} loading={!statsLoaded.activity}/>
   <Stat tone="alert" label="Errors in 24 hours" value={activity.summary?.errors24h??'—'} loading={!statsLoaded.activity} onClick={()=>navigate("activity","errors")}/>
  </div>
  <StaffNavPanel ariaLabel="Administration sections" countLabel="17 · grouped" groups={[
   {label:"Players",items:[
    {key:"users",label:<><i className="fas fa-users" aria-hidden="true"/> Users</>,selected:section==="users",onClick:()=>navigate("users")},
    {key:"bans",label:<><i className="fas fa-shield-halved" aria-hidden="true"/> Restrictions</>,badge:statsLoaded.bans?activeBans:undefined,selected:section==="bans",onClick:()=>navigate("bans")},
    {key:"alt-review",label:<><i className="fas fa-user-group" aria-hidden="true"/> Alt Review</>,selected:section==="alt-review",onClick:()=>navigate("alt-review")},
    {key:"migrations",label:<><i className="fas fa-arrow-right-arrow-left" aria-hidden="true"/> Migrations</>,selected:section==="migrations",onClick:()=>navigate("migrations")}]},
   {label:"Safety",items:[
    {key:"pupeye-web",label:<PupEyeBrand compact label="PupEye Anticheat"/>,selected:section==="pupeye-web",onClick:()=>navigate("pupeye-web")},
    {key:"chat",label:<><i className="fas fa-comments" aria-hidden="true"/> Chat moderation</>,href:"/account/admin/chat"},
    {key:"privacy",label:<><i className="fas fa-lock" aria-hidden="true"/> Privacy requests</>,href:"/account/admin/privacy"},
    {key:"support",label:<><i className="fas fa-headset" aria-hidden="true"/> Support Panel</>,href:"/account/support"}]},
   {label:"Shop & rewards",items:[
    {key:"kofi",label:<><i className="fas fa-bag-shopping" aria-hidden="true"/> Ko-fi orders</>,selected:section==="kofi",onClick:()=>navigate("kofi")},
    {key:"gifts",label:<><i className="fas fa-gift" aria-hidden="true"/> Gifts & Requests</>,selected:section==="gifts",onClick:()=>navigate("gifts")},
    {key:"rarity",label:<><i className="fas fa-dog" aria-hidden="true"/> Puppy rarities</>,selected:section==="rarity",onClick:()=>navigate("rarity")}]},
   {label:"Site",items:[
    {key:"activity",label:<><i className="fas fa-desktop" aria-hidden="true"/> Activity & Devices</>,selected:section==="activity",onClick:()=>navigate("activity")},
    {key:"events",label:<><i className="fas fa-tree" aria-hidden="true"/> Events & holidays</>,selected:section==="events",onClick:()=>navigate("events")},
    {key:"creator",label:<><i className="fas fa-palette" aria-hidden="true"/> Creator review</>,href:"/account/admin/creator"},
    {key:"api",label:<><i className="fas fa-gauge-high" aria-hidden="true"/> VPN API</>,selected:section==="api",onClick:()=>navigate("api")},
    {key:"deploy",label:<><i className="fas fa-rocket" aria-hidden="true"/> Deployment</>,selected:section==="deploy",onClick:()=>navigate("deploy")},
    {key:"audit",label:<><i className="fas fa-clipboard-list" aria-hidden="true"/> Audit Log</>,selected:section==="audit",onClick:()=>navigate("audit")}]}
  ]} refresh={<button type="button" className="pup-admin-refresh" onClick={()=>void refresh(section)} disabled={busy||tabLoading||section==="gifts"||section==="kofi"}><i className="fas fa-rotate-right" aria-hidden="true"/> Refresh</button>}/>
  {error?<p className="pup-admin-error" role="alert">{error}</p>:null}
  {message?<p className="pup-admin-success" role="status">{message}</p>:null}
  {emailNotice?<AdminEnforcementNotice key={emailNotice.banId||emailNotice.username} notice={emailNotice} onClose={()=>setEmailNotice(null)}/>:null}
  {tabLoading?<WebLoading screen="admin" variant="inline" title={"Loading "+section+"…"}/>:null}
  <CrashBoundary variant="section" label={section+" panel"} resetKey={section}>
  {section==="users"?<section className="pup-admin-panel" aria-label="Player management">
   <div className="pup-admin-section-heading"><h2>Registered Pup Accounts</h2>
    <input aria-label="Search users" placeholder="Search username, player ID or friend code…"
      value={query} onChange={e=>setQuery(e.target.value)} type="search" />
   </div>
   <p className="pup-admin-note">Registered Pup Accounts only. Manage access and review the latest website connection. IP location shows region and country only, not GPS or residential addresses. Saved progress and Android installation records are preserved.</p>
   <div className="pup-admin-table-wrap"><table className="pup-admin-table">
    <thead><tr><th>Player</th><th>Joined via</th><th>Standing</th><th>Role</th><th>Latest connection</th><th>IP address / location</th><th>User-Agent</th><th>Actions</th></tr></thead>
    <tbody>{visibleUsers.map(user=>
     <tr key={user.id}>
      <td><div className="pup-admin-player"><UserAvatar src={user.avatarUrl} name={user.displayName||user.username} className="pup-admin-avatar"/>
        <div><strong>{user.displayName||user.username}</strong><small>@{user.username}</small><small>{user.friendCode||"—"}</small>{user.isProtected?<small><span className="pup-admin-status neutral"><i className="fas fa-shield-halved" aria-hidden="true"/> Protected</span></small>:null}{user.contactEmail?<small>Support email: {user.contactEmail}</small>:null}</div></div></td>
      <td><strong>{authMethodLabel(user.registrationMethod)||detectedAuthLabel(user)||"Method not recorded"}</strong>
        {!user.registrationMethod&&detectedAuthLabel(user)&&<small>Detected from account · original signup not recorded</small>}
        {user.registrationMethod&&detectedAuthLabel(user)&&<small>Linked authentication: {detectedAuthLabel(user)}</small>}
       {user.invitedBy&&<small>Invited by · @{user.invitedBy}</small>}
       {user.joinSource&&<small>Discovery: {joinSourceNames[user.joinSource]||user.joinSource}</small>}
       {user.joinDetails?<small>{user.joinDetails}</small>:null}</td>
      <td><span className={'pup-admin-status '+(user.status==='active'?'':'danger')}>{user.status||'unknown'}</span>
       {user.restriction?<><small>{user.restriction.reason}</small><small>{user.restriction.expiresAt?'Until '+formatTime(user.restriction.expiresAt):'Permanent'}</small></>:null}</td>
      <td>{user.isProtected?<>{user.role}<small>Protected — role locked</small></>:staff.role==="DEVELOPER" && user.role!=="DEVELOPER"?
       <div className="pup-admin-role"><select aria-label={"Role for "+user.username}
       value={selectedRole[user.id]||user.role} onChange={e=>setSelectedRole(prev=>({...prev,[user.id]:e.target.value}))}>
       <option value="GUEST">Guest</option><option value="PUP_MEMBER">Pup Member</option>
       <option value="SUPPORT">Support</option>
       <option value="ADMIN">Admin</option><option value="DEVELOPER">Developer</option>
       </select><button type="button" disabled={busy||!selectedRole[user.id]||selectedRole[user.id]===user.role}
       onClick={()=>confirmedRole(user)}>Save</button></div>:user.role}</td>
      <td><Connection user={user}/></td>
      <td><code className="pup-admin-network-value" data-testid="user-ip">{lastIp(user)||'Not recorded'}</code>{lastIp(user)&&(()=>{
        const lookup=ipLocations[user.id+"|"+lastIp(user)];
        const location=lookup?.location;
        return <div><small>{location?[location.region,location.country].filter(Boolean).join(", "):lookup?.error?"Location unavailable":lookup?.loading?"Looking up…":lookup?"Location unavailable":"IP location"}</small>
         <button type="button" disabled={lookup?.loading} onClick={()=>void lookupLocation(user)}>{lookup&&!lookup.error?"Refresh location":"Look up location"}</button></div>;
       })()}</td>
      <td><details className="pup-admin-agent-details"><summary aria-label={"Show user agent for "+user.username}>Browser details</summary><code className="pup-admin-user-agent" data-testid="user-agent">{lastUserAgent(user)||'Not recorded'}</code></details></td>
      <td><div className="pup-admin-row-actions">
       {user.isProtected?<span className="pup-admin-status neutral" title="Protected official account — cannot be suspended or banned"><i className="fas fa-shield-halved" aria-hidden="true"/> Protected</span>:<>
       <button type="button" disabled={busy||user.id===staff.playerUuid||staff.role==='ADMIN'&&['ADMIN','DEVELOPER'].includes(user.role)}
        onClick={()=>setShowRestriction({user,type:'suspension'})}>Suspend</button>
       <button type="button" className="pup-admin-danger-button" disabled={busy||user.id===staff.playerUuid||staff.role==='ADMIN'&&['ADMIN','DEVELOPER'].includes(user.role)}
        onClick={()=>globalThis.location?.assign?.(banAccountUrl(user.username))}>Ban account</button></>}
       {user.restriction?.managedHere?<button type="button" disabled={busy||user.id===staff.playerUuid||staff.role==='ADMIN'&&['ADMIN','DEVELOPER'].includes(user.role)}
        onClick={()=>liftRestriction(user)}>Lift restriction</button>:null}
      </div></td>
     </tr>)}
    </tbody></table></div>
   {!visibleUsers.length&&!tabLoading?<p className="pup-admin-empty">No matching Pup Accounts.</p>:null}
   <p className="pup-admin-note">Up to 100 registered accounts. Open Activity & Devices for website sessions, linked Android devices, sign-ins and errors.</p>
  </section>:null}
  {section==="activity"?<AdminActivity activity={activity} filter={activityFilter} onFilter={value=>navigate("activity",value)} loading={tabLoading}/>:null}
 {section==="pupeye-web"?<section className="pup-admin-panel" aria-label="PupEye Web security incidents">
 <h2><PupEyeBrand label="PupEye Web V2 · Strict"/></h2>
 <p className="pup-admin-note">Server-verified browser account activity and abuse-limit incidents. These are not Android device detections. VPN/network risk alone does not constitute cheating or trigger an automatic ban.</p>
 <h3>Player monitoring</h3>
 <p className="pup-admin-note">Risk and enforcement records include accounts without previous incidents. Timing patterns, network risks and reward volume are review-only; automatic global sanctions require corroborated integrity violations.</p>
 <div className="pup-admin-table-wrap"><table className="pup-admin-table"><thead><tr><th>Player</th><th>Risk / last activity</th><th>Tap window</th><th>Rewards / referrals · 24h</th><th>Enforcement</th></tr></thead><tbody>
 {strictPlayers.map(p=><tr key={p.id}><td><strong>@{p.username}</strong></td>
 <td>Score {p.risk_score}<small>{p.updated_at?formatTime(p.updated_at):"No tap telemetry yet"}</small></td>
 <td>{p.window_taps} accepted · {p.window_rejected} rejected</td>
 <td>{p.gifts_claimed_24h} claims · {p.referrals_24h} signups<small>{p.strict_signals_24h} strict signals · {p.open_cases} open cases</small></td>
 <td>{p.enforcement?<><strong>{p.enforcement.kind==="permanent"?"Permanent ban":"Temporary suspension"}</strong><small>{p.enforcement.expiresAt?formatTime(p.enforcement.expiresAt):"No expiry"}</small><button type="button" disabled={busy} onClick={()=>{const note=window.prompt("Review explanation (minimum 5 characters):","");if(note?.trim().length>=5)void run({action:"unban-account",banId:p.enforcement.banId,note:note.trim()},"PupEye restriction lifted.");}}>Lift restriction</button></>:p.restricted_until&&new Date(p.restricted_until)>new Date()?"Tap hold":"No automatic sanction"}</td></tr>)}
 </tbody></table></div>
 <div className="pup-fairplay-heading">
   <h3><i className="fas fa-magnifying-glass" aria-hidden="true"/> Fair-play investigations</h3>
   <p>Server-detected volume and rate anomalies. Browser timing reports are advisory only and cannot trigger automatic restrictions. A case is evidence for human review, not proof of cheating.</p>
 </div>
 <div className="pup-admin-table-wrap"><table className="pup-admin-table">
  <thead><tr><th>Reported</th><th>Player</th><th>Signal / Severity</th><th>Evidence</th><th>State</th><th>Review</th></tr></thead>
  <tbody>{fairplayCases.map(item=><tr key={item.id}>
   <td>{formatTime(item.created_at)}</td>
   <td><strong>@{item.account_username||"Former player"}</strong><small>Case #{item.id}</small></td>
   <td><strong>{item.signal?.replaceAll("_"," ")}</strong><small>{item.severity} · score {item.score_after}</small></td>
   <td><small>{item.evidence?.source==="browser_advisory"?
    "Self-reported browser signal (not trusted for enforcement)":
    item.evidence?.source==="server_verified"?"Server-verified integrity / behavioral evidence":"Server-confirmed gameplay timing / volume"}</small>
    {item.evidence?.source==="server_verified"&&<small>{Object.entries(item.evidence).filter(([key])=>!["source","v2"].includes(key)).map(([key,value])=>key+": "+String(value)).join(" · ")}</small>}
    <small>{Number.isFinite(item.evidence?.windowTaps)?"Taps in window: "+item.evidence.windowTaps:""}</small>
    <small>{Number.isFinite(item.evidence?.windowRejections)?"Rejected taps: "+item.evidence.windowRejections:""}</small>
    {item.evidence?.source==="browser_advisory"?<small>Samples: {item.evidence.sampleCount} · variation: {item.evidence.coefficientVariation}</small>:null}
    {item.restricted_until&&new Date(item.restricted_until)>new Date()?<small>Tap hold until: {formatTime(item.restricted_until)}</small>:null}
   </td>
   <td><span className={"pup-admin-status "+(item.status==="open"?"danger":"")}>{item.status}</span>
    {item.review_note?<small>{item.review_note}</small>:null}</td>
   <td>{item.status==="open"?<div className="pup-fairplay-review">
    <label>Decision<select value={caseReview[item.id]?.resolution||"dismiss"}
      onChange={event=>setCaseReview(old=>({...old,[item.id]:{...old[item.id],resolution:event.target.value}}))}>
      <option value="dismiss">Dismiss false positive</option>
      <option value="confirm">Confirm for record</option>
      <option value="clear_hold">Clear tap restriction</option>
    </select></label>
    <label>Review explanation<textarea maxLength={500} rows={2}
      value={caseReview[item.id]?.note||""}
      onChange={event=>setCaseReview(old=>({...old,[item.id]:{...old[item.id],note:event.target.value}}))}
      placeholder="What did you review?"/></label>
    <button disabled={busy||String(caseReview[item.id]?.note||"").trim().length<5}
      onClick={()=>void reviewFairplayCase(item)}>Save review</button>
   </div>:<small>Reviewed {formatTime(item.reviewed_at)}</small>}</td>
  </tr>)}</tbody>
 </table></div>
 {!fairplayCases.length&&!tabLoading?<p className="pup-admin-empty">No fair-play cases recorded.</p>:null}
 <h3 className="pup-fairplay-secondary">Other PupEye Web security incidents</h3>
 <div className="pup-admin-table-wrap"><table className="pup-admin-table">
  <thead><tr><th>When</th><th>Pup Account</th><th>Event</th><th>Details</th></tr></thead>
  <tbody>{webPupEyeEvents.map(e=><tr key={e.id}>
   <td>{formatTime(e.created_at)}</td>
   <td>{e.account_username?'@'+e.account_username:'Former account'}</td>
   <td>{e.event_code==='RATE_LIMIT'?'Request limit reached':e.event_code==='IP_BAN_BLOCK'?'IP restriction':e.event_code}</td>
   <td>{e.action_code||'Web'}{Number.isInteger(e.detail?.max)?' · '+e.detail.max+' requests/min':''}</td>
  </tr>)}</tbody>
 </table></div>
 {!webPupEyeEvents.length&&!tabLoading?<p className="pup-admin-empty">No PupEye Web security incidents recorded.</p>:null}
</section>:null}

  {section==="alt-review"?<AdminAltReview cases={altReviewCases} scan={altReviewScan} busy={busy}
   onScan={()=>altReviewRequest({action:"alt-review-scan"},"Alt-review scan complete.")}
   onApprove={item=>altReviewRequest({action:"alt-review-approve",caseId:item.id},
    "Case approved. In-game notifications queued; email notice prepared, not sent.")}
   onClose={(item,resolution,note)=>altReviewRequest(
    {action:"alt-review-close",caseId:item.id,resolution,note},
    resolution==="separate_users"?"Case closed as separate users and whitelisted.":
    resolution==="alt_removed"?"Case closed as alt removed (record only).":"Case dismissed.")}/>:null}
  {section==="migrations"?<AdminMigrations migrations={migrations} busy={busy} onRequest={migrationRequest}/>:null}
  {section==="events"?<section className="pup-admin-panel" aria-label="Events and holiday settings"><h2>Events &amp; holidays</h2><p className="pup-admin-note">Global event settings apply to all website users. Disabling an event does not remove previously collected rewards or change the UTC event schedule. Changes reach open pages on their next refresh; the server checks new gift claims.</p>
    {eventSettings?EVENT_SETTINGS.map(event=><div key={event.id} className="pup-admin-section-heading" style={{padding:"12px 0",flexWrap:"wrap"}}>
     <div><strong>{event.name}</strong><p className="pup-admin-note">{event.description}</p>{event.id!=="all_events"&&!eventSettings.all_events&&<small>Paused by master switch</small>}</div>
     <label style={{display:"flex",alignItems:"center",gap:8}}><input type="checkbox" checked={eventSettings[event.id]===true} disabled={busy} onChange={e=>void updateEventSetting(event.id,e.target.checked)}/>{eventSettings[event.id]?"Enabled":"Disabled"}</label>
    </div>):<p role="status">Event settings unavailable or loading.</p>}
    <h3><i className="fas fa-bullhorn" aria-hidden="true"/> In-game announcement</h3>
    <p className="pup-admin-note">One banner on the Play screen for new features, accessories or maintenance. It hides while the Christmas banner is showing. Link must be a site path like /play?tab=shop. Saving a new version re-shows it to players who dismissed the old one.</p>
    {announcement?<div style={{display:"grid",gap:10,maxWidth:560}}>
     <label>Title<input value={announcement.title} maxLength={120} disabled={busy} onChange={e=>setAnnouncement({...announcement,title:e.target.value})} placeholder="Free Santa Hat in the Shop"/></label>
     <label>Message<textarea value={announcement.body} maxLength={300} rows={3} disabled={busy} onChange={e=>setAnnouncement({...announcement,body:e.target.value})} placeholder="Claim it free in the Pup Coins tab…"/></label>
     <label>Link (optional)<input value={announcement.url} maxLength={300} disabled={busy} onChange={e=>setAnnouncement({...announcement,url:e.target.value})} placeholder="/play?tab=shop"/></label>
     <label>Ends (optional)<input type="datetime-local" value={announcement.endsAt} disabled={busy} onChange={e=>setAnnouncement({...announcement,endsAt:e.target.value})}/></label>
     <label style={{display:"flex",alignItems:"center",gap:8}}><input type="checkbox" checked={announcement.enabled} disabled={busy} onChange={e=>setAnnouncement({...announcement,enabled:e.target.checked})}/>Show on Play screen</label>
     <button type="button" disabled={busy} onClick={()=>void saveAnnouncement()}>Save announcement</button>
    </div>:<p role="status">Announcement unavailable or loading.</p>}
   </section>:null}
   {section==="api"?<section className="pup-admin-panel" aria-label="VPN API usage"><h2>VPN API usage</h2>
   <p className="pup-admin-note">ProxyCheck calls the VPN gate actually spends. Repeat players cost nothing: signed clean cookies (3 days), the shared IP cache, and the 1-hour unknown backoff all skip the API. API/game traffic never triggers a check — only page loads from new IPs do.</p>
   {vpnUsage?(()=>{const today=vpnUsage.usage?.[0]?.day===new Date().toISOString().slice(0,10)?vpnUsage.usage[0]:{checks:0,detected:0,unknown:0,cache_hits:0};
    const limit=vpnUsage.dailyLimit||100;const left=Math.max(0,limit-(today.checks||0));const pct=Math.min(100,Math.round((today.checks||0)/limit*100));
    return <div>
     <div style={{display:"flex",gap:12,flexWrap:"wrap",margin:"12px 0"}}>
      <Stat label="Checks today (UTC)" value={today.checks||0}/>
      <Stat label="Daily limit" value={limit}/>
      <Stat label="Left today" value={left}/>
      <Stat label="VPN blocked today" value={today.detected||0}/>
      <Stat label="Unknown / quota out" value={today.unknown||0}/>
      <Stat label="Saved by cache today" value={today.cache_hits||0}/>
     </div>
     <div aria-label={"ProxyCheck quota used today: "+pct+"%"} style={{height:14,borderRadius:999,background:"#ffffff1f",overflow:"hidden",maxWidth:640}}>
      <div style={{height:"100%",width:pct+"%",borderRadius:999,background:pct>=90?"#ff5c7a":pct>=60?"#ffd166":"#51efff",transition:"width .4s"}}/>
     </div>
     <p className="pup-admin-note">{pct}% of today's {vpnUsage.keyConfigured?"free-key (1,000/day)":"keyless (100/day — add PROXYCHECK_API_KEY in Vercel for 1,000/day)"} quota used. When it runs out the gate fails open and backs off for an hour; nobody is blocked by quota.</p>
     <div className="pup-admin-table-wrap"><table className="pup-admin-table">
      <thead><tr><th>Day (UTC)</th><th>Checks</th><th>Blocked</th><th>Unknown</th><th>Cache saves</th></tr></thead>
      <tbody>{(vpnUsage.usage||[]).map(row=><tr key={row.day}><td>{row.day}</td><td>{row.checks}</td><td>{row.detected}</td><td>{row.unknown}</td><td>{row.cache_hits}</td></tr>)}</tbody>
     </table></div>
     {!(vpnUsage.usage||[]).length?<p className="pup-admin-empty">No checks counted yet — counting starts with the first page load from a new IP.</p>:null}
    </div>;})():<p role="status">Loading VPN API usage…</p>}
   </section>:null}
  {section==="deploy"?<section className="pup-admin-panel" aria-label="Current deployment"><h2>Deployment</h2>
   {vpnUsage?.deploy?(()=>{
     const deploy=vpnUsage.deploy;
     return <>
     <h3><i className="fas fa-rocket" aria-hidden="true"/> Current deployment</h3>
     <div style={{display:"flex",gap:12,flexWrap:"wrap",margin:"12px 0"}}>
      <Stat label="Deployment ID" value={deploy.deploymentId||"—"}/>
      <Stat label="Commit" value={deploy.gitCommitShort||"—"}/>
      <Stat label="Branch" value={deploy.gitBranch||"—"}/>
      <Stat label="Environment" value={deploy.environment||"—"}/>
      <Stat label="Region" value={deploy.region||"—"}/>
     </div>
     {deploy.gitCommitMessage?<p className="pup-admin-note">{deploy.gitCommitMessage}</p>:null}
     {deploy.site?.url?<p className="pup-admin-note">Site: <a href={deploy.site.url} target="_blank" rel="noreferrer">{deploy.site.url}</a> · Public endpoint: <a href="/deploy" target="_blank" rel="noreferrer">/deploy</a></p>:null}
     </>;
    })():vpnUsage?<p className="pup-admin-note">No deployment info available (local dev).</p>
    :<p role="status">Loading deployment…</p>}
   </section>:null}
  {section==="rarity"?<RarityAdmin/>:null}
  {section==="gifts"?<AdminPuppyGifts request={request} role={staff.role}/>:null}
  {section==="kofi"?<AdminKofiOrders request={request} role={staff.role}/>:null}
  {section==="bans"?<section className="pup-admin-panel">
   <h2>Suspension & ban history</h2><p className="pup-admin-note">Restrictions apply to Android and the website. Timed restrictions stop applying at their end time. Bans issued outside this panel must be managed by their original system.</p>
   <div className="pup-admin-table-wrap"><table className="pup-admin-table">
    <thead><tr><th>Ban ID</th><th>Target</th><th>Type & reason</th><th>Ends</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>{bans.map(b=><tr key={b.id}>
     <td><strong>{b.public_ban_id||b.id}</strong><small>{formatTime(b.issued_at)}</small></td>
     <td>{b.targets?.map(t=>t.name||t.targetType).join(", ")||"—"}</td>
     <td><strong>{b.reason_code==="WEB_ADMIN_SUSPENSION"?"Suspension":"Ban"}</strong><small>{b.public_reason||"Not provided"}</small></td>
     <td>{b.kind==="permanent"?"Permanent":formatTime(b.expires_at)}</td>
     <td><span className={b.status==="active"?"pup-admin-status danger":"pup-admin-status"}>{b.status}</span></td>
     <td><div className="pup-admin-row-actions">{b.status==="active"&&String(b.issued_by||"").startsWith("web_admin:")?
      <button type="button" disabled={busy} onClick={()=>revoke(b)}>Lift restriction</button>:<small>{b.status==="active"?"Managed externally":"—"}</small>}
      {noticeFromHistory(b,users)?<button type="button" onClick={()=>setEmailNotice(noticeFromHistory(b,users))}>Generate email notice</button>:null}</div></td>
    </tr>)}</tbody></table></div>
   {!bans.length?<p className="pup-admin-empty">No restrictions found.</p>:null}
   <h3 style={{marginTop:28}}>IP address bans</h3>
   <p className="pup-admin-note">IP bans are enforced by web PupEye on sign-in actions, gifts, avatars, chat and this panel. They do not block anonymous page views. Permanent bans stay until lifted.</p>
   <form onSubmit={banIp} className="pup-admin-ip-form" style={{display:"flex",gap:8,flexWrap:"wrap",margin:"12px 0"}}>
    <input type="text" required placeholder="IP address (e.g. 203.0.113.7)" value={ipForm.address}
     onChange={e=>setIpForm(f=>({...f,address:e.target.value}))} style={{flex:"1 1 180px"}}/>
    <input type="text" required placeholder="Reason (3-300 characters)" value={ipForm.reason}
     onChange={e=>setIpForm(f=>({...f,reason:e.target.value}))} style={{flex:"2 1 240px"}}/>
    <select value={ipForm.duration} onChange={e=>setIpForm(f=>({...f,duration:e.target.value}))} aria-label="Ban duration">
     <option value="">Permanent</option><option value="1">1 day</option>
     <option value="7">7 days</option><option value="30">30 days</option>
    </select>
    <button type="submit" disabled={busy}>Ban IP</button>
   </form>
   <div className="pup-admin-table-wrap"><table className="pup-admin-table">
    <thead><tr><th>IP address</th><th>Reason</th><th>Banned</th><th>Ends</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>{ipBans.map(b=><tr key={b.id}>
     <td><strong>{b.ip_address}</strong></td>
     <td>{b.reason||"Not provided"}<small>{b.actorName?"by "+b.actorName:""}</small></td>
     <td>{formatTime(b.created_at)}</td>
     <td>{b.expires_at?formatTime(b.expires_at):"Permanent"}</td>
     <td><span className={ipBanStatus(b)==="Active"?"pup-admin-status danger":"pup-admin-status"}>{ipBanStatus(b)}</span></td>
     <td>{ipBanStatus(b)==="Active"?<button type="button" disabled={busy} onClick={()=>unbanIp(b)}>Lift ban</button>:<small>—</small>}</td>
    </tr>)}</tbody></table></div>
   {!ipBans.length?<p className="pup-admin-empty">No IP bans yet.</p>:null}
  </section>:null}
  {section==="audit"?<section className="pup-admin-panel">
   <h2>Staff audit log</h2><p className="pup-admin-note">Readable records of account and moderation changes. Sign-ins, registrations, and errors appear in Activity & Devices.</p>
   <div className="pup-admin-table-wrap"><table className="pup-admin-table">
    <thead><tr><th>When</th><th>Action</th><th>Staff member</th><th>Account</th><th>Details</th></tr></thead>
    <tbody>{events.map(e=>{const view=presentAuditEvent(e);return <tr key={e.id}>
     <td>{formatTime(e.created_at)}</td><td><strong>{view.title}</strong></td>
     <td>{view.actor}</td><td>{view.target}</td><td><p className="pup-admin-detail">{view.description}</p></td>
    </tr>;})}</tbody></table></div>
   {!events.length?<p className="pup-admin-empty">No audit records found.</p>:null}
  </section>:null}
  </CrashBoundary>
  {showRestriction?<AdminRestrictionDialog key={showRestriction.user.id+showRestriction.type}
   user={showRestriction.user} type={showRestriction.type} busy={busy}
   onClose={()=>setShowRestriction(null)} onSubmit={restrictUser}/>:null}
 </div>;
}
