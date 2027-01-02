import {checkWebPupEye,WebPupEyeError} from './_lib/webPupEye.js';
import {randomUUID,createHash} from "node:crypto";
import {dbClient,ensure,validateRequest,getPupIdentity,PupError,fail,isStaff} from "./_lib/pupIdentity.js";
import {createClient} from "@supabase/supabase-js";
import {normalizeAvatarUrl} from "../private/src/lib/avatarUrl.js";
import {LEADERBOARD_METRICS,scoreFromVerifiedSave,publicLeaderboard,publicUnifiedLeaderboard,isLeaderboardExcludedByParental} from "./_lib/leaderboardCore.js";
import {isLeaderboardActionAllowed,leaderboardParticipation,isRankedAccountEligible} from "./_lib/leaderboardAccess.js";
import {isValidTimeZone,claimOpen,huntOpen} from "../private/supabase/functions/_shared/new-year.js";
import {getClientIp,lookupIpLocation} from "./_lib/networkRisk.js";
import {timezoneCountryMismatch} from "./_lib/newYearClaim.js";
import {kofiWebhookHandler} from "./_lib/kofiWebhook.js";
import {validUsername,escapeIlike,normalizeProfileRow,privacyOf,ownedPetIds,deriveAchievements,buildPublicProfile,validateProfileUpdate,ProfileError} from "./_lib/profileCore.js";

// ===== avatar (merged) =====
const BUCKET="pup-profile-avatars";
const AVATAR_NAME=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/avatar\.(png|jpg|webp)$/;
const safeUrl=(db,path,version)=>path?db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl+'?v='+encodeURIComponent(version||'1'):null;
const accountAvatar=(db,account)=>normalizeAvatarUrl(account.profile_avatar_url)||
 safeUrl(db,account.profile_avatar_path,account.updated_at);

async function avatarHandler(req,res){
 try{
  validateRequest(req,res);
  const db=dbClient();
  const actor=await getPupIdentity(req,db);
  await checkWebPupEye(db,actor.account.id,'profile',req.headers,{vercel:process.env.VERCEL==='1'});
  const action=req.body?.action;
  if(action==="read"){
   return res.status(200).json({ok:true,avatarPath:actor.account.profile_avatar_path||null,
    avatarUrl:accountAvatar(db,actor.account)});
  }
  if(action==="update"){
   if(actor.account.is_protected===true)throw new PupError(403,"SYSTEM_ACCOUNT_PROTECTED");
   // New web clients store a public HTTPS URL in the dedicated account field.
   if(Object.prototype.hasOwnProperty.call(req.body||{},"avatarUrl")){
    const submitted=req.body.avatarUrl;
    const url=submitted===null?null:normalizeAvatarUrl(submitted);
    if(submitted!==null&&!url)throw new PupError(400,"AVATAR_URL_INVALID");
    const changed=ensure(await db.from("pup_accounts").update({
     profile_avatar_url:url,profile_avatar_path:null,updated_at:new Date().toISOString()
    }).eq("id",actor.account.id).eq("status","active").select("id,updated_at").single());
    return res.status(200).json({ok:true,updated:true,avatarPath:null,avatarUrl:url});
   }
   // Preserve compatibility for previously shipped clients with storage avatars.
   const path=req.body?.avatarPath;
   if(path!==null&&
     (typeof path!=="string"||!AVATAR_NAME.test(path)||!path.startsWith(actor.uid+"/")))
    throw new PupError(400,"AVATAR_PATH_INVALID");
   if(path){
    const info=await db.storage.from(BUCKET).info(path);
    if(info.error||!info.data)throw new PupError(404,"AVATAR_NOT_FOUND");
    if(Number(info.data.size||0)>2097152)throw new PupError(400,"AVATAR_TOO_LARGE");
   }
   const changed=ensure(await db.from("pup_accounts").update({
    profile_avatar_url:null,profile_avatar_path:path,updated_at:new Date().toISOString()
   }).eq("id",actor.account.id).eq("status","active").select("id,updated_at").single());
   return res.status(200).json({ok:true,updated:true,avatarPath:path,avatarUrl:safeUrl(db,path,changed.updated_at)});
  }
  throw new PupError(400,"INVALID_AVATAR_ACTION");
 }catch(error){return fail(res,error instanceof WebPupEyeError?new PupError(error.status,error.code):error);}
}

