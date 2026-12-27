import {useEffect,useState} from "react";
import {pupRewardsApi} from "../lib/pupWebApi.js";
import WebEmptyState from "../components/WebEmptyState.jsx";
import {formatLocalDateTime,normalizeText,timeUntilLabel} from "../qol/qol.js";

const SOURCE_LABELS={advent:"Advent gift",referral:"Invite reward",admin:"System gift",player:"Player gift",redeem:"Puppy Code",christmas:"Christmas gift",paw_hunt:"Paw Hunt"};
const when=value=>formatLocalDateTime(value);
const expiry=item=>item.expiresAt?" · "+timeUntilLabel(item.expiresAt)+" ("+when(item.expiresAt)+" your time)":"";

export default function RewardsPage(){
 const [state,setState]=useState({loading:true,signedOut:false,error:"",pending:[],claimed:[],redemptions:[]});
 const [attempt,setAttempt]=useState(0);
 const [filter,setFilter]=useState("");
 const match=item=>!filter||normalizeText([item.label,item.message,item.source].filter(Boolean).join(" ")).includes(normalizeText(filter));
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
   <p><a className="cta cta-primary" href="/redeem">Redeem a Puppy Code</a> <a className="cta cta-secondary" href="/play">Play &amp; claim rewards</a> <a className="cta cta-secondary" href="/pupdex">Open the PupDex</a></p>
  </section>
  {state.loading?<section className="portal-card"><p role="status">Loading your rewards…</p></section>:
   state.signedOut?<section className="portal-card">
    <h2><i className="fas fa-paw" aria-hidden="true"/> Sign in to see your rewards</h2>
    <p>Rewards HQ shows the inbox and history for your Pup Account. Rewards can include puppies, Treats, upgrade tickets and event gifts — pending claims wait here until you claim them in the game.</p>
    <p><a className="cta cta-primary" href="/account">Sign in</a> <a className="cta cta-secondary" href="/register">Create account</a></p>
    <p>After signing in, come back to Rewards HQ to see anything waiting for you. <a href="/help?topic=rewards">How rewards and Puppy Codes work</a></p>
   </section>:
   state.error?<section className="portal-card"><p className="portal-message" role="alert">{state.error}</p><p><button type="button" className="cta" onClick={retry}>Try again</button></p></section>:
   <>
    <section className="portal-card"><label htmlFor="rewards-filter">Filter rewards & history</label><input id="rewards-filter" className="help-search-input" type="search" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Code, gift, Advent…"/></section>
    <section className="portal-card">
     <h2><i className="fas fa-inbox" aria-hidden="true"/> Waiting to claim ({state.pending.length})</h2>
     {state.pending.length?<ul>
      {state.pending.filter(match).map(item=><li key={item.id}><strong>{item.label}</strong> · {SOURCE_LABELS[item.source]||item.source} · {when(item.createdAt)}{expiry(item)}</li>)}
     </ul>:<WebEmptyState icon="fa-inbox" title="Nothing waiting right now" detail="Redeem a Puppy Code or open an Advent door to earn a reward." actionHref="/redeem" actionLabel="Redeem a Puppy Code"/>}
     {state.pending.length?<p>Rewards are claimed in the game, where they are added straight to your collection and balances. <a href="/play">Open the game to claim</a>.</p>:null}
    </section>
    <section className="portal-card">
     <h2><i className="fas fa-ticket" aria-hidden="true"/> Redeemed Puppy Codes ({state.redemptions.length})</h2>
     {state.redemptions.length?<ul>
      {state.redemptions.filter(match).map((row,i)=><li key={i}>{row.message} · {when(row.redeemedAt)}</li>)}
     </ul>:<WebEmptyState icon="fa-ticket" title="No codes redeemed yet" actionHref="/redeem" actionLabel="Redeem your first Puppy Code"/>}
    </section>
    <section className="portal-card">
     <h2><i className="fas fa-clock-rotate-left" aria-hidden="true"/> Recently claimed ({state.claimed.length})</h2>
     {state.claimed.length?<ul>
      {state.claimed.filter(match).map(item=><li key={item.id}><strong>{item.label}</strong> · {SOURCE_LABELS[item.source]||item.source} · {when(item.claimedAt)}</li>)}
     </ul>:<WebEmptyState icon="fa-clock-rotate-left" title="Nothing claimed yet" detail="Claimed rewards will show up here." actionHref="/play" actionLabel="Play & claim rewards"/>}
    </section>
   </>}
 </div>;
}
