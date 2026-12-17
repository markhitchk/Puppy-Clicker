import React,{useReducer} from "react";
import {portraitSources,portraitThumbnail} from "../native/web/portraitSources.js";
import {careTapBonus,cost,boneCost,format} from "../native/src/engine/game.js";
import {
 createHomePlayDemo,reduceHomePlayDemo,HOME_DEMO_PUPPIES,
 HOME_DEMO_UPGRADE,HOME_DEMO_GOAL,
} from "../lib/homePlayDemoState.js";

// A self-contained playable preview of /play. Do not mount NativeApp or the
// authenticated game here: the demo must never read/write a real player's save.
export default function HomePlayDemo({standalone=false}){
 const [game,dispatch]=useReducer(reduceHomePlayDemo,undefined,createHomePlayDemo);
 const puppy=HOME_DEMO_PUPPIES.find(p=>p.id===game.puppyStyle)||HOME_DEMO_PUPPIES[0];
 const tapGain=game.clickPower+careTapBonus(game);
 const upgradeTreats=cost(game,HOME_DEMO_UPGRADE);
 const upgradeBones=boneCost(HOME_DEMO_UPGRADE);
 const canUpgrade=game.treats>=upgradeTreats&&game.bones>=upgradeBones;
 const progress=Math.min(HOME_DEMO_GOAL,game.totalTaps);
 const resources=[
  ["fa-cookie","Treats",game.treats],
  ["fa-bone","Bones",game.bones],
  ["fa-coins","Pup Coins",game.pupCoins],
  ["fa-paw","Casino Chips",game.casinoChips],
 ];
 const demoTap=()=>dispatch({type:"tap",now:Date.now()});
 return <section className="home-section home-play-demo" id="try-play" aria-labelledby="home-demo-heading" data-testid="home-play-demo">
  <div className="home-play-demo__intro">
   <div><p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> TRY BEFORE YOU SIGN IN</p>
    <h2 id="home-demo-heading">{standalone?"Puppy Clicker · Play Demo":"Try Puppy Clicker right here"}</h2>
    <p>Tap a puppy, earn sample Treats, explore the roster and try an upgrade. This interactive preview uses the game's tap, care and shop rules.</p>
   </div>
   <span className="home-play-demo__badge">DEMO · NO LOGIN</span>
  </div>
  <div className="home-play-demo__window">
   <div className="home-play-demo__toolbar">
    <div className="home-play-demo__toolbar-title"><span aria-hidden="true"><i className="fas fa-paw"/></span><strong>Puppy Clicker</strong><span className="home-play-demo__toolbar-tag">Play preview</span></div>
    <a href="/play" className="home-play-demo__open pup-link-button">Open full game <span aria-hidden="true"><i className="fas fa-arrow-up-right-from-square"/></span></a>
   </div>
   <div className="home-play-demo__layout">
    <div className="home-play-demo__scene">
     <div className="home-play-demo__scene-heading"><div><h3>Play</h3><p>Tap your puppy and earn Treats.</p></div>
      <span className="home-play-demo__current">Current Puppy</span>
     </div>
     <div className="home-play-demo__portrait-wrap">
      <button type="button" className="home-play-demo__portrait" onClick={demoTap} aria-label={`Tap ${game.puppyName} to earn ${tapGain} demo Treats`}>
       <img {...portraitSources(puppy.id,puppy.image.replace("/assets/","/assets/transparent/"))} sizes="320px" alt={puppy.name} decoding="async" loading="eager" fetchPriority="high"/>
      </button>
      <div className="home-play-demo__orbit" aria-hidden="true"/>
     </div>
     <div className="home-play-demo__name">{game.puppyName}<small>{puppy.name} · Sample puppy</small></div>
     <div className="home-play-demo__energy"><span><i className="fas fa-heart" aria-hidden="true"/> Care bonus <strong>+{careTapBonus(game)} / tap</strong></span></div>
     <button type="button" className="home-play-demo__tap" onClick={demoTap}>
      <span aria-hidden="true"><i className="fas fa-paw"/></span> Tap {game.puppyName} <strong>+{format(tapGain)} <i className="fas fa-cookie" aria-hidden="true"/></strong>
     </button>
    </div>
    <aside className="home-play-demo__sidebar" aria-label="Sample game information">
     <div className="home-play-demo__panel">
      <h4>Resources</h4>
      <div className="home-play-demo__wallet">{resources.map(([icon,label,value])=>
       <div className="home-play-demo__wallet-item" key={label}><span aria-hidden="true"><i className={"fas "+icon}/></span><strong>{format(value)}</strong><small>{label}</small></div>
      )}</div>
     </div>
     <div className="home-play-demo__panel">
      <h4><i className="fas fa-bullseye" aria-hidden="true"/> Today's goals <small>Sample challenge</small></h4>
      <div className="home-play-demo__goal-label"><strong>Tap your puppy</strong><span>{progress}/{HOME_DEMO_GOAL}</span></div>
      <div className="home-play-demo__progress" role="progressbar" aria-label="Demo tap goal" aria-valuemin={0} aria-valuemax={HOME_DEMO_GOAL} aria-valuenow={progress}><span style={{width:100*progress/HOME_DEMO_GOAL+"%"}}/></div>
      <p>{progress===HOME_DEMO_GOAL?<><i className="fas fa-champagne-glasses" aria-hidden="true"/> Sample goal complete!</>:"Keep tapping to try a daily-style goal."}</p>
     </div>
     <div className="home-play-demo__panel home-play-demo__shop">
      <h4><i className="fas fa-bag-shopping" aria-hidden="true"/> Upgrade shop</h4>
      <div className="home-play-demo__upgrade"><div><strong><i className="fas fa-bone" aria-hidden="true"/> {HOME_DEMO_UPGRADE.name}</strong><small>{HOME_DEMO_UPGRADE.description} · Level {game.upgrades[HOME_DEMO_UPGRADE.id]}</small></div>
      <button type="button" onClick={()=>dispatch({type:"upgrade"})} disabled={!canUpgrade} aria-label={`Buy ${HOME_DEMO_UPGRADE.name} for ${upgradeTreats} Treats and ${upgradeBones} Bones`}>Buy · {format(upgradeTreats)} <i className="fas fa-cookie" aria-hidden="true"/> + {upgradeBones} <i className="fas fa-bone" aria-hidden="true"/></button></div>
      {!canUpgrade?<p className="home-play-demo__hint">Need {Math.max(0,upgradeTreats-game.treats)} more Treats{game.bones<upgradeBones?" and "+(upgradeBones-game.bones)+" more Bones":""} — keep tapping!</p>:null}
     </div>
     <div className="home-play-demo__panel home-play-demo__care">
      <h4><i className="fas fa-heart" aria-hidden="true"/> Pup Care Status</h4>
      <div className="home-play-demo__care-row"><span>Happiness</span><strong>{game.happiness}%</strong></div>
      <div className="home-play-demo__progress"><span style={{width:game.happiness+"%"}}/></div>
      <div className="home-play-demo__care-row"><span>Energy</span><strong>{game.energy}%</strong></div>
      <div className="home-play-demo__progress"><span style={{width:game.energy+"%"}}/></div>
      <button type="button" disabled={game.energy>=100} onClick={()=>dispatch({type:"rest"})}><i className="fas fa-bed" aria-hidden="true"/> Rest puppy (+30 energy)</button>
     </div>
    </aside>
   </div>
   <div className="home-play-demo__bottom">
    <div className="home-play-demo__roster"><strong><i className="fas fa-dog" aria-hidden="true"/> Switch puppy</strong>
     <div className="home-play-demo__puppies">{HOME_DEMO_PUPPIES.map(p=>
      <button key={p.id} type="button" aria-label={`Play with ${p.name}`} aria-pressed={p.id===game.puppyStyle} className={p.id===game.puppyStyle?"selected":""}
       onClick={()=>dispatch({type:"switch",id:p.id,now:Date.now()})}>
       <img src={portraitThumbnail(p.id)||p.image.replace("/assets/","/assets/transparent/")} alt="" loading="lazy" decoding="async"/>
       <span>{p.name.split(" / ")[0]}</span>
      </button>
     )}</div>
    </div>
    <button type="button" className="home-play-demo__reset" title="Starts the demo over: Treats, upgrades, care and goals reset. Nothing outside the demo is affected." onClick={()=>dispatch({type:"reset"})}><i className="fas fa-rotate-left" aria-hidden="true"/> Reset demo</button>
   </div>
  </div>
  <div className="home-play-demo__footer">
   <p><strong><i className="fas fa-lock" aria-hidden="true"/> Demo only.</strong> All Treats, upgrades and puppy care here are temporary and stay on this page. No Pup Account is needed or changed, and demo progress is never saved.</p>
   <div className="home-play-demo__footer-actions">{!standalone?<a href="/demo" className="cta cta-secondary"><i className="fas fa-gamepad" aria-hidden="true"/> Open demo page</a>:<a href="/" className="cta cta-secondary"><i className="fas fa-arrow-left" aria-hidden="true"/> Homepage</a>}<a href="/play" className="cta cta-primary"><i className="fas fa-paw" aria-hidden="true"/> Play the full game</a><a href="/settings" className="cta cta-secondary"><i className="fas fa-gear" aria-hidden="true"/> Browser settings</a><a href="/pupdex" className="cta cta-secondary"><i className="fas fa-dog" aria-hidden="true"/> PupDex</a><a href="/help" className="cta cta-secondary">Help</a></div>
  </div>
 </section>;
}
