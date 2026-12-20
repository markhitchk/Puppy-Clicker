import {loadWebPreferences,saveWebPreferences,updateWebPreference,withWebPreferences,WEB_PREFERENCE_DEFAULTS} from '../../web/preferences.js';
import {useCallback,useEffect,useMemo,useReducer,useRef,useState} from "react";
import {initialState,transition} from "./reducer.js";
import {freshGame} from "../engine/game.js";
import {projectKotlinCloudSave} from "../production/kotlinCloudPreview.js";
import {fallbackSchedule,parseMonthlySchedule,monthKey,webServerRewardsDate} from "../engine/monthlyRewards.js";
import {useWebAccount} from "../../web/AccountGate.jsx";
import {puppyFunctionError} from '../../web/puppyOAuth.js';
import {queueGameplayIntent,pendingGameplayIntents,acknowledgeGameplayIntent} from './gameplayOutbox.js';
import {projectPendingTapDisplay} from './optimisticTaps.js';
import {summarizeTapRegularity} from '../../../lib/webFairplaySignals.js';
import {readNotificationUiState,applyNotificationUiState,saveNotificationUiAction} from './notificationUiState.js';
import {normalizeSystemNotifications,mergeSystemNotifications,systemNotificationMarkAction} from './systemNotifications.js';
import {normalizeParentalSettings,setParentalSettings as setEngineParentalSettings} from '../engine/parentalSettings.js';
import {initPlayerCache} from '../../../storage/playerCacheWeb.js';
import {recordGameplayFailure} from './gameplayOutbox.js';

