import React from "react";

// One shared empty-state treatment for website lists: plain explanation plus
// an optional next action, so empty screens are never dead ends.
export default function WebEmptyState({icon="fa-paw",title,detail,message,actionHref,actionLabel,onAction}){
 return <div className="web-empty-state" role="status" style={{textAlign:"center",padding:"18px 12px"}}>
  <p aria-hidden="true" style={{fontSize:26,margin:"0 0 6px",opacity:.85}}>
   <i className={"fas "+icon}/>
  </p>
  {title?<p style={{fontWeight:800,margin:"0 0 4px"}}>{title}</p>:null}
  {(detail||message)?<p style={{margin:"0 0 10px",opacity:.85}}>{detail||message}</p>:null}
  {actionHref&&actionLabel?<p style={{margin:0}}><a className="cta cta-secondary" href={actionHref}>{actionLabel}</a></p>:null}
 {onAction&&actionLabel?<p style={{margin:0}}><button type="button" className="cta cta-secondary" onClick={onAction}>{actionLabel}</button></p>:null}
 </div>;
}
