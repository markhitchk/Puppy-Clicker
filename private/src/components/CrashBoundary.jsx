import React from "react";
import WebError from "./WebError.jsx";
import {client} from "../lib/supabase.js";
import {reportWebActivity} from "../lib/webActivity.js";
import {isStaleChunkError,claimStaleChunkReload} from "../lib/staleChunk.js";

// Crash safety net for the website (Mark, 2026-12-28: "something better
// than a blank screen for a crash"). The game route has its own
// PuppyErrorBoundary; everything else — home, account, admin — used to
// unmount to a blank dark page on any render error.
//
// A: variant="page" wraps the whole site in main.jsx and shows the
//    unified WebError crash screen (one Back to Home button).
// B: variant="section" wraps a route / admin panel / account card so
//    only that section fails, with Try again, and the rest keeps working.
// C: the first failure silently remounts once; stale-chunk failures
//    after a deploy reload once. The screen shows only if it fails again.
// D: diagnostics (page, error message, time, device) with Copy —
//    expanded on staff pages, tap-to-expand elsewhere — and the message
//    is stored with the BROWSER_RUNTIME_ERROR activity row so the admin
//    log says what actually broke.

export function crashSupportRef(now=new Date()){
 const pad=n=>String(n).padStart(2,"0");
 const suffix=Math.random().toString(36).slice(2,6).toUpperCase();
 return "CRASH-"+now.getFullYear()+pad(now.getMonth()+1)+pad(now.getDate())
  +"-"+pad(now.getHours())+pad(now.getMinutes())+"-"+suffix;
}

export function sanitizeCrashMessage(error){
 const raw=String(error?.message||error||"Unknown error");
 return raw.replace(/https?:\/\/\S+/g,"[link]")
  .replace(/\b(token|password|secret|authorization|bearer)\b[=:\s]+\S+/gi,"$1=[hidden]")
  .replace(/\s+/g," ").trim().slice(0,300)||"Unknown error";
}

function deviceLabel(){
 const ua=globalThis.navigator?.userAgent||"";
 if(/Android/i.test(ua))return "Android";
 if(/iPhone|iPad/i.test(ua))return "iPhone/iPad";
 if(/Windows/i.test(ua))return "Windows";
 if(/Macintosh/i.test(ua))return "Mac";
 return "Browser";
}

function Diagnostics({details,expanded}){
 const [copied,setCopied]=React.useState(false);
 const text=[
  "Puppy Clicker crash diagnostics",
  "Support ref: "+details.ref,
  "Page: "+details.path,
  "Error: "+details.message,
  "When: "+details.when+" · "+details.device,
 ].join("\n");
 const copy=async()=>{
  try{await navigator.clipboard.writeText(text);}
  catch{
   const area=document.createElement("textarea");
   area.value=text;document.body.appendChild(area);area.select();
   try{document.execCommand("copy");}catch{}
   area.remove();
  }
  setCopied(true);
 };
 const body=<div className="pup-crash-diag">
  <p><strong>Diagnostics{expanded?" (staff)":""}</strong></p>
  <p>Page: <code>{details.path}</code></p>
  <p>Error: <code>{details.message}</code></p>
  <p>When: {details.when} · {details.device}</p>
  <button type="button" className="pup-crash-copy" onClick={copy}>
   <i className="fas fa-copy" aria-hidden="true"/> {copied?"Copied":"Copy diagnostics"}
  </button>
 </div>;
 if(expanded)return body;
 return <details className="pup-crash-details">
  <summary>Details for support</summary>{body}
 </details>;
}

export default class CrashBoundary extends React.Component{
 constructor(props){
  super(props);
  this.state={failed:false,details:null,autoRecovered:false,manualRetries:0};
 }
 static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(error){
  const message=sanitizeCrashMessage(error);
  console.error("BROWSER_RUNTIME_ERROR",error?.stack||String(error));
  // C: stale chunk after a deploy — one fresh reload picks up the new
  // index instead of leaving the player on a crash screen.
  if(typeof window!=="undefined"&&isStaleChunkError(message)){
   if(claimStaleChunkReload()){
    window.location.reload();
    return;
   }
  }
  // C: one silent remount — transient failures (data not loaded yet,
  // a wedged child) recover invisibly. A deterministic crash throws
  // again on remount and only then shows the screen + reports.
  if(!this.state.autoRecovered){
   this.setState({failed:false,autoRecovered:true});
   return;
  }
  const path=globalThis.location?.pathname||"/";
  const details={
   ref:crashSupportRef(),
   path,
   message,
   when:new Date().toLocaleString(),
   device:deviceLabel(),
   staffPage:/^\/account\/(admin|support)(\/|$)/.test(path),
  };
  this.setState({details});
  void this.report(message);
 }
 async report(message){
  let token="";
  try{
   const {data}=await client?.auth.getSession()||{};
   token=data?.session?.access_token||"";
  }catch{}
  void reportWebActivity("client_error",{
   token,errorCode:"BROWSER_RUNTIME_ERROR",errorMessage:message,
  });
 }
 componentDidUpdate(prevProps){
  // Navigating to another tab/route clears a section failure so the
  // new section renders instead of inheriting the old crash screen.
  if(this.state.failed&&prevProps.resetKey!==this.props.resetKey)
   this.setState({failed:false,details:null,autoRecovered:false,manualRetries:0});
 }
 retry=()=>{
  if(this.state.manualRetries>=1&&typeof window!=="undefined"){
   window.location.reload();
   return;
  }
  this.setState(s=>({failed:false,details:null,manualRetries:s.manualRetries+1}));
 };
 render(){
  const {variant="page",label,children}=this.props;
  if(!this.state.failed)
   return <React.Fragment key={this.state.manualRetries}>{children}</React.Fragment>;
  const details=this.state.details||{
   ref:crashSupportRef(),path:globalThis.location?.pathname||"/",
   message:"Unknown error",when:new Date().toLocaleString(),
   device:deviceLabel(),staffPage:false,
  };
  if(variant==="section"){
   return <div className="pup-section-error" role="alert">
    <i className="fas fa-triangle-exclamation" aria-hidden="true"/>
    <h3>This panel hit a snag</h3>
    <p>The {label||"section"} couldn't load. The rest of this page still
     works — switch sections or try this one again.</p>
    <Diagnostics details={details} expanded={details.staffPage}/>
    <p className="pup-section-error-code">BROWSER_RUNTIME_ERROR · {details.ref}</p>
    <button type="button" onClick={this.retry}>
     <i className="fas fa-rotate-right" aria-hidden="true"/> Try again
    </button>
   </div>;
  }
  return <WebError variant="crash"
   image={<img src="/assets/errors/crash-puppy.svg" alt="A dizzy puppy tangled in a leash" width="128" height="128" style={{display:"block",width:"min(128px, 100%)",height:"auto",margin:"0 auto 8px"}}/>}
   title="Something went wrong"
   message="This page hit a snag and couldn't finish loading. Your puppies and progress are safe."
   recovery="Head back home and try again — if it keeps happening, quote the code below to support."
   code="BROWSER_RUNTIME_ERROR" supportRef={details.ref}>
   <Diagnostics details={details} expanded={details.staffPage}/>
  </WebError>;
 }
}
