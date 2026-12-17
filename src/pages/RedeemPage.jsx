import {useEffect,useState} from "react";
import {client} from "../lib/supabase.js";
import {pupRewardsApi} from "../lib/pupWebApi.js";
import {authErrorUser} from "../native/web/auth-errors.js";
import {normalizeRedeemCode} from "../qol/qol.js";
import {playWebSound} from "../native/web/soundEffects.js";

export default function RedeemPage(){
 const [checking,setChecking]=useState(true);
 const [signedIn,setSignedIn]=useState(false);
 const [code,setCode]=useState("");
 const [busy,setBusy]=useState(false);
 const [result,setResult]=useState(null);
 const [error,setError]=useState("");
 useEffect(()=>{
  let live=true;
  (async()=>{
   try{
    const {data}=await client.auth.getSession();
    if(live)setSignedIn(Boolean(data?.session));
   }catch{ if(live)setSignedIn(false); }
   if(live)setChecking(false);
  })();
  return()=>{live=false;};
 },[]);
 async function submit(event){
  event.preventDefault();
  if(busy||!code)return;
  setBusy(true);setError("");setResult(null);
  try{
   const cleaned=normalizeRedeemCode(code);setCode(cleaned);
   const data=await pupRewardsApi({action:"redeem",code:cleaned});
   setResult(data);setCode("");playWebSound("reward");
  }catch(err){
   if(err?.message==="SIGN_IN_REQUIRED")setSignedIn(false);
   else{setError(authErrorUser(err?.message,"That Puppy Code could not be redeemed. Try again."));playWebSound("error");}
  }finally{setBusy(false);}
 }
 return <div className="account-content">
  <div className="account-heading">
   <p className="eyebrow"><i className="fas fa-ticket" aria-hidden="true"/> PUPPY CODES · REWARDS</p>
   <h1>Redeem a Puppy Code</h1>
   <p>Enter a Puppy Code and its rewards land in your Reward Inbox, ready to claim in the game. Each code works once per account.</p>
  </div>
  {checking?<section className="portal-card"><p role="status">Checking your Pup Account session…</p></section>:
   !signedIn?<section className="portal-card">
    <h2><i className="fas fa-paw" aria-hidden="true"/> Sign in to redeem</h2>
    <p>Puppy Codes are tied to your Pup Account, so sign in first. Your rewards are saved to your account inbox.</p>
    <p>Codes look like <code>PUP-XXXX-2026</code>. After signing in, return to this page and paste your code — extra spaces and lowercase are cleaned up for you.</p>
    <p><a className="cta cta-primary" href="/account">Sign in</a> <a className="cta cta-secondary" href="/register">Create account</a></p>
    <p>Not sure where your code came from? <a href="/help?topic=rewards">Where Puppy Codes come from</a></p>
   </section>:
   <section className="portal-card">
    <form className="profile-form" onSubmit={submit}>
     <label htmlFor="pupRedeemCode">Puppy Code</label>
     <input id="pupRedeemCode" type="text" autoComplete="off" autoCapitalize="characters" spellCheck="false"
      value={code} onChange={e=>setCode(e.target.value)} onBlur={e=>setCode(normalizeRedeemCode(e.target.value))} onPaste={e=>{const text=e.clipboardData?.getData("text");if(text){e.preventDefault();setCode(normalizeRedeemCode(text));}}} maxLength={64} placeholder="PUP-EMBER-2026" required/>
     <button className="cta stretch" disabled={busy||!code} type="submit">{busy?"Redeeming…":"Redeem code"}</button>
    </form>
    <p className="recovery-footnote">Pasted codes are cleaned up automatically — extra spaces and lowercase are fixed for you.</p>
    {error?<p className="portal-message" role="alert">{error}</p>:null}
    {result?<div role="status">
     <p className="portal-message"><i className="fas fa-check" aria-hidden="true"/> {result.message}</p>
     {(result.rewards||[]).length?<ul>{result.rewards.map((label,i)=><li key={i}>{label}</li>)}</ul>:null}
     <p>Your rewards are waiting in your inbox. <a href="/rewards">Open Rewards HQ</a> or <a href="/play">claim them in the game</a>.</p>
    </div>:null}
   </section>}
 </div>;
}
