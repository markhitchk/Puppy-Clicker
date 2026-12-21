import {readGirlMapSync} from '../storage/girlVersion.js';
import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import WebAccountGate from '../game/web/AccountGate.jsx';
import {useGame} from '../game/src/state/useGame.js';
import WebAdventCalendar from '../game/web/WebAdventCalendar.jsx';
import PuppyArtwork from '../game/web/PuppyArtwork.jsx';
import {loadWebPreferences,saveWebPreferences,updateWebPreference,WEB_PREFERENCES_CHANGED} from '../game/web/preferences.js';
import {createSnowPile,SNOW_PILE_MAX} from '../lib/snowPile.js';
import {CHRISTMAS_GIFT_PUPPIES,christmasGiftPhase,christmasGiftPuppy} from '../../supabase/functions/_shared/christmas-gift.js';
import './Christmas2026.css';

const puppies=[
 {id:'santa',asset:'v1_santa',name:'Santa Paws',description:'Limited Christmas red-and-snow puppy.',group:'v1'},
 {id:'snowball',asset:'v1_snowball',name:'Snowball',description:'Snow-white fur with an icy blue look.',group:'v1'},
 {id:'v2_frost',asset:'v2_frost',name:'Frost',description:'Fluffy white puppy with bright pink ears.',group:'v2'}
];
function ChristmasTree({className}){
 return <svg className={className} viewBox="0 0 160 220" aria-hidden="true" focusable="false">
  <ellipse cx="80" cy="207" rx="73" ry="10" fill="#c7ecff" opacity=".56"/>
  <path d="M71 166h18v37H71z" fill="#765048"/>
  <path d="m80 18-38 58h15L26 119h18L9 176q71 34 142 0l-35-57h18l-31-43h15z" fill="#185c50" stroke="#9fd6c9" strokeWidth="1.5"/>
  <path d="M80 20 42 76q38 10 76 0M26 119q54 15 108 0M9 176q71 26 142 0" fill="none" stroke="#d7f5ef" strokeWidth="5" strokeLinecap="round"/>
  <path d="M51 76q24 21 59 12M38 120q43 31 83 10M23 164q56 31 116 0" fill="none" stroke="#efc97c" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round"/>
  {[[62,67,'#ef7e8b'],[98,89,'#b6eaff'],[51,109,'#ffcf7a'],[80,115,'#f19bbd'],[105,135,'#b6eaff'],[39,154,'#ef7e8b'],[75,151,'#ffcf7a'],[121,167,'#ef9cb8'],[64,174,'#b6eaff']].map(([x,y,c])=><circle key={x+':'+y} cx={x} cy={y} r="5" fill={c} stroke="#eafafa" strokeOpacity=".6"/>)}
  <path d="m80 2 4 10 11 1-8 7 2 11-9-6-9 6 2-11-8-7 11-1z" fill="#ffe3a1" stroke="#fff5ce"/>
  <rect x="11" y="181" width="32" height="24" rx="3" fill="#ab395b"/><path d="M24 181h6v24" stroke="#ffdc9d" strokeWidth="4"/>
  <rect x="116" y="187" width="34" height="19" rx="3" fill="#467ea6"/><path d="M130 187h6v19" stroke="#c1f5ff" strokeWidth="4"/>
 </svg>;
}
// Fixed viewport overlay bypasses scroll containers and stacking contexts.
// Snowflake glyphs adapted from justoverclockl/christmas-snow-effect (MIT).
// Canvas physics: flakes sway as they fall, land on the site footer's top
// edge when it is in view, and accumulate into a heightmap pile that
// avalanches toward its angle of repose, settles, and slowly melts. The pile
// state lives in snowPile.js, where every column is hard-clamped to the cap
// on every update, and sits above the footer border, so footer content
// stays clear. The canvas is sized from its own displayed box (not
// window.innerWidth/innerHeight, which diverge from the fixed overlay on
// Android Chrome when the dynamic toolbar shows/hides) and each frame is
// cleared in device pixels under an identity transform, so a stale size or
// transform can never leave flake trails or a smeared pile behind.
const snowflakeGlyphs=['❅','❅','❆','❄','❅','❆','❄','❅','❆','❄'];
export function WinterSnow(){
 const canvasRef=useRef(null);
 // The site's own Reduced motion switch is the control for static snow.
 // The OS/browser prefers-reduced-motion signal must not freeze it on its
 // own: Android "Remove animations" reports reduce even when Winter theme
 // is on and the site's Reduced motion is off, which left Mark with a
 // single static frame of flakes instead of snowfall (2026-12-10).
 const [reduced,setReduced]=useState(()=>Boolean(loadWebPreferences().reducedMotion));
 useEffect(()=>{
  const sync=event=>setReduced(Boolean((event?.detail??loadWebPreferences()).reducedMotion));
  sync();
  window.addEventListener(WEB_PREFERENCES_CHANGED,sync);
  window.addEventListener('storage',sync);
  return()=>{window.removeEventListener(WEB_PREFERENCES_CHANGED,sync);window.removeEventListener('storage',sync);};
 },[]);
 useEffect(()=>{
  const canvas=canvasRef.current;if(!canvas)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const coarse=window.matchMedia('(pointer: coarse)').matches;
  const count=coarse?20:42;
  canvas.dataset.flakes=String(count);
  canvas.dataset.motion=reduced?'reduced':'full';
  let width=0,height=0,dpr=1;
  const pile=createSnowPile();
  const makeFlake=(i,initial)=>({
   baseX:Math.random()*width,y:initial?Math.random()*height:-24,
   size:10+(i%5)*2,speed:34+((i*13)%56),drift:(i%2?1:-1)*(2+(i%5)),
   swayAmp:8+(i%4)*5,swaySpeed:.5+(i%5)*.17,phase:i*1.37,
   opacity:.46+(i%5)*.12,glyph:snowflakeGlyphs[i%snowflakeGlyphs.length],x:0
  });
  let flakes=[];
  const resize=()=>{
   // Size from the canvas element's own displayed box: the overlay is
   // position:fixed, so this is the box the browser actually paints into.
   // window.innerWidth/innerHeight track the visual viewport instead and
   // drift out of sync with it on Android Chrome (dynamic toolbar), which
   // left the bitmap scaled and frames only partly cleared.
   const box=canvas.getBoundingClientRect();
   width=Math.round(box.width)||window.innerWidth;
   height=Math.round(box.height)||window.innerHeight;
   dpr=Math.min(window.devicePixelRatio||1,coarse?1.25:1.5);
   canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
   ctx.setTransform(dpr,0,0,dpr,0,0);
   pile.resize(width);
   if(!flakes.length)flakes=Array.from({length:count},(_,i)=>makeFlake(i,true));
  };
  let raf=0,timer=0,scheduled=0,last=performance.now(),lastReport=0;
  const frame=now=>{
   const dt=Math.min(.05,(now-last)/1000);last=now;
   // Clear the full backing store in device pixels under an identity
   // transform: guaranteed to erase the whole previous frame (flakes and
   // pile) whatever size/transform state the canvas was left in.
   ctx.setTransform(1,0,0,1,0,0);
   ctx.clearRect(0,0,canvas.width,canvas.height);
   ctx.setTransform(dpr,0,0,dpr,0,0);
   const footer=document.querySelector('.site-footer');
   const rect=footer?footer.getBoundingClientRect():null;
   const footerVisible=!!rect&&rect.width>0&&Number.isFinite(rect.top)&&Number.isFinite(rect.left)&&Number.isFinite(rect.right)&&rect.top>40&&rect.top<height;
   if(!reduced)pile.settle(dt);
   for(const flake of flakes){
    const prevY=flake.y;
    if(!reduced){
     flake.y+=flake.speed*dt;
     flake.baseX+=flake.drift*dt;
     if(flake.baseX<-30)flake.baseX=width+30;
     if(flake.baseX>width+30)flake.baseX=-30;
    }
    flake.x=flake.baseX+Math.sin(now/1000*flake.swaySpeed+flake.phase)*flake.swayAmp;
    if(footerVisible&&flake.x>=rect.left+2&&flake.x<=rect.right-2){
     const surface=rect.top-pile.at(flake.x);
     if(prevY<surface&&flake.y>=surface){
      pile.accumulate(flake.x,flake.size,rect.width);
      Object.assign(flake,makeFlake(flakes.indexOf(flake),false));
      continue;
     }
    }
    if(flake.y>height+24)Object.assign(flake,makeFlake(flakes.indexOf(flake),false));
   }
   if(footerVisible){
    const gradient=ctx.createLinearGradient(0,rect.top-SNOW_PILE_MAX,0,rect.top+2);
    gradient.addColorStop(0,'rgba(255,255,255,.97)');
    gradient.addColorStop(1,'rgba(207,238,255,.94)');
    ctx.beginPath();
    ctx.moveTo(rect.left,rect.top+2);
    for(let x=rect.left;x<=rect.right;x+=pile.step)ctx.lineTo(x,rect.top-pile.at(x));
    ctx.lineTo(rect.right,rect.top-pile.at(rect.right));
    ctx.lineTo(rect.right,rect.top+2);
    ctx.closePath();
    ctx.fillStyle=gradient;ctx.fill();
    ctx.strokeStyle='rgba(159,212,238,.55)';ctx.lineWidth=1;ctx.stroke();
   }
   ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.shadowColor='rgba(0,0,0,.35)';ctx.shadowBlur=1;
   for(const flake of flakes){
    ctx.font=flake.size+'px Arial,sans-serif';
    ctx.fillStyle='rgba(255,255,255,'+flake.opacity+')';
    ctx.fillText(flake.glyph,flake.x,flake.y);
   }
   ctx.shadowBlur=0;
   if(now-lastReport>500){
    lastReport=now;
    canvas.dataset.pileMax=pile.maxValue().toFixed(2);
   }
   if(!reduced)schedule();
  };
  // requestAnimationFrame is the normal driver, but some Android webviews
  // pause/throttle it while the page is visible and timers still run,
  // which also froze the snow in one static frame. A short watchdog
  // drives the frame itself if RAF has not fired; the token makes sure
  // exactly one of the two runs each frame, and a hidden page stays
  // parked on the pending RAF instead of burning timers.
  const schedule=()=>{
   const id=++scheduled;
   raf=requestAnimationFrame(now=>{if(id===scheduled){clearTimeout(timer);frame(now);}});
   timer=setTimeout(()=>{if(id===scheduled&&document.visibilityState==='visible'){cancelAnimationFrame(raf);frame(performance.now());}},100);
  };
  const redraw=()=>{resize();if(reduced){last=performance.now();frame(last);}};
  resize();
  frame(performance.now());
  window.addEventListener('resize',redraw);
  // Android Chrome reports dynamic-toolbar size changes on the visual
  // viewport, not always as a window resize — follow both so the canvas
  // size can never go stale against what is on screen.
  window.visualViewport?.addEventListener('resize',redraw);
  if(reduced)window.addEventListener('scroll',redraw,{passive:true});
  return()=>{
   scheduled++;
   cancelAnimationFrame(raf);
   clearTimeout(timer);
   window.removeEventListener('resize',redraw);
   window.visualViewport?.removeEventListener('resize',redraw);
   window.removeEventListener('scroll',redraw);
  };
 },[reduced]);
 if(typeof document==='undefined')return null;
 return createPortal(<div className="xmas26-snow-overlay" aria-hidden="true" data-testid="winter-snow">
  <canvas ref={canvasRef} className="xmas26-snow-canvas"/>
 </div>,document.body);
}
function WinterDecor(){
 return <div className="xmas26-decor" aria-hidden="true">
  <div className="xmas26-lights">{Array.from({length:24},(_,i)=><i key={i} style={{'--light-color':['#ff9ab0','#fce5a0','#9be8ff','#a8edc6'][i%4]}}/>)}</div>
 </div>;
}
function useClock(){
 const [clock,setClock]=useState(Date.now);
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[]);
 return clock;
}
function ChristmasGiftChoice({game,act,clock,readOnly=false,guest=false,onSignIn}){
 const [picked,setPicked]=useState(null);
 const now=clock+(Number.isFinite(game?.adventClockOffset)?game.adventClockOffset:0);
 const phase=christmasGiftPhase(now);
 const chosen=christmasGiftPuppy(game?.christmasGiftChoice);
 const owned=new Set(Array.isArray(game?.unlockedPuppies)?game.unlockedPuppies:[]);
 useEffect(()=>{if(chosen)setPicked(null);},[chosen?.id]);
 const status=chosen
  ? 'You chose '+chosen.name+'! Claim your gift from game notifications. Merry Christmas from HarleyTG!'
  : phase==='upcoming'
   ? 'Opens December 25 at 12:00 AM UTC. Pick one puppy to keep — you can choose through December 31 at 11:59 PM UTC.'
   : phase==='ended'
    ? 'The Christmas gift choice closed December 31 at 11:59 PM UTC.'
    : guest
     ? 'Sign in to choose your Christmas puppy. You can pick through December 31 at 11:59 PM UTC.'
     : 'Pick one puppy to keep by December 31 at 11:59 PM UTC. Your gift goes to game notifications to claim.';
 return <section className="xmas26-panel xmas26-gift" aria-label="Christmas Day gift">
  <span className="xmas26-kicker">DECEMBER 25 · CHRISTMAS DAY GIFT</span>
  <h2><i className="fas fa-gift" aria-hidden="true"/> Choose Elf or Reindeer</h2>
  <p>{status}</p>
  <div className="xmas26-gift-pups">
   {CHRISTMAS_GIFT_PUPPIES.map(pup=>{
    const isChosen=chosen?.id===pup.id;
    const isOwned=owned.has(pup.id);
    const disabled=guest||readOnly||phase!=='active'||Boolean(chosen)||isOwned||picked!==null;
    return <article className="xmas26-gift-pup" key={pup.id} data-chosen={isChosen||undefined}>
     <PuppyArtwork id={pup.id} name={pup.name} uri={'/assets/transparent/v2/'+pup.asset+'.png'} size={120} lazy/>
     <h3>{pup.name}</h3>
     <p>{pup.description}</p>
     {isChosen
      ? <button className="xmas26-primary" type="button" onClick={()=>window.location.assign('/play?notifications=1')}>Claim in notifications</button>
      : <button className="xmas26-secondary" type="button" disabled={disabled}
         onClick={()=>{setPicked(pup.id);act({type:'claimChristmasGift',id:pup.id});}}>
         {isOwned?'Already yours':picked===pup.id?'Sending gift…':'Choose '+pup.name}
        </button>}
    </article>;
   })}
  </div>
  {guest&&phase!=='ended'&&<button className="xmas26-primary" type="button" onClick={onSignIn}>Sign in to choose</button>}
 </section>;
}
function GuestCalendar({onSignIn}){
 const clock=useClock();
 const [preferences,setPreferences]=useState(()=>loadWebPreferences());
 function act(action){
  if(action.type!=='setPreference')return;
  const next=updateWebPreference(preferences,action.name,action.value);
  saveWebPreferences(next);setPreferences(next);
 }
 return <><ChristmasGiftChoice game={{}} clock={clock} guest onSignIn={onSignIn}/>
  <WebAdventCalendar game={{...preferences,adventClaims:[]}} act={act} clock={clock} readOnly guest/>
  <button className="xmas26-primary" type="button" onClick={onSignIn}>Sign in to collect gifts</button></>;
}
function AccountCalendar(){
 const clock=useClock();
 const {state,act,account,syncStatus,refreshAccount}=useGame();
 const game=state.game;
 const readOnly=account?.gameplayWritable!==true||!Number.isFinite(game.adventClockOffset);
 return <><ChristmasGiftChoice game={game} act={act} clock={clock} readOnly={readOnly}/>
  <WebAdventCalendar game={game} act={act} clock={clock} readOnly={readOnly}/>
  {state.notice&&<p role="status">{state.notice}</p>}
  {syncStatus.errorCode&&<p role="status">Cloud sync: {syncStatus.errorCode}</p>}
  <button className="xmas26-secondary" type="button" onClick={()=>void refreshAccount()}>Refresh account rewards</button></>;
}
export default function Christmas2026({winterEffects=true}){
 const [collect,setCollect]=useState(()=>new URLSearchParams(window.location.search).get('collect')==='1');
 function requestSignIn(){
  const url=new URL(window.location.href);
  url.searchParams.set('collect','1');
  window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
  setCollect(true);
 }
 const [decor,setDecor]=useState(true);
 // Frost has a girl version: honor the same device-local Boy/Girl choice
 // ('pup-girl-version' map by puppy id) as PupDex and the game roster.
 const [girlFrost]=useState(()=>{try{return readGirlMapSync()['v2_frost']==='girl';}catch{return false;}});
 return <div className="xmas26-page" data-winter-decor={decor&&winterEffects}>
   {decor&&winterEffects&&<WinterDecor/>}
   <header className="xmas26-hero">
    <div className="xmas26-hero-copy">
     <span className="xmas26-kicker">PUPPY CLICKER · SEASONAL EVENT</span>
     <h1>Santa Paws Christmas 2026</h1>
     <p>December 1–25 · 25 festive gifts</p>
     <div className="xmas26-actions">
      <button className="xmas26-primary" type="button" onClick={()=>document.getElementById('xmas26-calendar')?.scrollIntoView({block:'start'})}><i className="fas fa-gift" aria-hidden="true"/> Calendar</button>
      {winterEffects&&<button className="xmas26-secondary" type="button" onClick={()=>setDecor(v=>!v)} aria-pressed={decor}>{decor?<><i className="fas fa-snowflake" aria-hidden="true"/> Hide winter effects</>:<><i className="fas fa-snowflake" aria-hidden="true"/> Show winter effects</>}</button>}
     </div>
    </div>
    <div className="xmas26-hero-scene">{decor&&winterEffects&&<><ChristmasTree className="xmas26-tree tree-left"/><ChristmasTree className="xmas26-tree tree-right"/><span className="xmas26-snowbank" aria-hidden="true"/></>}<PuppyArtwork id="santa" name="Santa Paws" uri="/assets/transparent/v1/v1_santa.png" size={100}/></div>
   </header>
   <section className="xmas26-stats" aria-label="Event rewards">
    <div><strong>25</strong><span>Gift doors</span></div>
    <div><strong>3</strong><span>Winter puppies</span></div>
    <div><strong><i className="fas fa-ticket" aria-hidden="true"/></strong><span>Upgrade tickets in doors</span></div>
    <div><strong><i className="fas fa-coins" aria-hidden="true"/></strong><span>Currency gifts in doors</span></div>
   </section>
   <div className="xmas26-layout">
    <div className="xmas26-calendar" id="xmas26-calendar">
     <WebAccountGate compact guestFallback={collect?null:<GuestCalendar onSignIn={requestSignIn}/>}>
      <AccountCalendar/>
     </WebAccountGate>
    </div>
    <aside className="xmas26-side">
     <section className="xmas26-panel"><span className="xmas26-kicker">DECEMBER 25</span><h2><i className="fas fa-gift" aria-hidden="true"/> Christmas jackpot</h2><div className="xmas26-jackpot-rewards"><div><strong><i className="fas fa-dog" aria-hidden="true"/></strong><span>Special puppy or Treats fallback</span></div></div><p>Open the final gift on Christmas Day, then claim it from game notifications.</p><p><a href="/play?notifications=1">Open game notifications</a> · <a href="/rewards">Rewards HQ</a></p></section>
     <section className="xmas26-panel"><h2>Event rules</h2><ul className="xmas26-rules-list"><li>Doors unlock at 00:00 UTC (midnight UTC — that can be the evening before in your local time; each door shows your local unlock time).</li><li>Catch up through December 31 at 11:59 PM UTC — missed doors stay open until then.</li><li>Elf or Reindeer choice: December 25 at 12:00 AM UTC through December 31 at 11:59 PM UTC (midnight UTC — that can be December 24 evening in your local time).</li><li>One reward per door. Claim each reward from game notifications, or use Claim All on the calendar to collect everything at once.</li><li><i className="fas fa-gift" aria-hidden="true"/> The Santa Hat accessory is free in the Shop (Pup Coins tab) — claim it and wear it on any puppy.</li></ul></section>
    </aside>
   </div>
   <section className="xmas26-collection"><div><span className="xmas26-kicker">PUPDEX COLLECTION</span><h2>Winter puppies</h2><p>Meet the seasonal catalog. Selected winter puppies can be awarded by opening Advent doors and claiming the notification.</p></div><div className="xmas26-pups">
    {puppies.map(p=><article className="xmas26-pup" key={p.id}><PuppyArtwork id={p.id} name={p.name} uri={p.id==='v2_frost'&&girlFrost?'/assets/girl/v2_frost_girl.png':'/assets/transparent/'+p.group+'/'+p.asset+'.png'} size={140} lazy/><h3>{p.name}</h3><p>{p.description}</p><button className="xmas26-secondary" type="button" onClick={()=>window.location.assign('/pupdex?pup='+encodeURIComponent(p.asset))}>View in PupDex</button></article>)}
   </div></section>
   <div className="xmas26-actions"><button className="xmas26-secondary" type="button" onClick={()=>window.location.assign('/play')}>Back to Puppy Clicker</button></div>
 </div>;
}
