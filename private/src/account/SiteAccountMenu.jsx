import React,{useEffect,useId,useRef,useState} from "react";
import {client} from "../lib/supabase.js";
import ConfirmSignOut from "./ConfirmSignOut.jsx";
import {verifyPuppySession} from "../game/web/puppyOAuth.js";
import {avatarForAccount} from "../lib/pupWebApi.js";
import {copyText} from "../qol/qol.js";

export const PUP_ACCOUNT_CHANGED="puppy-clicker:pup-account-changed";

const displayName=account=>account?.displayName?.trim()||account?.username||"Pup Member";
const roleLabel=role=>({DEVELOPER:"Developer",ADMIN:"Administrator",SUPPORT:"Support",PUP_MEMBER:"Pup Member",GUEST:"Guest"})[role]||"Player";

function discordAvatar(account){
 const url=account?.discordProfile?.avatarUrl;
 if(!url||typeof url!=="string")return null;
 try{
  const parsed=new URL(url);
  return parsed.protocol==="https:"&&
   ["cdn.discordapp.com","media.discordapp.net","cdn.discordapp.net"].includes(parsed.hostname)
   ?parsed.href:null;
 }catch{return null;}
}

/** Only a verified Paw ID can be represented by the account button. */
export function ProfileAvatar({account,className=""}){
 const [failed,setFailed]=useState(false);
 const src=account?.avatarUrl||discordAvatar(account);
 useEffect(()=>setFailed(false),[src]);
 const initial=Array.from(displayName(account))[0]?.toLocaleUpperCase();
 return <span className={"pup-avatar "+className} role="img"
   aria-label={"Profile avatar for "+displayName(account)}>
  {src&&!failed?<img src={src} alt="" loading="lazy" referrerPolicy="no-referrer"
    onError={()=>setFailed(true)}/>:<span className="pup-avatar-initial" aria-hidden="true">{initial||<i className="fas fa-paw"/>}</span>}
 </span>;
}

