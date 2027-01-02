// kittyCrossPlay.ts: Kitty Tap cloud-save/gameplay for paw-id-auth,
// ported from Kitty Tap's cat-web-auth/crossPlay.ts (Mark 2026-12-31:
// "It should use paw id" — cat-web-auth is NOT deployed). web.ts
// routes here ONLY for the exact https://kittytap.vercel.app origin;
// Puppy origin keeps crossPlay.ts. Kitty tables/RPCs only
// (paw_id_saves, cat_*, cateye_*); never Puppy save tables.
// Kitty economy modules live namespaced in ../_shared/kitty/ so they
// cannot clobber Puppy's _shared beta-economy etc. Advent calendar,
// event settings, parental settings and beta-progression are shared
// (identical logic in both repos).
import {adventDay} from '../_shared/advent-calendar.js';
import {christmasGiftKitty} from "../_shared/kitty/christmas-gift.js";
import {normalizeEventSettings,christmasEnabled} from '../_shared/event-settings.js';
import {legacyCasinoRefund,recoverLegacyCasino} from "./kittyLegacyCasinoRecovery.ts";
import {createHash} from "node:crypto";
import {applyBetaLiveGameplay} from "../_shared/kitty/beta-live-gameplay.ts";
import {applyBetaEconomy,newBetaKotlinSave} from "../_shared/kitty/beta-economy.ts";
import {applyBetaBlackjack} from "../_shared/kitty/beta-blackjack.ts";
import {normalizeParentalSettings,isParentalPinFormat,hashParentalPin,verifyParentalPin} from "../_shared/parental-settings.ts";
import {sanitizePlayerPreferences} from "../_shared/kitty/player-preferences.ts";
import {isReservedNameChange} from "../_shared/kitty/reserved-names.js";

// Web and native players share ONE authoritative paw_id_saves row.
// No browser-generated Kotlin saves, arbitrary balances, or client RNG.
export class CrossPlayError extends Error {
 constructor(status: number, code: string){super(code);this.status=status;this.code=code;}
 status:number;code:string;
}
type Dict=Record<string,any>;
const allowed=new Set([
 "casinoRecoverLegacy","tap","care","purchase","ticket","accessory","equip","exchange","skill","skillRespec",
 "daily","claimDailyGoal","claimAdvent","claimAdventAll","claimChristmasGift","claimInboxReward","claimAllInboxRewards","parkStart","parkClaim","prestige",
 "slotsStart","slotsReveal","rouletteStart","rouletteReveal",
 "plinkoStart","plinkoReveal","scratchStart","scratchReveal",
 "wheelStart","wheelReveal","gacha","claimFreeTest","switch","rename","favorite",
 "afkStart","afkSettle","afkClaim","afkOpen","afkMarkAllRead","afkClearRead",
 "blackjackStart","blackjackHit","blackjackStand","blackjackDouble","blackjackSplit"
]);
const reject=(status:number,code:string):never=>{throw new CrossPlayError(status,code);};
// Claim All RPCs raise '<X>_CLAIM_ALL_FAILED <status>' for a real,
// player-actionable failure. Surface that status as 409 instead of
// masking it as a retryable 503, which made the client outbox retry
// a permanently-failing operation forever and block sync.
const claimAllReject=(error:any):never=>{
 const m=/(?:ADVENT|REWARD)_CLAIM_ALL_FAILED ([A-Z_]+)/.exec(String(error?.message||""));
 if(m)reject(409,m[1]);
 reject(503,"CAT_REWARD_UNAVAILABLE");
};
const canonicalJson=(v:any):string=>v===null||v===undefined?"null":
 Array.isArray(v)?"["+v.map(canonicalJson).join(",")+"]":
 typeof v==="object"?"{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonicalJson(v[k])).join(",")+"}":JSON.stringify(v);
