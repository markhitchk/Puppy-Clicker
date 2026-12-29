import React from "react";
import "./SystemInvitePage.css";

// Official @system invite landing page — where the System QR code lands.
// The invite itself is applied by the register form; this page only
// explains the invite and hands off to it.
export default function SystemInvitePage(){
 return <div className="landing system-invite-page">
  <section className="system-invite" aria-label="Official Puppy Clicker invite">
   <img className="system-invite-logo" src="/assets/logos/puppy_clicker.png" alt="Puppy Clicker logo" width="146" height="146"/>
   <p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> YOU'RE INVITED</p>
   <h1>Join Puppy Clicker</h1>
   <p className="system-invite-lede">Tap for Treats, collect puppies and care for them — free in your browser, same Pup Account everywhere.</p>
   <div className="portal-card system-invite-card">
    <img className="system-invite-avatar" src="/assets/logos/puppy_clicker.png" alt="System profile picture" width="54" height="54"/>
    <div>
     <p className="system-invite-who">System <span className="system-invite-official"><i className="fas fa-check" aria-hidden="true"/> Official</span></p>
     <p className="system-invite-meta">Invited by <strong>@system</strong> · invite applied automatically when you register</p>
    </div>
   </div>
   <a className="cta cta-primary system-invite-cta" href="/account?mode=register&invite=system">Create my Pup Account</a>
   <div className="system-invite-secondary">
    <a className="cta cta-secondary" href="/demo">Try the demo</a>
    <a className="cta cta-secondary" href="/account">I already have an account</a>
   </div>
   <div className="system-invite-trust">
    <div className="portal-card"><strong>Free</strong><span>in your browser</span></div>
    <div className="portal-card"><strong>1 save</strong><span>web + Android</span></div>
    <div className="portal-card"><strong>No</strong><span>download needed</span></div>
   </div>
   <p className="system-invite-small">This official invite earns @system no referral rewards, and @system cannot see your account. No friend request is sent automatically.</p>
  </section>
 </div>;
}
