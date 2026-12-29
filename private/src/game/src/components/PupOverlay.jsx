import React,{forwardRef,useCallback,useEffect,useImperativeHandle,useRef,useState} from 'react';
import {Platform,Pressable,Text,View} from 'react-native';
import GameIcon from './GameIcon.jsx';
import {colors as C} from '../theme.js';
import {claimPopup,releasePopup,subscribePopupQueue} from '../../../lib/popupQueue.js';
import {
 GUIDE_STEPS,guideStepBody,guideStepTarget,nextChapterStart,
 clampRingRect,placeOverlayCard,
 PAW_HUNT_COUNT,PAW_HUNT_REWARD_TREATS,huntSpots,huntStateForDay,freshHuntState,
 GOLDEN_PAW_HUNT_COUNT,GOLDEN_PAW_HUNT_REWARD_TREATS,goldenHuntSpots,freshGoldenHuntState,
 HELP_TIPS,evaluateHelp,snoozeHelp,markHelpShown,freshHelpState,
 shouldAutoShowGuide,
} from '../engine/overlay.js';

// One overlay engine for /demo, /play and Android: dim + spotlight ring on
// the real target + glass card (guide), clue card + hidden gold paw
// (Paw Hunt), and "Need help?" dialogs. Rendering is React Native
// primitives so the shared tree stays RN-safe; target measurement is a
// web adapter (DOM query by overlay-target/testID) and native falls back
// to a card-only presentation with screen-anchored paws until a native
// ref registry exists. The ring/card never block the highlighted target:
// the dim is a box-shadow with pointerEvents none, so taps are never lost.
//
// Parents supply an adapter: navigation, care actions, persistence
// (Player Cache in /play, null = in-memory demo), hunt reward claim, and
// the current screen id. One mode at a time; help tips queue behind a
// running guide/hunt, and the whole overlay claims popupQueue so it never
// stacks with QoL notices / the Web App install banner.

const OWNER='pup-overlay';
const isWeb=Platform.OS==='web';

function measureTarget(root,targetId){
 if(!isWeb||!root||!targetId||typeof document==='undefined')return null;
 try{
  const rootRect=root.getBoundingClientRect();
  const nodes=document.querySelectorAll(
   '[data-overlay-target="'+targetId+'"],[data-testid="'+targetId+'"]');
  let best=null;
  for(const node of nodes){
   const r=node.getBoundingClientRect();
   if(r.width<4||r.height<4)continue;
   const rect={x:r.left-rootRect.left,y:r.top-rootRect.top,
    width:r.width,height:r.height,node};
   // Visible area inside the overlay root wins, so a duplicate target
   // on a hidden/off-screen panel never beats the one on screen.
   const vx=Math.max(0,Math.min(rect.x+rect.width,rootRect.width)-Math.max(rect.x,0));
   const vy=Math.max(0,Math.min(rect.y+rect.height,rootRect.height)-Math.max(rect.y,0));
   rect.visible=vx*vy;
   if(!best||rect.visible>best.visible)best=rect;
  }
  return best;
 }catch{return null;}
}

