import React,{useEffect,useReducer,useRef,useState} from "react";
import PupOverlay from "../game/src/components/PupOverlay.jsx";
import {portraitSources,portraitThumbnail} from "../game/web/portraitSources.js";
import {
 careTapBonus,cost,boneCost,ticketCost,format,level,UPGRADE_PREREQUISITES,UPGRADES,
} from "../game/src/engine/game.js";
import {ACCESSORY_ART,ACCESSORY_PLACEMENT} from "../game/src/assets/accessories.js";
import {
 createHomePlayDemo,reduceHomePlayDemo,HOME_DEMO_PUPPIES,
 HOME_DEMO_UPGRADES,HOME_DEMO_GOAL,HOME_DEMO_ACCESSORIES,HOME_DEMO_WALK_MS,
} from "../lib/homePlayDemoState.js";
import {ChristmasLightsArc,ChristmasTreeDecor} from "../components/ChristmasDecor.jsx";
import {NewYearLightsArc} from "../components/NewYearDecor.jsx";
import {huntOpen,localTimeZone} from "../lib/newYear.js";

const UPGRADE_ICONS={
 better_treats:"fa-bone",chew_toy:"fa-baseball",golden_bowl:"fa-bowl-food",
 playmate:"fa-dog",dog_park_crew:"fa-tree",treat_factory:"fa-industry",
};
const ACCESSORY_ICONS={
 None:"fa-ban",Bandana:"fa-shirt",Bow:"fa-ribbon",Crown:"fa-crown","Santa Hat":"fa-hat-wizard","2027 Party Hat":"fa-champagne-glasses","Star Glasses":"fa-glasses",
};
// Disabled rules mirror care() in the engine exactly.
const CARE_ACTIONS=[
 {kind:"feed",icon:"fa-bowl-food",label:"Feed",detail:"20 Treats · +25 fullness",
  disabled:g=>g.treats<20||g.fullness>=100},
 {kind:"play",icon:"fa-baseball",label:"Play",detail:"1 Bone · +20 happiness, -12 energy",
  disabled:g=>g.bones<1||g.energy<12||(g.happiness>=100&&g.bond>=100)},
 {kind:"wash",icon:"fa-soap",label:"Clean",detail:"10 Treats · +35 cleanliness",
  disabled:g=>g.treats<10||g.cleanliness>=100},
 {kind:"rest",icon:"fa-bed",label:"Rest",detail:"Free · +30 energy",
  disabled:g=>g.energy>=100},
 {kind:"cuddle",icon:"fa-heart",label:"Cuddle",detail:"Free · +8 happiness, +2 bond",
  disabled:g=>g.happiness>=100&&g.bond>=100},
];
const CARE_STATS=[
 ["Happiness","happiness"],["Energy","energy"],["Fullness","fullness"],
 ["Cleanliness","cleanliness"],["Bond","bond"],
];
// Dedicated mobile screens mirroring the full game's bottom tabs. Screen
// state is in-memory only; desktop keeps the single-page layout (the tab
// bar lives inside the demo window; per-screen filtering is in the
// mobile stylesheet).
const DEMO_SCREENS=[
 ["play","Play","fa-paw"],["puppies","Puppies","fa-dog"],
 ["shop","Shop","fa-bag-shopping"],["rewards","Rewards","fa-gift"],
 ["more","More","fa-ellipsis"],
];

