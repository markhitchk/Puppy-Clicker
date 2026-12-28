import React from "react";

export const POLICY_CARDS=[
 {icon:"fa-lock",title:"Privacy Policy",href:"/legal/privacy",action:"Read the Privacy Policy",
  body:"What information Puppy Clicker handles, why it is used, and the choices and rights you have.",
  date:"Effective December 28, 2026 · Version 3"},
 {icon:"fa-scroll",title:"Terms of Use",href:"/legal/terms",action:"Read the Terms of Use",
  body:"The rules for using the website and a linked Pup Account, including fair play and community chat.",
  date:"Effective December 6, 2026 · Version 2"},
 {icon:"fa-folder-open",title:"Privacy Center",href:"/account/privacy",action:"Open the Privacy Center",
  body:"Ask for access, a portable copy, correction or erasure of your data, and check on your requests."},
 {icon:"fa-globe",title:"Website Activity Notice",href:"/privacy",action:"Read the activity notice",
  body:"What website connection and account activity is recorded, who can see it, and how long it is kept.",
  date:"Last updated October 31, 2026"},
 {icon:"fa-eye",title:"PupEye",href:"/pupeye",action:"About PupEye",
  body:"How fair-play and account protection works, how to check your own status, and how to appeal."},
 {icon:"fa-comments",title:"Help & Support",href:"/help",action:"Get help",
  body:"Sign-in, recovery, bans and appeals — including the Parental Controls summary for parents."},
];
export default function PoliciesHub(){
 return <div className="account-content">
  <div className="account-heading"><p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · POLICIES</p>
   <h1>Policies</h1>
   <p>Every Puppy Clicker policy and privacy page in one place, in plain language. Pick the one that matches what you are looking for.</p>
  </div>
  <div className="policies-hub-grid">
   {POLICY_CARDS.map(card=><section className="portal-card policies-hub-card" key={card.href}>
    <p className="eyebrow" aria-hidden="true"><i className={"fas "+card.icon}/></p>
    <h2>{card.title}</h2><p>{card.body}</p>
    {card.date?<p className="policies-hub-date">{card.date}</p>:null}
    <a className="cta cta-secondary" href={card.href}>{card.action}</a>
   </section>)}
  </div>
 </div>;
}
