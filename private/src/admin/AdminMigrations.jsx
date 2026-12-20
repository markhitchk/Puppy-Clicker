import React,{useState} from "react";
import {
 MIGRATION_STATE_LABELS,MIGRATION_PROOF_LABELS,MIGRATION_PROOF_METHODS,
 hasSufficientProof,migrationPreviewRows,migrationBlockingConflicts,
 migrationConfirmationMatches,isTerminalMigrationState,
} from "../lib/accountMigration.js";
import {formatTime} from "./adminPresentation.js";

const fmt=value=>value===null||value===undefined?"—":Number(value).toLocaleString("en-US");

function PreviewTable({preview}){
 if(!preview)return <p className="pup-admin-note">
  No preview yet. Run Preview to compare both accounts before approving.</p>;
 const blocking=migrationBlockingConflicts(preview);
 const warnings=(preview.conflicts||[]).filter(c=>!c.blocking);
 const discarded=Object.entries(preview.discarded||{});
 return <>
  <div className="pup-admin-table-wrap"><table className="pup-admin-table">
   <thead><tr><th>Progress</th><th>Old account</th><th>New account</th><th>After migration</th></tr></thead>
   <tbody>{migrationPreviewRows(preview).map(row=><tr key={row.key}>
    <td>{row.label}</td><td>{fmt(row.source)}</td><td>{fmt(row.target)}</td>
    <td><strong>{fmt(row.result)}</strong></td></tr>)}</tbody>
  </table></div>
  {blocking.length?<div className="pup-admin-error" role="alert">
   <strong>Blocked — resolve before executing:</strong>
   <ul>{blocking.map((c,i)=><li key={i}>{c.code}{c.detail?": "+c.detail:""}</li>)}</ul>
  </div>:<p className="pup-admin-note">
   <i className="fas fa-circle-check" aria-hidden="true"/> No blocking conflicts in this preview.</p>}
  {warnings.length?<ul>{warnings.map((c,i)=>
   <li key={i}>{c.code}{c.detail?": "+c.detail:""}</li>)}</ul>:null}
  {discarded.length?<p className="pup-admin-note">
   Caps discard: {discarded.map(([k,v])=>k+" −"+fmt(v)).join(", ")}.</p>:null}
  {preview.related?<p className="pup-admin-note">
   Related rows — notifications {fmt(preview.related.notifications)},
   friends {fmt(preview.related.connections)}, offers {fmt(preview.related.offers)},
   reward inbox {fmt(preview.related.rewardInbox)},
   code redemptions {fmt(preview.related.codeRedemptions)}.</p>:null}
 </>;
}