// The browser is now a Pup Account companion, not a separate economy.
// Never read or write puppy_web_saves, never forge a PupEye signed envelope.
const LIVE_ACTIONS=new Set([
 "casinoRecoverLegacy","tap","care","purchase","ticket","accessory","equip","exchange","skill","skillRespec",
 "daily","claimDailyGoal","claimAdvent","claimAdventAll","claimChristmasGift","claimInboxReward","claimAllInboxRewards","parkStart","parkClaim","prestige",
 "slotsStart","slotsReveal","rouletteStart","rouletteReveal",
 "plinkoStart","plinkoReveal","scratchStart","scratchReveal",
 "wheelStart","wheelReveal","gacha","claimFreeTest","switch","rename","favorite",
 "afkStart","afkSettle","afkClaim","afkOpen","afkMarkAllRead","afkClearRead",
 "blackjackStart","blackjackHit","blackjackStand","blackjackDouble","blackjackSplit"
]);
const NOTIFICATION_LOCAL_ACTIONS=new Set(['openNotification','markNotificationsRead','clearReadNotifications']);
const LOCAL_ACTIONS=new Set([
 "dismiss","dismissGacha","monthlySchedule","comboTimeout","foregroundCareTick","setPreference",
 "resetSettings","checkNotifications","testNotification","markNotificationsRead",
 "clearReadNotifications","openNotification"
]);
const freshView=name=>{
 const game=freshGame();
 game.onboardingComplete=true;game.onboardingStep=5;
 game.guestName=String(name||"Pup Account").slice(0,24);
 return game;
};
const normalizeIntent=action=>Object.fromEntries(
 ["type","kind","id","payment","upgradeId","rarity","name","skill",
 "goalId","amount","wager","bet"].filter(k=>action[k]!==undefined).map(k=>[k,action[k]])
);
const exclusiveIntentKey=intent=>{
 // A care action can change every care meter and invalidate the next action.
 if(intent?.type==='care')return 'care';
 if(intent?.type==='claimDailyGoal')return 'claimDailyGoal:'+String(intent.goalId||'');
 if(intent?.type==='claimInboxReward')return 'claimInboxReward:'+String(intent.id||'');
 if(intent?.type==='claimAdvent')return 'claimAdvent:'+String(intent.id||'');
 if(intent?.type==='claimAdventAll')return 'claimAdventAll';
 if(intent?.type==='claimAllInboxRewards')return 'claimAllInboxRewards';
 if(intent?.type==='claimChristmasGift')return 'claimChristmasGift';
 if(intent?.type==='claimFreeTest')return 'claimFreeTest:'+String(intent.id||'');
 if(['daily','parkStart','parkClaim','prestige'].includes(intent?.type))return intent.type;
 if(intent?.type==='gacha'||intent?.type==='casinoRecoverLegacy'||
    /^(slots|roulette|plinko|scratch|wheel|blackjack)/.test(intent?.type||''))return intent.type;
 return null;
};
const functionError=puppyFunctionError;
export function useGame(){
 const {user,client,pupAccount}=useWebAccount();
 const [state,dispatch]=useReducer(transition,undefined,()=>({...initialState(),ready:false,notice:""}));
 const [syncStatus,setSyncStatus]=useState({state:"LOADING",revision:null,errorCode:null});
 const [cloudState,setCloudState]=useState("LOADING");
 const [fairplay,setFairplay]=useState({status:"clear",restrictedUntil:null,message:null});
 const fairplayRef=useRef({status:"clear",restrictedUntil:null});
 const tapSamples=useRef([]),lastAdvisoryAt=useRef(-300000);
 const applyFairplay=useCallback(value=>{
  if(!value||!["clear","warning","restricted"].includes(value.status))return;
  fairplayRef.current=value;setFairplay(value);
 },[]);
 const refreshFairplay=useCallback(async()=>{
  try{
   if(!client||!pupAccount?.id)return;
   const {data,error}=await client.functions.invoke("pup-web-auth",{
    body:{action:"fairplay-status"},timeout:10000
   });
   if(!error&&data?.fairplay)applyFairplay(data.fairplay);
  }catch{/* A status-display outage cannot create a penalty. */}
 },[client,pupAccount?.id,applyFairplay]);
 useEffect(()=>{
  void refreshFairplay();
  const timer=setInterval(()=>{
   if(document.visibilityState==="visible")void refreshFairplay();
  },60000);
  return()=>clearInterval(timer);
 },[refreshFairplay]);
 const [pendingActions,setPendingActions]=useState(0);
 const [lastSavedAt,setLastSavedAt]=useState(null);
 const [queuedTaps,setQueuedTaps]=useState(0);
 // Parental Settings are account state from the server (status /
 // cloud-save-read), mirrored into the engine as runtime-only state.
 // They are never written into the game save.
 const [parentalSettings,setParentalSettingsState]=useState(null);
 const [parentalPinSet,setParentalPinSet]=useState(false);
 const applyParental=useCallback(accountLike=>{
  if(!accountLike||accountLike.parentalSettings===undefined)return;
  const normalized=normalizeParentalSettings(accountLike.parentalSettings);
  setParentalSettingsState(normalized);
  setEngineParentalSettings(normalized);
  setParentalPinSet(accountLike.parentalPinSet===true);
 },[]);
 useEffect(()=>{applyParental(pupAccount);},[pupAccount,applyParental]);
 const [serverInbox,setServerInbox]=useState({accountId:null,rows:[]});
 const [notificationUiRevision,setNotificationUiRevision]=useState(0);
 const serverInboxRef=useRef({accountId:null,rows:[]});
 const notificationQueue=useRef(Promise.resolve());
 const notificationSyncRef=useRef(null);
 const notificationInboxRef=useRef([]);
 const preferences=useRef(null);
 if(!preferences.current)preferences.current=loadWebPreferences();
 const decorateGame=useCallback(game=>withWebPreferences(
  applyNotificationUiState(game,readNotificationUiState(pupAccount.id)),
  preferences.current
 ),[pupAccount.id]);
 const revision=useRef(0),loaded=useRef(false),generation=useRef(0);
 const pending=useRef(0),queue=useRef(Promise.resolve()),inFlight=useRef(new Set());
 const draining=useRef(false),drainRef=useRef(null),retryTimer=useRef(null),retryAttempt=useRef(0),drainAgain=useRef(false);
 const latest=useRef(state);latest.current=state;
 const notificationInbox=useMemo(()=>{
  const remote=serverInbox.accountId===pupAccount.id?serverInbox.rows:[];
  return applyNotificationUiState(mergeSystemNotifications(state.game,remote),
   readNotificationUiState(pupAccount.id)).notificationInbox;
 },[state.game,serverInbox,pupAccount.id,notificationUiRevision]);
 notificationInboxRef.current=notificationInbox;
 // The staff-gifting API has already inserted server notifications. Fetch the
 // authenticated recipient's inbox; never let the browser select another ID.
 useEffect(()=>{
  let alive=true,busy=false;
  const accountId=pupAccount.id;
  serverInboxRef.current={accountId,rows:[]};
  const sync=async()=>{
   if(!alive||busy||document.visibilityState==='hidden')return;
   busy=true;
   try{
    const {data,error}=await client.functions.invoke('pup-web-auth',{
     body:{action:'notifications-read'},timeout:15000
    });
    if(!alive||error||!Array.isArray(data?.notifications))return;
    const rows=normalizeSystemNotifications(data.notifications);
    serverInboxRef.current={accountId,rows};
    setServerInbox(previous=>{
     if(previous.accountId===accountId&&JSON.stringify(previous.rows)===JSON.stringify(rows))return previous;
     return {accountId,rows};
    });
   }catch{
    // An offline inbox is not evidence of a missing gift. Preserve last known
    // notices and retry on the next foreground/online check.
   }finally{busy=false;}
  };
  notificationSyncRef.current=sync;
  void sync();
  const timer=setInterval(sync,12000);
  window.addEventListener('focus',sync);
  window.addEventListener('online',sync);
  document.addEventListener('visibilitychange',sync);
  return()=>{
   alive=false;
   if(notificationSyncRef.current===sync)notificationSyncRef.current=null;
   clearInterval(timer);
   window.removeEventListener('focus',sync);
   window.removeEventListener('online',sync);
   document.removeEventListener('visibilitychange',sync);
  };
 },[client,pupAccount.id]);
 const reload=useCallback(async()=>{
  if(pending.current>0||draining.current)return false;
  const request=++generation.current, startedRevision=revision.current;
  // Ignore a poll response superseded by a queued or committed write.
  const superseded=()=>request!==generation.current||draining.current||pending.current>0||revision.current!==startedRevision;
  setSyncStatus(old=>({...old,state:"LOADING",errorCode:null}));
  try{
   const {data,error}=await client.functions.invoke("pup-web-auth",{body:{action:"cloud-save-read"},timeout:15000});
   if(error||!data?.verified||data.account?.id!==pupAccount.id)
    throw new Error(error?await functionError(error):"PUP_ACCOUNT_VERIFICATION_FAILED");
   applyParental(data.account);
   if(superseded())return false;
   if(!data.cloud?.exists){
    // Never seed a blank website save over a pre-existing Kotlin player.
    loaded.current=false;revision.current=0;
    dispatch({type:"hydrate",game:decorateGame(freshView(data.account.displayName)),now:Date.now(),readOnly:true});
    setCloudState("NO_CLOUD_SAVE");
    setSyncStatus({state:"BLOCKED",revision:0,errorCode:"CLOUD_SAVE_REQUIRED"});
    return false;
   }
   if(Number(data.cloud.revision)<revision.current)return false;
   const game=projectKotlinCloudSave(data.cloud.saveJson,data.account.displayName);
   revision.current=data.cloud.revision;
   loaded.current=true;
   dispatch({type:"hydrate",game:decorateGame(game),now:Date.now(),readOnly:true});
   setCloudState("LIVE_SYNCED");
   setLastSavedAt(Date.now());
   setSyncStatus({state:"READY",revision:revision.current,errorCode:null});
   // Rehydrate any unsent operations before accepting further cloud writes.
   setTimeout(()=>drainRef.current?.(),0);
   return true;
  }catch(error){
   if(superseded())return false;
   const message=String(error?.message||"CLOUD_LOAD_FAILED");
   setSyncStatus({state:loaded.current?"RECONNECTING":"BLOCKED",
    revision:revision.current,errorCode:/^CLOUD_|^PUP_/.test(message)?message:"CLOUD_LOAD_FAILED"});
   if(!loaded.current){setCloudState("CONNECTION_ERROR");}
   return false;
  }
 },[client,pupAccount.id,decorateGame,applyParental]);
 useEffect(()=>{
  void reload();
  return()=>{generation.current++;loaded.current=false;clearTimeout(retryTimer.current);};
 },[reload]);
 // A crash-safe outbox is the source of truth for all pending browser actions.
 // Replies with missing receipts are never acknowledged, even after a timeout.
 const refreshForConflict=useCallback(async()=>{
  try{
   const {data,error}=await client.functions.invoke("pup-web-auth",{body:{action:"cloud-save-read"},timeout:15000});
   if(error||!data?.verified||data.account?.id!==pupAccount.id||!data.cloud?.exists)return false;
   applyParental(data.account);
   // The server snapshot is authoritative even when its revision is lower
   // than ours (save restored/rolled back, or another device rewrote it):
   // refusing it leaves the outbox retrying a conflict that can never clear.
   if(!Number.isSafeInteger(Number(data.cloud.revision)))return false;
   const changed=revision.current!==Number(data.cloud.revision);
   revision.current=Number(data.cloud.revision);
   dispatch({type:"hydrate",game:decorateGame(projectKotlinCloudSave(data.cloud.saveJson,data.account.displayName)),now:Date.now(),readOnly:true});
   setCloudState("LIVE_SYNCED");
   // Cross-device conflict, explained instead of silently swapping saves:
   // the newest cloud progress won and queued actions re-apply on top.
   if(changed)dispatch({type:"webActionNotice",message:"Progress changed on another device — loaded your latest cloud save. Your queued actions will re-apply on top; nothing was lost."});
   return true;
  }catch{return false;}
 },[client,pupAccount.id,decorateGame,applyParental]);
 const drain=useCallback(async()=>{
  if(draining.current||!loaded.current)return;
  const captured=generation.current,accountId=pupAccount.id;
  draining.current=true;
  try{
   while(loaded.current&&captured===generation.current){
    const entries=await pendingGameplayIntents(accountId);
    setPendingActions(entries.length);
    setQueuedTaps(entries.filter(item=>item.intent?.type==="tap").length);
    for(const item of entries){
     const key=exclusiveIntentKey(item.intent);
     if(key)inFlight.current.add(key);
    }
    const op=entries[0];
    if(!op){
     retryAttempt.current=0;
     setLastSavedAt(Date.now());
     setSyncStatus({state:"SAVED",revision:revision.current,errorCode:null});
     break;
    }
    if(typeof navigator!=="undefined"&&navigator.onLine===false){
     setSyncStatus({state:"QUEUED_OFFLINE",revision:revision.current,errorCode:null});
     break;
    }
    if(op.intent.type==="tap"&&fairplayRef.current.status==="restricted"&&
      Date.parse(fairplayRef.current.restrictedUntil||"")>Date.now()){
     await acknowledgeGameplayIntent(accountId,op.id);
     setQueuedTaps(n=>Math.max(0,n-1));
     dispatch({type:"webActionFailed",message:"PupEye temporary tap hold. Other gameplay remains available."});
     continue;
    }
    setSyncStatus({state:"SAVING",revision:revision.current,errorCode:null});
    try{
     const {data,error}=await client.functions.invoke("pup-web-auth",{
      body:{action:"gameplay",operationId:op.id,expectedRevision:revision.current,intent:op.intent},headers:{"x-pup-path":globalThis.location?.pathname||"/play"},timeout:15000
     });
     if(error||!data?.saved||!data.cloud?.exists||data.operationId!==op.id)
      throw new Error(error?await functionError(error):"SAVE_RECEIPT_MISSING");
     if(data.fairplay)applyFairplay(data.fairplay);
     // The Edge Function returns a committed database receipt, also on retries.
     await acknowledgeGameplayIntent(accountId,op.id);
     inFlight.current.delete(exclusiveIntentKey(op.intent));
     retryAttempt.current=0;
     revision.current=data.cloud.revision;
     try{
      const game=projectKotlinCloudSave(data.cloud.saveJson,pupAccount?.displayName||pupAccount?.username);
      dispatch({type:"hydrate",game:decorateGame(game),now:Date.now(),readOnly:true});
      if(op.intent.type==="casinoRecoverLegacy"){
       dispatch({type:"webActionNotice",message:"Old round recovered. Your reserved Chips have been returned."});
      }
      if(op.intent.type==="claimAdvent"||op.intent.type==="claimAdventAll"||op.intent.type==="claimChristmasGift"||op.intent.type==="claimInboxReward"||op.intent.type==="claimAllInboxRewards")void notificationSyncRef.current?.();
      if(op.intent.type==="claimInboxReward")dispatch({type:"webActionNotice",message:"Reward claimed: "+(data.rewardLabel||"Gift")});
      if(op.intent.type==="claimAllInboxRewards")dispatch({type:"webActionNotice",message:(Array.isArray(data.rewardLabels)&&data.rewardLabels.length?"Claim All: "+data.rewardLabels.length+" reward"+(data.rewardLabels.length===1?"":"s")+" claimed — "+data.rewardLabels.slice(0,4).join(", ")+(data.rewardLabels.length>4?", and more":"")+".":"No rewards were waiting to claim.")+(data.rewardSkipped?" Some rewards skipped — ticket storage full or sender no longer eligible. Spend tickets, then claim again.":"")});
      if(op.intent.type==="claimAdvent"&&data.rewardLabel)dispatch({type:"webActionNotice",message:"Advent gift opened: "+data.rewardLabel+" \u2014 claim it in Notifications."});
      if(op.intent.type==="claimAdventAll"&&((Array.isArray(data.adventLabels)&&data.adventLabels.length)||data.rewardSkipped))dispatch({type:"webActionNotice",message:(Array.isArray(data.adventLabels)&&data.adventLabels.length?"Advent Claim All: "+data.adventLabels.length+" gift"+(data.adventLabels.length===1?"":"s")+" claimed — "+data.adventLabels.slice(0,4).join(", ")+(data.adventLabels.length>4?", and more":"")+".":"Advent Claim All: no gifts could be claimed right now.")+(data.rewardSkipped?" Some rewards skipped — ticket storage full. Spend tickets, then claim them in Notifications.":"")});
      if(op.intent.type==="claimChristmasGift"&&data.rewardLabel)dispatch({type:"webActionNotice",message:"Christmas gift: "+data.rewardLabel+" \u2014 claim it in Notifications. Merry Christmas from HarleyTG!"});
      setCloudState("LIVE_SYNCED");
     }catch{
      setSyncStatus({state:"SAVED_DISPLAY_ERROR",revision:revision.current,
       errorCode:"SAVED_BUT_DISPLAY_REFRESH_FAILED"});
     }
     // Respect the server's 65ms fair-play spacing, without discarding queued taps.
     if(op.intent.type==="tap")await new Promise(resolve=>setTimeout(resolve,90));
    }catch(error){
     const code=String(error?.message||"SAVE_RESULT_UNKNOWN");
     if(code==="CLOUD_SAVE_CONFLICT"){
      const before=revision.current;
      if(await refreshForConflict()&&revision.current!==before)continue;
      // An unchanged snapshot must back off instead of spinning.
     }
     const rejected=new Set([
      "PUP_GAMEPLAY_REJECTED","PUP_GAMEPLAY_ACTION_INVALID",
      "PUP_OPERATION_ID_INVALID","PUP_OPERATION_ID_REUSED",
      "GACHA_INSUFFICIENT_TREATS","GACHA_INSUFFICIENT_TICKET",
      "NOT_ENOUGH_CASINO_CHIPS","BLACKJACK_INSUFFICIENT_CHIPS",
      "CASINO_ROUND_ALREADY_ACTIVE","CASINO_ROUND_NOT_FOUND",
      "BLACKJACK_ROUND_NOT_FOUND","CARE_ACTION_UNAVAILABLE",
      "INVALID_WAGER","BLACKJACK_INVALID_WAGER",
      "PUP_CASINO_ANDROID_ROUND_PENDING","CLOUD_SAVE_REQUIRED",
      "PUP_ACCOUNT_BLOCKED","PUP_ACCOUNT_LEGAL_REQUIRED",
      "PUP_OWNER_DEVICE_UNAVAILABLE","GOAL_ALREADY_CLAIMED","DAILY_ALREADY_CLAIMED",
      "GOAL_NOT_COMPLETE","UNKNOWN_DAILY_GOAL","PARK_NOT_READY",
       "ADVENT_DAY_INVALID","ADVENT_ALREADY_CLAIMED","ADVENT_CLOSED","ADVENT_DAY_LOCKED","ADVENT_DISABLED","CHRISTMAS_GIFT_INVALID","CHRISTMAS_GIFT_CLOSED","CHRISTMAS_GIFT_DISABLED","CHRISTMAS_GIFT_INELIGIBLE","CHRISTMAS_GIFT_ALREADY_OWNED","REWARD_NOT_FOUND","REWARD_BALANCE_LIMIT","REWARD_GIFT_CLOSED","REWARD_GIFT_INELIGIBLE",
      "UPGRADE_NOT_AFFORDABLE","UPGRADE_MAXED","UPGRADE_NEEDS_TICKETS",
      "TICKET_NOT_AFFORDABLE","ACCESSORY_NOT_AFFORDABLE","ACCESSORY_NOT_OWNED",
      "EXCHANGE_NOT_AFFORDABLE","GACHA_NO_PUPPIES","PUPPY_LOCKED",
      "FREE_TEST_PUPPY_INVALID","FREE_TEST_PUPPY_UNAVAILABLE","FREE_TEST_PUPPY_ALREADY_OWNED",
      "PUP_NEEDS_REST","CARE_ACTION_UNAVAILABLE","PUPEYE_COOLDOWN",
      "PARENTAL_FEATURE_LOCKED",
      "PUPEYE_FAIRPLAY_HOLD",
      "PRESTIGE_NOT_UNLOCKED","SKILL_UNAVAILABLE","UNKNOWN_SKILL","UPGRADE_LOCKED","FINISH_CASINO_FIRST",
      "PUPPY_NAME_REQUIRED","AFK_REWARD_NOT_FOUND","BETA_ACTION_NOT_PORTED"
     ]);
     if(rejected.has(code)){
      if(code==="PUPEYE_FAIRPLAY_HOLD")void refreshFairplay();
      // A definitive gameplay rejection is visible, never called 'saved'.
      await acknowledgeGameplayIntent(accountId,op.id);
      inFlight.current.delete(exclusiveIntentKey(op.intent));
      if(code==="GOAL_ALREADY_CLAIMED"||code==="DAILY_ALREADY_CLAIMED"){
       // Another tab/device may have collected the reward already. Once the
       // authoritative state is refreshed, show Claimed rather than leaving
       // a contradictory error banner next to a stale Claim button.
       if(await refreshForConflict()){
        setSyncStatus({state:"SAVED",revision:revision.current,errorCode:null});
        continue;
       }
      }
      if(code==="GOAL_NOT_COMPLETE"||code==="CARE_ACTION_UNAVAILABLE")await refreshForConflict();
      setSyncStatus({state:"REJECTED",revision:revision.current,errorCode:code});
      dispatch({type:"webActionFailed",message:gameplayMessage(code)});
      continue;
     }
     // Player Cache v2 outbox: record the failure durably. Conflicts and
     // rate limits back off without counting toward dead-letter; repeated
     // transient failures park the action visibly instead of wedging the
     // queue, and later actions keep flowing.
     const countsTowardDeadLetter=!["CLOUD_SAVE_CONFLICT","PUP_TAP_RATE_LIMIT",
      "PUPEYE_WEB_RATE_LIMIT"].includes(code);
     const recorded=await recordGameplayFailure(accountId,op.id,code,
      {countAttempt:countsTowardDeadLetter}).catch(()=>null);
     inFlight.current.delete(exclusiveIntentKey(op.intent));
     if(recorded?.status==='dead-letter'){
      setSyncStatus({state:"REJECTED",revision:revision.current,errorCode:code});
      dispatch({type:"webActionFailed",message:
       "One saved action could not sync after repeated tries and is parked safely on this device. Open Browser Settings storage to retry it — nothing was deleted."});
      continue;
     }
     retryAttempt.current=Math.min(7,retryAttempt.current+1);
     const delay=code==="PUP_TAP_RATE_LIMIT"?250:
      code==="PUPEYE_WEB_RATE_LIMIT"?4000:
      Math.min(30000,500*2**retryAttempt.current)+Math.floor(Math.random()*250);
     setSyncStatus({state:"RETRYING",revision:revision.current,errorCode:code});
     clearTimeout(retryTimer.current);
     retryTimer.current=setTimeout(()=>drainRef.current?.(),delay);
     break;
    }
   }
  }catch(error){
   const code=String(error?.message||"PUP_LOCAL_CACHE_UNAVAILABLE");
   setSyncStatus({state:"BLOCKED",revision:revision.current,errorCode:code});
  }finally{
   draining.current=false;
   if(drainAgain.current){
    drainAgain.current=false;
    setTimeout(()=>drainRef.current?.(),0);
   }
  }
 },[client,pupAccount.id,pupAccount?.displayName,pupAccount?.username,refreshForConflict,decorateGame,applyFairplay,refreshFairplay]);
 drainRef.current=drain;
 useEffect(()=>{
  const wake=()=>{if(document.visibilityState==="visible")void drainRef.current?.();};
  const online=()=>void drainRef.current?.();
  const offline=()=>setSyncStatus(old=>
   ["QUEUED","SAVING","RETRYING"].includes(old.state)
    ?{...old,state:"QUEUED_OFFLINE",errorCode:null}:old);
  window.addEventListener("online",online);
  window.addEventListener("offline",offline);
  window.addEventListener("focus",wake);
  document.addEventListener("visibilitychange",wake);
  void drain();
  return()=>{window.removeEventListener("online",online);
   window.removeEventListener("offline",offline);
   window.removeEventListener("focus",wake);
   document.removeEventListener("visibilitychange",wake);};
 },[drain]);
 const act=useCallback(action=>{
  if(!action?.type)return;
  if(action.type==='setPreference'){
   const next=updateWebPreference(preferences.current,action.name,action.value);
   if(next===preferences.current)return;
   preferences.current=next;saveWebPreferences(next);dispatch(action);return;
  }
  if(action.type==='resetSettings'){
   preferences.current={...WEB_PREFERENCE_DEFAULTS};saveWebPreferences(preferences.current);
   dispatch(action);
   for(const [name,value] of Object.entries(preferences.current))dispatch({type:'setPreference',name,value});
   return;
  }
  if(LOCAL_ACTIONS.has(action.type)){
   if(NOTIFICATION_LOCAL_ACTIONS.has(action.type)){
    const saved=saveNotificationUiAction(pupAccount.id,action,notificationInboxRef.current);
    dispatch({...action,notificationUi:readNotificationUiState(pupAccount.id)});
    setNotificationUiRevision(value=>value+1);
    if(!saved)dispatch({type:'webActionFailed',message:
     'This browser could not remember your notification changes. Check your site storage permissions.'});
    const request=systemNotificationMarkAction(action);
    const hasSystemNotices=serverInboxRef.current.accountId===pupAccount.id&&
     serverInboxRef.current.rows.length>0;
    if(request&&hasSystemNotices){
     // Preserve Mark All Read → Clear Read ordering on both browser and server.
     notificationQueue.current=notificationQueue.current.catch(()=>{}).then(async()=>{
      const {data,error}=await client.functions.invoke('pup-web-auth',{body:request,timeout:15000});
      if(error||data?.updated!==true)throw new Error('PUP_NOTIFICATIONS_UPDATE_FAILED');
      void notificationSyncRef.current?.();
     }).catch(()=>{
      dispatch({type:'webActionFailed',message:
       'Notification change saved on this browser, but could not sync to other devices yet.'});
     });
    }
   }else dispatch(action);
   return;
  }
  if(action.type==="resume"||action.type==="rollDailyDay"){
   if(pending.current===0)void reload();
   return;
  }
  if(!LIVE_ACTIONS.has(action.type)){dispatch({type:"webActionBlocked"});return;}
  if(action.type==="tap"){
   // Measure physical-input timing BEFORE the serialized save queue.
   // Browser hints remain untrusted. No raw timestamps or cursor data leave the client.
   const now=globalThis.performance?.now?.()??Date.now();
   const samples=tapSamples.current;
   samples.push(now);
   while(samples.length>500||(samples.length>0&&now-samples[0]>120000))samples.shift();
   if(now-lastAdvisoryAt.current>=300000&&samples.length>=81){
    const advisory=summarizeTapRegularity(samples);
    if(advisory){
     lastAdvisoryAt.current=now;
     void client.functions.invoke("pup-web-auth",{
      body:{action:"fairplay-signal",...advisory},timeout:10000
     }).then(({data,error})=>{
      if(!error&&data?.fairplay)applyFairplay(data.fairplay);
     }).catch(()=>{/* Advisory failures never block legitimate play. */});
    }
   }
   if(fairplayRef.current.status==="restricted"&&
      Date.parse(fairplayRef.current.restrictedUntil||"")>Date.now()){
    dispatch({type:"webActionFailed",message:"Temporary tap hold is active. You may still care for your puppy."});
    return;
   }
  }
  if(!loaded.current||revision.current<1){
   setSyncStatus(old=>({...old,state:"BLOCKED",errorCode:"CLOUD_SAVE_REQUIRED"}));
   dispatch({type:"webActionFailed",message:"Cloud progress is not ready. Refresh your account and retry; no reward was consumed."});
   void reload();
   return;
  }
  const intent=normalizeIntent(action);
  const exclusiveKey=exclusiveIntentKey(intent);
  if(exclusiveKey&&inFlight.current.has(exclusiveKey)){
   if(intent.type==="care")return;
   dispatch({type:"webActionNotice",message:"This action is already pending. Your confirmed progress will update when it completes."});
   void drainRef.current?.();
   return;
  }
  if(exclusiveKey)inFlight.current.add(exclusiveKey);
  if(intent.type==="care")setPendingActions(n=>n+1);
  // Maintain enqueue order when several controls are tapped in the same tick.
  pending.current++;
  setSyncStatus(old=>({...old,state:"QUEUED",errorCode:null}));
  queue.current=queue.current.catch(()=>{}).then(async()=>{
   await queueGameplayIntent(pupAccount.id,intent);
   if(intent.type==="tap")setQueuedTaps(n=>n+1);
   if(draining.current)drainAgain.current=true;
   else void drainRef.current?.();
  }).catch(error=>{
   if(exclusiveKey)inFlight.current.delete(exclusiveKey);
   if(intent.type==="care")setPendingActions(n=>Math.max(0,n-1));
   // Never send an action that failed to enter durable storage.
   const code=String(error?.message||"PUP_LOCAL_CACHE_UNAVAILABLE");
   setSyncStatus({state:"BLOCKED",revision:revision.current,errorCode:code});
   dispatch({type:"webActionFailed",message:
    "Your browser could not store this action. Enable site storage or free space; it was not sent."});
  }).finally(()=>{
   pending.current=Math.max(0,pending.current-1);
  });
 },[pupAccount.id,reload]);
 // Queued work lives in the durable outbox and survives a reload, but warn
 // before leaving while it is still unsent so players do not assume it saved.
 const hasUnsavedWork=pendingActions>0||queuedTaps>0||
  ["QUEUED","SAVING","QUEUED_OFFLINE","RETRYING"].includes(syncStatus.state);
 useEffect(()=>{
  if(!hasUnsavedWork||typeof window==="undefined")return;
  const warn=event=>{event.preventDefault();event.returnValue="";};
  window.addEventListener("beforeunload",warn);
  return()=>window.removeEventListener("beforeunload",warn);
 },[hasUnsavedWork]);
 useEffect(()=>{
  const refresh=()=>{if(pending.current===0&&document.visibilityState==="visible")void reload();};
  const timer=setInterval(refresh,15000);
  window.addEventListener("focus",refresh);
  document.addEventListener("visibilitychange",refresh);
  return()=>{clearInterval(timer);window.removeEventListener("focus",refresh);
   document.removeEventListener("visibilitychange",refresh)};
 },[reload]);
 useEffect(()=>{
  let alive=true;
  const update=async()=>{
   try{
    const rewardDate=webServerRewardsDate();
    const month=monthKey(rewardDate);
    // Player Cache v2: render the cached schedule instantly (stale is
    // fine), then refresh in the background within its TTL.
    try{
     const cache=await initPlayerCache();
     const {value:cached,stale}=await cache.getStale('monthlyRewards',{fallback:null});
     if(cached?.month===month&&alive){
      try{dispatch({type:"monthlySchedule",schedule:parseMonthlySchedule(cached.json,rewardDate)});}catch{}
      if(!stale)return;
     }
    }catch{}
    const response=await fetch("https://raw.githubusercontent.com/markhitchk/pup-clinker/main/assets/rewards/"+month+".json");
    if(!response.ok)return;
    const json=await response.text();
    if(json.length>524288)return;
    const schedule=parseMonthlySchedule(json,rewardDate);
    try{(await initPlayerCache()).set('monthlyRewards',{month,json}).catch(()=>{});}catch{}
    if(alive&&schedule)dispatch({type:"monthlySchedule",schedule});
   }catch{}
  };
  void update();
  const timer=setInterval(()=>void update(),15*60*1000);
  return()=>{alive=false;clearInterval(timer)};
 },[]);
 const updateAccountName=useCallback(async name=>{
  const displayName=String(name||"").trim().slice(0,24);
  if(displayName.length<2)throw Error("Display name must be at least 2 characters");
  const {data,error}=await client.functions.invoke("pup-web-auth",{body:{action:"account-update",displayName}});
  if(error||!data?.updated)throw Error("PUP_ACCOUNT_UPDATE_FAILED");
  dispatch({type:"hydrate",game:decorateGame({...latest.current.game,guestName:data.displayName}),now:Date.now(),readOnly:true});
  return true;
 },[client,decorateGame]);
 // Parental Settings writes go through their own action (never
 // account-update, which would clear every other session). The server
 // verifies the Parental PIN whenever one is set; errors surface as the
 // catalog codes PARENTAL_PIN_REQUIRED / _INCORRECT / _INVALID.
 const updateParentalSettings=useCallback(async(settings,{pin,newPin}={})=>{
  const body={action:"parental-settings-update"};
  if(settings!==undefined)body.settings=settings;
  if(pin)body.pin=pin;
  if(newPin)body.newPin=newPin;
  const {data,error}=await client.functions.invoke("pup-web-auth",{body});
  if(error||!data?.verified)throw new Error(error?await functionError(error):"PARENTAL_SETTINGS_UPDATE_FAILED");
  const normalized=normalizeParentalSettings(data.parentalSettings);
  setParentalSettingsState(normalized);
  setEngineParentalSettings(normalized);
  setParentalPinSet(data.parentalPinSet===true);
  return normalized;
 },[client]);
 // Predict pending tap rewards for responsiveness; authoritative values only
 // come from the acknowledged server save and can correct this prediction.
 const gameForDisplay=useMemo(()=>{
  if(!queuedTaps)return state.game;
  try{
   const n=Math.min(queuedTaps,80),now=Date.now();
   return projectPendingTapDisplay(state.game,
    Array.from({length:n},(_,i)=>({at:now-(n-i-1)*70})));
  }catch{return state.game;}
 },[state.game,queuedTaps]);
 const account={status:"VERIFIED",username:pupAccount?.username,
  displayName:pupAccount?.displayName||pupAccount?.username,
  discordUserId:pupAccount?.discordUserId||null,
  id:pupAccount?.id,authUserId:user.id,gameplayWritable:loaded.current,
  parentalSettings,parentalPinSet};
 return {state,gameForDisplay,queuedTaps,notificationInbox,act,account,cloudState,
  fairplay,refreshFairplay,parentalSettings,parentalPinSet,updateParentalSettings,
  gameplayBusy:pendingActions>queuedTaps,
  careBusy:inFlight.current.has("care")||pendingActions>queuedTaps,
  startupError:syncStatus.errorCode?{code:syncStatus.errorCode}:null,syncStatus,lastSavedAt,pendingActions,
  retryPendingActions:()=>{void drainRef.current?.();},
  refreshAccount:reload,updateAccountName};
}

