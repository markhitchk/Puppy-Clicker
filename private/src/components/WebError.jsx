import React,{useState} from "react";

// Unified web error screen: same glass panel, calm background, logo
// treatment and full red offset pulse as the WebLoading error state
// (card 0.9s, page edge 1.5s phase-shifted .45s) on EVERY variant —
// 403, 404, crash, offline, banned, auth and HTTP alike (Mark, 2026-12-19).
// It deliberately reuses the .web-loading* classes so loader and error
// screens share one CSS system and cannot drift apart.
// Web DOM only: the native startup screen is untouched.

export const WEB_ERROR_VARIANTS=Object.freeze([
 "403","404","crash","offline","banned","auth","http","503"
]);

// Retry never helps on these; the component refuses to render Try Again.
const NO_RETRY=new Set(["403","banned"]);

export default function WebError({
 variant="http",code,eyebrow="PUPPY CLICKER · ERROR",title,message,recovery,
 supportRef,onRetry,retryLabel="Try Again",footnote,image,modal=false,
 verbose=false,log=[],children,actions
}){
 const [copied,setCopied]=useState(false);
 // Only catalog-shaped codes are ever displayed — never raw exceptions.
 const safeCode=code&&/^[A-Za-z0-9_-]{1,64}$/.test(String(code))?String(code):undefined;
 const giant=safeCode==="403"||safeCode==="404";
 const showRetry=!!onRetry&&!NO_RETRY.has(String(variant))&&String(code)!=="403";
 const panel=<section className="web-loading-panel web-error-panel" role={modal?"alertdialog":"alert"}
   aria-modal={modal||undefined} aria-labelledby="web-error-title">
  <div className="web-loading-particles" aria-hidden="true">
   <i className="fas fa-paw"/><i className="fas fa-paw"/><i className="fas fa-paw"/>
   <i className="fas fa-star"/><i className="fas fa-paw"/><i className="fas fa-star"/>
  </div>
  <div className="web-loading-mascot" aria-hidden="true">
   <img src="/assets/logos/puppy_clicker.png" alt="" width="108" height="108"/>
   <i className="fas fa-star web-loading-spark"/>
  </div>
  <p className="web-loading-eyebrow web-error-eyebrow"><i className="fas fa-paw" aria-hidden="true"/> {eyebrow}</p>
  {giant?<p className="web-error-code" aria-label={"Error "+safeCode}>{safeCode}</p>:null}
  {image}
  <h1 id="web-error-title" className="web-loading-title">{title}</h1>
  {message?<p className="web-error-subtitle">{message}</p>:null}
  {recovery?<p className="web-error-help">{recovery}</p>:null}
  {children}
  {!giant&&safeCode?<div className="web-loading-error-box">
   <p className="web-loading-error-code">{safeCode}</p>
   {supportRef?<p className="web-loading-error-ref">Support ref: {supportRef} — quote this if you contact support.</p>:null}
  </div>:supportRef?<p className="web-loading-error-ref">Support ref: {supportRef} — quote this if you contact support.</p>:null}
  {verbose&&log.length?<div className="web-loading-log-wrap">
   <p className="web-loading-log-head"><span>Diagnostics</span><span>{variant}</span></p>
   <ul className="web-loading-log">
    {log.map((entry,index)=><li key={index} className={"web-loading-log-"+(entry.level||"info")}>
     <span className="web-loading-log-at">{entry.at||""}</span><span>{entry.text}</span></li>)}
   </ul>
   <button type="button" className="web-loading-copy" onClick={async()=>{
     const text=["Puppy Clicker error diagnostics","Variant: "+variant,
       safeCode?"Code: "+safeCode:null,supportRef?"Support ref: "+supportRef:null,
       ...log.map(entry=>(entry.at?entry.at+" ":"")+entry.text)].filter(Boolean).join("\n");
     try{await navigator.clipboard.writeText(text);setCopied(true);}catch{}
   }}>{copied?"Copied":"Copy diagnostics"}</button>
  </div>:null}
  <div className="web-error-actions">
   {showRetry?<button type="button" className="web-loading-retry" onClick={onRetry}>
    <i className="fas fa-rotate-right" aria-hidden="true"/> {retryLabel}</button>:null}
   {actions}
  </div>
  {footnote?<p className="web-error-footnote">{footnote}</p>:null}
 </section>;
 if(modal)return <div className="web-error-modal web-loading-error" role="presentation">{panel}</div>;
 return <div className={"web-loading web-loading-error web-error-page web-error-"+variant}>
  <div className="web-loading-glow" aria-hidden="true"/>
  {panel}
 </div>;
}