export default function AdminMigrations({migrations,busy,onRequest}){
 const [form,setForm]=useState({source:"",target:"",mode:"combine",
  proofMethod:"none",proofNote:"",draft:false});
 const [selectedId,setSelectedId]=useState(null);
 const [confirmation,setConfirmation]=useState("");
 const [note,setNote]=useState("");
 const selected=migrations.find(m=>m.id===selectedId)||migrations[0]||null;
 const set=(key,value)=>setForm(old=>({...old,[key]:value}));
 const act=(body,success)=>void onRequest(body,success);

 return <section className="pup-admin-panel" aria-label="Account migrations">
  <div className="pup-admin-section-heading">
   <h2><i className="fas fa-arrow-right-arrow-left" aria-hidden="true"/> Account migrations</h2>
  </div>
  <p className="pup-admin-note">
   Staff-approved transfer of an old Pup Account into a surviving account.
   Combine adds both accounts’ progress together; Replace keeps only the old
   account’s progress. Either way the old account is deleted at execute.
   A support email alone is <strong>not proof of ownership</strong> and can
   never approve a migration. Nothing runs automatically.
  </p>

  <form className="pup-admin-migration-form" onSubmit={event=>{
    event.preventDefault();
    act({action:"migration-create",...form},"Migration created.");
   }}>
   <label>Old account (username or friend code)
    <input required maxLength={48} value={form.source} disabled={busy}
     onChange={e=>set("source",e.target.value)} placeholder="old_username or PUP-XXXX-XXXX"/>
   </label>
   <label>New account (username to keep)
    <input required maxLength={32} value={form.target} disabled={busy}
     onChange={e=>set("target",e.target.value)} placeholder="new_username"/>
   </label>
   <label>Mode
    <select value={form.mode} disabled={busy} onChange={e=>set("mode",e.target.value)}>
     <option value="combine">Combine both accounts’ progress</option>
     <option value="replace">Replace new progress with old</option>
    </select>
   </label>
   <label>Ownership proof
    <select value={form.proofMethod} disabled={busy}
     onChange={e=>set("proofMethod",e.target.value)}>
     {MIGRATION_PROOF_METHODS.map(method=>
      <option key={method} value={method}>{MIGRATION_PROOF_LABELS[method]}</option>)}
    </select>
   </label>
   <label>Proof note{hasSufficientProof(form.proofMethod)?" (required)":""}
    <input maxLength={500} value={form.proofNote} disabled={busy}
     onChange={e=>set("proofNote",e.target.value)}
     placeholder="How ownership was verified — never a password or PIN"/>
   </label>
   <label className="pup-admin-migration-check">
    <input type="checkbox" checked={form.draft} disabled={busy}
     onChange={e=>set("draft",e.target.checked)}/> Save as draft
   </label>
   <button type="submit" disabled={busy}>
    <i className="fas fa-plus" aria-hidden="true"/> Create migration
   </button>
  </form>

  {!migrations.length?<p className="pup-admin-empty">No account migrations yet.</p>:null}
  {migrations.length?<div className="pup-admin-table-wrap"><table className="pup-admin-table">
   <thead><tr><th>Reference</th><th>Old → New</th><th>Mode</th><th>State</th><th>Created</th></tr></thead>
   <tbody>{migrations.map(m=><tr key={m.id}>
    <td><button type="button" disabled={busy} onClick={()=>setSelectedId(m.id)}>
     {m.reference}</button></td>
    <td>@{m.sourceUsername} → @{m.targetUsername}</td>
    <td>{m.mode}</td>
    <td><span className={"pup-admin-status "+
      (m.state==="completed"?"":m.state==="failed"||m.state==="rejected"?"danger":"")}>
     {MIGRATION_STATE_LABELS[m.state]||m.state}</span></td>
    <td>{formatTime(m.createdAt)}</td>
   </tr>)}</tbody>
  </table></div>:null}

  {selected?<article className="pup-admin-panel" aria-label={"Migration "+selected.reference}>
   <div className="pup-admin-section-heading">
    <h3>{selected.reference}: @{selected.sourceUsername} → @{selected.targetUsername}</h3>
    <span className="pup-admin-status">
     {MIGRATION_STATE_LABELS[selected.state]||selected.state}</span>
   </div>
   <p className="pup-admin-note">
    Mode {selected.mode} · proof: {MIGRATION_PROOF_LABELS[selected.proofMethod]||selected.proofMethod}
    {selected.proofNote?" · "+selected.proofNote:""}
    {" "}· expires {formatTime(selected.expiresAt)}
    {selected.errorCode?" · last error "+selected.errorCode:""}
   </p>
   {!hasSufficientProof(selected.proofMethod)&&!isTerminalMigrationState(selected.state)
    ?<p className="pup-admin-error" role="alert">
     Ownership proof is not sufficient yet. This migration cannot be approved
     or executed until staff record real proof.</p>:null}

   <PreviewTable preview={selected.preview}/>

   {selected.result?<p className="pup-admin-note">
    <i className="fas fa-circle-check" aria-hidden="true"/> Completed
    {selected.completedAt?" "+formatTime(selected.completedAt):""} — merged save
    revision {fmt(selected.result.revision)}, {fmt(selected.result.treats)} Treats,
    old account deleted.</p>:null}

   {!isTerminalMigrationState(selected.state)?<>
    <label>Staff note (optional)
     <input type="text" maxLength={500} value={note} disabled={busy}
      onChange={e=>setNote(e.target.value)} placeholder="Recorded on the timeline"/>
    </label>
    <div className="pup-admin-row-actions">
     <button type="button" disabled={busy}
      onClick={()=>act({action:"migration-preview",migrationId:selected.id},
       "Preview refreshed.")}>
      <i className="fas fa-magnifying-glass" aria-hidden="true"/> Preview</button>
     {["draft","awaiting_proof","needs_info"].includes(selected.state)
      ?<button type="button" disabled={busy}
        onClick={()=>act({action:"migration-submit",migrationId:selected.id,note},
         "Submitted for review.")}>
        <i className="fas fa-paper-plane" aria-hidden="true"/> Submit for review</button>:null}
     {selected.state==="pending_review"?<>
      <button type="button" disabled={busy||!hasSufficientProof(selected.proofMethod)}
       onClick={()=>act({action:"migration-approve",migrationId:selected.id,note},
        "Approved — ready to execute.")}>
       <i className="fas fa-check" aria-hidden="true"/> Approve</button>
      <button type="button" disabled={busy}
       onClick={()=>act({action:"migration-needs-info",migrationId:selected.id,note},
        "Marked as needing more info.")}>
       <i className="fas fa-circle-question" aria-hidden="true"/> Needs info</button>
      <button type="button" className="pup-admin-danger-button" disabled={busy}
       onClick={()=>act({action:"migration-reject",migrationId:selected.id,note},
        "Migration rejected.")}>
       <i className="fas fa-ban" aria-hidden="true"/> Reject</button>
     </>:null}
     {selected.state==="failed"
      ?<button type="button" disabled={busy}
        onClick={()=>act({action:"migration-retry",migrationId:selected.id,note},
         "Back to ready — preview again before executing.")}>
        <i className="fas fa-rotate-right" aria-hidden="true"/> Retry</button>:null}
     <button type="button" disabled={busy}
      onClick={()=>act({action:"migration-cancel",migrationId:selected.id,note},
       "Migration cancelled.")}>
      <i className="fas fa-xmark" aria-hidden="true"/> Cancel</button>
    </div>
   </>:null}

   {selected.state==="ready"?<div className="pup-admin-migration-execute">
    <p className="pup-admin-note">
     Executing merges the accounts and <strong>deletes @{selected.sourceUsername}</strong>.
     This cannot be undone from Admin. Type the old username to confirm.
    </p>
    <label>Type @{selected.sourceUsername} to confirm
     <input type="text" value={confirmation} disabled={busy} autoComplete="off"
      onChange={e=>setConfirmation(e.target.value)} placeholder={selected.sourceUsername}/>
    </label>
    <button type="button" className="pup-admin-danger-button"
     disabled={busy||!migrationConfirmationMatches(confirmation,selected.sourceUsername)}
     onClick={()=>{act({action:"migration-execute",migrationId:selected.id,confirmation},
       "Migration complete — old account deleted.");setConfirmation("");}}>
     <i className="fas fa-arrow-right-arrow-left" aria-hidden="true"/> Execute migration
    </button>
   </div>:null}

   {selected.events?.length?<>
    <h4>Timeline</h4>
    <ul>{selected.events.map((event,i)=><li key={i}>
     {formatTime(event.createdAt)} — {event.fromState?event.fromState+" → ":""}
     {MIGRATION_STATE_LABELS[event.toState]||event.toState}
     {event.detail?.note?": "+event.detail.note:""}
     {event.detail?.errorCode?" ("+event.detail.errorCode+")":""}
    </li>)}</ul>
   </>:null}
  </article>:null}
 </section>;
}
