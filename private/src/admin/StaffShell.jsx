import React from "react";
import UserAvatar from "../account/UserAvatar.jsx";

// Shared Admin/Support panel-page shell (v2): identity hero panel, stats,
// grouped navigation panel. Presentation only — each portal keeps its own
// data, sections and permission gating; Support simply passes fewer groups.

export function StaffStat({label,value,onClick,loading=false,tone=""}) {
 const shown=loading?"…":value;
 const content=<><span>{label}</span><strong aria-hidden={loading||undefined}>{shown}</strong>{loading?<span className="pup-admin-sr-only">Loading</span>:null}</>;
 const cls="pup-admin-stat"+(tone?" pup-admin-stat-"+tone:"")+(loading?" pup-admin-stat-loading":"");
 return onClick?<button type="button" className={cls+" pup-admin-stat-action"} onClick={onClick} aria-busy={loading||undefined} aria-label={loading?`${label}: loading`:`${label}: ${value}. View error records`}>{content}<small>View errors <i className="fas fa-arrow-right" aria-hidden="true"/></small></button>
  :<div className={cls} aria-busy={loading||undefined}>{content}</div>;
}

export function StaffHero({kicker,title,subtitle,username,avatarSrc,roleLabel,roleTone="support"}) {
 return <header className="pup-admin-head">
  <p className="pup-admin-kicker"><i className="fas fa-paw" aria-hidden="true"/> {kicker}</p>
  <h1>{title}</h1>
  <p className="pup-admin-subtitle">{subtitle}</p>
  <div className="pup-admin-identity">
   <UserAvatar src={avatarSrc} name={username||"staff"} className="pup-admin-identity-avatar"/>
   <div className="pup-admin-identity-name">
    <strong>{username}</strong>
    <small>{roleTone==="admin"?"Signed in · full access":"Same panel page, Support view"}</small>
   </div>
   <span className={"pup-admin-role-chip pup-admin-role-"+roleTone}>{roleLabel}</span>
   <a className="pup-link-button pup-admin-account-link" href="/account"><i className="fas fa-arrow-left" aria-hidden="true"/> Account</a>
  </div>
 </header>;
}

// groups: [{label, items:[{key,label,badge,badgeTone,selected,onClick,href}]}]
// Items with href render as links (separate pages); onClick items are
// in-page sections. Refresh stays a full-width row under the groups.
export function StaffNavPanel({ariaLabel,countLabel,groups,refresh}) {
 const total=groups.reduce((n,g)=>n+g.items.length,0);
 return <nav className="pup-admin-navpanel" aria-label={ariaLabel}>
  <div className="pup-admin-navpanel-head"><h2>Sections</h2><small>{countLabel||total+" · grouped"}</small></div>
  {groups.map(group=><div className="pup-admin-navgroup" key={group.label}>
   <h3>{group.label}</h3>
   <div className="pup-admin-tabs">
    {group.items.map(item=>{
     const inner=<>{item.label}{item.badge!==undefined&&item.badge!==null?<span className={"pup-admin-navbadge"+(item.badgeTone?" "+item.badgeTone:"")}>{item.badge}</span>:null}</>;
     return item.href
      ?<a key={item.key} className="pup-admin-link pup-link-button" href={item.href}>{inner}</a>
      :<button key={item.key} type="button" className={item.selected?"is-selected":""}
        aria-current={item.selected?"page":undefined} onClick={item.onClick}>{inner}</button>;
    })}
   </div>
  </div>)}
  {refresh}
 </nav>;
}
