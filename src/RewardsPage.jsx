import {useEffect,useState} from "react";
import {pupRewardsApi} from "./pupWebApi.js";

const SOURCE_LABELS={advent:"Advent gift",referral:"Invite reward",admin:"System gift",player:"Player gift",redeem:"Puppy Code"};
const when=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?"":d.toLocaleString();};

export default function RewardsPage(){
 const [state,setState]=useState({loading:true,signedOut:false,error:"",pending:[],claimed:[],redemptions:[]});
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let live=true;
  (async()=>{
   try{
    const data=await pupRewardsApi({action:"rewards-overview"});
    if(live)setState({loading:false,signedOut:false,error:"",pending:data.pending||[],claimed:data.claimed||[],redemptions:data.redemptions||[]});
   }catch(err){
    if(!live)return;
    if(err?.message==="SIGN_IN_REQUIRED")setState(s=>({...s,loading:false,signedOut:true}));
    else setState(s=>({...s,loading:false,error:"Your rewards could not be loaded. Try again."}));
   }
  })();
  return()=>{live=false;};
 },[attempt]);
 const retry=()=>{setState(s=>({...s,loading:true,error:""}));setAttempt(a=>a+1);};
 return <div className="account-content">
  <div className="account-heading">
   <p className="eyebrow"><i className="fas fa-gift" aria-hidden="true"/> REWARDS HQ</p>
   <h1>Rewards HQ</h1>
   <p>Everything waiting for you and everything you have earned: pending claims, redeemed Puppy Codes and your claim history.</p>
  </div>
  <section className="portal-card">
   <h2><i className="fas fa-bolt" aria-hidden="true"/> Quick actions</h2>
   <p><a className="cta" href="/redeem">Redeem a Puppy Code</a> <a className="cta cta-secondary" href="/play">Play &amp; claim rewards</a> <a className="cta cta-secondary" href="/pupdex">Open the PupDex</a></p>
  </section>
  {state.loading?<section className="portal-card"><p role="status">Loading your rewards…</p></section>:
   state.signedOut?<section className="portal-card">
    <h2><i className="fas fa-paw" aria-hidden="true"/> Sign in to see your rewards</h2>
    <p>Rewards HQ shows the inbox and history for your Pup Account.</p>
    <p><a className="cta" href="/account">Sign in</a> <a className="cta cta-secondary" href="/register">Create account</a></p>
   </section>:
   state.error?<section className="portal-card"><p className="portal-message" role="alert">{state.error}</p><p><button type="button" className="cta" onClick={retry}>Try again</button></p></section>:
   <>
    <section className="portal-card">
     <h2><i className="fas fa-inbox" aria-hidden="true"/> Waiting to claim ({state.pending.length})</h2>
     {state.pending.length?<ul>
      {state.pending.map(item=><li key={item.id}><strong>{item.label}</strong> · {SOURCE_LABELS[item.source]||item.source} · {when(item.createdAt)}</li>)}
     </ul>:<p>Nothing waiting right now. Redeem a Puppy Code or open an Advent door to earn a reward.</p>}
     {state.pending.length?<p>Rewards are claimed in the game, where they are added straight to your collection and balances. <a href="/play">Open the game to claim</a>.</p>:null}
    </section>
    <section className="portal-card">
     <h2><i className="fas fa-ticket" aria-hidden="true"/> Redeemed Puppy Codes ({state.redemptions.length})</h2>
     {state.redemptions.length?<ul>
      {state.redemptions.map((row,i)=><li key={i}>{row.message} · {when(row.redeemedAt)}</li>)}
     </ul>:<p>No codes redeemed yet. <a href="/redeem">Redeem your first Puppy Code</a>.</p>}
    </section>
    <section className="portal-card">
     <h2><i className="fas fa-clock-rotate-left" aria-hidden="true"/> Recently claimed ({state.claimed.length})</h2>
     {state.claimed.length?<ul>
      {state.claimed.map(item=><li key={item.id}><strong>{item.label}</strong> · {SOURCE_LABELS[item.source]||item.source} · {when(item.claimedAt)}</li>)}
     </ul>:<p>Nothing claimed yet. Claimed rewards will show up here.</p>}
    </section>
   </>}
 </div>;
}