// ===== leaderboard (merged) =====
class Failure extends Error{constructor(status,code){super(code);this.status=status;}}
const validLeaderboardId=id=>typeof id==="string"&&/^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(id);
function need(data){if(data.error)throw new Failure(503,"LEADERBOARD_UNAVAILABLE");return data.data;}
function database(){
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Failure(503,"LEADERBOARD_UNAVAILABLE");
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
async function ineligibilityReason(db,account){
 if(account.status!=="active")return "account";
 const p=need(await db.from("pupeye_players").select("id,guild_role,status").eq("id",account.player_uuid).maybeSingle());
 if(!p||p.status!=="active")return "player";
 const predicates=["player_uuid.eq."+account.player_uuid];
 if(/^\d{15,22}$/.test(account.discord_user_id||""))predicates.push("discord_user_id.eq."+account.discord_user_id);
 const targets=need(await db.from("pupeye_ban_targets").select("ban_uuid").or(predicates.join(",")))||[];
 const ids=[...new Set(targets.map(t=>t.ban_uuid).filter(validLeaderboardId))];
 if(ids.length){
  const bans=need(await db.from("pupeye_global_bans").select("id,status,expires_at,revoked_at").in("id",ids).eq("status","active"))||[];
  if(bans.some(b=>!b.revoked_at&&(!b.expires_at||Date.parse(b.expires_at)>Date.now())))return "banned";
 }
 return p.guild_role==="DEVELOPER"?"developer":null;
}
async function current(db,req){
 const bearer=String(req.headers?.authorization||"");
 if(!/^Bearer\s+[^\s]+$/.test(bearer)||bearer.length>5000)throw new Failure(401,"SIGN_IN_REQUIRED");
 const auth=await db.auth.getUser(bearer.replace(/^Bearer\s+/,""));
 if(auth.error||!auth.data?.user)throw new Failure(401,"SIGN_IN_REQUIRED");
 const link=need(await db.from("pup_web_auth_links").select("account_uuid").eq("auth_user_id",auth.data.user.id).maybeSingle());
 if(!link||!validLeaderboardId(link.account_uuid))throw new Failure(403,"PUP_ACCOUNT_REQUIRED");
 const account=need(await db.from("pup_accounts").select("id,player_uuid,discord_user_id,status").eq("id",link.account_uuid).maybeSingle());
 if(!account||!validLeaderboardId(account.player_uuid)||account.status!=="active")throw new Failure(403,"ACCOUNT_NOT_ACTIVE");
 const reason=await ineligibilityReason(db,account);
 if(!isLeaderboardActionAllowed({reason,method:req.method}))throw new Failure(403,"ACCOUNT_INELIGIBLE");
 return {...account,leaderboardReason:reason};
}
async function list(db,account,metric,unified=false){
 if(!LEADERBOARD_METRICS.includes(metric))throw new Failure(400,"INVALID_METRIC");
 const rows=need(await db.from("pup_leaderboard_participants")
  .select("account_uuid,opted_in,excluded").eq("opted_in",true).eq("excluded",false).limit(5000))||[];
 const ids=rows.map(r=>r.account_uuid).filter(validLeaderboardId);
 // Guests (account === null) get the same opt-in public board signed-in
 // players see: publicLeaderboard/publicUnifiedLeaderboard only ever
 // project rank, username, displayName and scores. No participation
 // state, no self row, and no private fields leave the server.
 const mine=account?need(await db.from("pup_leaderboard_participants")
   .select("opted_in,excluded").eq("account_uuid",account.id).maybeSingle()):null;
 const participation=account?leaderboardParticipation({reason:account.leaderboardReason,optedIn:mine?.opted_in,excluded:mine?.excluded})
  :{participating:false,canParticipate:false,guest:true};
 if(!ids.length)return {metric,...participation,top:[],self:null,total:0};
 const accounts=need(await db.from("pup_accounts")
  .select("id,player_uuid,discord_user_id,username,display_name,status,parental_settings").in("id",ids))||[];
 const players=need(await db.from("pupeye_players")
  .select("id,guild_role,status").in("id",accounts.map(a=>a.player_uuid)))||[];
 const pmap=new Map(players.map(p=>[p.id,p]));
 const saveRows=need(await db.from("pup_account_saves")
  .select("account_uuid,save_schema,revision,save_data").in("account_uuid",ids))||[];
 const saves=new Map(saveRows.map(s=>[s.account_uuid,s]));
 const targets=need(await db.from("pupeye_ban_targets")
  .select("ban_uuid,player_uuid").in("player_uuid",accounts.map(a=>a.player_uuid)))||[];
 const bansIds=[...new Set(targets.map(t=>t.ban_uuid).filter(validLeaderboardId))];
 const bans=bansIds.length?need(await db.from("pupeye_global_bans")
  .select("id,status,expires_at,revoked_at").in("id",bansIds).eq("status","active"))||[]:[];
 const activeBans=new Set(bans.filter(b=>!b.revoked_at&&(!b.expires_at||Date.parse(b.expires_at)>Date.now())).map(b=>b.id));
 const excludedPlayers=new Set(targets.filter(t=>activeBans.has(t.ban_uuid)).map(t=>t.player_uuid));
 const eligible=accounts.filter(a=>isRankedAccountEligible(a,pmap.get(a.player_uuid),excludedPlayers))
  .filter(a=>!isLeaderboardExcludedByParental(a.parental_settings))
  .filter(a=>typeof a.username==="string")
  .map(a=>({key:a.id,username:a.username,displayName:a.display_name||a.username,scores:Object.fromEntries(LEADERBOARD_METRICS.map(key=>[key,scoreFromVerifiedSave(saves.get(a.id),key)]))}));
 return {metric,...participation,...(unified?publicUnifiedLeaderboard(eligible,account?.id??null,metric,100):
  publicLeaderboard(eligible.filter(a=>a.scores[metric]!==null).map(a=>({...a,score:a.scores[metric]})),account?.id??null,100))};
}
async function change(db,account,join){
 const relation=db.from("pup_leaderboard_participants");
 const prior=need(await relation.select("account_uuid,excluded").eq("account_uuid",account.id).maybeSingle());
 if(prior?.excluded)throw new Failure(403,"ACCOUNT_INELIGIBLE");
 const when=new Date().toISOString();
 if(prior){
  need(await relation.update({opted_in:join,updated_at:when,...(join?{joined_at:when}:{})}).eq("account_uuid",account.id));
 }else{
  const insert=await relation.insert({account_uuid:account.id,opted_in:join,joined_at:join?when:null});
  if(insert.error){
   // Concurrent first-time requests must not alter staff-owned exclusion state.
   if(insert.error.code!=="23505")throw new Failure(503,"LEADERBOARD_UNAVAILABLE");
   const current=need(await relation.select("excluded").eq("account_uuid",account.id).maybeSingle());
   if(current?.excluded)throw new Failure(403,"ACCOUNT_INELIGIBLE");
   need(await relation.update({opted_in:join,updated_at:when}).eq("account_uuid",account.id));
  }
 }
 return {participating:join};
}
async function leaderboardHandler(req,res){
 res.setHeader("Cache-Control","private, no-store, max-age=0");
 res.setHeader("Content-Type","application/json; charset=utf-8");
 res.setHeader("X-Content-Type-Options","nosniff");
 try{
  if(!["GET","POST"].includes(req.method)){res.setHeader("Allow","GET, POST");throw new Failure(405,"METHOD_NOT_ALLOWED");}
  const db=database();
  const hasAuth=/^Bearer\s+[^\s]+$/.test(String(req.headers?.authorization||""));
  const account=req.method==="GET"&&!hasAuth?null:await current(db,req);
  if(req.method==="POST"){
   const type=req.body?.action;
   if(type!=="join"&&type!=="leave")throw new Failure(400,"INVALID_ACTION");
   return res.status(200).json({ok:true,...await change(db,account,type==="join")});
  }
  const metric=typeof req.query?.metric==="string"?req.query.metric:"treats";
  // Guest board is identical public data for everyone: allow shared
  // caching so anonymous traffic cannot hammer the save reads.
  if(!account)res.setHeader("Cache-Control","public, max-age=60, s-maxage=300, stale-while-revalidate=60");
  return res.status(200).json({ok:true,...await list(db,account,metric,req.query?.view==="unified")});
 }catch(error){return res.status(error.status||503).json({ok:false,error:error instanceof Failure?error.message:"LEADERBOARD_UNAVAILABLE"});}
}

// ===== gifts (primary) =====
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validId=value=>typeof value==="string"&&UUID.test(value);
const validPuppy=value=>typeof value==="string"&&/^[a-z0-9_]{2,80}$/.test(value);
const staffRequired=actor=>{if(!isStaff(actor))throw new PupError(403,"STAFF_ACCESS_REQUIRED");};
async function policy(db,puppyId){
 if(!validPuppy(puppyId))throw new PupError(400,"INVALID_PUPPY");
 const row=ensure(await db.from("pup_exchange_transfer_policy")
  .select("puppy_id,giftable,tradeable,bound,source_copy").eq("puppy_id",puppyId).maybeSingle());
 if(!row)throw new PupError(404,"PUPPY_UNKNOWN");
 return row;
}
async function audit(db,actor,target,action,detail){
 const result=await db.from("pup_admin_actions").insert({
  actor_player_uuid:actor.player.id,target_player_uuid:target,
  action_code:action,detail:{source:"web_system_gift",...detail}
 });
 return result.error?["Audit recording failed"]: [];
}
async function callRarity(db,name,args){
 const {data,error}=await db.rpc(name,args);
 if(!error)return data;
 const codes={OWNER_REQUIRED:403,STAFF_REQUIRED:403,VERSION_CONFLICT:409,OPERATION_REUSED:409,
  INVALID_CHANGE:400,INVALID_GIFT:400,PUPPY_ALREADY_OWNED:409,REQUEST_NOT_PENDING:409,
  TARGET_ACCOUNT_NOT_ACTIVE:409,TARGET_CLOUD_SAVE_REQUIRED:409,PUPPY_NOT_REQUESTABLE:403,
  SYSTEM_ACCOUNT_PROTECTED:403};
 if(Object.hasOwn(codes,error.message))throw new PupError(codes[error.message],error.message);
 if(["23514","23502","22P02","P0002"].includes(error.code))throw new PupError(400,"INVALID_CATALOG_ENTRY");
 throw new PupError(503,"PUP_DATA_UNAVAILABLE");
}
async function grant(db,actor,body){
 staffRequired(actor);
 if(!validId(body.targetPlayerId))throw new PupError(400,"INVALID_GIFT");
 // Protected official accounts receive no gifts/grants, staff included.
 // Owner path: lift is_protected via dashboard SQL first (migration notes).
 const target=ensure(await db.from("pup_accounts").select("id,is_protected")
  .eq("player_uuid",body.targetPlayerId).maybeSingle());
 if(target?.is_protected===true)throw new PupError(403,"SYSTEM_ACCOUNT_PROTECTED");
 if(body.rewardKey&&body.rewardKey!=="puppy"){
  if(body.requestId||!validId(body.operationId)||!Number.isSafeInteger(body.amount)||typeof body.rewardKey!=="string"||body.rewardKey.length>40)
   throw new PupError(400,"INVALID_GIFT");
  return callRarity(db,"pup_admin_resource_gift",{p_actor:actor.account.id,p_target:body.targetPlayerId,p_key:body.rewardKey,p_amount:body.amount,p_operation:body.operationId,p_reason:body.reason||"System resource gift"});
 }
 if(!validPuppy(body.puppyId))throw new PupError(400,"INVALID_GIFT");
 return callRarity(db,"pup_rarity_gift",{p_actor:actor.account.id,p_target:body.targetPlayerId,
  p_puppy:body.puppyId,p_operation:body.operationId||body.requestId||randomUUID(),
  p_reason:body.reason||"System puppy gift",p_request:body.requestId||null});
}
async function submitRequest(db,actor,body){
 const puppyId=body.puppyId;
 const rule=await policy(db,puppyId);
 const published=ensure(await db.rpc("pup_rarity_public"));
 if(!published.some(p=>p.puppy_id===puppyId&&p.rarity!=="unobtainable")||!rule.giftable||rule.bound||rule.source_copy)throw new PupError(403,"PUPPY_NOT_REQUESTABLE");
 const note=String(body.note??"").trim();
 if(note.length>400)throw new PupError(400,"NOTE_TOO_LONG");
 const prev=ensure(await db.from("pup_gift_requests")
  .select("id,created_at").eq("account_uuid",actor.account.id)
  .order("created_at",{ascending:false}).limit(1));
 if(prev?.length&&Date.parse(prev[0].created_at)>Date.now()-86400000)
  throw new PupError(429,"REQUEST_COOLDOWN");
 const inserted=await db.from("pup_gift_requests").insert({
  account_uuid:actor.account.id,player_uuid:actor.player.id,puppy_id:puppyId,note
 }).select("id,puppy_id,status,created_at").single();
 if(inserted.error)throw new PupError(inserted.error.code==="23505"?409:503,
   inserted.error.code==="23505"?"REQUEST_ALREADY_PENDING":"REQUEST_FAILED");
 return {request:inserted.data};
}
async function review(db,actor,body){
 staffRequired(actor);
 if(!validId(body.requestId))throw new PupError(400,"INVALID_REQUEST");
 const request=ensure(await db.from("pup_gift_requests")
  .select("id,player_uuid,status").eq("id",body.requestId).maybeSingle());
 if(!request||request.status!=="pending")throw new PupError(409,"REQUEST_NOT_PENDING");
 const note=String(body.note||"").trim().slice(0,400);
 const update=ensure(await db.from("pup_gift_requests").update({
  status:"declined",review_note:note,
  reviewed_at:new Date().toISOString(),reviewed_by_player_uuid:actor.player.id
 }).eq("id",request.id).eq("status","pending").select("id").maybeSingle());
 if(!update)throw new PupError(409,"REQUEST_NOT_PENDING");
 await audit(db,actor,request.player_uuid,"WEB_PUPPY_REQUEST_DECLINED",{requestId:request.id});
 return {declined:true};
}
// Puppy Code redemption (Rewards HQ): codes hash exactly like src/lib/redeem.js.
const CODE_SALT="PUPPY_CLICKER_LOCAL_2026_V1|";
async function redeemCode(db,actor,body){
 const code=body?.code;
 if(typeof code!=="string"||!code.length||code.length>64)throw new PupError(400,"PUP_REDEEM_INVALID");
 const hash=createHash("sha256").update(CODE_SALT+code,"utf8").digest("hex");
 const {data,error}=await db.rpc("pup_redeem_code",{p_account:actor.account.id,p_code_hash:hash,p_role:actor.role||"PLAYER"});
 if(error)throw new PupError(503,"PUP_DATA_UNAVAILABLE");
 if(data?.status==="SAVED")return {message:data.message||"Puppy Code redeemed!",rewards:Array.isArray(data.rewards)?data.rewards:[]};
 if(data?.status==="PUP_REDEEM_ALREADY")throw new PupError(409,"PUP_REDEEM_ALREADY");
 if(data?.status==="PUP_REDEEM_UNAVAILABLE")throw new PupError(409,"PUP_REDEEM_UNAVAILABLE");
 if(data?.status==="PUP_REDEEM_RESTRICTED")throw new PupError(403,"PUP_REDEEM_RESTRICTED");
 if(data?.status==="PUP_REDEEM_INVALID_REWARD")throw new PupError(503,"PUP_DATA_UNAVAILABLE");
 throw new PupError(400,"PUP_REDEEM_INVALID");
}
async function giftsHandler(req,res){
 try{
  validateRequest(req,res);
  const db=dbClient();
  const actor=await getPupIdentity(req,db);
  await checkWebPupEye(db,actor.account.id,'gift',req.headers,{vercel:process.env.VERCEL==='1'});
  const {action}=req.body||{};
  let result;
  if(action==="pupdex-owned"){
   const save=ensure(await db.from("pup_account_saves")
    .select("save_data").eq("player_uuid",actor.player.id).eq("account_uuid",actor.account.id).maybeSingle());
   const saved=save?.save_data?.stores?.puppy_clicker_save?.values?.unlocked_puppies;
   const owned=new Set(["classic","golden","spotty","poodle",...(Array.isArray(saved)?saved:[])]);
   const published=ensure(await db.rpc("pup_rarity_public"));
   result={owned:published.filter(p=>owned.has(p.puppy_id)).map(p=>p.puppy_id)};
  }else if(action==="catalog"){
   const rows=ensure(await db.rpc("pup_rarity_public"));
   const staff=isStaff(actor);
   const owner=staff&&(await callRarity(db,"pup_rarity_manage",{p_actor:actor.account.id,p_action:"read",p_body:{}})).canEdit;
   result={puppies:rows.filter(p=>owner||p.giftable&&!p.bound&&!p.source_copy&&p.rarity!=="unobtainable"),role:actor.role};
  }else if(action==="rarity-read"||action==="rarity-update"){
   result=await callRarity(db,"pup_rarity_manage",{p_actor:actor.account.id,
    p_action:action==="rarity-read"?"read":"update",p_body:req.body});
  }else if(action==="my-requests"){
   const requests=ensure(await db.from("pup_gift_requests")
    .select("id,puppy_id,note,status,created_at,reviewed_at,review_note")
    .eq("account_uuid",actor.account.id).order("created_at",{ascending:false}).limit(30))||[];
   result={requests};
  }else if(action==="request"){
   result=await submitRequest(db,actor,req.body);
  }else if(action==="staff-requests"){
   staffRequired(actor);
   const requests=ensure(await db.from("pup_gift_requests")
    .select("id,account_uuid,player_uuid,puppy_id,note,status,created_at,reviewed_at,review_note")
    .order("created_at",{ascending:false}).limit(100))||[];
   const ids=[...new Set(requests.map(x=>x.account_uuid))];
   const accounts=ids.length?ensure(await db.from("pup_accounts")
    .select("id,username,display_name").in("id",ids)):[];
   const names=new Map(accounts.map(x=>[x.id,x]));
   result={requests:requests.map(x=>({...x,username:names.get(x.account_uuid)?.username||"Unknown",
    displayName:names.get(x.account_uuid)?.display_name||null}))};
  }else if(action==="gift"){
   result=await grant(db,actor,req.body);
  }else if(action==="decline"){
   result=await review(db,actor,req.body);
  }else if(action==="redeem"){
   result=await redeemCode(db,actor,req.body);
  }else if(action==="paw-hunt-start"||action==="paw-hunt-claim"){
   // Daily Paw Hunt: server owns day/amount/once-per-day (migration
   // 20261227120000_pup_paw_hunt.sql). Until that migration is applied
   // the RPC is missing and the client keeps the claim pending.
   const rpc=action==="paw-hunt-start"?"pup_paw_hunt_start":"pup_paw_hunt_claim";
   const {data,error}=await db.rpc(rpc,{p_account:actor.account.id});
   if(error)throw new PupError(503,"PAW_HUNT_UNAVAILABLE");
   if(data?.status==="too-fast")throw new PupError(409,"PAW_HUNT_TOO_FAST");
   result={status:data?.status||"started",day:data?.day||null,
    rewardTreats:data?.rewardTreats||null};
  }else if(action==="new-year-claim"||action==="golden-paw-hunt-start"||action==="golden-paw-hunt-claim"){
   // Rolling local-midnight release (migration 20261228120000, not
   // applied until ship): server computes the submitted zone's window
   // in SQL and enforces once per account. JS window check first so a
   // closed claim fails with catalog wording, not an RPC error.
   const timeZone=req.body?.timeZone;
   if(!isValidTimeZone(timeZone))throw new PupError(400,"NEW_YEAR_TIMEZONE_INVALID");
   const isClaim=action==="new-year-claim";
   if(isClaim&&!claimOpen(Date.now(),timeZone))throw new PupError(409,"NEW_YEAR_CLAIM_CLOSED");
   if(!isClaim&&action==="golden-paw-hunt-start"&&!huntOpen(Date.now(),timeZone))
    throw new PupError(409,"NEW_YEAR_CLAIM_CLOSED");
   let mismatch=false;
   if(isClaim){
    const ip=getClientIp(req.headers,process.env.VERCEL==="1");
    const location=ip?await lookupIpLocation(ip,{key:process.env.PROXYCHECK_API_KEY}):null;
    mismatch=timezoneCountryMismatch(timeZone,location?.country);
   }
   const rpc=isClaim?"pup_new_year_claim"
    :action==="golden-paw-hunt-start"?"pup_golden_paw_hunt_start":"pup_golden_paw_hunt_claim";
   const args=isClaim?{p_account:actor.account.id,p_timezone:timeZone,p_tz_mismatch:mismatch}
    :{p_account:actor.account.id,p_timezone:timeZone};
   const {data,error}=await db.rpc(rpc,args);
   if(error)throw new PupError(503,isClaim?"NEW_YEAR_UNAVAILABLE":"GOLDEN_PAW_HUNT_UNAVAILABLE");
   if(data?.status==="bad-timezone")throw new PupError(400,"NEW_YEAR_TIMEZONE_INVALID");
   if(data?.status==="closed")throw new PupError(409,"NEW_YEAR_CLAIM_CLOSED");
   if(data?.status==="too-fast")throw new PupError(409,"GOLDEN_PAW_HUNT_TOO_FAST");
   result={status:data?.status||"started",rewardTreats:data?.rewardTreats||null,timeZone};
  }else if(action==="bound-state"){
   // Per-account bound/tradeable copy state for UI labelling + picker
   // exclusion. Ledger-backed; unknown state fails closed client-side.
   const data=ensure(await db.rpc("pup_kofi_bound_state",{p_account:actor.account.id}));
   result={boundState:data||{puppies:{},accessories:{}}};
  }else if(action==="rewards-overview"){
   const data=ensure(await db.rpc("pup_rewards_overview",{p_account:actor.account.id}));
   result={pending:data?.pending||[],claimed:data?.claimed||[],redemptions:data?.redemptions||[]};
  }else throw new PupError(400,"INVALID_GIFT_ACTION");
  return res.status(200).json({ok:true,...result});
 }catch(error){
  return fail(res,error instanceof WebPupEyeError?new PupError(error.status,error.code):error);
 }
}

// ===== public player profiles (merged) =====
// Per-site Paw ID profile: identity from pup_accounts, stats/collection
// from the authoritative Puppy save, customization+privacy from
// paw_id_site_profiles (site fixed server-side). Private sections are
// omitted from the public response entirely, never just hidden in UI.
const PROFILE_COLUMNS="bio,banner,theme,featured_pet_id,featured_achievements,privacy_profile,privacy_stats,privacy_collection,privacy_achievements,privacy_activity,privacy_online";
async function profileContext(db,accountId){
 const rowResult=await db.from("paw_id_site_profiles").select(PROFILE_COLUMNS)
  .eq("account_uuid",accountId).eq("site","puppy").maybeSingle();
 if(rowResult.error)throw new PupError(503,"PROFILE_UNAVAILABLE");
 const save=ensure(await db.from("pup_account_saves")
  .select("save_data").eq("account_uuid",accountId).maybeSingle());
 const values=save?.save_data?.stores?.puppy_clicker_save?.values||{};
 const catalog=ensure(await db.rpc("pup_rarity_public"))||[];
 let boundIds=[];
 try{
  const bound=await db.rpc("pup_kofi_bound_state",{p_account:accountId});
  if(!bound.error&&bound.data?.puppies)boundIds=Object.keys(bound.data.puppies);
 }catch{/* bound copies are best-effort; save unlocks still count */}
 return {row:rowResult.data,values,catalog,boundIds};
}
async function profileOnline(db,accountId){
 try{
  const {data,error}=await db.from("pup_web_sessions")
   .select("last_seen_at,ended_at,site").eq("account_uuid",accountId)
   .order("last_seen_at",{ascending:false}).limit(5);
  if(error||!Array.isArray(data))return false;
  return data.some(s=>!s.ended_at&&(s.site==null||s.site==="puppy")&&
   Date.parse(s.last_seen_at)>Date.now()-5*60*1000);
 }catch{return false;}
}
async function profileHandler(req,res){
 res.setHeader("Content-Type","application/json; charset=utf-8");
 res.setHeader("X-Content-Type-Options","nosniff");
 try{
  const db=dbClient();
  if(req.method==="GET"&&req.query?.mine==="1"){
   res.setHeader("Cache-Control","private, no-store, max-age=0");
   const actor=await getPupIdentity(req,db);
   const account=ensure(await db.from("pup_accounts")
    .select("username,display_name,profile_avatar_url,profile_avatar_path,updated_at")
    .eq("id",actor.account.id).maybeSingle());
   if(!account)throw new PupError(403,"ACCOUNT_NOT_ACTIVE");
   const ctx=await profileContext(db,actor.account.id);
   const row=normalizeProfileRow(ctx.row);
   const catalogIds=ctx.catalog.map(r=>r.puppy_id).filter(id=>typeof id==="string");
   const owned=ownedPetIds(ctx.values.unlocked_puppies,ctx.boundIds,catalogIds);
   const unlocked=deriveAchievements(ctx.values,owned.size);
   return res.status(200).json({ok:true,profile:{
    site:"puppy",username:account.username,
    displayName:account.display_name||account.username,
    avatarUrl:accountAvatar(db,account),
    bio:row.bio,banner:row.banner,theme:row.theme,
    featuredPetId:row.featured_pet_id,
    featuredAchievements:row.featured_achievements,
    privacy:privacyOf(row),
    ownedPetIds:[...owned],
    unlockedAchievements:unlocked.map(({id,title,emoji,description})=>({id,title,emoji,description})),
    favorites:(Array.isArray(ctx.values.favorite_puppies)?ctx.values.favorite_puppies:[])
     .filter(id=>owned.has(id)).slice(0,8)
   }});
  }
  if(req.method==="GET"){
   const username=req.query?.username;
   const unavailable=()=>{
    res.setHeader("Cache-Control","private, no-store, max-age=0");
    return res.status(404).json({ok:false,error:"PROFILE_UNAVAILABLE"});
   };
   if(!validUsername(username))return unavailable();
   const account=ensure(await db.from("pup_accounts")
    .select("id,player_uuid,username,display_name,created_at,status,profile_avatar_url,profile_avatar_path,updated_at,parental_settings,is_protected")
    .ilike("username",escapeIlike(username)).maybeSingle());
   if(!account||account.status!=="active"||account.is_protected===true||
      isLeaderboardExcludedByParental(account.parental_settings))return unavailable();
   const reason=await ineligibilityReason(db,account);
   if(reason==="banned"||reason==="account"||reason==="player")return unavailable();
   const ctx=await profileContext(db,account.id);
   const row=normalizeProfileRow(ctx.row);
   if(!row.privacy_profile)return unavailable();
   const online=row.privacy_online?await profileOnline(db,account.id):false;
   const profile=buildPublicProfile({account,row:ctx.row,values:ctx.values,
    catalog:ctx.catalog,boundIds:ctx.boundIds,
    avatarUrl:accountAvatar(db,account),online});
   if(!profile)return unavailable();
   res.setHeader("Cache-Control","public, max-age=60, s-maxage=300, stale-while-revalidate=60");
   return res.status(200).json({ok:true,profile});
  }
  if(req.method==="POST"){
   validateRequest(req,res);
   const actor=await getPupIdentity(req,db);
   await checkWebPupEye(db,actor.account.id,'profile',req.headers,{vercel:process.env.VERCEL==='1'});
   if(actor.account.is_protected===true)throw new PupError(403,"SYSTEM_ACCOUNT_PROTECTED");
   if(req.body?.action!=="update")throw new PupError(400,"INVALID_PROFILE_ACTION");
   const ctx=await profileContext(db,actor.account.id);
   const catalogIds=ctx.catalog.map(r=>r.puppy_id).filter(id=>typeof id==="string");
   const owned=ownedPetIds(ctx.values.unlocked_puppies,ctx.boundIds,catalogIds);
   const unlockedIds=new Set(deriveAchievements(ctx.values,owned.size).map(a=>a.id));
   let value;
   try{value=validateProfileUpdate(req.body,{ownedIds:owned,unlockedIds});}
   catch(error){
    if(error instanceof ProfileError)throw new PupError(error.status,error.code);
    throw error;
   }
   const record={account_uuid:actor.account.id,site:"puppy",...value,
    updated_at:new Date().toISOString()};
   const inserted=await db.from("paw_id_site_profiles").insert(record);
   if(inserted.error){
    if(inserted.error.code!=="23505")throw new PupError(503,"PROFILE_UNAVAILABLE");
    const updated=await db.from("paw_id_site_profiles").update(record)
     .eq("account_uuid",actor.account.id).eq("site","puppy");
    if(updated.error)throw new PupError(503,"PROFILE_UNAVAILABLE");
   }
   return res.status(200).json({ok:true,updated:true});
  }
  res.setHeader("Allow","GET, POST");
  throw new PupError(405,"METHOD_NOT_ALLOWED");
 }catch(error){
  return fail(res,error instanceof WebPupEyeError?new PupError(error.status,error.code):error);
 }
}
// ===== merged dispatcher: /api/avatar and /api/leaderboard rewrite here =====
export default async function handler(req,res){
 const svc=req.query?.svc;
 if(svc==="avatar")return avatarHandler(req,res);
 if(svc==="leaderboard")return leaderboardHandler(req,res);
 if(svc==="kofi")return kofiWebhookHandler(req,res);
 if(svc==="profile")return profileHandler(req,res);
 return giftsHandler(req,res);
}