const PupOverlay=forwardRef(function PupOverlay(props,ref){
 const {surface='play',game,puppyName='your puppy',screen,navigateTo,
  performCare,flags={},helpEnabled=true,quiet=false,blocked=false,
  parentalNoWaiting=false,locks={},persistence=null,huntStart,huntClaim,huntKind='daily',
  demoReward,onGuideFinished,onFinishCta,bottomInset=76,reducedMotion=false,
  careSerial=0,autoGuide=false,thumbUri=null}=props;
 const rootRef=useRef(null);
 const [size,setSize]=useState({width:0,height:0});
 const [mode,setMode]=useState(null); // 'guide'|'hunt'|'help'|'help-spotlight'
 const [step,setStep]=useState(0);
 const [tip,setTip]=useState(null);
 const [hint,setHint]=useState(false);
 const [claimState,setClaimState]=useState(''); // ''|claiming|claimed|pending|already
 const [claimedQueue,setClaimedQueue]=useState(false);
 const [rect,setRect]=useState(null);
 const [cardHeight,setCardHeight]=useState(210);
 const [pawRect,setPawRect]=useState(null);
 const savedRef=useRef(null);
 if(savedRef.current===null){
  let loaded=null;
  try{loaded=persistence?.load?.()||null;}catch{loaded=null;}
  savedRef.current={
   guide:loaded?.guide||{status:'',step:0},
   hunt:huntKind==='golden'
    ?(loaded?.goldenHunt?.day==='golden-2027'?loaded.goldenHunt:freshGoldenHuntState())
    :surface==='demo'
     ?(loaded?.hunt||{day:'demo',found:[],claimed:false,pendingClaim:false,startedAt:0})
     :huntStateForDay(loaded?.hunt),
   help:loaded?.help||freshHelpState(),
  };
 }
 const [hunt,setHunt]=useState(savedRef.current.hunt);
 const huntKey=huntKind==='golden'?'goldenHunt':'hunt';
 const helpRef=useRef(savedRef.current.help);
 const modeRef=useRef(null);modeRef.current=mode;
 const returnedRef=useRef(true);
 const careSerialRef=useRef(careSerial);

 const persistenceRef=useRef(persistence);persistenceRef.current=persistence;
 // Stable identity: callers pass a fresh persistence object every render,
 // and timer effects depend on save.
 const save=useCallback(patch=>{
  savedRef.current={...savedRef.current,...patch};
  try{persistenceRef.current?.save?.(savedRef.current);}catch{}
 },[]);
 const saveHunt=useCallback(value=>save({[huntKey]:value}),[save,huntKey]);

 // Snow/decor pauses while any overlay mode is open (body flag read by
 // Christmas2026.css) so flakes never render over card text.
 useEffect(()=>{
  if(!isWeb||!mode||!claimedQueue)return undefined;
  document.body.dataset.pupOverlay=mode;
  return()=>{delete document.body.dataset.pupOverlay;};
 },[mode,claimedQueue]);

 // Demo window is taller than the viewport: keep the card itself in
 // view after each step/mode change.
 useEffect(()=>{
  if(!isWeb||!mode||!claimedQueue)return undefined;
  const timer=setTimeout(()=>{
   const card=document.querySelector('[data-testid="pup-overlay-card"]');
   if(!card)return;
   const r=card.getBoundingClientRect();
   if(r.top<8||r.bottom>window.innerHeight-8){
    try{card.scrollIntoView({block:'center',
     behavior:reducedMotion?'auto':'smooth'});}catch{}
   }
  },420);
  return()=>clearTimeout(timer);
 },[mode,claimedQueue,step,tip,reducedMotion]);

 // popupQueue: one popup at a time sitewide. Cookie/auth/parental/ban
 // surfaces are handled by the parent via `blocked`; here we only claim
 // while a mode is active and wait our turn otherwise.
 useEffect(()=>{
  if(!mode){releasePopup(OWNER);setClaimedQueue(false);return undefined;}
  const tryClaim=()=>setClaimedQueue(claimPopup(OWNER));
  tryClaim();
  const unsub=subscribePopupQueue(tryClaim);
  return()=>{unsub();releasePopup(OWNER);};
 },[mode]);

 const goToStep=useCallback(index=>{
  const clamped=Math.max(0,Math.min(GUIDE_STEPS.length-1,index));
  setStep(clamped);
  save({guide:{status:'active',step:clamped}});
  const target=GUIDE_STEPS[clamped];
  navigateTo?.(surface==='demo'?{screen:target.demo.screen}:target.play);
 },[navigateTo,surface,save]);

 const startGuide=useCallback((fromStep=0)=>{
  setTip(null);setMode('guide');goToStep(fromStep);
 },[goToStep]);

 const finishGuide=useCallback((status='done')=>{
  save({guide:{status,step:0}});
  setMode(null);
  onGuideFinished?.(status);
 },[save,onGuideFinished]);

 const startHunt=useCallback(()=>{
  setTip(null);setClaimState(hunt.claimed?'already':'');
  setMode('hunt');
  if(surface!=='demo'&&!hunt.claimed){
   const started={...hunt,startedAt:hunt.startedAt||Date.now()};
   setHunt(started);saveHunt(started);
   // Server records the start so the claim can enforce a minimum hunt
   // time; failure here never blocks play, the claim path reports it.
   Promise.resolve(huntStart?.()).catch(()=>{});
  }
 },[hunt,surface,saveHunt,huntStart]);

 const showTip=useCallback((need,force=false)=>{
  const def=HELP_TIPS[need];
  if(!def)return false;
  if(!force&&(!helpEnabled||quiet||blocked))return false;
  if(modeRef.current)return false;
  helpRef.current=markHelpShown(helpRef.current,need);
  save({help:helpRef.current});
  setTip({...def,value:game?.[def.stat]});
  setMode('help');
  return true;
 },[helpEnabled,quiet,blocked,game,save]);

 useImperativeHandle(ref,()=>({
  startGuide:()=>startGuide(0),
  startHunt,
  showTip:(need)=>showTip(need,true),
  isActive:()=>Boolean(modeRef.current),
 }),[startGuide,startHunt,showTip]);

 // Guide auto-show once for new players; veterans with no record are
 // marked done silently. Demo auto-shows per session (in-memory only).
 const autoTriedRef=useRef(false);
 useEffect(()=>{
  if(autoTriedRef.current||!autoGuide||blocked)return;
  autoTriedRef.current=true;
  const record=savedRef.current.guide;
  if(surface==='demo'){startGuide(0);return;}
  if(shouldAutoShowGuide(record.status?record:null,game)){
   // No cleanup clear: `game` identity changes on every tick, and clearing
   // here would cancel the one auto-show attempt before it fires.
   setTimeout(()=>{if(!modeRef.current)startGuide(0);},900);
   return undefined;
  }
  if(!record.status)save({guide:{status:'done',step:0}});
  return undefined;
 },[autoGuide,blocked,surface,game,startGuide,save]);

 // Care-action step advances by doing.
 useEffect(()=>{
  if(careSerial===careSerialRef.current)return;
  careSerialRef.current=careSerial;
  if(mode==='guide'&&GUIDE_STEPS[step]?.requires==='care'){
   if(step<GUIDE_STEPS.length-1)goToStep(step+1);
  }
 },[careSerial,mode,step,goToStep]);

 // Contextual help evaluation on the care tick cadence (and faster in
 // the demo so it teaches). Blocked surfaces: casino/gacha/chat/auth/
 // parental are the parent's call via `blocked`.
 const helpPropsRef=useRef({});
 helpPropsRef.current={game,flags,quiet,blocked,parentalNoWaiting,helpEnabled};
 useEffect(()=>{
  if(!helpEnabled)return undefined;
  const evaluate=()=>{
   const p=helpPropsRef.current;
   if(modeRef.current||p.blocked)return;
   const result=evaluateHelp({game:p.game,surface,state:helpRef.current,flags:p.flags,
    enabled:p.helpEnabled,quiet:p.quiet,blocked:p.blocked,
    parentalNoWaiting:p.parentalNoWaiting,
    returned:returnedRef.current});
   returnedRef.current=false;
   helpRef.current=result.state;
   save({help:result.state});
   if(result.tip){
    helpRef.current=markHelpShown(helpRef.current,result.tip.need);
    save({help:helpRef.current});
    setTip(result.tip);setMode('help');
   }
  };
  // Timers must not reset on game/flags identity changes (new object every
  // render), or the first evaluation would never fire.
  const timer=setInterval(evaluate,surface==='demo'?5000:15000);
  const first=setTimeout(evaluate,surface==='demo'?3000:4000);
  return()=>{clearInterval(timer);clearTimeout(first);};
 },[surface,helpEnabled,save]);

 const golden=huntKind==='golden';
 const huntCount=golden?GOLDEN_PAW_HUNT_COUNT:PAW_HUNT_COUNT;
 const huntReward=golden?GOLDEN_PAW_HUNT_REWARD_TREATS:PAW_HUNT_REWARD_TREATS;
 const spots=golden?goldenHuntSpots(surface):huntSpots(surface);
 const currentSpot=spots.find(s=>!hunt.found.includes(s.id))||null;
 const huntComplete=hunt.found.length>=huntCount;

 const claimHuntReward=useCallback(async nextHunt=>{
  if(surface==='demo'){
   const done={...nextHunt,claimed:true};
   setHunt(done);saveHunt(done);setClaimState('claimed');
   demoReward?.();
   return;
  }
  setClaimState('claiming');
  try{
   const result=await huntClaim?.();
   if(result?.status==='already'){
    const done={...nextHunt,claimed:true,pendingClaim:false};
    setHunt(done);saveHunt(done);setClaimState('already');
   }else{
    const done={...nextHunt,claimed:true,pendingClaim:false};
    setHunt(done);saveHunt(done);setClaimState('claimed');
   }
  }catch{
   // Server path unavailable (e.g. migration not applied yet): keep the
   // completed hunt as a pending claim to retry, never grant locally.
   const pending={...nextHunt,pendingClaim:true};
   setHunt(pending);saveHunt(pending);setClaimState('pending');
  }
 },[surface,saveHunt,huntClaim,demoReward]);

 const findPaw=useCallback(()=>{
  if(!currentSpot||hunt.found.includes(currentSpot.id))return;
  const next={...hunt,found:[...hunt.found,currentSpot.id]};
  setHunt(next);saveHunt(next);setHint(false);
  if(next.found.length>=huntCount)void claimHuntReward(next);
 },[currentSpot,hunt,saveHunt,claimHuntReward]);

 // Retry a pending claim when the overlay mounts with one stored.
 const pendingTriedRef=useRef(false);
 useEffect(()=>{
  if(pendingTriedRef.current||surface==='demo')return;
  pendingTriedRef.current=true;
  if(hunt.pendingClaim&&huntComplete)void claimHuntReward(hunt);
 },[surface,hunt,huntComplete,claimHuntReward]);

 const dismissTip=useCallback(snooze=>{
  if(tip&&snooze){
   helpRef.current=snoozeHelp(helpRef.current,tip.need);
   save({help:helpRef.current});
  }
  setTip(null);setMode(null);
 },[tip,save]);

 const tipAction=useCallback(()=>{
  if(!tip)return;
  if(tip.kind)performCare?.(tip.kind);
  else navigateTo?.(surface==='demo'
   ?{screen:tip.screen==='more'?'more':tip.screen}
   :tip.screen==='more'?{tab:'care',moreMenu:true}:{tab:tip.screen});
  dismissTip(false);
 },[tip,performCare,navigateTo,surface,dismissTip]);

 const showMe=useCallback(()=>{
  if(!tip)return;
  navigateTo?.(surface==='demo'
   ?{screen:tip.screen==='care'?'more':tip.screen}
   :{tab:tip.screen});
  setMode('help-spotlight');
 },[tip,navigateTo,surface]);

 // --- presentation -------------------------------------------------------
 const guideStep=GUIDE_STEPS[step];
 const ringTargetId=mode==='guide'?guideStepTarget(guideStep,surface)
  :mode==='help-spotlight'?(surface==='demo'?(tip?.demoTarget||tip?.target):tip?.target)
  :mode==='hunt'&&hint&&currentSpot&&(screen==='all'||screen===currentSpot.screen)?'__paw'
  :null;
 const pawSpot=mode==='hunt'&&currentSpot&&(screen==='all'||screen===currentSpot.screen)
  ?currentSpot:null;

 useEffect(()=>{
  if(!mode||!claimedQueue){setRect(null);setPawRect(null);return undefined;}
  let alive=true;
  const update=()=>{
   if(!alive)return;
   const root=rootRef.current;
   setRect(ringTargetId&&ringTargetId!=='__paw'
    ?measureTarget(root,ringTargetId):null);
   setPawRect(pawSpot?measureTarget(root,pawSpot.target):null);
  };
  update();
  const timer=setInterval(update,220);
  if(isWeb){
   window.addEventListener('resize',update);
   window.addEventListener('scroll',update,true);
  }
  return()=>{alive=false;clearInterval(timer);
   if(isWeb){window.removeEventListener('resize',update);
    window.removeEventListener('scroll',update,true);}};
 },[mode,claimedQueue,ringTargetId,pawSpot,screen,step]);

 // Bring an off-screen target into view once per step (web only; the
 // Play screen itself never scrolls, so this is for Care/Shop/Rewards
 // and demo panels).
 const scrolledForRef=useRef('');
 useEffect(()=>{
  if(!isWeb||(mode!=='guide'&&mode!=='help-spotlight')||!rect?.node)return;
  const key=mode+':'+step+':'+ringTargetId;
  if(scrolledForRef.current===key)return;
  const root=rootRef.current;
  if(!root)return;
  const rootRect=root.getBoundingClientRect();
  const r=rect.node.getBoundingClientRect();
  // Visible means fully inside the root clear of the tab bar; anything
  // clipped by the fold scrolls to center before the ring settles.
  if(r.top<rootRect.top+8||r.bottom>rootRect.bottom-bottomInset){
   scrolledForRef.current=key;
   try{rect.node.scrollIntoView({block:'center',
    behavior:reducedMotion?'auto':'smooth'});}catch{}
  }
 },[mode,rect,step,ringTargetId,reducedMotion,bottomInset]);

 if(!mode||!claimedQueue)return null;

 const width=size.width||360;
 const cardWidth=Math.min(Math.max(260,width-24),560);
 const cardLeft=Math.max(12,(width-cardWidth)/2);
 const ringRect=rect?clampRingRect(rect,size):null;
 const cardTop=placeOverlayCard({rootHeight:size.height||640,
  rect:ringRect,cardHeight,bottomInset});
 const compact=(size.height||640)<700;
 const pawPos=pawSpot
  ?pawRect
   ?{x:pawRect.x+pawRect.width*pawSpot.anchor[0]-19,
     y:pawRect.y+pawRect.height*pawSpot.anchor[1]-19}
   :{x:width*pawSpot.anchor[0]-19,y:(size.height||600)*0.3}
  :null;
 if(pawPos){ // paw never under the tab bar or off the root edge
  pawPos.x=Math.max(4,Math.min(pawPos.x,width-48));
  pawPos.y=Math.max(4,Math.min(pawPos.y,(size.height||640)-bottomInset-48));
 }

 const btn=(label,onPress,primary=false,muted=false)=>(
  <Pressable key={label} accessibilityRole="button" accessibilityLabel={label}
   onPress={onPress} style={{
    paddingHorizontal:16,paddingVertical:10,borderRadius:999,borderWidth:1,
    borderColor:primary?C.accent:muted?C.line:C.accent,
    backgroundColor:primary?C.accent:'transparent',opacity:muted?0.55:1}}>
   <Text style={{fontWeight:'800',fontSize:14,
    color:primary?C.onAccent:muted?C.muted:C.accentInk}}>{label}</Text>
  </Pressable>);

 let eyebrow='',title='',body='',buttons=[],dots=null,close=null;
 if(mode==='guide'){
  eyebrow=('Guide · '+guideStep.chapter+' · Step '+(step+1)+' of '+GUIDE_STEPS.length).toUpperCase();
  title=guideStep.title;
  body=guideStepBody(guideStep,surface,puppyName);
  if(guideStep.id==='extras'&&surface==='play'&&(locks.lockCasino||locks.lockGacha)){
   body='Dog Park Adventure sends '+puppyName+' out for Treats, and Trade Hub gifts and trades with friends.'
    +(locks.lockGacha?'':' Puppy Gacha pulls new puppies.')
    +(locks.lockCasino?'':' Puppy Casino plays for chips.');
  }
  dots={count:GUIDE_STEPS.length,active:step};
  const last=step===GUIDE_STEPS.length-1;
  buttons=[
   ...(step>0?[btn('Back',()=>goToStep(step-1),false,true)]:[btn('Back',()=>{},false,true)]),
   last
    ?btn(surface==='demo'?'Open full game':'Start Paw Hunt',()=>{
       finishGuide('done');
       if(surface==='demo')onFinishCta?.();else startHunt();
      },true)
    :btn(guideStep.requires==='care'?'Next':'Next',()=>goToStep(step+1),true),
   ...(last?[btn('Done',()=>finishGuide('done'))]
     :[btn('Skip',()=>{
        const next=nextChapterStart(step);
        if(next>=GUIDE_STEPS.length)finishGuide('skipped');
        else goToStep(next);
       })]),
  ];
  close=()=>finishGuide('skipped');
 }else if(mode==='hunt'){
  eyebrow=golden?'GOLDEN PAW HUNT · YOUR TIME':'PAW HUNT';
  if(huntComplete){
   title='Hunt complete!';
   body=surface==='demo'
    ?'You found all '+huntCount+' hidden paws. +'+huntReward+' sample Treats — in the full game the '+(golden?'Golden Paw Hunt':'daily hunt')+' pays real Treats into Rewards HQ.'
    :claimState==='claimed'
     ?'You found all '+huntCount+' hidden paws. '+huntReward+' Treats are on their way to your reward inbox — claim them in Rewards.'
     :claimState==='already'
      ?'You found all '+huntCount+' hidden paws. The '+huntReward+' Treats were already claimed'+(golden?' — Happy New Year!':' — a new hunt starts tomorrow (UTC).')
      :claimState==='pending'
       ?'You found all '+huntCount+' hidden paws. The reward claim could not reach the server yet — it is saved and will retry, nothing is lost.'
       :'You found all '+huntCount+' hidden paws. Claiming your '+huntReward+' Treats…';
   buttons=[btn(surface==='demo'?'Open full game':'Done',()=>{
     setMode(null);
     if(surface==='demo')onFinishCta?.();
    },true)];
  }else{
   title=hunt.found.length+'/'+huntCount+' found';
   body='A gold paw is hiding somewhere on this screen. Clue: '+currentSpot.clue
    +(screen!=='all'&&screen!==currentSpot.screen?' (Head to the '+currentSpot.screen+' screen.)':'');
   buttons=[
    btn(hint?'Hint on':'Hint',()=>setHint(h=>!h)),
    btn('Quit hunt',()=>setMode(null),false,true),
   ];
  }
  close=()=>setMode(null);
 }else if(tip){
  eyebrow='NEED HELP?';
  title=mode==='help-spotlight'?'Need help with '+(tip.kind==='wash'?'Clean':tip.kind?tip.kind[0].toUpperCase()+tip.kind.slice(1):tip.title(puppyName))+'?'
   :tip.title(puppyName);
  body=tip.body(puppyName,game||{});
  buttons=mode==='help-spotlight'
   ?[btn(tip.actionLabel,tipAction,true),btn('Not now',()=>dismissTip(true),false,true)]
   :[btn(tip.showLabel,showMe,true),
     ...(tip.kind?[btn('Go to Pup Care',()=>{
        navigateTo?.(surface==='demo'?{screen:'more'}:{tab:'care'});
        dismissTip(false);
       })]:[]),
     btn('Not now',()=>dismissTip(true),false,true)];
  close=()=>dismissTip(true);
 }

 const showDim=mode==='guide'||mode==='help-spotlight'||(mode==='hunt'&&hint);

 return <View ref={rootRef} pointerEvents="box-none"
  onLayout={e=>setSize(e.nativeEvent.layout)}
  style={{position:'absolute',top:0,left:0,right:0,bottom:0,zIndex:80}}
  testID="pup-overlay">
  {showDim&&!ringRect?<View pointerEvents="none" style={{position:'absolute',
   top:0,left:0,right:0,bottom:0,backgroundColor:'rgba(2,8,16,0.42)'}}/>:null}
  {showDim&&ringRect?<View pointerEvents="none" testID="pup-overlay-ring" style={{
   position:'absolute',left:ringRect.x-6,top:ringRect.y-6,
   width:ringRect.width+12,height:ringRect.height+12,borderRadius:22,
   borderWidth:3,borderColor:C.accent,
   ...(isWeb?{boxShadow:'0 0 0 9999px rgba(2,8,16,0.48), 0 0 24px rgba(0,229,255,0.55)'}:{})}}/>:null}
  {mode==='hunt'&&hint&&pawPos?<View pointerEvents="none" style={{
   position:'absolute',left:pawPos.x-10,top:pawPos.y-10,width:58,height:58,
   borderRadius:20,borderWidth:3,borderColor:C.accent,
   ...(isWeb?{boxShadow:'0 0 0 9999px rgba(2,8,16,0.48), 0 0 24px rgba(0,229,255,0.55)'}:{})}}/>:null}
  {pawSpot&&pawPos?<Pressable accessibilityRole="button"
   accessibilityLabel="Hidden gold paw" onPress={findPaw}
   testID="paw-hunt-paw"
   style={{position:'absolute',left:pawPos.x,top:pawPos.y,width:44,height:44,
    alignItems:'center',justifyContent:'center'}}>
   <GameIcon name="fa-paw" size={32} color="#FFD166"/>
  </Pressable>:null}
  <View accessibilityRole="dialog" accessibilityLabel={title}
   testID="pup-overlay-card"
   onLayout={e=>{const h=e.nativeEvent.layout.height;
    if(h&&Math.abs(h-cardHeight)>2)setCardHeight(h);}}
   style={{position:'absolute',left:cardLeft,width:cardWidth,
    top:cardTop,maxHeight:Math.max(180,(size.height||640)-bottomInset-24),
    backgroundColor:C.card,borderColor:C.glassLine,
    borderWidth:1,borderRadius:18,padding:compact?12:16,gap:compact?4:6,
    ...(isWeb?{boxShadow:'0 16px 40px rgba(0,0,0,0.5)'}:{elevation:8})}}>
   <View style={{flexDirection:'row',alignItems:'flex-start',gap:10}}>
    <View style={{flex:1,gap:4}}>
     <Text style={{fontSize:11,fontWeight:'900',letterSpacing:1.6,
      color:mode==='hunt'?'#FFD166':C.accentInk}}>{eyebrow}</Text>
     <Text style={{fontSize:compact?17:20,fontWeight:'900',color:C.text}}>{title}</Text>
    </View>
    {close?<Pressable accessibilityRole="button" accessibilityLabel="Close"
     onPress={close} style={{width:32,height:32,alignItems:'center',
      justifyContent:'center'}}>
     <GameIcon name="fa-xmark" size={16} color={C.muted}/>
    </Pressable>:null}
   </View>
   <Text style={{fontSize:compact?13:14,lineHeight:compact?18:20,color:C.text}}>{body}</Text>
   {mode==='hunt'&&!huntComplete?<View style={{flexDirection:'row',gap:6}}>
    {spots.map(s=><GameIcon key={s.id} name="fa-paw" size={16}
     color={hunt.found.includes(s.id)?'#FFD166':C.line}/>)}
   </View>:null}
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center',
    marginTop:6}}>
    {buttons}
    {dots?<View style={{flexDirection:'row',gap:5,marginLeft:'auto'}}>
     {Array.from({length:dots.count},(_,i)=><View key={i} style={{
      width:7,height:7,borderRadius:4,
      backgroundColor:i===dots.active?C.accent:C.line}}/>)}
    </View>:null}
   </View>
  </View>
 </View>;
});
export default PupOverlay;
