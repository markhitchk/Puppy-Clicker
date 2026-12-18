import React,{useState} from "react";
import {ALT_SIGNAL_LABELS} from "../lib/altReview.js";
import {formatTime} from "./adminPresentation.js";

const STATUS_LABELS={
 pending_approval:"Pending approval",
 approved:"Approved — notice prepared",
 closed_separate_users:"Closed — separate users (whitelisted)",
 closed_alt_removed:"Closed — alt removed",
 dismissed:"Dismissed",
};

export default function AdminAltReview({cases,scan,busy,onScan,onApprove,onClose}){
 const [notes,setNotes]=useState({});
 return <section className="pup-admin-panel" aria-label="PupEye alt account review">
  <div className="pup-admin-section-heading">
   <h2><i className="fas fa-user-group" aria-hidden="true"/> Alt account review</h2>
   <button type="button" disabled={busy} onClick={()=>void onScan()}>
    <i className="fas fa-magnifying-glass" aria-hidden="true"/> Scan now
   </button>
  </div>
  <p className="pup-admin-note">
   PupEye groups accounts that share registration, browser, device, email, or Discord signals.
   A shared school or household IP address is not proof of alt accounts. Nothing is sent,
   banned, or deleted automatically — approving a case queues an in-game notification to each
   account and prepares an email notice for you to review and send manually from harleytg.hq@gmail.com.
   {scan?.throttled?" Auto-scan ran recently; use Scan now to force a fresh scan.":""}
   {scan?.scanned?" Last scan: "+scan.detected+" linked group(s), "+scan.created+" new case(s).":""}
  </p>
  {!cases.length?<p className="pup-admin-empty">No alt-review cases. Linked accounts will appear here after a scan.</p>:null}
  {cases.map(item=>{
   const open=["pending_approval","approved"].includes(item.status);
   const recipient=item.accounts.find(a=>a.contactEmail);
   return <article key={item.id} className="pup-admin-panel" aria-label={"Alt review case "+item.id}>
    <div className="pup-admin-section-heading">
     <h3>{item.accounts.map(a=>"@"+a.username).join(" · ")}</h3>
     <span className={"pup-admin-status "+(item.status==="pending_approval"?"danger":"")}>
      {STATUS_LABELS[item.status]||item.status}
     </span>
    </div>
    <p className="pup-admin-note">
     Severity {item.severity} · score {item.score} · detected {formatTime(item.createdAt)}
     {item.lastNotifiedAt?" · notified "+formatTime(item.lastNotifiedAt):""}
     {item.closeNote?" · note: "+item.closeNote:""}
    </p>
    <ul>
     {(item.evidence?.signals||[]).map(signal=><li key={signal.type}>
      {ALT_SIGNAL_LABELS[signal.type]||signal.type}
      {signal.pairs>1?" ("+signal.pairs+" account pairs)":""}
     </li>)}
    </ul>
    <p className="pup-admin-note">
     {item.evidence?.accountCount||item.accounts.length} accounts ·{" "}
     {item.evidence?.registrationIpCount||1} registration IP address(es)
     {item.evidence?.sharedNetwork?" · shared-network pattern possible":""}
     {recipient?" · email notice goes to @"+recipient.username:" · no contact email on file (in-game notice only)"}
    </p>
    <ul>
     {item.accounts.map(a=><li key={a.id}>
      <strong>@{a.username}</strong>
      {a.displayName&&a.displayName!==a.username?" ("+a.displayName+")":""}
      {a.createdAt?" · registered "+formatTime(a.createdAt):""}
      {a.contactEmail?" · "+a.contactEmail:" · no contact email"}
     </li>)}
    </ul>
    {open?<>
     <label>Close note (optional)
      <input type="text" maxLength={500} value={notes[item.id]||""}
       onChange={event=>setNotes(old=>({...old,[item.id]:event.target.value}))}
       placeholder="e.g. Confirmed classmates on school network"/>
     </label>
     <div className="pup-admin-row-actions">
      <button type="button" disabled={busy} onClick={()=>void onApprove(item)}>
       <i className="fas fa-envelope" aria-hidden="true"/>{" "}
       {item.status==="approved"?"Show prepared notice again":"Approve & prepare notice"}
      </button>
      <button type="button" disabled={busy}
       onClick={()=>void onClose(item,"separate_users",notes[item.id]||"")}>
       <i className="fas fa-users" aria-hidden="true"/> Close as separate users
      </button>
      <button type="button" disabled={busy}
       onClick={()=>void onClose(item,"alt_removed",notes[item.id]||"")}>
       <i className="fas fa-user-xmark" aria-hidden="true"/> Mark alt removed
      </button>
      <button type="button" disabled={busy}
       onClick={()=>void onClose(item,"dismiss",notes[item.id]||"")}>
       <i className="fas fa-ban" aria-hidden="true"/> Dismiss
      </button>
     </div>
     <p className="pup-admin-note">
      “Mark alt removed” only records the outcome here; it does not delete any account.
     </p>
    </>:null}
   </article>;
  })}
 </section>;
}
