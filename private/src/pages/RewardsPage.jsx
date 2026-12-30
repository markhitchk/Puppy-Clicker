import {useEffect,useMemo,useState} from "react";
import {pupRewardsApi} from "../lib/pupWebApi.js";
import WebEmptyState from "../components/WebEmptyState.jsx";
import {formatLocalDateTime,normalizeText,timeUntilLabel} from "../qol/qol.js";
import {
 CLAIMED_PAGE_SIZE,claimedSummary,codesSummary,readFoldState,rewardIcon,
 showAllLabel,visibleClaimed,waitingHero,waitingSummary,writeFoldState,
} from "../lib/rewardsPresentation.js";

const SOURCE_LABELS={advent:"Advent gift",referral:"Invite reward",admin:"System gift",player:"Player gift",redeem:"Puppy Code",christmas:"Christmas gift",paw_hunt:"Paw Hunt"};
const when=value=>formatLocalDateTime(value);
const expiry=item=>item.expiresAt?" · "+timeUntilLabel(item.expiresAt)+" ("+when(item.expiresAt)+" your time)":"";
const sourceLabel=item=>SOURCE_LABELS[item.source]||item.source;

function RewardRow({label,source,date,extra}){
 const {icon,tone}=rewardIcon(label);
 return <li className="rewards-row">
  <span className={"rewards-row-icon is-"+tone} aria-hidden="true"><i className={"fas "+icon}/></span>
  <span className="rewards-row-main">
   <strong>{label}</strong>
   {source?<small>{source}{extra||""}</small>:extra?<small>{extra}</small>:null}
  </span>
  {date?<span className="rewards-row-date">{date}</span>:null}
 </li>;
}

function FoldCard({id,icon,title,count,summary,open,onToggle,children}){
 return <section className={"rewards-card"+(open?" is-open":"")}>
  <h2 className="rewards-card-heading">
   <button type="button" className="rewards-card-toggle" aria-expanded={open}
    aria-controls={"rewards-card-"+id} onClick={()=>onToggle(id)}>
    <i className={"fas "+icon} aria-hidden="true"/>
    <span className="rewards-card-title">{title}</span>
    <span className="rewards-card-badge">{count}</span>
    <i className="fas fa-chevron-right rewards-card-chevron" aria-hidden="true"/>
   </button>
  </h2>
  {!open&&summary?<p className="rewards-card-summary">{summary}</p>:null}
  {open?<div className="rewards-card-body" id={"rewards-card-"+id}>{children}</div>:null}
 </section>;
}

