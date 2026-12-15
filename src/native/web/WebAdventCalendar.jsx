import React,{useEffect,useRef,useState} from 'react';
import {ADVENT_START,ADVENT_END,ADVENT_REWARDS,adventClaims,adventDoorState,adventPhase} from '../../../supabase/functions/_shared/advent-calendar.js';
import './WebAdventCalendar.css';
import {adventUnlockTime} from './adventUnlockTime.js';

const money=n=>n.toLocaleString('en-US');
const countdown=ms=>{
 const seconds=Math.max(0,Math.ceil(ms/1000));
 const days=Math.floor(seconds/86400),hours=Math.floor(seconds/3600)%24,minutes=Math.floor(seconds/60)%60;
 return [days&&days+'d',hours+'h',minutes+'m'].filter(Boolean).join(' ');
};
const stateLabels={locked:'Locked',available:'Ready',claimed:'Opened',expired:'Expired'};
// What a door gave. The label recorded in the save at claim time wins; the
// fallback mirrors puppy_web.queue_one_reward for doors claimed earlier.
const adventRewardLabel=(reward,game)=>{
 const saved=game.adventRewards?.[reward.id];
 if(typeof saved==='string'&&saved)return saved;
 const day=reward.day;
 if(day===10||day===20||day===25)return 'A puppy';
 if(day===5||day===15||day===24)return '1 Rare Upgrade Ticket';
 return [(500+day*25)+' Treats','5 Bones','10 Pup Coins','100 Casino Chips','1 Common Upgrade Ticket'][(day-1)%5];
};
const stateIcons={locked:'fa-lock',available:'fa-star',claimed:'fa-check',expired:'fa-minus'};
const isMilestone=r=>r.day%5===0||r.day===24;
function GiftArt({reward,opened=false}){
 const special=reward.bonus, milestone=isMilestone(reward);
 const palettes=[['#ef657a','#a52d52','#ffe0a0'],['#44bbae','#196b75','#c4f7ff'],['#7998ef','#434d9f','#e6d8ff'],['#b88ce8','#713ca7','#ffe0b1']];
 const [front,side,ribbon]=special?['#e15567','#9c244d','#ffe3a5']:milestone?['#9f80e8','#5833a2','#a7f1ff']:palettes[(reward.day-1)%4];
 return <svg className="pup-advent-gift" viewBox="0 0 120 112" aria-hidden="true" focusable="false">
  <ellipse cx="60" cy="100" rx="40" ry="7" fill="#000" opacity=".22"/>
  {special&&<><path d="M60 1l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#ffe7ac"/><circle cx="16" cy="35" r="2.8" fill="#ffe7ac"/><circle cx="104" cy="28" r="2.8" fill="#ffe7ac"/></>}
  <path d="M20 50h80v39Q100 97 92 97H28Q20 97 20 89Z" fill={front}/>
  <path d="M76 50h24v39q0 8-8 8H76Z" fill={side}/>
  <path d="M53 50h15v47H53Z" fill={ribbon}/>
  <g transform={opened?'translate(-9 -8) rotate(-9 60 42)':undefined}>
   <path d="M18 31h84q5 0 5 5v13q0 5-5 5H18q-5 0-5-5V36q0-5 5-5Z" fill={front} stroke="#fff" strokeOpacity=".2" strokeWidth="1.5"/>
   <path d="M77 32h25q5 0 5 5v12q0 5-5 5H77Z" fill={side}/>
   <path d="M52 31h17v23H52Z" fill={ribbon}/>
   <path d="M60 31C34 34 25 17 38 12 48 7 58 23 60 31ZM60 31C86 34 95 17 82 12 72 7 62 23 60 31Z" fill="none" stroke={ribbon} strokeWidth="6" strokeLinejoin="round"/>
   <circle cx="60" cy="30" r="6" fill={ribbon}/>
  </g>
  <path d="M28 61h20M28 66h13" stroke="#fff" strokeOpacity=".23" strokeWidth="2.5" strokeLinecap="round"/>
  {opened&&<path d="m48 77 8 8 17-19" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>}
 </svg>;
}
export default function WebAdventCalendar({game,act,clock,readOnly,guest=false}){
 const now=clock+(Number.isFinite(game.adventClockOffset)?game.adventClockOffset:0);
 const phase=adventPhase(now),claims=adventClaims(game.adventClaims);
 const [selected,setSelected]=useState(null);
 const dialog=useRef(null),trigger=useRef(null);
 useEffect(()=>{if(selected&&!dialog.current?.open)dialog.current?.showModal();},[selected]);
 function closeDetails(){dialog.current?.close();setSelected(null);trigger.current?.focus();}
 const reward=ADVENT_REWARDS.find(r=>r.id===selected);
 const available=ADVENT_REWARDS.filter(r=>adventDoorState(r,claims,now)==='available').length;
 const [pending,setPending]=useState(null);
 const [claimingAll,setClaimingAll]=useState(false);
 const claimsBeforeAll=useRef(null);
 React.useEffect(()=>{
  if(claimingAll&&claimsBeforeAll.current!==null&&claims.length>claimsBeforeAll.current){
   setClaimingAll(false);claimsBeforeAll.current=null;
   setMessage('All caught up! Your gifts were added to your balances and puppies.');
  }
 },[claimingAll,claims.length]);
 React.useEffect(()=>{
  if(!claimingAll)return;
  const timeout=setTimeout(()=>{setClaimingAll(false);claimsBeforeAll.current=null;setMessage('Check your cloud sync status before trying again. Each gift can only be collected once.');},30000);
  return ()=>clearTimeout(timeout);
 },[claimingAll]);
 const [openingId,setOpeningId]=useState(null);
 const [revealedId,setRevealedId]=useState(null);
 const [message,setMessage]=useState('');
 React.useEffect(()=>{
  if(pending&&claims.includes(pending)){setRevealedId(pending);setOpeningId(null);setPending(null);setMessage('Gift sent to game notifications! Open Notifications to claim your reward.');}
 },[pending,claims.join(',')]);
 React.useEffect(()=>{
  if(!pending)return;
  const timeout=setTimeout(()=>{setOpeningId(null);setPending(null);setMessage('Check your cloud sync status before trying again. A gift can only be collected once.');},20000);
  return ()=>clearTimeout(timeout);
 },[pending]);
 const status=reward?adventDoorState(reward,claims,now):null;
 const gotLabel=reward?adventRewardLabel(reward,game):null;
 const opening=Boolean(reward&&openingId===reward.id);
 const revealed=Boolean(reward&&revealedId===reward.id);
 const unlock=reward?adventUnlockTime(reward.day):null;
 const next=phase==='active'?Math.min(ADVENT_END,Date.UTC(2026,11,new Date(now).getUTCDate()+1)):ADVENT_START;
 const allDoorsOpen=now>=Date.UTC(2026,11,25);
 return <section className="pup-advent" aria-label="Puppy Advent Calendar">
  <header className="pup-advent-hero">
   <span className="pup-advent-kicker"><i className="fas fa-snowflake" aria-hidden="true"/> WINTER EVENT · 2026</span>
   <h2>Santa Paws Advent Calendar</h2>
   <p>25 festive gifts. A special Christmas Day jackpot!</p>
   <span className="pup-advent-clock">{phase==='upcoming'?'Opens in '+countdown(ADVENT_START-now):phase==='active'?(allDoorsOpen?'Catch-up open until December 31':'Next reset in '+countdown(next-now)):'Event ended'}</span>
  </header>
  <div className="pup-advent-summary">
   <strong>{claims.length} / 25 opened</strong><span>{guest?available+' ready to open after sign-in':available+' ready'}</span>
   <progress value={claims.length} max={25} aria-label="Advent gift collection progress"/>
  </div>
  <p className="pup-advent-note">Doors unlock December 1–25 · UTC. Missed days stay open through December 31. One reward per door — open gifts here and claim each reward in game notifications, or use Claim All to collect everything at once.</p>
  {!readOnly&&available>1&&<button type="button" className="pup-advent-claim pup-advent-claim-all" disabled={claimingAll||pending!==null}
   onClick={()=>{claimsBeforeAll.current=claims.length;setClaimingAll(true);setMessage('Opening '+available+' gifts…');act({type:'claimAdventAll'});}}>
   {claimingAll?'Claiming…':<><i className="fas fa-gift" aria-hidden="true"/> Claim all {available} gifts</>}
  </button>}
  {readOnly&&<p className="pup-advent-note">{guest?(phase==="active"?"The event is open. Doors unlock at midnight UTC, which may be the evening before in your local time. Sign in to open ready doors and claim rewards from game notifications.":"Sign in to collect your gifts when the event opens."):"Connect your Pup Account cloud save to collect gifts."}</p>}
  <div className="pup-advent-grid">
   {ADVENT_REWARDS.map(r=>{
    const state=adventDoorState(r,claims,now);
    return <button key={r.id} type="button" className={'pup-advent-door'+(r.bonus?' finale':isMilestone(r)?' milestone':'')} data-state={state}
     aria-label={'December '+r.day+', '+state} aria-haspopup="dialog" onClick={e=>{trigger.current=e.currentTarget;setSelected(r.id);setMessage('');setOpeningId(null);setRevealedId(null);}}>
     <span className="pup-advent-door-art"><span className="pup-advent-door-pill">Day {r.day}</span><GiftArt reward={r} opened={state==='claimed'}/></span>
     <span className="pup-advent-door-body"><strong>{r.bonus?'Christmas Gift':isMilestone(r)?'Bonus Gift':'Holiday Gift'}</strong>
     <span className="pup-advent-door-tag"><span aria-hidden="true"><i className={"fas "+stateIcons[state]}/></span> {stateLabels[state]}</span></span>
    </button>;
   })}
  </div>
  {reward&&<dialog ref={dialog} className="pup-advent-dialog" aria-label={'December '+reward.day+' gift'} onCancel={e=>{e.preventDefault();closeDetails();}} onClick={e=>{if(e.target===dialog.current)closeDetails();}}>
   <div className={'pup-advent-detail'+(reward.bonus?' finale':'')}>
    <div className="pup-advent-detail-header"><span className="pup-advent-door-tag">December {reward.day}</span><button type="button" className="pup-advent-close" onClick={closeDetails} aria-label="Close gift details"><i className="fas fa-xmark" aria-hidden="true"/></button></div>
    <div className={'pup-advent-detail-art'+(opening?' is-opening':'')+(revealed?' is-revealed':'')}><GiftArt reward={reward} opened={status==='claimed'}/>
    {revealed&&<span className="pup-advent-burst" aria-hidden="true">{[[-72,-58,0,17],[70,-64,.06,14],[-90,4,.1,15],[88,-4,.04,18],[-38,-86,.13,14],[46,-88,.09,16]].map(([x,y,d,size],i)=><i key={i} className="fas fa-star" style={{'--tx':x+'px','--ty':y+'px',animationDelay:d+'s',fontSize:size}}/>)}</span>}
    </div>
    <div className="pup-advent-detail-copy"><strong>{reward.bonus?'Christmas Jackpot':isMilestone(reward)?'Bonus Gift':'Holiday Gift'}</strong>
    <p>{opening?'Opening your gift…':revealed?'You got: '+gotLabel+'! It is waiting in your game notifications — open them to claim it.':status==='locked'?'This gift opens on December '+reward.day+' (UTC).':status==='expired'?'The claim period has ended.':status==='claimed'?'This door has been opened. You got: '+gotLabel+'. If you have not claimed it yet, it is waiting in your game notifications.':'Your festive gift is ready!'}</p>
    {unlock&&<dl className="pup-advent-unlock-times"><div><dt>Unlock time (UTC)</dt><dd><time dateTime={new Date(unlock.timestamp).toISOString()}>{unlock.utc}</time></dd></div><div><dt>Your local time</dt><dd><time dateTime={new Date(unlock.timestamp).toISOString()}>{unlock.local}</time></dd></div></dl>}
    {(status!=='locked'||reward.bonus)&&<div className="pup-advent-reward-row"><span>{status==='claimed'?<><i className="fas fa-gift" aria-hidden="true"/> You got: {gotLabel}</>:<><i className="fas fa-gift" aria-hidden="true"/> One surprise reward: puppy, ticket or currency</>}</span></div>}</div>
    <button type="button" className="pup-advent-claim" disabled={readOnly||status!=='available'||pending!==null}
     onClick={()=>{setOpeningId(reward.id);setRevealedId(null);setPending(reward.id);setMessage('Sending gift to notifications…');act({type:'claimAdvent',id:reward.id});}}>
     {status==='claimed'?<><i className="fas fa-check" aria-hidden="true"/> Opened</>:status==='locked'?'Locked':status==='expired'?'Expired':readOnly?(guest?'Sign in to collect':'Cloud sync required'):pending===reward.id?'Sending…':'Open Gift'}
    </button>
    {status==='claimed'&&<button type="button" className="pup-advent-claim" onClick={()=>window.location.assign('/play?notifications=1')}>Open game notifications</button>}
    <p className="pup-advent-note" role="status" aria-live="polite">{message}</p>
   </div>
  </dialog>}
  <p className="pup-advent-note" role="status" aria-live="polite">{message}</p>
 </section>;
}