const sha256Hex=(v:string)=>createHash("sha256").update(v).digest("hex");
const isObj=(v:any)=>v!==null&&typeof v==="object"&&!Array.isArray(v);
export function publicCloudSnapshot(save:Dict|null){
 if(!save)return {exists:false,revision:0,updatedAt:null,saveJson:null};
 const source=save.save_data,main=source?.stores?.kitty_clicker_save;
 if(source?.format!=="kitty-clicker-cloud-save"||source.version!==1||!isObj(main?.values))
  reject(409,"CLOUD_SAVE_UNSUPPORTED");
 // Do not deliver device attestations or private save identity to the browser.
 const values=Object.fromEntries(Object.entries(main.values).filter(([k])=>
  k!=="casino_active_round_v1"&&
  !/^(cat_eye_strikes|cateye_|private_|device_|secret_|auth_|discord_token)/i.test(k)));
 return {exists:true,revision:Number(save.revision),updatedAt:save.updated_at,
  saveJson:JSON.stringify({format:source.format,version:1,
   webCompanion:{adventServerTime:Date.now(),nativeCasinoPending:!!main.values.casino_active_round_v1,
    ...(legacyCasinoRefund(main.values)!==null?{nativeCasinoRefund:legacyCasinoRefund(main.values)}:{})},
   stores:{kitty_clicker_save:{values,types:main.types||{}}}})};
}
async function authoritativeSave(admin:any,account:Dict){
 // Browser doesn't become an Android device or bypass its PupEye standing.
 if(account.origin_platform==="web"&&!account.active_installation_uuid){
  // Web registrations cannot impersonate Android's PupEye owner installation.
  const {data:save,error}=await admin.from("paw_id_saves")
   .select("player_uuid,account_uuid,revision,generation,installation_uuid,origin_platform,save_schema,save_data,updated_at")
   .eq("player_uuid",account.player_uuid).maybeSingle();
  if(error)reject(503,"CAT_CLOUD_UNAVAILABLE");
  // No Kitty save yet (e.g. Paw ID created on Puppy/Android first):
  // seed the server-generated default Kitty save so cloud-save-read
  // returns a writable LIVE save instead of a blocked empty view.
  if(!save)return seedKittySave(admin,account,null,"web");
  if(save.account_uuid!==account.id||save.origin_platform!=="web"||
     save.installation_uuid!==null)reject(403,"CAT_WEB_SAVE_UNAVAILABLE");
  return save;
 }
 const {data:owner,error:oe}=await admin.from("cateye_installations")
  .select("id,player_uuid,active,revoked_at")
  .eq("id",account.active_installation_uuid).maybeSingle();
 if(oe)reject(503,"CAT_ENFORCEMENT_UNAVAILABLE");
 if(!owner||owner.player_uuid!==account.player_uuid||owner.active!==true||owner.revoked_at)
  reject(403,"CAT_OWNER_DEVICE_UNAVAILABLE");
 const {data:save,error}=await admin.from("paw_id_saves")
  .select("player_uuid,account_uuid,revision,generation,installation_uuid,save_schema,save_data,updated_at")
  .eq("player_uuid",account.player_uuid).maybeSingle();
 if(error)reject(503,"CAT_CLOUD_UNAVAILABLE");
 if(save&&save.account_uuid!==account.id)reject(409,"CLOUD_SAVE_OWNER_MISMATCH");
 // Owner device verified above; a missing Kitty row is a first Kitty
 // visit, not a conflict. Seed the default save bound to that same
 // installation (mirrors the Puppy Android save row shape).
 if(!save)return seedKittySave(admin,account,
  account.active_installation_uuid,account.origin_platform||"android");
 return save;
}
// First-visit Kitty save seeding. The save body is ALWAYS the
// server-generated newBetaKotlinSave() default (starter 4 kitties,
// zero balances) — client-supplied save data is never accepted here,
// and an existing row is never overwritten: insert-only, and a
// concurrent first visit that wins the insert is re-read and
// returned as-is. revision/generation/save_schema start at 1, the
// same values web registration writes.
export async function seedKittySave(admin:any,account:Dict,
 installationUuid:string|null,originPlatform:string){
 const saveData=newBetaKotlinSave();
 const row={player_uuid:account.player_uuid,account_uuid:account.id,
  installation_uuid:installationUuid,origin_platform:originPlatform,
  revision:1,generation:1,save_schema:1,save_data:saveData,
  payload_hash_sha256:sha256Hex(canonicalJson(saveData)),
  updated_at:new Date().toISOString()};
 const {data,error}=await admin.from("paw_id_saves").insert(row)
  .select("player_uuid,account_uuid,revision,generation,installation_uuid,origin_platform,save_schema,save_data,updated_at")
  .single();
 if(!error&&data)return data;
 if(error?.code==="23505"){
  // Lost a concurrent first-visit race: return the winner's row,
  // never replace it.
  const {data:existing,error:re}=await admin.from("paw_id_saves")
   .select("player_uuid,account_uuid,revision,generation,installation_uuid,origin_platform,save_schema,save_data,updated_at")
   .eq("player_uuid",account.player_uuid).maybeSingle();
  if(re)reject(503,"CAT_CLOUD_UNAVAILABLE");
  if(existing&&existing.account_uuid!==account.id)
   reject(409,"CLOUD_SAVE_OWNER_MISMATCH");
  if(existing)return existing;
 }
 reject(503,"CAT_CLOUD_SEED_UNAVAILABLE");
}
function validatedIntent(raw:any){
 if(!isObj(raw)||typeof raw.type!=="string"||!allowed.has(raw.type))
  reject(400,"CAT_GAMEPLAY_ACTION_INVALID");
 // Intent-only field whitelist: values, inventory, costs, payout, RNG,
 // timestamp and whole save data can never be supplied by the browser.
 if(raw.type==="claimInboxReward"){
  if(typeof raw.id!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(raw.id))reject(400,"REWARD_NOT_FOUND");
  return {type:raw.type,id:raw.id};
 }
 if(raw.type==="claimAdvent"){
  if(!adventDay(raw.id))reject(400,"ADVENT_DAY_INVALID");
  return {type:raw.type,id:raw.id};
 }
 if(raw.type==="claimAdventAll"||raw.type==="claimAllInboxRewards")return {type:raw.type};
 if(raw.type==="claimChristmasGift"){
  if(!christmasGiftKitty(raw.id))reject(400,"CHRISTMAS_GIFT_INVALID");
  return {type:raw.type,id:raw.id};
 }
 return {
  type:raw.type,
  payment:typeof raw.payment==="string"?raw.payment:undefined,
  id:typeof raw.id==="string"?raw.id:undefined,
  kind:typeof raw.kind==="string"?raw.kind:undefined,
  upgradeId:typeof raw.upgradeId==="string"?raw.upgradeId:undefined,
  rarity:typeof raw.rarity==="string"?raw.rarity:undefined,
  name:typeof raw.name==="string"?raw.name:undefined,
  skill:typeof raw.skill==="string"?raw.skill:undefined,
  goalId:typeof raw.goalId==="string"?raw.goalId:undefined,
  amount:typeof raw.amount==="number"?raw.amount:undefined,
  wager:typeof raw.wager==="number"?raw.wager:undefined,
  bet:isObj(raw.bet)?{
   type:typeof raw.bet.type==="string"?raw.bet.type:undefined,
   number:typeof raw.bet.number==="number"?raw.bet.number:undefined
  }:undefined
 };
}
// Evidence is checked again inside Postgres against authoritative receipts.
async function strictIntegrity(admin:any,account:Dict,kind:string,id:string,hash:string|null=null){
 try{
  const {error}=await admin.rpc("cateye_web_strict_integrity",{p_account:account.id,p_kind:kind,p_id:id,p_hash:hash});
  if(error)throw error;
 }catch{console.error("PupEye integrity telemetry unavailable");}
}
async function strictScan(admin:any,account:Dict,kind:string){
 try{
  const {error}=await admin.rpc("cateye_web_strict_scan",{p_account:account.id,p_kind:kind});
  if(error)throw error;
 }catch{console.error("PupEye behavioral telemetry unavailable");}
}
export async function kittyCrossPlay(admin:any,account:Dict,body:Dict,sessionPolicy:Dict|null=null){
 if(body.action==="account-update"){
  const name=body.displayName;
  if(typeof name!=="string"||name.trim().length<2||name.trim().length>24||
   !/^[\p{L}\p{N} ._'’-]+$/u.test(name.trim()))reject(400,"CAT_DISPLAY_NAME_INVALID");
  if(isReservedNameChange(name.trim(),account.display_name))
   reject(400,"CAT_DISPLAY_NAME_INVALID");
  const {data,error}=await admin.from("paw_ids")
   .update({display_name:name.trim(),updated_at:new Date().toISOString()})
   .eq("id",account.id).eq("status","active").select("display_name").single();
  if(error)reject(503,"PAW_ID_UPDATE_FAILED");
  return {updated:true,displayName:data.display_name};
 }
 if(body.action==="parental-settings-update"){
  // Parental Settings live on the account row. The Parental PIN hash is
  // checked here and never leaves the server; only parentalPinSet is
  // reported. While no PIN is set, writes are ungated so the parent can
  // create the first PIN (and so the one-time PIN modal can record that
  // it was seen). Once a PIN exists, every change requires it.
  const storedPin=typeof account.parental_pin==="string"&&account.parental_pin?account.parental_pin:null;
  const pin=body.pin===undefined||body.pin===null?null:body.pin;
  const newPin=body.newPin===undefined||body.newPin===null?null:body.newPin;
  if(pin!==null&&!isParentalPinFormat(pin))reject(400,"PARENTAL_PIN_INVALID");
  if(newPin!==null&&!isParentalPinFormat(newPin))reject(400,"PARENTAL_PIN_INVALID");
  if(storedPin){
   if(pin===null)reject(403,"PARENTAL_PIN_REQUIRED");
   if(!(await verifyParentalPin(pin as string,storedPin)))reject(403,"PARENTAL_PIN_INCORRECT");
  }
  const hasSettings=body.settings!==undefined&&body.settings!==null;
  if(hasSettings&&(typeof body.settings!=="object"||Array.isArray(body.settings)))
   reject(400,"CAT_GAMEPLAY_ACTION_INVALID");
  const nextSettings=hasSettings?normalizeParentalSettings(body.settings)
   :normalizeParentalSettings(account.parental_settings);
  const updates:Dict={updated_at:new Date().toISOString()};
  if(hasSettings)updates.parental_settings=nextSettings;
  if(newPin!==null)updates.parental_pin=await hashParentalPin(newPin as string);
  if(hasSettings||newPin!==null){
   const {error}=await admin.from("paw_ids").update(updates)
    .eq("id",account.id).eq("status","active");
   if(error)reject(503,"PAW_ID_UPDATE_FAILED");
  }
  return {updated:hasSettings||newPin!==null,verified:true,
   parentalSettings:nextSettings,parentalPinSet:newPin!==null||!!storedPin};
 }
 if(body.action==="preferences-read"||body.action==="preferences-update"){
  // Player Cache v2 account-synced preferences. Allowlist-sanitized,
  // last-write-wins by client updatedAt, scoped to the verified account
  // row only. Fails closed (503) until the migration is applied; the
  // client keeps working from its on-device cache.
  const {data:row,error:readError}=await admin.from("cat_player_preferences")
   .select("preferences,updated_at").eq("account_uuid",account.id).maybeSingle();
  if(readError)reject(503,"CAT_PREFERENCES_UNAVAILABLE");
  const stored=row?.preferences??null;
  const storedAt=row?.updated_at?Date.parse(row.updated_at):0;
  if(body.action==="preferences-read")
   return {verified:true,preferences:stored,updatedAt:storedAt||null};
  // Public-computer sessions may read/apply prefs in-tab but never
  // persist them to the account (server-side, not just client-side).
  if(sessionPolicy?.public===true)reject(403,"CAT_PREFERENCES_INVALID");
  const clean=sanitizePlayerPreferences(body.preferences);
  const clientAt=Number(body.updatedAt);
  if(!clean||!Number.isFinite(clientAt)||clientAt<=0)
   reject(400,"CAT_PREFERENCES_INVALID");
  if(storedAt&&clientAt<=storedAt)
   return {verified:true,updated:false,preferences:stored,updatedAt:storedAt};
  const {error}=await admin.from("cat_player_preferences").upsert({
   account_uuid:account.id,preferences:clean,
   updated_at:new Date(clientAt).toISOString()},{onConflict:"account_uuid"});
  if(error)reject(503,"CAT_PREFERENCES_UNAVAILABLE");
  return {verified:true,updated:true,preferences:clean,updatedAt:clientAt};
 }
 const current=await authoritativeSave(admin,account);
 if(body.action==="cloud-save-read")return {
  verified:true,account:{id:account.id,username:account.username,
   displayName:account.display_name||account.username,
   parentalSettings:normalizeParentalSettings(account.parental_settings),
   parentalPinSet:typeof account.parental_pin==="string"&&!!account.parental_pin},
  cloud:publicCloudSnapshot(current)
 };
 if(body.action!=="gameplay")reject(400,"CAT_ACTION_INVALID");
 if(!current)reject(409,"CLOUD_SAVE_REQUIRED");
 const intent=validatedIntent(body.intent);
 // Parental Settings content locks are enforced server-side so a stale or
 // modified client cannot bypass them. Casino intents include the
 // treats->chips exchange, which exists only to fund the Casino.
 const parental=normalizeParentalSettings(account.parental_settings);
 if(parental.lockCasino&&(/^(slots|roulette|plinko|scratch|wheel|blackjack)/.test(intent.type)||intent.type==="exchange"))
  reject(409,"PARENTAL_FEATURE_LOCKED");
 if(parental.lockGacha&&intent.type==="gacha")
  reject(409,"PARENTAL_FEATURE_LOCKED");
 // Every modern browser operation has a stable UUID, including when the HTTP
 // response is lost. The ledger is checked before revision conflicts to
 // recognize successful older operations without applying a reward twice.
 const operationId=body.operationId;
 const durable=typeof operationId==="string"&&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(operationId);
 if(operationId!==undefined&&!durable)reject(400,"CAT_OPERATION_ID_INVALID");
 if(["claimAdvent","claimAdventAll","claimChristmasGift","claimInboxReward","claimAllInboxRewards"].includes(intent.type)&&!durable)reject(400,"CAT_OPERATION_ID_INVALID");
 if(intent.type==="claimInboxReward"){
  if(!Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<1)reject(400,"CLOUD_REVISION_REQUIRED");
  const {data,error}=await admin.rpc("cat_reward_redeem",{p_account:account.id,p_id:intent.id,p_revision:body.expectedRevision});
  if(error||!data)reject(503,"CAT_REWARD_UNAVAILABLE");
  if(data.status==="REWARD_NOT_FOUND")await strictIntegrity(admin,account,"gift",intent.id);
  if(!["saved","duplicate"].includes(data.status))reject(409,data.status);
  if(data.status==="saved")await strictScan(admin,account,"reward");
  return {saved:true,duplicate:data.status==="duplicate",operationId,rewardLabel:data.label,cloud:publicCloudSnapshot(await authoritativeSave(admin,account))};
 }
 // Deterministic ledger receipt for this account and door, independent
 // of browser-generated UUIDs. It also survives native save rewrites.
 let ledgerOperationId=operationId;
 if(intent.type==="claimAdvent"){
  const hex=sha256Hex("advent:2026:"+account.id+":"+intent.id);
  ledgerOperationId=hex.slice(0,8)+"-"+hex.slice(8,12)+"-5"+hex.slice(13,16)+"-a"+hex.slice(17,20)+"-"+hex.slice(20,32);
 }
 const intentHash=durable?sha256Hex(canonicalJson(intent)):null;
 if(durable){
  const {data:receipt,error}=await admin.rpc("cat_web_gameplay_receipt",{
   p_account_uuid:account.id,p_operation_id:ledgerOperationId,p_intent_hash:intentHash
  });
  if(error||!receipt)reject(503,"CAT_OPERATION_LEDGER_UNAVAILABLE");
  if(receipt.status==="reused_id"){await strictIntegrity(admin,account,"receipt",ledgerOperationId,intentHash);reject(409,"CAT_OPERATION_ID_REUSED");}
  if(receipt.status==="saved")
   return {saved:true,duplicate:true,operationId,cloud:publicCloudSnapshot(current)};
  if(receipt.status!=="unknown")reject(503,"CAT_OPERATION_LEDGER_UNAVAILABLE");
 }
 if(!Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<1)
  reject(400,"CLOUD_REVISION_REQUIRED");
 if(intent.type==="claimAdvent"){
  const {data,error}=await admin.rpc("cat_event_settings_public");
  const settings=normalizeEventSettings(data);
  if(error||!settings)reject(503,"EVENT_SETTINGS_UNAVAILABLE");
  if(!christmasEnabled(settings))reject(409,"ADVENT_DISABLED");
  const {data:queued,error:qe}=await admin.rpc("cat_advent_queue",{p_account:account.id,p_day:intent.id,p_revision:body.expectedRevision});
  if(qe||!queued)reject(503,"CAT_REWARD_UNAVAILABLE");
  if(!["saved","duplicate"].includes(queued.status))reject(409,queued.status);
  return {saved:true,duplicate:queued.status==="duplicate",operationId,rewardLabel:typeof queued.label==="string"?queued.label:null,cloud:publicCloudSnapshot(await authoritativeSave(admin,account))};
 }
 if(intent.type==="claimAllInboxRewards"){
  const {data:claimed,error:qe}=await admin.rpc("cat_reward_claim_all",{p_account:account.id,p_revision:body.expectedRevision});
  if(qe)claimAllReject(qe);
  if(!claimed)reject(503,"CAT_REWARD_UNAVAILABLE");
  if(!["saved","empty"].includes(claimed.status))reject(409,claimed.status);
  if(claimed.status==="saved")await strictScan(admin,account,"reward");
  return {saved:true,duplicate:claimed.status==="empty",operationId,
   rewardLabels:Array.isArray(claimed.labels)?claimed.labels.filter((l:any)=>typeof l==="string"):[],
   rewardSkipped:Number.isSafeInteger(claimed.skipped)?claimed.skipped:0,
   cloud:publicCloudSnapshot(await authoritativeSave(admin,account))};
 }
 if(intent.type==="claimAdventAll"){
  const {data,error}=await admin.rpc("cat_event_settings_public");
  const settings=normalizeEventSettings(data);
  if(error||!settings)reject(503,"EVENT_SETTINGS_UNAVAILABLE");
  if(!christmasEnabled(settings))reject(409,"ADVENT_DISABLED");
  const {data:claimed,error:qe}=await admin.rpc("cat_advent_claim_all",{p_account:account.id,p_revision:body.expectedRevision});
  if(qe)claimAllReject(qe);
  if(!claimed)reject(503,"CAT_REWARD_UNAVAILABLE");
  if(!["saved","empty"].includes(claimed.status))reject(409,claimed.status);
  return {saved:true,duplicate:claimed.status==="empty",operationId,
   adventLabels:Array.isArray(claimed.labels)?claimed.labels.filter((l:any)=>typeof l==="string"):[],
   rewardSkipped:Number.isSafeInteger(claimed.skipped)?claimed.skipped:0,
   cloud:publicCloudSnapshot(await authoritativeSave(admin,account))};
 }
 if(intent.type==="claimChristmasGift"){
  const {data,error}=await admin.rpc("cat_event_settings_public");
  const settings=normalizeEventSettings(data);
  if(error||!settings)reject(503,"EVENT_SETTINGS_UNAVAILABLE");
  if(!christmasEnabled(settings))reject(409,"CHRISTMAS_GIFT_DISABLED");
  const {data:queued,error:qe}=await admin.rpc("cat_christmas_gift_queue",{p_account:account.id,p_kitty:intent.id,p_revision:body.expectedRevision});
  if(qe||!queued)reject(503,"CAT_REWARD_UNAVAILABLE");
  if(!["saved","duplicate"].includes(queued.status))reject(409,queued.status);
  return {saved:true,duplicate:queued.status==="duplicate",operationId,rewardLabel:typeof queued.label==="string"?queued.label:null,christmasGift:typeof queued.kitty==="string"?queued.kitty:null,cloud:publicCloudSnapshot(await authoritativeSave(admin,account))};
 }
 if(Number(current.revision)!==body.expectedRevision)reject(409,"CLOUD_SAVE_CONFLICT");
 if(intent.type==="tap"){
  // Server time and verified identity control actual restrictions; browser hints never do.
  const {data:guard,error:ge}=await admin.rpc("cateye_web_fairplay_status",{
   p_account_uuid:account.id
  });
  if(ge||!guard||typeof guard.status!=="string")reject(503,"CATEYE_FAIRPLAY_UNAVAILABLE");
  if(guard.status==="restricted")reject(429,"CATEYE_FAIRPLAY_HOLD");
 }
 if(/^(slots|roulette|plinko|scratch|wheel|blackjack)/.test(intent.type)&&
    current.save_data?.stores?.kitty_clicker_save?.values?.casino_active_round_v1)
  reject(409,"CAT_CASINO_ANDROID_ROUND_PENDING");
  const kittyReward = intent.type==="claimFreeTest" || /^(gacha$|slots|roulette|plinko|scratch|wheel|blackjack)/.test(intent.type);
 let catalog = [];
 let catalogVersion = null;
 if (kittyReward) {
  const {data,error}=await admin.rpc("cat_rarity_reward_snapshot");
  if(error || !Array.isArray(data?.rows) || !Number.isSafeInteger(data.version)) reject(503,"CAT_CATALOG_UNAVAILABLE");
  catalog=data.rows;
  catalogVersion=data.version;
 }
 let next;
 try{
  next=intent.type==="casinoRecoverLegacy"?recoverLegacyCasino(current.save_data):intent.type==="tap"||intent.type==="care"
   ?applyBetaLiveGameplay(current.save_data,intent,Date.now(),account.parental_settings)
   :intent.type.startsWith("blackjack")
    ?await applyBetaBlackjack(current.save_data,intent,Date.now(),catalog)
    :await applyBetaEconomy(current.save_data,intent,Date.now(),catalog,account.parental_settings);
 }catch(e){
  const code=String((e as Error)?.message||"");
  if(code==="CAT_TAP_RATE_LIMIT"){
   // Rejected taps do not earn rewards. Count server-verified burst failures.
   try{await admin.rpc("cateye_web_fairplay_record",{
    p_account_uuid:account.id,p_signal:"tap_rate_rejected",p_observation:{}
   });}catch{/* A telemetry failure may not turn a rejected tap into a reward. */}
   reject(429,"CAT_TAP_RATE_LIMIT");
  }
  // Only known, non-sensitive rule failures may reach the UI.
  if(new Set(["GACHA_INSUFFICIENT_TREATS","GACHA_INSUFFICIENT_TICKET",
   "NOT_ENOUGH_CASINO_CHIPS","BLACKJACK_INSUFFICIENT_CHIPS",
   "CAT_CASINO_RECOVERY_UNAVAILABLE","CASINO_ROUND_ALREADY_ACTIVE","CASINO_ROUND_NOT_FOUND","BLACKJACK_ROUND_NOT_FOUND",
   "INVALID_WAGER","BLACKJACK_INVALID_WAGER","BLACKJACK_CANNOT_DOUBLE",
   "BLACKJACK_CANNOT_SPLIT","BLACKJACK_MOVE_UNAVAILABLE",
   "DAILY_ALREADY_CLAIMED","GOAL_ALREADY_CLAIMED","GOAL_NOT_COMPLETE",
   "ADVENT_DAY_INVALID","ADVENT_ALREADY_CLAIMED","ADVENT_CLOSED","ADVENT_DAY_LOCKED",
   "UNKNOWN_DAILY_GOAL","PARK_NOT_READY","UPGRADE_NOT_AFFORDABLE",
   "UPGRADE_MAXED","UPGRADE_NEEDS_TICKETS","TICKET_NOT_AFFORDABLE",
   "ACCESSORY_NOT_AFFORDABLE","ACCESSORY_NOT_OWNED",
   "EXCHANGE_NOT_AFFORDABLE","GACHA_NO_KITTIES","KITTY_LOCKED",
   "FREE_TEST_KITTY_INVALID","FREE_TEST_KITTY_UNAVAILABLE","FREE_TEST_KITTY_ALREADY_OWNED",
   "CAT_NEEDS_REST","CARE_ACTION_UNAVAILABLE","CATEYE_COOLDOWN",
   "PRESTIGE_NOT_UNLOCKED","SKILL_UNAVAILABLE","UNKNOWN_SKILL","UPGRADE_LOCKED","FINISH_CASINO_FIRST",
   "KITTY_NAME_REQUIRED","AFK_REWARD_NOT_FOUND",
   "BETA_ACTION_NOT_PORTED"]).has(code))
   reject(409,code);
  reject(409,"CAT_GAMEPLAY_REJECTED");
 }
 const savedAt=new Date().toISOString();
 let written:Dict|null=null;
 if(durable || kittyReward){
  // Postgres locks the original save row and atomically applies the new save
  // and the unique receipt. A concurrent duplicate never applies twice.
  const {data:commit,error}=await admin.rpc(kittyReward?"cat_rarity_reward_commit":"cat_web_gameplay_commit",{
   ...(kittyReward?{p_catalog_version:catalogVersion}:{}),
   p_player_uuid:account.player_uuid,p_account_uuid:account.id,
   p_expected_revision:body.expectedRevision,p_operation_id:ledgerOperationId??crypto.randomUUID(),
   p_intent_hash:intentHash??sha256Hex(canonicalJson(intent)),p_intent_type:intent.type,
   p_save_data:next,p_payload_hash:sha256Hex(canonicalJson(next))
  });
  if(error||!commit)reject(503,"CAT_CLOUD_WRITE_UNAVAILABLE");
  if(commit.status==="reused_id"){if(durable)await strictIntegrity(admin,account,"receipt",ledgerOperationId,intentHash);reject(409,"CAT_OPERATION_ID_REUSED");}
  if(commit.status==="conflict")reject(409,"CLOUD_SAVE_CONFLICT");
  if(commit.status==="missing")reject(409,"CLOUD_SAVE_REQUIRED");
  if(!["saved","duplicate"].includes(commit.status))reject(503,"CAT_CLOUD_WRITE_UNAVAILABLE");
  written=await authoritativeSave(admin,account);
  if(!written||Number(written.revision)<Number(commit.revision))
   reject(503,"CAT_CLOUD_WRITE_UNAVAILABLE");
  if(commit.status==="duplicate")
   return {saved:true,duplicate:true,operationId,cloud:publicCloudSnapshot(written)};
 }else{
  // Backwards compatibility for clients already open during deployment.
  const {data:legacy,error}=await admin.from("paw_id_saves")
   .update({revision:body.expectedRevision+1,save_data:next,
    payload_hash_sha256:sha256Hex(canonicalJson(next)),updated_at:savedAt})
   .eq("player_uuid",account.player_uuid).eq("account_uuid",account.id)
   .eq("revision",body.expectedRevision)
   .select("revision,save_data,updated_at").maybeSingle();
  if(error)reject(503,"CAT_CLOUD_WRITE_UNAVAILABLE");
  if(!legacy)reject(409,"CLOUD_SAVE_CONFLICT");
  written=legacy;
 }
 // Never roll back a successful save because an optional audit failed.
 if(intent.type!=="tap"||Number(written.revision)%100===0){
  try{await admin.from("cateye_events").insert({
   player_uuid:account.player_uuid,installation_uuid:account.active_installation_uuid,
   event_code:"WEB_CROSSPLAY_GAMEPLAY",severity:"info",
   detail:{action:intent.type,revision:Number(written.revision)}
  });}catch{console.error("Cross-play audit unavailable after commit");}
 }
 let fairplay;
 if(intent.type==="tap"){
  try{
   const {data,error}=await admin.rpc("cateye_web_fairplay_record",{
    p_account_uuid:account.id,p_signal:"tap_accepted",p_observation:{}
   });
   if(error)throw error;
   fairplay=data;
   if(Number(written.revision)%100===0)await strictScan(admin,account,"tap");
  }catch{console.error("PupEye Web tap telemetry unavailable after commit");}
 }
 return {saved:true,...(durable?{operationId}:{}),cloud:publicCloudSnapshot(written),
  ...(fairplay?{fairplay}:{} )};
}