function gameplayMessage(code){
 return ({
  PUP_CASINO_RECOVERY_UNAVAILABLE:'This saved round cannot be recovered here. Finish it in the registered Android app, then refresh.',
  PUP_CASINO_ANDROID_ROUND_PENDING:'Finish your saved Casino round in the registered Android app, let it sync, then refresh here. Your wager has been preserved.',
  GACHA_INSUFFICIENT_TREATS:'You need 2,500 Treats for a capsule. Refresh if your balance changed on Android.',
  GACHA_INSUFFICIENT_TICKET:'You need one Common Ticket for a capsule. Refresh to check your current inventory.',
  NOT_ENOUGH_CASINO_CHIPS:'Not enough Casino Chips. Choose a smaller wager or exchange Treats.',
  BLACKJACK_INSUFFICIENT_CHIPS:'Not enough Casino Chips for this Blackjack wager.',
  CASINO_ROUND_ALREADY_ACTIVE:'Finish your current Casino round before starting another.',
  CLOUD_SAVE_CONFLICT:'Your progress changed on another device. Refreshing your cloud save; check the current result before trying again.',
  PUP_OWNER_DEVICE_UNAVAILABLE:'Your Android PupEye installation could not be verified. Open the registered Android app or use Account recovery.',
  GOAL_ALREADY_CLAIMED:'You already collected this goal reward for the current UTC day. Your progress was refreshed.',
  ADVENT_ALREADY_CLAIMED:'This Advent gift has already been collected.',
   ADVENT_DAY_INVALID:'This Advent gift does not exist.',
   ADVENT_CLOSED:'The Advent event is not open.',
   ADVENT_DISABLED:'The Advent event is temporarily disabled.',
   REWARD_NOT_FOUND:'This reward is no longer available.',
   REWARD_GIFT_CLOSED:'This gift was cancelled, declined or expired.',
   REWARD_GIFT_INELIGIBLE:'This gift no longer meets the exchange or gifting rules. Check your gift offers.',
   REWARD_BALANCE_LIMIT:'Your balance is at its limit. Make room and try claiming again.',
   EVENT_SETTINGS_UNAVAILABLE:'Event status is unavailable. Try again later.',
   ADVENT_DAY_LOCKED:'This Advent door is not open yet.',
   CHRISTMAS_GIFT_INVALID:'Choose Elf or Reindeer for your Christmas gift.',
   CHRISTMAS_GIFT_CLOSED:'The Christmas gift choice opens on Christmas Day and closes after December 31.',
   CHRISTMAS_GIFT_DISABLED:'The Christmas gift is temporarily disabled.',
   CHRISTMAS_GIFT_INELIGIBLE:'This account is not eligible for the Christmas gift.',
   CHRISTMAS_GIFT_ALREADY_OWNED:'You already have that puppy. Choose the other one.',
   DAILY_ALREADY_CLAIMED:'Your daily gift is already claimed for this UTC day. Your progress was refreshed.',
  GOAL_NOT_COMPLETE:'The goal is not yet complete in your confirmed cloud progress. Refresh and check the goal counter.',
  UNKNOWN_DAILY_GOAL:'This goal is not in the current daily reward schedule. Refresh the page to load the latest goals.',
  PARK_NOT_READY:'Your Dog Park adventure is not ready yet. Check its timer.',
  UPGRADE_NOT_AFFORDABLE:'You do not have enough Treats for that upgrade.',
  UPGRADE_MAXED:'That upgrade is already at its maximum level.',
  UPGRADE_LOCKED:'That upgrade is locked. Buy the upgrade before it in the skill tree first.',
  UPGRADE_NEEDS_TICKETS:'You need the required upgrade tickets.',
  TICKET_NOT_AFFORDABLE:'Not enough resources for that ticket.',
  ACCESSORY_NOT_AFFORDABLE:'Not enough resources for that accessory.',
  ACCESSORY_NOT_OWNED:'You must unlock that accessory first.',
  EXCHANGE_NOT_AFFORDABLE:'Not enough resources for that exchange.',
  GACHA_NO_PUPPIES:'There are no eligible puppies left in this Gacha pool.',
  PUPPY_LOCKED:'This puppy is not unlocked yet.',
  PARENTAL_FEATURE_LOCKED:'This feature is turned off by Parental Settings on this account.',
  PUP_NEEDS_REST:'Your puppy is tired. Rest in Pup Care before tapping again.',
  CARE_ACTION_UNAVAILABLE:'This care action is unavailable with your current resources or care meters.',
  PUPEYE_COOLDOWN:'Fair-play cooldown is active. Try again when it ends.',
  PUPEYE_FAIRPLAY_HOLD:'PupEye temporarily paused tapping after sustained unusual activity. Other gameplay remains available and your account is not banned.',
  PUPEYE_FAIRPLAY_UNAVAILABLE:'PupEye could not check fair-play status. No tap was credited. Please retry.',
  PRESTIGE_NOT_UNLOCKED:'Prestige has not been unlocked yet.',
  SKILL_UNAVAILABLE:'This skill is currently unavailable.',
  FINISH_CASINO_FIRST:'Finish your current Casino round before doing that.',
  BETA_ACTION_NOT_PORTED:'This feature is not yet available for the web game.',
  PUP_GAMEPLAY_REJECTED:'The server rejected this action under its current game rules. No rewards or resources were changed.',
  CLOUD_SAVE_REQUIRED:'Open Puppy Clicker on Android and upload its cloud save before playing here.'
 })[code]||'The action could not complete. Refresh your cloud progress and check the saved result before trying again.';
}
