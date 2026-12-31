import React,{useCallback,useEffect,useState} from "react";
import {useWebAccount} from "../game/web/AccountGate.jsx";
const OPEN_STATES=["received","identity_review","awaiting_review","in_progress","ready"];
export default function AdminPrivacy(){
 const {client}=useWebAccount();
 const [rows,setRows]=useState([]),[error,setError]=useState(""),[busy,setBusy]=useState(false),
  [reasons,setReasons]=useState({}),[states,setStates]=useState({}),
  [previews,setPreviews]=useState({}),[previewBusy,setPreviewBusy]=useState(""),
  [confirmations,setConfirmations]=useState({}),[eraseReasons,setEraseReasons]=useState({}),
  [confirming,setConfirming]=useState(""),[eraseResults,setEraseResults]=useState({});
 const request=useCallback(async payload=>{
  const {data,error:authError}=await client.auth.getSession();
  if(authError||!data?.session?.access_token)throw Error("Sign in required");
  const res=await fetch("/api/admin",{method:"POST",cache:"no-store",credentials:"same-origin",
   headers:{"Content-Type":"application/json",Authorization:"Bearer "+data.session.access_token},body:JSON.stringify(payload)});
  const j=await res.json().catch(()=>null);
  if(!res.ok||!j?.ok){
   const failure=Error(j?.error||"Privacy administration unavailable");
   failure.status=res.status;
   failure.step=j?.step||j?.failedStep||null;
   throw failure;
  }
  return j;
 },[client]);
 const refresh=useCallback(async()=>{try{setRows((await request({action:"privacy-requests"})).requests||[]);setError("");}
  catch(e){setError(e.message);}},[request]);
 useEffect(()=>{void refresh();},[refresh]);
 async function update(row){
  if(busy)return;const reason=(reasons[row.id]||"").trim();
  if(reason.length<5){setError("A review reason of at least five characters is required.");return;}
  setBusy(true);setError("");
  try{await request({action:"privacy-review",requestId:row.id,state:states[row.id]||"in_progress",reason});await refresh();}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 async function loadPreview(row){
  if(previewBusy)return;
  setPreviewBusy(row.id);setError("");
  try{
   const j=await request({action:"privacy-erasure-preview",requestId:row.id});
   const raw=j.preview||null;
   const preview=raw?{...raw,username:raw.account?.username||raw.username||"",
    accountName:raw.account?.displayName||raw.accountName||"",
    categories:(raw.categories||[]).filter(c=>c.action!=="retain"),
    retained:[...(raw.categories||[]).filter(c=>c.action==="retain"),...(raw.retained||[])]}:null;
   setPreviews(p=>({...p,[row.id]:preview}));
   if(!j.preview)setError("Erasure preview returned no data for this request.");
  }catch(e){setError("Erasure preview failed: "+e.message+(e.step?" (failed step: "+e.step+")":""));}
  finally{setPreviewBusy("");}
 }
 async function executeErasure(row){
  if(busy)return;
  const preview=previews[row.id];
  const confirmation=(confirmations[row.id]||"").trim();
  const reason=(eraseReasons[row.id]||"").trim();
  if(!preview){setError("Load the erasure preview before executing erasure.");return;}
  if(confirmation!==(preview.username||"")){setError("Type the exact username to confirm erasure.");return;}
  if(reason.length<5){setError("An erasure reason of at least five characters is required.");return;}
  setBusy(true);setError("");
  try{
   const j=await request({action:"privacy-erasure-execute",requestId:row.id,confirmation,reason});
   setEraseResults(p=>({...p,[row.id]:j}));
   setConfirming("");
   await refresh();
  }catch(e){
   setEraseResults(p=>({...p,[row.id]:{erased:false,error:e.message,step:e.step||null}}));
   setError("Erasure failed: "+e.message+(e.step?" (failed step: "+e.step+")":""));
  }finally{setBusy(false);}
 }
 return <div className="pup-admin-container"><header className="pup-admin-head"><div>
 <p className="pup-admin-kicker">PUPPY CLICKER · DATA PROTECTION</p><h1>Privacy requests</h1>
 <p>Restricted case review. Erasure runs only through the preview-and-confirm workflow below.</p></div>
 <a className="pup-admin-link pup-link-button" href="/account/admin"><i className="fas fa-arrow-left" aria-hidden="true"/> Administration</a></header>
 {error?<p role="alert" className="pup-admin-error">{error}</p>:null}
 <section className="pup-admin-panel"><h2>Requests ({rows.length})</h2>
 <p className="pup-admin-note">Review requests before their response deadline. Complete access and export requests only after personally verifying fulfillment. For erasure, load the preview first, check what is deleted and what is retained, then confirm with the exact username.</p>
 <button onClick={()=>void refresh()} type="button">Refresh</button>
 {!rows.length?<p>No privacy requests recorded.</p>:rows.map(r=>{
  const preview=previews[r.id];
  const result=eraseResults[r.id];
  const open=OPEN_STATES.includes(r.state);
  return <article key={r.id} className="pup-admin-panel" style={{marginTop:12}}>
 <h3>{r.accountName} · {r.type}</h3><p>Status: {r.state} · Received: {new Date(r.submittedAt).toLocaleString()} · Target: {new Date(r.deadlineAt).toLocaleDateString()}</p>
 {r.note?<p>Player details: {r.note}</p>:null}{r.reviewNote?<p>Prior review: {r.reviewNote}</p>:null}
 {r.type==="erase"?<div className="privacy-admin-erasure">
  <button type="button" disabled={previewBusy===r.id||busy} onClick={()=>void loadPreview(r)}>
   <i className="fas fa-eye" aria-hidden="true"/> {previewBusy===r.id?"Loading preview…":preview?"Reload erasure preview":"Erasure preview"}</button>
  {preview?<div className="privacy-admin-preview">
   <p><strong>Account:</strong> {preview.accountName||r.accountName} · <strong>Username:</strong> {preview.username||"—"}</p>
   {Array.isArray(preview.categories)&&preview.categories.length?<>
    <h4>Categories</h4>
    <ul className="privacy-admin-list">{preview.categories.map((c,i)=><li key={(c.key||"category")+"-"+i}>
     <strong>{c.key}</strong> · {Number(c.count||0).toLocaleString()} · {c.action||"—"}
     {c.reason?<small>{c.reason}</small>:null}</li>)}</ul></>:<p>No categories in preview.</p>}
   {Array.isArray(preview.retained)&&preview.retained.length?<>
    <h4>Retained</h4>
    <ul className="privacy-admin-list">{preview.retained.map((c,i)=><li key={(c.key||"retained")+"-"+i}>
     <strong>{c.key}</strong>{c.reason?<small>{c.reason}</small>:null}</li>)}</ul></>:null}
   {r.isProtected||preview.account?.isProtected?<p role="alert" className="pup-admin-error"><i className="fas fa-shield-halved" aria-hidden="true"/> Protected official account — it cannot be erased.</p>:open&&result?.erased!==true?<div className="privacy-admin-danger">
    <p><i className="fas fa-triangle-exclamation" aria-hidden="true"/> <strong>Danger:</strong> erasure is permanent and cannot be undone. Deleting your Paw ID removes your account and its linked cloud progress for Pup Clinker and Puppy Clicker. It does not delete saves stored only on your device, or separate Kitty Tap progress. Paid Ko-fi bound items are deleted with the account and are not refunded; anonymized transaction records are retained.</p>
    <label>Type the exact username ({preview.username||"—"}) to confirm
     <input type="text" autoComplete="off" value={confirmations[r.id]||""}
      onChange={e=>{setConfirmations(p=>({...p,[r.id]:e.target.value}));setConfirming("");}}/></label>
    <label>Erasure reason
     <textarea rows={2} minLength={5} maxLength={500} value={eraseReasons[r.id]||""}
      onChange={e=>{setEraseReasons(p=>({...p,[r.id]:e.target.value}));setConfirming("");}}/></label>
    {confirming!==r.id
     ?<button type="button" className="privacy-admin-danger-button" disabled={busy
        ||(confirmations[r.id]||"").trim()!==(preview.username||"")
        ||(eraseReasons[r.id]||"").trim().length<5}
        onClick={()=>setConfirming(r.id)}>
       <i className="fas fa-trash-can" aria-hidden="true"/> Review erasure…</button>
     :<div className="privacy-admin-confirm" role="alert">
       <p>Permanently erase <strong>{preview.username}</strong> ({preview.accountName||r.accountName})?
        Categories marked delete above will be removed; retained categories stay for the reasons shown.</p>
       <button type="button" className="privacy-admin-danger-button" disabled={busy}
        onClick={()=>void executeErasure(r)}>
        <i className="fas fa-trash-can" aria-hidden="true"/> {busy?"Erasing…":"Confirm permanent erasure"}</button>
       <button type="button" disabled={busy} onClick={()=>setConfirming("")}>Cancel</button>
      </div>}
   </div>:null}
  </div>:null}
  {result?result.erased===true
   ?<p role="status" className="pup-admin-success"><i className="fas fa-check" aria-hidden="true"/> Erasure completed for this request.
     {Array.isArray(result.categories)&&result.categories.length
      ?" "+result.categories.map(c=>c.key+": "+(c.action||"done")+(c.count!=null?" ("+c.count+")":"")).join(" · "):""}</p>
   :<p role="alert" className="pup-admin-error">Erasure did not complete: {result.error||"unknown error"}
     {result.step?" (failed step: "+result.step+")":""}</p>:null}
 </div>:null}
 {open?<div style={{display:"grid",gap:8}}>
 <label>Review status<select value={states[r.id]||"in_progress"} onChange={e=>setStates(p=>({...p,[r.id]:e.target.value}))}>
 <option value="in_progress">In progress</option><option value="awaiting_review">Needs review</option>
 <option value="denied">Declined with explanation</option>
 {r.type!=="erase"?<option value="completed">Completed after fulfillment</option>:null}
 </select></label>
 <label>Reason / fulfillment record<textarea rows={2} minLength={5} maxLength={500} value={reasons[r.id]||""} onChange={e=>setReasons(p=>({...p,[r.id]:e.target.value}))}/></label>
 <button type="button" disabled={busy} onClick={()=>void update(r)}>Record review</button></div>:null}
 </article>;
 })}</section></div>;
}