export default function SiteAccountMenu({active=false,placement="down",compact=false}){
 const dropdownId=useId();
 const [account,setAccount]=useState(null);
 const [open,setOpen]=useState(false);
 const [signingOut,setSigningOut]=useState(false);
 const [signOutError,setSignOutError]=useState("");
 const [confirmSignOut,setConfirmSignOut]=useState(false);
 const [copiedCode,setCopiedCode]=useState(false);
 const copyTimer=useRef(null);
 useEffect(()=>()=>clearTimeout(copyTimer.current),[]);
 const mounted=useRef(true);
 const container=useRef(null);
 const trigger=useRef(null);
 useEffect(()=>{const restored=e=>{if(e.persisted){setOpen(false);setConfirmSignOut(false);}};window.addEventListener("pageshow",restored);return()=>window.removeEventListener("pageshow",restored);},[]);
 useEffect(()=>{
  mounted.current=true;
  if(!client)return;
  let request=0;
  const refresh=async()=>{
   const version=++request;
   try{
    // Local session presence is only a fast preflight; the Edge Function
    // remains the authoritative identity check before rendering a profile.
    const {data,error}=await client.auth.getSession();
    if(error||!data?.session){
     if(mounted.current&&request===version){setAccount(null);setOpen(false);}
     return;
    }
    const verified=await verifyPuppySession(client);
    if(!mounted.current||request!==version)return;
    // Render the verified identity immediately. Avatar lookup must never
    // block the account button or its dropdown.
    setAccount(verified);
    void avatarForAccount(verified).then(enriched=>{
     if(mounted.current&&request===version)setAccount(enriched);
    }).catch(()=>{});
   }catch{
    if(mounted.current&&request===version){setAccount(null);setOpen(false);}
   }
  };
  // Re-read the authoritative account after any same-tab profile change.
  const onUpdated=()=>{void refresh();};
  const {data}=client.auth.onAuthStateChange((event)=>{
   if(event==="SIGNED_OUT"){++request;setAccount(null);setOpen(false);return;}
   // The explicit initial refresh below already handles the initial session.
   if(event==="INITIAL_SESSION")return;
   // The Supabase auth lock must be released before verifying with Edge Functions.
   setTimeout(()=>{if(mounted.current)void refresh();},0);
  });
  window.addEventListener(PUP_ACCOUNT_CHANGED,onUpdated);
  void refresh();
  return ()=>{
   mounted.current=false;++request;
   data?.subscription?.unsubscribe();
   window.removeEventListener(PUP_ACCOUNT_CHANGED,onUpdated);
  };
 },[]);

 useEffect(()=>{
  if(!open)return;
  const onPointerDown=event=>{
   if(!container.current?.contains(event.target))setOpen(false);
  };
  const onKeyDown=event=>{
   if(event.key==="Escape"){
    setOpen(false);
    trigger.current?.focus();
   }
  };
  document.addEventListener("click",onPointerDown);
  document.addEventListener("keydown",onKeyDown);
  return ()=>{
   document.removeEventListener("click",onPointerDown);
   document.removeEventListener("keydown",onKeyDown);
  };
 },[open]);

 const signOut=async()=>{
  if(!client||signingOut)return;
  setSigningOut(true);setSignOutError("");
  try{
   const {error}=await client.auth.signOut({scope:"local"});
   if(error)throw error;
   window.location.assign("/");
  }catch{
   setSignOutError("Couldn't sign out. Please retry.");
   setSigningOut(false);
  }
 };
 if(!account)return <a href="/account" className="site-account-signed-out pup-link-button"
   aria-current={active?"page":undefined}>Account</a>;
 const name=displayName(account);
 const username=account.username?"@"+account.username:"Pup Member";
 const staff=["ADMIN","DEVELOPER"].includes(account.guildRole);
 const support=["SUPPORT","ADMIN","DEVELOPER"].includes(account.guildRole);
 const verified=account.status==="VERIFIED"||!account.status;
 const copyFriendCode=async()=>{
  if(!account.friendCode)return;
  const ok=await copyText(account.friendCode).catch(()=>false);
  if(!ok||!mounted.current)return;
  setCopiedCode(true);
  clearTimeout(copyTimer.current);
  copyTimer.current=setTimeout(()=>{if(mounted.current)setCopiedCode(false);},1800);
 };
 const groups=[
  {label:"Profile",links:[
   {href:"/account",icon:"fa-user",label:"View full profile",current:true},
   ...(account.username?[{href:"/u/"+encodeURIComponent(account.username),icon:"fa-id-card",label:"Public profile"}]:[]),
   {href:"/account/profile",icon:"fa-pen",label:"Customize profile"},
   {href:"/account#profile-settings",icon:"fa-user-pen",label:"Edit name & avatar"},
   {href:"/account#puppy-requests",icon:"fa-gift",label:"Request a puppy"}]},
  {label:"Security & privacy",links:[
   {href:"/account#account-security",icon:"fa-lock",label:"Login & security"},
   {href:"/account/privacy",icon:"fa-user-shield",label:"Privacy & Data"},
   {href:"/pupeye/status",icon:"fa-eye",label:"My PupEye status"}]},
  {label:"Manage",links:[
   {href:"/account#account-management",icon:"fa-gear",label:"Account settings"},
   ...(support?[{href:"/account/support",icon:"fa-headset",label:"Support Panel",staff:true}]:[]),
   ...(staff?[{href:"/account/admin",icon:"fa-shield-halved",label:"Administration",staff:true}]:[])]}];
 return <div ref={container} className={"site-account "+(compact?"site-account-compact ":"")+(placement==="up"?"site-account-up":"site-account-down")}
   data-testid="site-account">
  <button ref={trigger} type="button" className="site-account-trigger"
   aria-label={"Account menu for "+name}
   aria-haspopup="true" aria-expanded={open} aria-controls={dropdownId}
   onClick={()=>{setSignOutError("");setOpen(value=>!value);}}>
   <ProfileAvatar account={account} className="site-account-trigger-avatar"/>
   <span className="site-account-trigger-identity"><strong>{name}</strong><small>{username}</small></span>
   <span className="site-account-chevron" aria-hidden="true"><i className={"fas "+(open?"fa-chevron-up":"fa-chevron-down")}/></span>
  </button>
  {open?<div className="site-account-dropdown" id={dropdownId} data-testid="site-account-dropdown">
   <div className="site-account-preview site-account-hero">
    <ProfileAvatar account={account} className="site-account-preview-avatar"/>
    <div className="site-account-preview-info">
     <strong>{name}</strong><span>{username}</span>
     <span className="site-account-chips">
      <span className={"site-account-chip "+(verified?"site-account-chip-verified":"site-account-chip-status")}>
       {verified?<i className="fas fa-check" aria-hidden="true"/>:null}{verified?"Verified":account.status}
      </span>
      <span className={"site-account-chip "+(support?"site-account-chip-staff":"site-account-chip-role")}>{roleLabel(account.guildRole)}</span>
     </span>
    </div>
   </div>
   {account.friendCode?<div className="site-account-friend-code">
    <span>Friend Code</span><strong>{account.friendCode}</strong>
    <button type="button" className="site-account-copy-code" aria-label="Copy friend code"
     onClick={()=>void copyFriendCode()}>
     <i className={"fas "+(copiedCode?"fa-check":"fa-copy")} aria-hidden="true"/>
     {copiedCode?<span role="status">Copied</span>:null}
    </button>
   </div>:null}
   <nav className="site-account-dropdown-links" aria-label="Account actions">
    {groups.map(group=><div className="site-account-group" key={group.label} role="group" aria-label={group.label}>
     <p className="site-account-group-label" aria-hidden="true">{group.label}</p>
     <div className="site-account-group-rows">
      {group.links.map(link=><a key={link.href}
        className={"pup-link-button site-account-row"+(link.staff?" site-account-row-staff":"")}
        href={link.href} aria-current={link.current&&active?"page":undefined}>
       <span className="site-account-row-icon" aria-hidden="true"><i className={"fas "+link.icon}/></span>
       <span className="site-account-row-label">{link.label}</span>
       <i className="fas fa-chevron-right site-account-row-chevron" aria-hidden="true"/>
      </a>)}
     </div>
    </div>)}
   </nav>
   <div className="site-account-dropdown-footer">
    <button type="button" onClick={()=>{setSignOutError("");setConfirmSignOut(true);}} disabled={signingOut}>
     <span aria-hidden="true"><i className="fas fa-right-from-bracket"/></span>{signingOut?"Signing out…":"Sign out"}
    </button>
    {signOutError?<p role="alert">{signOutError}</p>:null}
   </div>
  </div>:null}
  <ConfirmSignOut open={confirmSignOut} busy={signingOut} error={signOutError}
   onCancel={()=>{setConfirmSignOut(false);setSignOutError("");}}
   onConfirm={()=>void signOut()}/>
 </div>;
}