export default function RewardsPage(){
 const [state,setState]=useState({loading:true,signedOut:false,error:"",pending:[],claimed:[],redemptions:[]});
 const [attempt,setAttempt]=useState(0);
 const [filter,setFilter]=useState("");
 const [fold,setFold]=useState(()=>readFoldState(typeof window!=="undefined"?window.localStorage:null));
 const [showAllClaimed,setShowAllClaimed]=useState(false);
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
 const toggleCard=id=>setFold(current=>{
  const next={...current,[id]:!current[id]};
  writeFoldState(typeof window!=="undefined"?window.localStorage:null,next);
  return next;
 });
 const filtering=Boolean(filter.trim());
 const pendingMatches=useMemo(()=>state.pending.filter(match),[state.pending,filter]);
 const claimedMatches=useMemo(()=>state.claimed.filter(match),[state.claimed,filter]);
 const redemptionMatches=useMemo(()=>state.redemptions.filter(match),[state.redemptions,filter]);
 // Filtering auto-opens any card with a match so results are never hidden
 // behind a fold; clearing the filter returns to the remembered fold state.
 const isOpen=(id,matches)=>fold[id]||(filtering&&matches.length>0);
 const hero=waitingHero(state.pending.length);
 const claimedVisible=visibleClaimed(claimedMatches,{showAll:showAllClaimed,filtering});
 return <div className="account-content rewards-hq">
  <section className="rewards-hero">
   <p className="eyebrow"><i className="fas fa-gift" aria-hidden="true"/> REWARDS HQ</p>
   <h1>Rewards HQ</h1>
   <p className="rewards-hero-sub">Everything waiting for you and everything you have earned: pending claims, redeemed Puppy Codes and your claim history.</p>
   {!state.loading&&!state.signedOut&&!state.error?<>
    <div className="rewards-hero-waiting">
     <span className="rewards-hero-count" aria-hidden="true">{hero.count}</span>
     <span className="rewards-hero-waiting-text">
      <strong>{hero.count>0?`${hero.count} ${hero.title}`:hero.title}</strong>
      <small>{hero.detail}</small>
     </span>
    </div>
    <a className="rewards-hero-cta" href="/play"><i className="fas fa-paw" aria-hidden="true"/> Play &amp; claim rewards</a>
    <div className="rewards-hero-quick">
     <a href="/redeem"><i className="fas fa-ticket" aria-hidden="true"/> Redeem a Code</a>
     <a href="/pupdex"><i className="fas fa-dog" aria-hidden="true"/> Open PupDex</a>
    </div>
   </>:null}
  </section>
  {state.loading?<section className="portal-card"><p role="status">Loading your rewards…</p></section>:
   state.signedOut?<section className="portal-card rewards-signed-out">
    <h2><i className="fas fa-paw" aria-hidden="true"/> Sign in to see your rewards</h2>
    <p>Rewards HQ shows the inbox and history for your Pup Account. Rewards can include puppies, Treats, upgrade tickets and event gifts — pending claims wait here until you claim them in the game.</p>
    <p><a className="cta cta-primary" href="/account">Sign in</a> <a className="cta cta-secondary" href="/register">Create account</a></p>
    <p>After signing in, come back to Rewards HQ to see anything waiting for you. <a href="/help?topic=rewards">How rewards and Puppy Codes work</a></p>
   </section>:
   state.error?<section className="portal-card"><p className="portal-message" role="alert">{state.error}</p><p><button type="button" className="cta" onClick={retry}>Try again</button></p></section>:
   <>
    <div className="rewards-stats" aria-label="Rewards summary">
     <div className="rewards-stat is-waiting"><strong>{state.pending.length}</strong><span>Waiting</span></div>
     <div className="rewards-stat"><strong>{state.redemptions.length}</strong><span>Codes redeemed</span></div>
     <div className="rewards-stat"><strong>{state.claimed.length}</strong><span>Claimed</span></div>
    </div>
    <FoldCard id="waiting" icon="fa-inbox" title="Waiting to claim" count={state.pending.length}
     summary={waitingSummary(state.pending,SOURCE_LABELS)}
     open={isOpen("waiting",pendingMatches)} onToggle={toggleCard}>
     {state.pending.length?<>
      <p className="rewards-card-hint">Newest first. Rewards are claimed in the game, where they are added straight to your collection and balances. <a href="/play">Open the game to claim</a>.</p>
      {pendingMatches.length?<ul className="rewards-rows">
       {pendingMatches.map(item=><RewardRow key={item.id} label={item.label} source={sourceLabel(item)} extra={expiry(item)} date={when(item.createdAt)}/>)}
      </ul>:<p className="rewards-no-match" role="status">No waiting rewards match “{filter}”.</p>}
     </>:<WebEmptyState icon="fa-inbox" title="Nothing waiting right now" detail="Redeem a Puppy Code or open an Advent door to earn a reward." actionHref="/redeem" actionLabel="Redeem a Puppy Code"/>}
    </FoldCard>
    <FoldCard id="claimed" icon="fa-clock-rotate-left" title="Recently claimed" count={state.claimed.length}
     summary={claimedSummary(state.claimed,SOURCE_LABELS,when)}
     open={isOpen("claimed",claimedMatches)} onToggle={toggleCard}>
     {state.claimed.length?<>
      {claimedMatches.length?<ul className="rewards-rows">
       {claimedVisible.map(item=><RewardRow key={item.id} label={item.label} source={sourceLabel(item)} date={when(item.claimedAt)}/>)}
      </ul>:<p className="rewards-no-match" role="status">No claimed rewards match “{filter}”.</p>}
      {!filtering&&!showAllClaimed&&claimedMatches.length>CLAIMED_PAGE_SIZE?
       <button type="button" className="rewards-show-all" onClick={()=>setShowAllClaimed(true)}>{showAllLabel(state.claimed.length)}</button>:null}
     </>:<WebEmptyState icon="fa-clock-rotate-left" title="Nothing claimed yet" detail="Claimed rewards will show up here." actionHref="/play" actionLabel="Play & claim rewards"/>}
    </FoldCard>
    <FoldCard id="codes" icon="fa-ticket" title="Redeemed Puppy Codes" count={state.redemptions.length}
     summary={codesSummary(state.redemptions,when)}
     open={isOpen("codes",redemptionMatches)} onToggle={toggleCard}>
     {state.redemptions.length?
      redemptionMatches.length?<ul className="rewards-rows">
       {redemptionMatches.map((row,i)=><RewardRow key={i} label={row.message} source="Puppy Code" date={when(row.redeemedAt)}/>)}
      </ul>:<p className="rewards-no-match" role="status">No redeemed codes match “{filter}”.</p>
      :<WebEmptyState icon="fa-ticket" title="No codes redeemed yet" actionHref="/redeem" actionLabel="Redeem your first Puppy Code"/>}
    </FoldCard>
    <section className="rewards-filter">
     <label htmlFor="rewards-filter">Filter rewards &amp; history</label>
     <input id="rewards-filter" className="help-search-input" type="search" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Code, gift, Advent…"/>
    </section>
   </>}
 </div>;
}