// A self-contained playable preview of /play. Do not mount NativeApp or the
// authenticated game here: the demo must never read/write a real player's save.
export default function HomePlayDemo({standalone=false,christmasDecor=false,newYearDecor=false}){
 const goldenHunt=huntOpen(Date.now(),localTimeZone());
 const [game,dispatch]=useReducer(reduceHomePlayDemo,undefined,createHomePlayDemo);
 const [now,setNow]=useState(()=>Date.now());
 const [screen,setScreen]=useState("play");
 const overlayRef=useRef(null);
 const [careSerial,setCareSerial]=useState(0);
 const [narrow,setNarrow]=useState(()=>typeof window!=="undefined"&&window.innerWidth<=650);
 useEffect(()=>{
  const onResize=()=>setNarrow(window.innerWidth<=650);
  window.addEventListener("resize",onResize);
  return()=>window.removeEventListener("resize",onResize);
 },[]);
 const demoCare=kind=>{dispatch({type:"care",kind});setCareSerial(n=>n+1);};
 const puppy=HOME_DEMO_PUPPIES.find(p=>p.id===game.puppyStyle)||HOME_DEMO_PUPPIES[0];
 const tapGain=game.clickPower+careTapBonus(game);
 const progress=Math.min(HOME_DEMO_GOAL,game.totalTaps);
 const resources=[
  ["fa-cookie","Treats",game.treats],
  ["fa-bone","Bones",game.bones],
  ["fa-ticket","Rare tickets",game.ticketInventory.RARE||0],
  ["fa-ticket","Epic tickets",game.ticketInventory.EPIC||0],
 ];
 const demoTap=()=>dispatch({type:"tap",now:Date.now()});
 const accArt=ACCESSORY_ART[game.accessory],accPlace=ACCESSORY_PLACEMENT[game.accessory];
 const walkSecondsLeft=game.parkActive?Math.max(0,Math.ceil((game.parkReadyAtMs-now)/1000)):0;
 const walkReady=game.parkActive&&walkSecondsLeft<=0;
 const walkReward=250+level(game)*50;
 useEffect(()=>{
  if(!game.parkActive)return;
  setNow(Date.now());
  const timer=setInterval(()=>setNow(Date.now()),250);
  return()=>clearInterval(timer);
 },[game.parkActive,game.parkReadyAtMs]);
 const screenLabel=DEMO_SCREENS.find(([id])=>id===screen)?.[1]||"Play";
 const resetDemo=()=>{dispatch({type:"reset"});setScreen("play");};
 return <section className="home-section home-play-demo" id="try-play" aria-labelledby="home-demo-heading" data-testid="home-play-demo" data-screen={screen}>
  <div className="home-play-demo__intro">
   <div><p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> TRY BEFORE YOU SIGN IN</p>
    <h2 id="home-demo-heading">{standalone?"Puppy Clicker · Play Demo":"Try Puppy Clicker right here"}</h2>
    <p>Tap a puppy, earn sample Treats, try the upgrade tiers, Pup Care, a walk and free accessory try-on. This interactive preview uses the game's real tap, care and shop rules with a seeded sample wallet.</p>
   </div>
   <span className="home-play-demo__badge">DEMO · NO LOGIN</span>
  </div>
  <div className="home-play-demo__window" style={{position:"relative"}}>
   <div className="home-play-demo__toolbar">
    <div className="home-play-demo__toolbar-title"><span aria-hidden="true"><i className="fas fa-paw"/></span><strong>Puppy Clicker</strong><span className="home-play-demo__toolbar-tag">Play preview</span><span className="home-play-demo__toolbar-screen">{screenLabel}</span></div>
    <button type="button" className="home-play-demo__open pup-link-button" onClick={()=>overlayRef.current?.startGuide()}>Guide</button>
    <button type="button" className="home-play-demo__open pup-link-button" onClick={()=>overlayRef.current?.startHunt()}>Paw Hunt</button>
    <a href="/play" className="home-play-demo__open pup-link-button">Open full game <span aria-hidden="true"><i className="fas fa-arrow-up-right-from-square"/></span></a>
   </div>
   <div className="home-play-demo__layout">
    <div className="home-play-demo__scene" data-overlay-target="demo-scene">
     {!newYearDecor&&christmasDecor&&<ChristmasTreeDecor className="pup-xmas-demo-tree"/>}
     <div className="home-play-demo__scene-heading"><div><h3>Play</h3><p>Tap your puppy and earn Treats.</p></div>
      <span className="home-play-demo__current">Current Puppy</span>
     </div>
     <div className="home-play-demo__portrait-wrap">
      {newYearDecor?<NewYearLightsArc className="pup-ny-demo-arc"/>:christmasDecor&&<ChristmasLightsArc className="pup-xmas-demo-arc"/>}
      <button type="button" className="home-play-demo__portrait" data-overlay-target="puppy-tap-target" onClick={demoTap} aria-label={`Tap ${game.puppyName} to earn ${tapGain} demo Treats`}>
       <img className="home-play-demo__puppy-art" {...portraitSources(puppy.id,puppy.image.replace("/assets/","/assets/transparent/"))} sizes="320px" alt={puppy.name} decoding="async" loading="eager" fetchPriority="high"/>
       {accArt&&accPlace?<img className="home-play-demo__accessory-art" src={accArt.uri} alt="" aria-hidden="true" decoding="async"
        style={{left:accPlace.left,top:accPlace.top,width:accPlace.width,aspectRatio:accPlace.aspect,transform:`rotate(${accPlace.rotate})`}}/>:null}
      </button>
      <div className="home-play-demo__orbit" aria-hidden="true"/>
     </div>
     <div className="home-play-demo__name">{game.puppyName}<small>{puppy.name} · Sample puppy</small></div>
     <div className="home-play-demo__energy" data-overlay-target="play-energy"><span><i className="fas fa-heart" aria-hidden="true"/> Care bonus <strong>+{careTapBonus(game)} / tap</strong></span>
      {game.activeBonus>0?<span><i className="fas fa-bolt" aria-hidden="true"/> Active bonus <strong>+{format(game.activeBonus)} every 10 taps</strong></span>:null}</div>
     <button type="button" className="home-play-demo__tap" onClick={demoTap}>
      <span aria-hidden="true"><i className="fas fa-paw"/></span> Tap {game.puppyName} <strong>+{format(tapGain)} <i className="fas fa-cookie" aria-hidden="true"/></strong>
     </button>
     <div className="home-play-demo__accessories" data-overlay-target="accessory-picker">
      <strong><i className="fas fa-ribbon" aria-hidden="true"/> Accessory try-on <small>Free in demo</small></strong>
      <div className="home-play-demo__accessory-row">{HOME_DEMO_ACCESSORIES.map(name=>
       <button key={name} type="button" aria-pressed={game.accessory===name}
        className={game.accessory===name?"selected":""}
        onClick={()=>dispatch({type:"accessory",name})}>
        <i className={"fas "+ACCESSORY_ICONS[name]} aria-hidden="true"/> {name}
       </button>)}
      </div>
     </div>
    </div>
    <aside className="home-play-demo__sidebar" aria-label="Sample game information">
     <div className="home-play-demo__panel home-play-demo__wallet-panel" data-overlay-target="resource-strip" data-testid="demo-wallet">
      <h4>Sample wallet</h4>
      <div className="home-play-demo__wallet">{resources.map(([icon,label,value])=>
       <div className="home-play-demo__wallet-item" key={label}><span aria-hidden="true"><i className={"fas "+icon}/></span><strong>{format(value)}</strong><small>{label}</small></div>
      )}</div>
      <p>Seeded for the demo so every tier below can be tried. The full game earns these as you play.</p>
     </div>
     <div className="home-play-demo__panel home-play-demo__goal-panel" data-overlay-target="demo-goal" data-testid="rewards-screen">
      <h4><span><i className="fas fa-bullseye" aria-hidden="true"/> Today's goals</span> <small>Sample challenge</small></h4>
      <div className="home-play-demo__goal-label"><strong>Tap your puppy</strong><span>{progress}/{HOME_DEMO_GOAL}</span></div>
      <div className="home-play-demo__progress" role="progressbar" aria-label="Demo tap goal" aria-valuemin={0} aria-valuemax={HOME_DEMO_GOAL} aria-valuenow={progress}><span style={{width:100*progress/HOME_DEMO_GOAL+"%"}}/></div>
      <p>{progress===HOME_DEMO_GOAL?<><i className="fas fa-champagne-glasses" aria-hidden="true"/> Sample goal complete!</>:"Keep tapping to try a daily-style goal."}</p>
     </div>
     <div className="home-play-demo__panel home-play-demo__shop" data-overlay-target="demo-shop" data-testid="shop-screen">
      <h4><span><i className="fas fa-bag-shopping" aria-hidden="true"/> Upgrade shop</span> <small>Sample tiers</small></h4>
      <div className="home-play-demo__upgrades">{HOME_DEMO_UPGRADES.map(upgrade=>{
       const treats=cost(game,upgrade),bones=boneCost(upgrade),tickets=ticketCost(game,upgrade);
       const prereqId=UPGRADE_PREREQUISITES[upgrade.id];
       const locked=prereqId&&(game.upgrades[upgrade.id]||0)<1&&(game.upgrades[prereqId]||0)<1;
       const prereqName=prereqId?UPGRADES.find(u=>u.id===prereqId)?.name:prereqId;
       const canBuy=!locked&&game.treats>=treats&&game.bones>=bones
        &&(!upgrade.rarity||(game.ticketInventory[upgrade.rarity]||0)>=tickets);
       return <div className="home-play-demo__upgrade" key={upgrade.id}>
        <div><strong><i className={"fas "+UPGRADE_ICONS[upgrade.id]} aria-hidden="true"/> {upgrade.name}</strong>
         <small>{upgrade.description} · Level {game.upgrades[upgrade.id]||0}</small>
         {locked?<small className="home-play-demo__locked"><i className="fas fa-lock" aria-hidden="true"/> Buy {prereqName} first</small>:null}
        </div>
        <button type="button" disabled={!canBuy}
         onClick={()=>dispatch({type:"upgrade",id:upgrade.id})}
         aria-label={`Buy ${upgrade.name} for ${treats} Treats, ${bones} Bones${tickets?` and ${tickets} ${upgrade.rarity} tickets`:""}`}>
         Buy · {format(treats)} <i className="fas fa-cookie" aria-hidden="true"/> + {bones} <i className="fas fa-bone" aria-hidden="true"/>
         {tickets?<> + {tickets} <i className="fas fa-ticket" aria-hidden="true"/></>:null}
        </button>
       </div>;
      })}</div>
      <p>Tap your puppy or finish a walk to earn more Treats for the next tier.</p>
     </div>
     <div className="home-play-demo__panel home-play-demo__care" data-overlay-target="demo-care" data-testid="more-care">
      <h4><span><i className="fas fa-heart" aria-hidden="true"/> Pup Care</span></h4>
      <div data-overlay-target="care-stats">
      {CARE_STATS.map(([label,key])=><React.Fragment key={key}>
       <div className="home-play-demo__care-row"><span>{label}</span><strong>{game[key]}%</strong></div>
       <div className="home-play-demo__progress"><span style={{width:game[key]+"%"}}/></div>
      </React.Fragment>)}
      </div>
      <div className="home-play-demo__care-actions" data-overlay-target="care-actions">{CARE_ACTIONS.map(action=>
       <button key={action.kind} type="button" disabled={action.disabled(game)}
        data-overlay-target={"care-"+action.kind}
        onClick={()=>demoCare(action.kind)}
        aria-label={`${action.label} your puppy: ${action.detail}`}>
        <i className={"fas "+action.icon} aria-hidden="true"/> {action.label}<small>{action.detail}</small>
       </button>)}
      </div>
     </div>
     <div className="home-play-demo__panel home-play-demo__walk" data-overlay-target="demo-walk">
      <h4><span><i className="fas fa-person-walking" aria-hidden="true"/> Go for a walk</span> <small>Demo: {HOME_DEMO_WALK_MS/1000}s</small></h4>
      <p>{game.parkActive
        ?walkReady?`${game.puppyName} is back from the walk!`
         :`${game.puppyName} is out walking… back in ${walkSecondsLeft}s.`
        :`Send ${game.puppyName} to the park (-20 energy) and claim ${format(walkReward)} Treats on return. The full game walk takes 60s.`}</p>
      {game.parkActive
       ?<button type="button" disabled={!walkReady}
         onClick={()=>dispatch({type:"walk-claim",now:Date.now()})}>
         <i className="fas fa-gift" aria-hidden="true"/> {walkReady?`Claim ${format(walkReward)} Treats`:`Walking… ${walkSecondsLeft}s`}
        </button>
       :<button type="button" disabled={game.energy<20}
         onClick={()=>dispatch({type:"walk-start",now:Date.now()})}>
         <i className="fas fa-person-walking" aria-hidden="true"/> {game.energy<20?"Too tired to walk (needs 20 energy)":"Start walk"}
        </button>}
     </div>
    </aside>
   </div>
   <div className="home-play-demo__bottom">
    <div className="home-play-demo__roster" data-overlay-target="demo-roster" data-testid="current-puppy-hero"><strong><i className="fas fa-dog" aria-hidden="true"/> Switch puppy</strong>
     <div className="home-play-demo__puppies">{HOME_DEMO_PUPPIES.map(p=>
      <button key={p.id} type="button" aria-label={`Play with ${p.name}`} aria-pressed={p.id===game.puppyStyle} className={p.id===game.puppyStyle?"selected":""}
       onClick={()=>dispatch({type:"switch",id:p.id,now:Date.now()})}>
       <img src={portraitThumbnail(p.id)||p.image.replace("/assets/","/assets/transparent/")} alt="" loading="lazy" decoding="async"/>
       <span>{p.name.split(" / ")[0]}</span>
      </button>
     )}</div>
    </div>
    <button type="button" className="home-play-demo__reset" title="Starts the demo over: Treats, upgrades, care, walk, accessories and goals reset. Nothing outside the demo is affected." onClick={resetDemo}><i className="fas fa-rotate-left" aria-hidden="true"/> Reset demo</button>
   </div>
   <nav className="home-play-demo__tabbar" aria-label="Demo screens">
    {DEMO_SCREENS.map(([id,label,icon])=>
     <button key={id} type="button" className={screen===id?"selected":""}
      aria-pressed={screen===id} aria-current={screen===id?"page":undefined}
      onClick={()=>setScreen(id)}>
      <i className={"fas "+icon} aria-hidden="true"/><span>{label}</span>
      {walkReady&&(id==="rewards"||id==="more")
       ?<span className="home-play-demo__tab-dot" aria-label="Walk reward ready"/>:null}
     </button>)}
   </nav>
   <PupOverlay ref={overlayRef} surface="demo" game={game}
    puppyName={game.puppyName} screen={narrow?screen:"all"}
    navigateTo={dest=>{if(dest?.screen)setScreen(dest.screen);}}
    performCare={demoCare} careSerial={careSerial}
    flags={{walkReady,unclaimedRewards:progress===HOME_DEMO_GOAL,
     affordableUpgrade:HOME_DEMO_UPGRADES.some(u=>game.treats>=cost(game,u)&&game.bones>=boneCost(u))}}
    helpEnabled quiet={false} blocked={false}
    persistence={null}
    huntKind={goldenHunt?"golden":"daily"}
    demoReward={()=>dispatch({type:"hunt-reward",amount:goldenHunt?270:100})}
    onFinishCta={()=>{window.location.assign("/play");}}
    bottomInset={narrow?76:16} autoGuide/>
  </div>
  <div className="home-play-demo__footer">
   <p><strong><i className="fas fa-lock" aria-hidden="true"/> Demo only.</strong> All Treats, upgrades, puppy care, walks and accessory try-on here are temporary samples that stay on this page. No Pup Account is needed or changed, nothing is unlocked, and demo progress is never saved.</p>
   <div className="home-play-demo__footer-actions">{!standalone?<a href="/demo" className="cta cta-secondary"><i className="fas fa-gamepad" aria-hidden="true"/> Open demo page</a>:<a href="/" className="cta cta-secondary"><i className="fas fa-arrow-left" aria-hidden="true"/> Homepage</a>}<a href="/play" className="cta cta-primary"><i className="fas fa-paw" aria-hidden="true"/> Play the full game</a><a href="/settings" className="cta cta-secondary"><i className="fas fa-gear" aria-hidden="true"/> Browser settings</a><a href="/pupdex" className="cta cta-secondary"><i className="fas fa-dog" aria-hidden="true"/> PupDex</a><a href="/help" className="cta cta-secondary">Help</a></div>
  </div>
 </section>;
}
