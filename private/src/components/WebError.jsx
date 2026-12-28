import React,{useEffect} from "react";

// Unified web error screen: same glass panel, calm background, logo
// treatment and full red offset pulse as the WebLoading error state
// (card 0.9s, page edge 1.5s phase-shifted .45s) on EVERY variant —
// 403, 404, crash, offline, banned, auth and HTTP alike (Mark, 2026-12-19).
// It deliberately reuses the .web-loading* classes so loader and error
// screens share one CSS system and cannot drift apart.
// Web DOM only: the native startup screen is untouched.

export const WEB_ERROR_VARIANTS=Object.freeze([
 "403","404","crash","offline","banned","auth","http","503","vpn"
]);

// Mark, 2026-12-19: exactly ONE button on every error screen — site Home.
// No Try Again / Pup Account / recovery / copy buttons anywhere.
// One exception (Mark, 2026-12-28): the sitewide VPN screen is its own
// error (giant "VPN", never 403) and its one button is Check again,
// because Home is blocked too and Back to Home would loop.

export default function WebError({
 variant="http",code,eyebrow="PUPPY CLICKER · ERROR",title,message,recovery,
 supportRef,footnote,image,modal=false,verbose=false,log=[],children
}){
 // Error screens fit the viewport: lock page scroll while mounted.
 useEffect(()=>{
  if(typeof document==="undefined")return undefined;
  const html=document.documentElement,body=document.body;
  const prevHtml=html.style.overflow,prevBody=body.style.overflow;
  html.style.overflow="hidden";body.style.overflow="hidden";
  return()=>{html.style.overflow=prevHtml;body.style.overflow=prevBody;};
 },[]);
 // Only catalog-shaped codes are ever displayed — never raw exceptions.
 const safeCode=code&&/^[A-Za-z0-9_-]{1,64}$/.test(String(code))?String(code):undefined;
 const giant=safeCode==="403"||safeCode==="404"||variant==="vpn";
 const giantLabel=variant==="vpn"?"VPN":safeCode;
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
  {giant?<p className="web-error-code" aria-label={"Error "+giantLabel}>{giantLabel}</p>:null}
  {image}
  <h1 id="web-error-title" className="web-loading-title">{title}</h1>
  {message?<p className="web-error-subtitle">{message}</p>:null}
  {recovery?<p className="web-error-help">{recovery}</p>:null}
  {children}
  {(!giant||variant==="vpn")&&safeCode?<div className="web-loading-error-box">
   <p className="web-loading-error-code">{safeCode}</p>
   {supportRef?<p className="web-loading-error-ref">Support ref: {supportRef} — quote this if you contact support.</p>:null}
  </div>:supportRef?<p className="web-loading-error-ref">Support ref: {supportRef} — quote this if you contact support.</p>:null}
  {verbose&&log.length?<div className="web-loading-log-wrap">
   <p className="web-loading-log-head"><span>Diagnostics</span><span>{variant}</span></p>
   <ul className="web-loading-log">
    {log.map((entry,index)=><li key={index} className={"web-loading-log-"+(entry.level||"info")}>
     <span className="web-loading-log-at">{entry.at||""}</span><span>{entry.text}</span></li>)}
   </ul>
  </div>:null}
  <div className="web-error-actions">
   {variant==="vpn"
    ?<button type="button" className="cta cta-primary web-error-home" onClick={()=>window.location.reload()}><i className="fas fa-rotate-right" aria-hidden="true"/> Check again</button>
    :<a href="/" className="cta cta-primary web-error-home"><i className="fas fa-house" aria-hidden="true"/> Back to Home</a>}
  </div>
  {footnote?<p className="web-error-footnote">{footnote}</p>:null}
 </section>;
 if(modal)return <div className="web-error-modal web-loading-error" role="presentation">{panel}</div>;
 return <div className={"web-loading web-loading-error web-error-page web-error-"+variant}>
  <div className="web-loading-glow" aria-hidden="true"/>
  {panel}
 </div>;
}
