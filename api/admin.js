import {resolveRegistrationMethod} from "./_lib/registrationMethod.js";
import {publicAvatarUrl} from "./_lib/publicAvatar.js";
import {lookupIpLocation} from "./_lib/networkRisk.js";
import {deployInfo} from "../private/src/lib/deployInfo.js";
import {isEventSetting,normalizeEventSettings} from "../private/supabase/functions/_shared/event-settings.js";
import {validatePrivacyReview} from "./_lib/privacyReview.js";
import {checkWebPupEye,WebPupEyeError} from './_lib/webPupEye.js';
import {createClient} from "@supabase/supabase-js";
import {
  AdminError, UUID_PATTERN, isStaff, canModifyRole,
  canSanction, validateRestrictionInput, validateBanInput, restrictionStanding, safeSearch, filterRegisteredAccountDirectory, noStore
} from "./_lib/adminPolicy.js";
import {dbClient as privacyDbClient,validateRequest as privacyValidateRequest,PupError as privacyPupError,fail as privacyFail} from './_lib/pupIdentity.js';
import {normalizePrivacyRequest,publicRequestRows,privacyRequestsAllowed} from './_lib/privacyPolicy.js';
import {
  EXPORT_ACTIVITY_MARKER,EXPORT_LIST_CAP,EXPORT_WINDOW_MS,ERASURE_STEPS,
  RETAINED_CATEGORIES,buildExportDocument,buildSummaryDocument,
  erasurePreviewCategories,exportFilename,exportRateLimitAllowed,
  validateErasureConfirmation
} from './_lib/privacyData.js';
import {altReviewAction} from "./_lib/altReviewAdmin.js";
import {accountMigrationAction} from "./_lib/accountMigrationAdmin.js";
import {supportHandler} from "./_lib/supportApi.js";
import {kofiAdminAction} from "./_lib/kofiAdmin.js";
import {notifyBanEventBestEffort} from "./_lib/banDiscordNotify.js";

// ===== privacy (merged) =====
// Account-scoped rights access remains possible even if gameplay is banned.
// Browser requests never choose an account, Player ID, or ownership identifier.
async function getPrivacyIdentity(req,db){
 const header=String(req.headers.authorization||'');
 if(!/^Bearer\s+\S+$/.test(header)||header.length>5000)throw new privacyPupError(401,'PRIVACY_AUTH_REQUIRED');
 const {data,error}=await db.auth.getUser(header.replace(/^Bearer\s+/,''));
 if(error||!data?.user?.id)throw new privacyPupError(401,'PRIVACY_AUTH_REQUIRED');
 const uid=data.user.id;
 const {data:link,error:linkError}=await db.from('pup_web_auth_links').select('account_uuid').eq('auth_user_id',uid).maybeSingle();
 if(linkError)throw new privacyPupError(503,'PRIVACY_UNAVAILABLE');
 if(!link?.account_uuid)throw new privacyPupError(403,'PRIVACY_ACCOUNT_REQUIRED');
 // Safe columns only: parental_pin and realtime_topic are never selected.
 const {data:account,error:accountError}=await db.from('pup_accounts')
  .select('id,player_uuid,username,display_name,status,contact_email,created_at,updated_at,origin_platform,profile_avatar_url,discord_user_id,terms_version,privacy_version,terms_accepted_at,privacy_accepted_at')
  .eq('id',link.account_uuid).maybeSingle();
 if(accountError)throw new privacyPupError(503,'PRIVACY_UNAVAILABLE');
 if(!account)throw new privacyPupError(403,'PRIVACY_ACCOUNT_REQUIRED');
 return {uid,account};
}
function rowResult(result){if(result.error)throw new privacyPupError(503,'PRIVACY_UNAVAILABLE');return result.data;}
// Count + latest timestamp for one summary category, always scoped by the
// caller's own account/player filter. Head counts only; no rows leave here.
async function privacyCountLatest(db,table,filter,dateColumn){
 const [countResult,latestResult]=await Promise.all([
  filter(db.from(table).select('*',{count:'exact',head:true})),
  filter(db.from(table).select(dateColumn)).order(dateColumn,{ascending:false}).limit(1)
 ]);
 if(countResult.error||latestResult.error)throw new privacyPupError(503,'PRIVACY_UNAVAILABLE');
 return {count:countResult.count||0,latestAt:latestResult.data?.[0]?.[dateColumn]||null};
}
async function privacySummary(db,account){
 const byAccount=(q)=>q.eq('account_uuid',account.id);
 const specs=[
  ['gameSave','pup_account_saves',byAccount,'updated_at'],
  ['chatMessages','pup_social_messages',byAccount,'created_at'],
  ['trades','pup_exchange_offers',(q)=>q.or(`sender.eq.${account.id},recipient.eq.${account.id}`),'created_at'],
  ['gifts','pup_gift_requests',byAccount,'created_at'],
  ['sessions','pup_web_sessions',byAccount,'started_at'],
  ['activity','pup_web_activity_events',byAccount,'created_at'],
  ['devices','pup_account_devices',byAccount,'last_seen_at'],
  ['privacyRequests','pup_privacy_requests',byAccount,'submitted_at'],
  ['notifications','pup_system_notifications',(q)=>q.eq('player_uuid',account.player_uuid),'created_at'],
  ['creatorSubmissions','pup_creator_submissions',byAccount,'created_at'],
  ['kofiOrders','pup_kofi_orders',(q)=>q.eq('recipient_account_uuid',account.id),'created_at']
 ];
 const [leaderboard,...counts]=await Promise.all([
  db.from('pup_leaderboard_participants').select('opted_in,joined_at,updated_at')
   .eq('account_uuid',account.id).maybeSingle(),
  ...specs.map(([,table,filter,dateColumn])=>privacyCountLatest(db,table,filter,dateColumn))
 ]);
 if(leaderboard.error)throw new privacyPupError(503,'PRIVACY_UNAVAILABLE');
 return buildSummaryDocument({
  generatedAt:new Date().toISOString(),account,leaderboard:leaderboard.data,
  categories:specs.map(([key],index)=>({key,...counts[index]}))
 });
}
// Fetch cap+1 rows so buildExportDocument can flag truncation honestly.
async function privacyExportList(db,table,columns,filter,orderColumn){
 const result=await filter(db.from(table).select(columns))
  .order(orderColumn,{ascending:false}).limit(EXPORT_LIST_CAP+1);
 return rowResult(result)||[];
}
async function privacyExport(req,db,uid,account){
 // Rate limit + audit share the marker row (see EXPORT_ACTIVITY_MARKER:
 // event_code is CHECK-constrained and has no privacy export code).
 const since=new Date(Date.now()-EXPORT_WINDOW_MS).toISOString();
 const countResult=await db.from('pup_web_activity_events')
  .select('id',{count:'exact',head:true}).eq('account_uuid',account.id)
  .eq('event_code',EXPORT_ACTIVITY_MARKER.event_code)
  .eq('source',EXPORT_ACTIVITY_MARKER.source)
  .eq('path',EXPORT_ACTIVITY_MARKER.path).gte('created_at',since);
 if(countResult.error)throw new privacyPupError(503,'PRIVACY_UNAVAILABLE');
 if(!exportRateLimitAllowed(countResult.count))
  throw new privacyPupError(429,'PRIVACY_EXPORT_RATE_LIMITED');
 const byAccount=(q)=>q.eq('account_uuid',account.id);
 const [player,gameSave,preferences,leaderboard,chatMessages,trades,
  giftRequests,privacyRequests,sessions,activity,devices,notifications,
  creatorSubmissions,kofiOrders]=await Promise.all([
  db.from('pupeye_players')
   .select('friend_code,discord_user_id,discord_username,discord_global_name')
   .eq('id',account.player_uuid).maybeSingle(),
  db.from('pup_account_saves')
   .select('revision,generation,save_schema,origin_platform,updated_at,save_data')
   .eq('account_uuid',account.id).maybeSingle(),
  db.from('pup_player_preferences').select('preferences,updated_at')
   .eq('account_uuid',account.id).maybeSingle(),
  db.from('pup_leaderboard_participants')
   .select('opted_in,excluded,joined_at,updated_at')
   .eq('account_uuid',account.id).maybeSingle(),
  privacyExportList(db,'pup_social_messages','body,state,created_at,channel_id',byAccount,'created_at'),
  privacyExportList(db,'pup_exchange_offers',
   'sender,recipient,kind,offered,requested,state,created_at,updated_at,expires_at,completed_at',
   (q)=>q.or(`sender.eq.${account.id},recipient.eq.${account.id}`),'created_at'),
  privacyExportList(db,'pup_gift_requests',
   'puppy_id,note,status,created_at,reviewed_at,review_note',byAccount,'created_at'),
  privacyExportList(db,'pup_privacy_requests',
   'type,state,request_note,submitted_at,updated_at,deadline_at,closed_at,review_note',
   byAccount,'submitted_at'),
  // ip_address is never selected for sessions or activity.
  privacyExportList(db,'pup_web_sessions',
   'started_at,last_seen_at,ended_at,user_agent,path',byAccount,'started_at'),
  privacyExportList(db,'pup_web_activity_events',
   'event_code,outcome,path,created_at',byAccount,'created_at'),
  privacyExportList(db,'pup_account_devices','linked_at,last_seen_at',byAccount,'linked_at'),
  privacyExportList(db,'pup_system_notifications',
   'kind,title,body,created_at,read_at,dismissed_at',
   (q)=>q.eq('player_uuid',account.player_uuid),'created_at'),
  privacyExportList(db,'pup_creator_submissions',
   'name,description,generation,status,created_at,reviewed_at,review_note,published_puppy_id',
   byAccount,'created_at'),
  privacyExportList(db,'pup_kofi_orders',
   'kofi_transaction_id,type,amount,currency,status,pending_reason,puppy_id,product_keys,grant_summary,created_at,granted_at,revoked_at',
   (q)=>q.eq('recipient_account_uuid',account.id),'created_at')
 ]);
 const exportedAt=new Date().toISOString();
 const document=buildExportDocument({
  exportedAt,account,player:rowResult(player),gameSave:rowResult(gameSave),
  preferences:rowResult(preferences),leaderboard:rowResult(leaderboard),
  chatMessages,trades,giftRequests,privacyRequests,sessions,activity,
  devices,notifications,creatorSubmissions,kofiOrders
 });
 // Audit before responding: if the marker cannot be recorded the export
 // is not handed out, so the rate limit can never be bypassed silently.
 rowResult(await db.from('pup_web_activity_events').insert({
  account_uuid:account.id,auth_user_id:uid,...EXPORT_ACTIVITY_MARKER,
  user_agent:String(req.headers['user-agent']||'privacy-export').slice(0,1024)
 }));
 return {filename:exportFilename(new Date(exportedAt)),export:document};
}
async function privacyHandler(req,res){
 try{
  privacyValidateRequest(req,res);
  if(!req.body||typeof req.body!=='object'||Array.isArray(req.body))throw new privacyPupError(400,'PRIVACY_INVALID_REQUEST');
  const {action,...args}=req.body;
  if(!['list','create','summary','export'].includes(action))throw new privacyPupError(400,'PRIVACY_INVALID_REQUEST');
  if(action!=='create'&&Object.keys(args).length)throw new privacyPupError(400,'PRIVACY_INVALID_REQUEST');
  const input=action==='create'?normalizePrivacyRequest(args):null;
  const db=privacyDbClient();
  const {uid,account}=await getPrivacyIdentity(req,db);
  if(action==='summary')
   return res.status(200).json({ok:true,summary:await privacySummary(db,account)});
  if(action==='export'){
   const result=await privacyExport(req,db,uid,account);
   res.setHeader('Cache-Control','private, no-store, max-age=0');
   return res.status(200).json({ok:true,...result});
  }
  let rows;
  if(action==='create'){
   const since=new Date(Date.now()-24*60*60*1000).toISOString();
   const countResult=await db.from('pup_privacy_requests').select('id',{count:'exact',head:true}).eq('account_uuid',account.id).gte('submitted_at',since);
   if(countResult.error)throw new privacyPupError(503,'PRIVACY_UNAVAILABLE');
   if(!privacyRequestsAllowed(countResult.count))throw new privacyPupError(429,'PRIVACY_RATE_LIMITED');
   const inserted=rowResult(await db.from('pup_privacy_requests')
    .insert({account_uuid:account.id,auth_user_id:uid,type:input.type,request_note:input.note})
    .select('id,type,state,submitted_at,updated_at,deadline_at').single());
   rows=[inserted];
  }else{
   rows=rowResult(await db.from('pup_privacy_requests').select('id,type,state,submitted_at,updated_at,deadline_at')
    .eq('account_uuid',account.id).order('submitted_at',{ascending:false}).limit(30));
  }
  return res.status(action==='create'?201:200).json({ok:true,requests:publicRequestRows(rows)});
 }catch(error){
  if(error?.message==='PRIVACY_INVALID_REQUEST')return res.status(400).json({ok:false,error:'PRIVACY_INVALID_REQUEST'});
  return privacyFail(res,error);
 }
}

// ===== admin (primary) =====
const requireId = (value) => {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) throw new AdminError(400,"INVALID_TARGET");
  return value;
};
const ensure = (result) => {
  if (result.error) throw new AdminError(503,"ADMIN_DATA_UNAVAILABLE");
  return result.data;
};
function dbClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new AdminError(503,"ADMIN_BACKEND_NOT_CONFIGURED");
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
async function authorize(req,db) {
  const auth = String(req.headers.authorization || "");
  if (!/^Bearer\s+[^\s]+$/.test(auth) || auth.length > 5000)
    throw new AdminError(401,"SIGN_IN_REQUIRED");
  const token=auth.replace(/^Bearer\s+/,"");
  const userResult=await db.auth.getUser(token);
  if (userResult.error || !userResult.data?.user) throw new AdminError(401,"SIGN_IN_REQUIRED");
  const uid=userResult.data.user.id;
  const link=ensure(await db.from("pup_web_auth_links")
    .select("account_uuid").eq("auth_user_id",uid).maybeSingle());
  if (!link) throw new AdminError(403,"PUP_ACCOUNT_REQUIRED");
  const account=ensure(await db.from("pup_accounts")
    .select("id,player_uuid,discord_user_id,status").eq("id",link.account_uuid).maybeSingle());
  if (!account || account.status !== "active") throw new AdminError(403,"ACCOUNT_NOT_ACTIVE");
  const player=ensure(await db.from("pupeye_players")
    .select("id,guild_role,status,username").eq("id",account.player_uuid).maybeSingle());
  if (!player || player.status !== "active" || !isStaff(player.guild_role))
    throw new AdminError(403,"STAFF_ACCESS_REQUIRED");
  // Mirror pup-web-auth's global ban check so a sanctioned staff account
  // cannot bypass gameplay bans through the privileged web administration API.
  const predicates=["player_uuid.eq."+account.player_uuid];
  if (account.discord_user_id && /^\d{15,22}$/.test(account.discord_user_id))
    predicates.push("discord_user_id.eq."+account.discord_user_id);
  const targets=ensure(await db.from("pupeye_ban_targets")
    .select("ban_uuid").or(predicates.join(","))) || [];
  const ids=[...new Set(targets.map(t=>t.ban_uuid).filter(Boolean))];
  if (ids.length) {
    const bans=ensure(await db.from("pupeye_global_bans")
      .select("id,expires_at,revoked_at").in("id",ids).eq("status","active")) || [];
    if (bans.some(b=>!b.revoked_at && (!b.expires_at || Date.parse(b.expires_at)>Date.now())))
      throw new AdminError(403,"ACCOUNT_BANNED");
  }
  // Re-read roles from the authoritative database on EVERY request, not a JWT claim.
  return {uid,account,player,role:player.guild_role};
}
async function audit(db, actor, target, action, detail={}) {
  ensure(await db.from("pup_admin_actions").insert({
    actor_player_uuid:actor.player.id,target_player_uuid:target,
    action_code:action,detail:{source:"web_admin",...detail}
  }));
}
async function users(db,query) {
  const q=safeSearch(query);
  // Pup Account membership, not Pupeye installation registration or username,
  // defines what belongs in the Web Account administration directory.
  const accounts=ensure(await db.from("pup_accounts")
    .select("id,player_uuid,discord_user_id,username,display_name,status,contact_email,created_at,updated_at,profile_avatar_url,profile_avatar_path,is_protected")
    .order("updated_at",{ascending:false}).limit(200)) || [];
  const ids=accounts.map(a=>a.player_uuid).filter(Boolean);
  if (!ids.length) return [];
  const players=ensure(await db.from("pupeye_players")
    .select("id,username,player_id,friend_code,guild_role,status,created_at,updated_at")
    .in("id",ids)) || [];
  const byPlayer=new Map(players.map(p=>[p.id,p]));
  const filtered=filterRegisteredAccountDirectory(accounts,players,q,100);
  // Network telemetry is optional and has a separate migration; its absence
  // must never hide registered Pup Accounts or expose installation identities.
  let network=[];
  const accountIds=filtered.map(a=>a.id);
  let joined=accountIds.length?await db.from("pup_registration_sources")
    .select("account_uuid,source,details,registration_method,inviter_account_uuid").in("account_uuid",accountIds):{data:[]};
  if(joined.error&&accountIds.length)joined=await db.from("pup_registration_sources").select("account_uuid,source,details").in("account_uuid",accountIds);
  const sources=new Map((joined.error?[]:joined.data||[]).map(r=>[r.account_uuid,r]));
  const registrationEvents=accountIds.length?await db.from("pup_web_activity_events").select("account_uuid,provider")
    .in("account_uuid",accountIds).eq("event_code","register_success").eq("source","server").eq("outcome","success").order("created_at",{ascending:true}).limit(500):{data:[]};
  const methods=new Map();
  for(const event of registrationEvents.data||[])if(!methods.has(event.account_uuid)&&["password","discord"].includes(event.provider))methods.set(event.account_uuid,event.provider);
  // Read only the account UUID of each existing credential mapping; no emails, hashes or secrets.
  const credentials=accountIds.length?await db.from("pup_credential_links").select("account_uuid").in("account_uuid",accountIds):{data:[]};
  const passwordAccounts=new Set((credentials.error?[]:credentials.data||[]).map(row=>row.account_uuid));
  const inviterIds=[...new Set([...sources.values()].map(r=>r.inviter_account_uuid).filter(Boolean))];
  const inviterRows=inviterIds.length?await db.from("pup_accounts").select("id,username").in("id",inviterIds):{data:[]};
  const inviters=new Map((inviterRows.data||[]).map(r=>[r.id,r.username]));
  if (accountIds.length) {
    const response=await db.from("pup_web_network_checks")
      .select("account_uuid,ip_address,user_agent,checked_at,vpn,proxy,tor,hosting,detection_status")
      .in("account_uuid",accountIds).order("checked_at",{ascending:false}).limit(500);
    if (!response.error) network=response.data || [];
  }
  const latest=new Map();
  for (const n of network) if (!latest.has(n.account_uuid)) latest.set(n.account_uuid,n);
  const targets=ensure(await db.from("pupeye_ban_targets").select("ban_uuid,player_uuid,discord_user_id")
    .in("player_uuid",ids))||[];
  const discordIds=filtered.map(a=>a.discord_user_id).filter(id=>/^\d{15,22}$/.test(id||""));
  if(discordIds.length)targets.push(...ensure(await db.from("pupeye_ban_targets")
    .select("ban_uuid,player_uuid,discord_user_id").in("discord_user_id",discordIds))||[]);
  const banIds=[...new Set(targets.map(t=>t.ban_uuid))];
  const restrictions=banIds.length?ensure(await db.from("pupeye_global_bans")
    .select("id,status,reason_code,public_reason,expires_at,revoked_at,issued_by")
    .in("id",banIds).eq("status","active"))||[]:[];
  const sessions=await db.from("pup_web_sessions")
    .select("account_uuid,ip_address,user_agent,path,started_at,last_seen_at,ended_at")
    .in("account_uuid",accountIds).order("last_seen_at",{ascending:false}).limit(500);
  const latestSession=new Map();
  for(const s of sessions.data||[])if(!latestSession.has(s.account_uuid))latestSession.set(s.account_uuid,s);
  return filtered.map(a=>{
    const p=byPlayer.get(a.player_uuid);
    const n=latest.get(a.id);
    const session=latestSession.get(a.id);
    const ownBanIds=new Set(targets.filter(t=>t.player_uuid===p.id||
      a.discord_user_id&&t.discord_user_id===a.discord_user_id).map(t=>t.ban_uuid));
    const standing=restrictionStanding(restrictions.filter(b=>ownBanIds.has(b.id)));
    const restriction=standing.restriction;
    return {
      id:p.id,username:a.username,displayName:a.display_name || null,
      avatarUrl:publicAvatarUrl(db,a),
      profileType:"registered",
      playerId:p.player_id,friendCode:p.friend_code,role:p.guild_role || "GUEST",
      isProtected:a.is_protected===true,
      status:standing.status!=="active"?standing.status:a.status!=="active"?a.status:p.status,
      restriction:restriction?{id:restriction.id,reason:restriction.public_reason,
        expiresAt:restriction.expires_at,managedHere:String(restriction.issued_by||"").startsWith("web_admin:")||restriction.issued_by==="pupeye_web:v2",strict:restriction.issued_by==="pupeye_web:v2"}:null,
      accountStatus:a.status,createdAt:a.created_at,updatedAt:a.updated_at,
      contactEmail:a.contact_email || null,
      ...resolveRegistrationMethod({storedMethod:sources.get(a.id)?.registration_method,auditMethod:methods.get(a.id),hasPassword:passwordAccounts.has(a.id),discordUserId:a.discord_user_id}),
       invitedBy:sources.get(a.id)?.inviter_account_uuid?inviters.get(sources.get(a.id).inviter_account_uuid)||null:null,
       joinSource:sources.get(a.id)?.inviter_account_uuid?"invite_link":sources.get(a.id)?.source||null,
      joinDetails:sources.get(a.id)?.inviter_account_uuid?null:sources.get(a.id)?.details||null,
      connection:session?{ip:session.ip_address,userAgent:session.user_agent,path:session.path,
        startedAt:session.started_at,lastSeenAt:session.last_seen_at,
        recentlyActive:!session.ended_at&&Date.parse(session.last_seen_at)>Date.now()-90000}:null,
      network:n ? {ip:n.ip_address,userAgent:n.user_agent,checkedAt:n.checked_at,
        vpn:n.vpn,proxy:n.proxy,tor:n.tor,hosting:n.hosting,status:n.detection_status} : null
    };
  });
}
async function bans(db) {
  const records=ensure(await db.from("pupeye_global_bans")
    .select("id,public_ban_id,kind,status,reason_code,public_reason,expires_at,issued_at,issued_by,revoked_at")
    .order("issued_at",{ascending:false}).limit(100)) || [];
  const banIds=records.map(b=>b.id);
  if (!banIds.length) return [];
  const targets=ensure(await db.from("pupeye_ban_targets")
    .select("ban_uuid,player_uuid,target_type").in("ban_uuid",banIds)) || [];
  const names=await playerNames(db,targets.map(t=>t.player_uuid));
  return records.map(b=>({...b,status:b.status==="active"&&b.expires_at&&Date.parse(b.expires_at)<=Date.now()?"expired":b.status,
    targets:targets.filter(t=>t.ban_uuid===b.id)
    .map(t=>({playerId:t.player_uuid,targetType:t.target_type,name:names.get(t.player_uuid)||"Former account"}))}));
}
async function moderate(db,params){
 const result=await db.rpc('moderate_registered_pup_account',params);
 if(result.error){
  const code=result.error.message;
  const known={STAFF_ACCESS_REQUIRED:403,ACCOUNT_BANNED:403,CANNOT_SANCTION_STAFF:403,SYSTEM_ACCOUNT_PROTECTED:403,
   REGISTERED_PUP_ACCOUNT_REQUIRED:409,MANAGE_FROM_ORIGINAL_SYSTEM:403,BAN_NOT_FOUND:404,
   INVALID_BAN_REASON:400,INVALID_BAN_EXPIRY:400,SUSPENSION_EXPIRY_REQUIRED:400};
  throw new AdminError(known[code]||503,known[code]?code:'ADMIN_DATA_UNAVAILABLE');
 }
 return result.data;
}
async function playerNames(db,ids){
 const selected=[...new Set(ids.filter(Boolean))];
 if(!selected.length)return new Map();
 const rows=ensure(await db.from("pup_accounts").select("player_uuid,username,display_name").in("player_uuid",selected))||[];
 return new Map(rows.map(a=>[a.player_uuid,a.display_name||('@'+a.username)]));
}
// ===== privacy erasure (staff pipeline) =====
// The only path that completes an 'erase' request: privacy-review keeps
// rejecting erase->completed. Sequential and fail-closed: the first step
// error stops the cascade, audits PRIVACY_ERASURE_FAILED with the step,
// and leaves the request open. There is no transaction across PostgREST
// calls, so a mid-cascade failure leaves earlier steps deleted; staff
// re-run execute (every step is idempotent) once the cause is fixed.
// Tables whose rows die by FK cascade with the account/auth user and
// which are not reachable as public PostgREST views (code redemptions,
// reward inbox, paw-hunt/new-year runs, referral rewards) need no step.
async function resolvePrivacyErasureTarget(db,requestId){
 const request=ensure(await db.from("pup_privacy_requests")
  .select("id,account_uuid,auth_user_id,type,state,submitted_at,deadline_at")
  .eq("id",requestId).maybeSingle());
 if(!request)throw new AdminError(404,"PRIVACY_REQUEST_NOT_FOUND");
 if(request.type!=="erase")throw new AdminError(409,"PRIVACY_ERASURE_NOT_ERASE_REQUEST");
 if(["completed","denied","cancelled"].includes(request.state))
  throw new AdminError(409,"PRIVACY_REQUEST_CLOSED");
 let account=null,player=null;
 const authIds=new Set(request.auth_user_id?[request.auth_user_id]:[]);
 if(request.account_uuid){
  account=ensure(await db.from("pup_accounts")
   .select("id,player_uuid,username,display_name,status,created_at,discord_user_id,is_protected")
   .eq("id",request.account_uuid).maybeSingle());
 }
 if(account){
  player=ensure(await db.from("pupeye_players")
   .select("id,username,friend_code,guild_role,status")
   .eq("id",account.player_uuid).maybeSingle());
  const [webLinks,credentialLinks,betaLinks]=await Promise.all([
   db.from("pup_web_auth_links").select("auth_user_id").eq("account_uuid",account.id),
   db.from("pup_credential_links").select("auth_user_id").eq("account_uuid",account.id),
   db.from("pup_beta_account_links").select("credential_auth_user_id").eq("account_uuid",account.id)
  ]);
  for(const row of ensure(webLinks)||[])if(row.auth_user_id)authIds.add(row.auth_user_id);
  for(const row of ensure(credentialLinks)||[])if(row.auth_user_id)authIds.add(row.auth_user_id);
  for(const row of ensure(betaLinks)||[])if(row.credential_auth_user_id)authIds.add(row.credential_auth_user_id);
 }
 // Installations referenced by retained ban targets must survive, or the
 // ban target would cascade-delete with them.
 let banInstallationIds=[];
 if(player){
  const targets=ensure(await db.from("pupeye_ban_targets")
   .select("installation_uuid").eq("player_uuid",player.id))||[];
  banInstallationIds=[...new Set(targets.map(t=>t.installation_uuid).filter(Boolean))];
 }
 return {request,account,player,authIds:[...authIds],banInstallationIds};
}
// One step = one or more table operations, each strictly scoped to the
// target account/player/auth ids captured before anything is deleted.
function privacyErasureStepSpecs(key,ids){
 const {accountId,playerId,authIds,banInstallationIds}=ids;
 const byAccount=(q)=>q.eq("account_uuid",accountId);
 const byPlayer=(q)=>q.eq("player_uuid",playerId);
 const accountOrAuth=(q)=>authIds.length
  ? q.or(`account_uuid.eq.${accountId},auth_user_id.in.(${authIds.join(",")})`)
  : q.eq("account_uuid",accountId);
 switch(key){
  case "chatMessages":return[{table:"pup_social_messages",filter:byAccount}];
  case "chatModerationScrub":return[{table:"pup_social_messages",
   filter:(q)=>q.eq("moderated_by",accountId),
   update:{moderated_by:null,moderation_reason:null}}];
  case "socialModerationActions":return[{table:"pup_social_moderation_actions",
   filter:(q)=>q.eq("actor_account_uuid",accountId)}];
  case "socialReports":return[{table:"pup_social_reports",
   filter:(q)=>q.eq("reporter_account_uuid",accountId)}];
  case "socialReportResolutions":return[{table:"pup_social_reports",
   filter:(q)=>q.eq("resolved_by",accountId),
   update:{resolved_by:null,resolution_reason:null}}];
  case "socialBlocks":return[{table:"pup_social_blocks",
   filter:(q)=>q.or(`blocker_account_uuid.eq.${accountId},blocked_account_uuid.eq.${accountId}`)}];
  case "socialMemberships":return[{table:"pup_social_memberships",filter:byAccount}];
  case "socialMutes":return[{table:"pup_social_mutes",filter:byAccount}];
  case "socialMutesIssued":return[{table:"pup_social_mutes",
   filter:(q)=>q.eq("issued_by",accountId)}];
  case "socialRules":return[{table:"pup_social_rules",filter:byAccount}];
  case "exchangeOffers":return[{table:"pup_exchange_offers",
   filter:(q)=>q.or(`sender.eq.${accountId},recipient.eq.${accountId}`)}];
  case "exchangeConnections":return[{table:"pup_exchange_connections",
   filter:(q)=>q.or(`requester.eq.${accountId},recipient.eq.${accountId}`)}];
  case "giftRequests":return[{table:"pup_gift_requests",filter:byAccount}];
  case "giftReviewScrub":return[{table:"pup_gift_requests",
   filter:(q)=>q.eq("reviewed_by_player_uuid",playerId),
   update:{reviewed_by_player_uuid:null}}];
  case "notifications":return[{table:"pup_system_notifications",filter:byPlayer}];
  case "notificationAuthorshipScrub":return[{table:"pup_system_notifications",
   filter:(q)=>q.eq("created_by_player_uuid",playerId),
   update:{created_by_player_uuid:null}}];
  case "creatorSubmissions":return[{table:"pup_creator_submissions",filter:byAccount}];
  case "registrationSources":return[{table:"pup_registration_sources",filter:byAccount}];
  case "registrationInvitesScrub":return[{table:"pup_registration_sources",
   filter:(q)=>q.eq("inviter_account_uuid",accountId),
   update:{inviter_account_uuid:null}}];
  case "altReviewCaseAccounts":return[{table:"pup_alt_review_case_accounts",filter:byAccount}];
  case "preferences":return[{table:"pup_player_preferences",filter:byAccount}];
  case "leaderboard":return[{table:"pup_leaderboard_participants",filter:byAccount}];
  case "devices":return[{table:"pup_account_devices",filter:byAccount}];
  case "webSessions":return[{table:"pup_web_sessions",filter:accountOrAuth}];
  case "webActivity":return[{table:"pup_web_activity_events",filter:accountOrAuth}];
  case "networkChecks":return[{table:"pup_web_network_checks",filter:accountOrAuth}];
  case "accountSaves":return[{table:"pup_account_saves",filter:byAccount}];
  case "legacyWebSaves":return authIds.length
   ? [{table:"puppy_web_saves",filter:(q)=>q.in("auth_user_id",authIds)}]:[];
  case "accountMigrationsScrub":return[
   {table:"pup_account_migrations",filter:(q)=>q.eq("source_account_uuid",accountId),
    update:{preview:null,snapshot:null,result:null,source_username:"[erased]",
     source_friend_code:"[erased]",proof_note:null,error_detail:null}},
   {table:"pup_account_migrations",filter:(q)=>q.eq("target_account_uuid",accountId),
    update:{preview:null,snapshot:null,result:null,target_username:"[erased]",
     target_friend_code:"[erased]",proof_note:null,error_detail:null}},
   {table:"pup_account_migrations",filter:(q)=>q.eq("created_by_player_uuid",playerId),
    update:{created_by_player_uuid:null}},
   {table:"pup_account_migrations",filter:(q)=>q.eq("approved_by_player_uuid",playerId),
    update:{approved_by_player_uuid:null}}];
  case "credentialLinks":return[{table:"pup_credential_links",filter:byAccount}];
  case "webAuthLinks":return[{table:"pup_web_auth_links",filter:byAccount}];
  case "betaLinks":return[{table:"pup_beta_account_links",filter:byAccount}];
  case "betaCredentialScrub":return authIds.length
   ? [{table:"pup_beta_account_links",
      filter:(q)=>q.in("credential_auth_user_id",authIds),
      update:{credential_auth_user_id:null}}]:[];
  case "pupeyeTransactions":return[{table:"pupeye_transactions",filter:byPlayer}];
  case "pupeyeEvents":return[{table:"pupeye_events",filter:byPlayer}];
  case "pupeyeSessions":return[{table:"pupeye_sessions",filter:byPlayer}];
  case "pupeyeIdentityLinks":return[{table:"pupeye_identity_links",filter:byPlayer}];
  case "pupeyeDeviceMigrations":return[{table:"pupeye_device_migrations",filter:byPlayer}];
  case "pupeyeSaveAttestations":return[{table:"pupeye_save_attestations",filter:byPlayer}];
  case "pupeyeSaveHeads":return[{table:"pupeye_save_heads",filter:byPlayer}];
  case "activeInstallationScrub":return[{table:"pup_accounts",
   filter:(q)=>q.eq("id",accountId),update:{active_installation_uuid:null}}];
  case "pupeyeInstallations":return[{table:"pupeye_installations",
   filter:(q)=>banInstallationIds.length
    ? q.eq("player_uuid",playerId).not("id","in",`(${banInstallationIds.join(",")})`)
    : q.eq("player_uuid",playerId)}];
  case "account":return[{table:"pup_accounts",filter:(q)=>q.eq("id",accountId)}];
  case "player":return[{table:"pupeye_players",filter:(q)=>q.eq("id",playerId)}];
  default:return[];
 }
}
function privacyErasureIds(target){
 return {accountId:target.account.id,playerId:target.account.player_uuid,
  authIds:target.authIds,banInstallationIds:target.banInstallationIds};
}
async function privacyErasureStepCount(db,step,ids){
 if(step.key==="authUser")return ids.authIds.length;
 if(step.key==="kofiPurchases"){
  const result=await db.from("pup_kofi_orders")
   .select("*",{count:"exact",head:true})
   .eq("recipient_account_uuid",ids.accountId);
  if(result.error)throw result.error;
  return result.count||0;
 }
 let total=0;
 for(const spec of privacyErasureStepSpecs(step.key,ids)){
  const result=await spec.filter(
   db.from(spec.table).select("*",{count:"exact",head:true}));
  if(result.error)throw result.error;
  total+=result.count||0;
 }
 return total;
}
async function privacyErasurePreview(db,target){
 const counts={};
 const unavailable=[];
 if(target.account){
  const ids=privacyErasureIds(target);
  // Bounded parallelism: staff-only, but 40+ head counts at once is rude.
  for(let index=0;index<ERASURE_STEPS.length;index+=10){
   await Promise.all(ERASURE_STEPS.slice(index,index+10).map(async(step)=>{
    try{counts[step.key]=await privacyErasureStepCount(db,step,ids);}
    catch(error){
     if(!step.optional)throw new AdminError(503,"ADMIN_DATA_UNAVAILABLE");
     unavailable.push(step.key);counts[step.key]=0;
    }
   }));
  }
  const playerId=target.account.player_uuid;
  const [banTargets,auditActions]=await Promise.all([
   db.from("pupeye_ban_targets").select("*",{count:"exact",head:true})
    .eq("player_uuid",playerId),
   db.from("pup_admin_actions").select("*",{count:"exact",head:true})
    .or(`actor_player_uuid.eq.${playerId},target_player_uuid.eq.${playerId}`)
  ]);
  counts.banAndSafetyRecords=banTargets.error?null:banTargets.count||0;
  counts.kofiTransactionRecords=counts.kofiPurchases||0;
  counts.adminAuditActions=auditActions.error?null:auditActions.count||0;
 }
 counts.erasureReceipt=1;
 counts.retiredIdentifiers=target.account?1:0;
 const categories=erasurePreviewCategories(counts);
 return {
  requestId:target.request.id,state:target.request.state,
  submittedAt:target.request.submitted_at,deadlineAt:target.request.deadline_at,
  account:target.account?{username:target.account.username,
   displayName:target.account.display_name,createdAt:target.account.created_at,
   status:target.account.status,isProtected:target.account.is_protected===true}:null,
  categories,unavailable,
  totalToDelete:categories
   .filter(c=>c.action==="delete").reduce((sum,c)=>sum+(c.count||0),0)
 };
}
// Optional steps only skip on missing-table / missing-column / permission
// errors (their rows die by FK cascade with account/auth deletion). Any
// other error, and every error on a required step, aborts the erasure.
function privacyErasureOptionalSkip(error){
 const code=String(error?.code||"");
 if(["42501","42P01","42703","PGRST204","PGRST205"].includes(code))return true;
 return /permission denied|does not exist|could not find/i.test(
  String(error?.message||""));
}
async function runPrivacyErasureStep(db,step,ids){
 if(step.key==="kofiPurchases"){
  // Anonymizes orders/entitlements, deletes bound copy state + shop blocks.
  // Paid bound items die with the account; erasure is not a refund.
  const {data,error}=await db.rpc("pup_kofi_erasure_scrub",
   {p_account:ids.accountId});
  if(error)throw error;
  return Number(data?.ordersAnonymized||0);
 }
 if(step.key==="authUser"){
  let deleted=0;
  for(const authId of ids.authIds){
   const {error}=await db.auth.admin.deleteUser(authId);
   if(error){
    if(error.status===404||/not found/i.test(String(error.message||"")))continue;
    throw error;
   }
   deleted++;
  }
  return deleted;
 }
 let total=0;
 for(const spec of privacyErasureStepSpecs(step.key,ids)){
  const query=spec.update
   ? db.from(spec.table).update(spec.update,{count:"exact"})
   : db.from(spec.table).delete({count:"exact"});
  const result=await spec.filter(query);
  if(result.error)throw result.error;
  total+=result.count||0;
 }
 return total;
}
async function privacyErasureExecute(db,actor,target,body){
 if(!target.account)throw new AdminError(409,"PRIVACY_ERASURE_ACCOUNT_GONE");
 if(actor.account.id===target.account.id)
  throw new AdminError(403,"PRIVACY_ERASURE_SELF_FORBIDDEN");
 if(target.player?.guild_role==="DEVELOPER")
  throw new AdminError(403,"PRIVACY_ERASURE_DEVELOPER_PROTECTED");
 if(target.account.is_protected===true)
  throw new AdminError(403,"SYSTEM_ACCOUNT_PROTECTED");
 let reason;
 try{({reason}=validateErasureConfirmation(body,target.account.username));}
 catch(error){throw new AdminError(400,error.message);}
 const ids=privacyErasureIds(target);
 const requestId=target.request.id;
 // Attempt audit first: if it cannot be recorded, nothing is deleted.
 await audit(db,actor,ids.playerId,"PRIVACY_ERASURE_ATTEMPT",{requestId});
 const deleted={},skipped=[];
 const failStep=async(stepKey,status)=>{
  try{await audit(db,actor,ids.playerId,"PRIVACY_ERASURE_FAILED",
   {requestId,step:stepKey,deleted,skipped});}catch{/* best effort */}
  const error=new AdminError(status,"PRIVACY_ERASURE_FAILED");
  error.step=stepKey;
  return error;
 };
 for(const step of ERASURE_STEPS){
  try{deleted[step.key]=await runPrivacyErasureStep(db,step,ids);}
  catch(error){
   if(step.optional&&privacyErasureOptionalSkip(error)){
    skipped.push(step.key);deleted[step.key]=0;continue;
   }
   throw await failStep(step.key,409);
  }
 }
 // Account deletion FK-set-nulls request.account_uuid; the receipt is
 // updated by id, anonymized, and only now marked completed.
 const now=new Date().toISOString();
 let completed=null;
 for(let attempt=0;attempt<2&&!completed;attempt++){
  const result=await db.from("pup_privacy_requests").update({
   state:"completed",request_note:"",review_note:reason,closed_at:now,
   updated_at:now,account_uuid:null,auth_user_id:null
  }).eq("id",requestId).select("id").maybeSingle();
  if(!result.error)completed=result.data;
 }
 if(!completed)throw await failStep("requestCompletion",503);
 let auditRecorded=true;
 try{await audit(db,actor,ids.playerId,"PRIVACY_ERASURE_COMPLETED",
  {requestId,deleted,skipped,retained:RETAINED_CATEGORIES.map(c=>c.key)});}
 catch{auditRecorded=false;}
 return {erased:true,requestId,deleted,skipped,
  retained:RETAINED_CATEGORIES.map(c=>c.key),auditRecorded};
}
export async function action(db,actor,body) {
  const type=body?.action;
  if (type==="event-settings"){
    const settings=normalizeEventSettings(ensure(await db.rpc("pup_event_settings_public")));
    if(!settings)throw new AdminError(503,"EVENT_SETTINGS_UNAVAILABLE");
    return {settings};
  }
  if(type==="event-setting-update"){
    if(!isEventSetting(body.eventId)||typeof body.enabled!=="boolean")throw new AdminError(400,"INVALID_EVENT_SETTING");
    if(!isStaff(actor.role))throw new AdminError(403,"STAFF_ACCESS_REQUIRED");
    const row=ensure(await db.from("pup_event_settings").update({enabled:body.enabled}).eq("event_id",body.eventId).select("event_id,enabled").maybeSingle());
    if(!row)throw new AdminError(503,"EVENT_SETTINGS_UNAVAILABLE");
    await audit(db,actor,actor.player.id,"WEB_EVENT_SETTING_CHANGED",{eventId:row.event_id,enabled:row.enabled});
    const settings=normalizeEventSettings(ensure(await db.rpc("pup_event_settings_public")));
    if(!settings)throw new AdminError(503,"EVENT_SETTINGS_UNAVAILABLE");
    return {settings};
  }
  if(type==="announcement"){
    const row=ensure(await db.from("pup_announcement").select("title,body,url,enabled,starts_at,ends_at,updated_at").eq("id",1).maybeSingle());
    return {announcement:row||null};
  }
  if(type==="announcement-update"){
    if(!isStaff(actor.role))throw new AdminError(403,"STAFF_ACCESS_REQUIRED");
    const title=typeof body.title==="string"?body.title.trim():"";
    const text=typeof body.body==="string"?body.body.trim():"";
    const url=typeof body.url==="string"&&body.url.trim()?body.url.trim():null;
    const endsAt=typeof body.endsAt==="string"&&body.endsAt?body.endsAt:null;
    if(title.length>120||text.length>300||(body.enabled===true&&!title))throw new AdminError(400,"INVALID_ANNOUNCEMENT");
    if(url&&!/^\/[A-Za-z0-9/_?=&%#.-]*$/.test(url))throw new AdminError(400,"INVALID_ANNOUNCEMENT");
    if(endsAt&&!Number.isFinite(Date.parse(endsAt)))throw new AdminError(400,"INVALID_ANNOUNCEMENT");
    const row=ensure(await db.from("pup_announcement").update({
      title,body:text,url,enabled:body.enabled===true,ends_at:endsAt,
      updated_at:new Date().toISOString(),updated_by:actor.account?.id||null
    }).eq("id",1).select("title,body,url,enabled,starts_at,ends_at,updated_at").maybeSingle());
    if(!row)throw new AdminError(503,"ANNOUNCEMENT_UNAVAILABLE");
    await audit(db,actor,actor.player.id,"WEB_ANNOUNCEMENT_CHANGED",{enabled:row.enabled,title:row.title});
    return {announcement:row};
  }
  if(type==="vpn-usage"){
    if(!isStaff(actor.role))throw new AdminError(403,"STAFF_ACCESS_REQUIRED");
    const usage=ensure(await db.rpc("pup_vpn_usage_get",{p_days:14}))||[];
    const keyConfigured=Boolean(process.env.PROXYCHECK_API_KEY);
    return {usage,keyConfigured,dailyLimit:keyConfigured?1000:100,deploy:deployInfo()};
  }
  if (type==="staff-info") return {role:actor.role,username:actor.player.username,playerUuid:actor.player.id};
  if (type==="users") {
    const listed=await users(db,body.search);
    return {users:listed};
  }
  if(type==="user-ip-location"){
    const id=requireId(body.targetPlayerId);
    const account=ensure(await db.from("pup_accounts").select("id").eq("player_uuid",id).maybeSingle());
    if(!account)throw new AdminError(404,"TARGET_NOT_FOUND");
    const active=await db.from("pup_web_sessions").select("ip_address").eq("account_uuid",account.id).order("last_seen_at",{ascending:false}).limit(1).maybeSingle();
    const network=active.data?.ip_address?null:await db.from("pup_web_network_checks").select("ip_address").eq("account_uuid",account.id).order("checked_at",{ascending:false}).limit(1).maybeSingle();
    const ip=active.data?.ip_address||network?.data?.ip_address||null;
    const location=await lookupIpLocation(ip,{key:process.env.PROXYCHECK_API_KEY});
    return {ip,location:location||null};
  }
  if (type==="audit") {
    const rows=ensure(await db.from("pup_admin_actions")
      .select("id,actor_player_uuid,target_player_uuid,action_code,detail,created_at")
      .not("action_code","in","(WEB_USERS_VIEW,WEB_BANS_VIEW,WEB_AUDIT_VIEW)")
      .order("created_at",{ascending:false}).limit(150)) || [];
    const names=await playerNames(db,rows.flatMap(e=>[e.actor_player_uuid,e.target_player_uuid]));
    return {events:rows.map(e=>({...e,actorName:names.get(e.actor_player_uuid),targetName:names.get(e.target_player_uuid)}))};
  }
  if (type==="bans") {
    const listed=await bans(db);
    return {bans:listed};
  }
  if(type==="activity")return await activity(db,body.filter);
  if(type==="pupeye-web"){
    // Staff has already been verified against the authoritative player role.
    // This service-role-only function never grants browser table access.
    const rows=ensure(await db.rpc('pupeye_web_admin_events',{p_limit:80}));
    return {events:rows||[]};
  }
  if(type==="fairplay-cases"){
    // Only an authorized staff member can reach these service-role-only findings.
    const rows=ensure(await db.rpc("pupeye_web_fairplay_admin_cases",{p_limit:160}));
    const overview=ensure(await db.rpc("pupeye_web_strict_overview"));
    return {cases:rows||[],players:overview?.players||[]};
  }
  if(type==="fairplay-review"){
    const caseId=Number(body.caseId);
    if(!Number.isSafeInteger(caseId)||caseId<1)
      throw new AdminError(400,"FAIRPLAY_CASE_INVALID");
    const resolution=body.resolution;
    if(!["dismiss","confirm","clear_hold"].includes(resolution))
      throw new AdminError(400,"FAIRPLAY_REVIEW_INVALID");
    const note=String(body.note||"").trim();
    if(note.length<5||note.length>500)
      throw new AdminError(400,"FAIRPLAY_REVIEW_NOTE_REQUIRED");
    const reviewed=ensure(await db.rpc("pupeye_web_fairplay_review",{
      p_case_id:caseId,p_reviewer:actor.player.id,p_resolution:resolution,p_note:note
    }));
    if(!reviewed?.updated)throw new AdminError(409,"FAIRPLAY_CASE_NOT_OPEN");
    const target=ensure(await db.from("pup_accounts")
     .select("player_uuid").eq("id",reviewed.accountUuid).maybeSingle());
    await audit(db,actor,target?.player_uuid||null,"WEB_FAIRPLAY_CASE_REVIEWED",{
      caseId,resolution,note
    });
    return {reviewed:true,caseId,resolution};
  }
  if (type==="privacy-requests") {
    const rows=ensure(await db.from("pup_privacy_requests")
      .select("id,account_uuid,type,state,request_note,review_note,submitted_at,deadline_at,updated_at")
      .order("submitted_at",{ascending:false}).limit(100)) || [];
    const accounts=rows.length?ensure(await db.from("pup_accounts")
      .select("id,username,display_name,is_protected").in("id",[...new Set(rows.map(r=>r.account_uuid).filter(Boolean))]))||[]:[];
    const names=new Map(accounts.map(a=>[a.id,a.display_name||('@'+a.username)]));
    const protectedIds=new Set(accounts.filter(a=>a.is_protected===true).map(a=>a.id));
    return {requests:rows.map(r=>({id:r.id,accountName:names.get(r.account_uuid)||"Deleted account",
      isProtected:protectedIds.has(r.account_uuid),
      type:r.type,state:r.state,note:r.request_note,reviewNote:r.review_note,
      submittedAt:r.submitted_at,deadlineAt:r.deadline_at,updatedAt:r.updated_at}))};
  }
  if (type==="privacy-review") {
    const id=requireId(body.requestId);

    const row=ensure(await db.from("pup_privacy_requests").select("id,type,state")
      .eq("id",id).maybeSingle());
    if(!row)throw new AdminError(404,"PRIVACY_REQUEST_NOT_FOUND");
    let state,reason;
    try{({state,reason}=validatePrivacyReview(row.type,row.state,body.state,body.reason));}
    catch(error){throw new AdminError(error.message==="PRIVACY_REVIEW_INVALID"?400:409,error.message);}
    await audit(db,actor,null,"PRIVACY_REVIEW_ATTEMPT",{requestId:id,from:row.state,to:state});
    const now=new Date().toISOString();
    const updated=ensure(await db.from("pup_privacy_requests").update({
      state,review_note:reason,updated_at:now,
      closed_at:["completed","denied"].includes(state)?now:null
    }).eq("id",id).eq("state",row.state).select("id").maybeSingle());
    if(!updated)throw new AdminError(409,"PRIVACY_REQUEST_CONFLICT");
    return {reviewed:true};
  }
  if (type==="privacy-erasure-preview"||type==="privacy-erasure-execute") {
    // authorize() already requires staff (ADMIN/DEVELOPER), same as
    // privacy-review. Execute is stricter: DEVELOPER only.
    if(type==="privacy-erasure-execute"&&actor.role!=="DEVELOPER")
      throw new AdminError(403,"PRIVACY_ERASURE_DEVELOPER_REQUIRED");
    const requestId=requireId(body.requestId);
    const target=await resolvePrivacyErasureTarget(db,requestId);
    if(type==="privacy-erasure-preview")
      return {preview:await privacyErasurePreview(db,target)};
    return privacyErasureExecute(db,actor,target,body);
  }
  if (type==="role-update") {
    const id=requireId(body.targetPlayerId);
    const role=body.role;
    if (!canModifyRole(actor.role,role,actor.player.id,id))
      throw new AdminError(403,"DEVELOPER_ROLE_REQUIRED");
    const target=ensure(await db.from("pupeye_players").select("id,guild_role,status")
      .eq("id",id).maybeSingle());
    if (!target || target.status !== "active") throw new AdminError(409,"TARGET_NOT_ACTIVE");
    // Staff roles belong to verified Pup Accounts, not orphaned local player rows.
    const linked=ensure(await db.from("pup_accounts")
      .select("id,is_protected").eq("player_uuid",id).maybeSingle());
    if (!linked) throw new AdminError(409,"REGISTERED_PUP_ACCOUNT_REQUIRED");
    if (!canModifyRole(actor.role,role,actor.player.id,id,linked.is_protected===true))
      throw new AdminError(403,"SYSTEM_ACCOUNT_PROTECTED");
    if (target.guild_role === role) return {updated:true,unchanged:true};
    // Developer demotion requires a dedicated privileged, transactional
    // owner workflow. Never risk demoting the final developer via web requests.
    if (target.guild_role==="DEVELOPER" && role!=="DEVELOPER")
      throw new AdminError(403,"DEVELOPER_ROLE_PROTECTED");
    // Conditional write to reject concurrent changes.
    let update=db.from("pupeye_players").update({guild_role:role,updated_at:new Date().toISOString()})
      .eq("id",id);
    update=target.guild_role==null?update.is("guild_role",null):update.eq("guild_role",target.guild_role);
    const saved=ensure(await update.select("id").maybeSingle());
    if (!saved) throw new AdminError(409,"ROLE_CHANGED_CONCURRENTLY");
    await audit(db,actor,id,"WEB_ROLE_CHANGED",{before:target.guild_role,after:role});
    return {updated:true};
  }
  if (type==="ban-account"||type==="suspend-account") {
    const id=requireId(body.targetPlayerId);
    const {reason,expiresAt,type:noticeType}=validateRestrictionInput(body);
    const target=ensure(await db.from("pupeye_players").select("id,guild_role,status,friend_code,player_id").eq("id",id).maybeSingle());
    if (!target) throw new AdminError(404,"TARGET_NOT_FOUND");
    const registered=ensure(await db.from("pup_accounts")
      .select("id,username,display_name,contact_email,is_protected").eq("player_uuid",id).maybeSingle());
    if (!registered) throw new AdminError(409,"REGISTERED_PUP_ACCOUNT_REQUIRED");
    if (registered.is_protected===true)
      throw new AdminError(403,"SYSTEM_ACCOUNT_PROTECTED");
    if (!canSanction(actor.role,target.guild_role,actor.player.id,id,registered.is_protected===true))
      throw new AdminError(403,"CANNOT_SANCTION_STAFF");
    // Global ban records are used by PupEye / Android and pup-web-auth.
    const saved=await moderate(db,{p_actor_player_uuid:actor.player.id,p_target_player_uuid:id,p_action:type,
      p_reason:reason,p_expires_at:expiresAt,p_ban_uuid:null});
    // Best effort only; never fails the committed ban/suspension.
    await notifyBanEventBestEffort(db,saved?.eventId,{
      username:registered.username,
      playerId:target.friend_code||target.player_id||null});
    return {created:true,notice:{type:noticeType,banId:saved?.banId||null,
      username:registered.username,displayName:registered.display_name||registered.username,
      accountId:target.friend_code||target.player_id||null,contactEmail:registered.contact_email||null,
      reason,expiresAt}};
  }
  if (type==="unban-account") {
    const id=requireId(body.banId);
    const ban=ensure(await db.from("pupeye_global_bans")
      .select("id,issued_by,status").eq("id",id).maybeSingle());
    if (!ban) throw new AdminError(404,"BAN_NOT_FOUND");
    if(ban.issued_by==="pupeye_web:v2"){
      const note=String(body.note||"").trim();
      if(note.length<5||note.length>500)throw new AdminError(400,"FAIRPLAY_REVIEW_NOTE_REQUIRED");
      const lifted=ensure(await db.rpc("pupeye_web_strict_lift",{p_actor:actor.player.id,p_ban:id,p_note:note}));
      await notifyBanEventBestEffort(db,lifted?.eventId);
      return lifted?.unchanged?{revoked:true,unchanged:true}:{revoked:true};
    }
    if (!String(ban.issued_by||"").startsWith("web_admin:"))
      throw new AdminError(403,"MANAGE_FROM_ORIGINAL_SYSTEM");
    if (ban.status !== "active") return {revoked:true,unchanged:true};
    const targets=ensure(await db.from("pupeye_ban_targets")
      .select("player_uuid").eq("ban_uuid",id));
    const targetIds=[...new Set((targets||[]).map(t=>t.player_uuid).filter(Boolean))];
    if (actor.role!=="DEVELOPER") {
      const staff=targetIds.length ? ensure(await db.from("pupeye_players")
        .select("id,guild_role").in("id",targetIds)) : [];
      if ((staff||[]).some(t=>isStaff(t.guild_role)))
        throw new AdminError(403,"CANNOT_UNBAN_STAFF");
    }
    const saved=await moderate(db,{p_actor_player_uuid:actor.player.id,p_target_player_uuid:null,p_action:type,
      p_reason:null,p_expires_at:null,p_ban_uuid:id});
    await notifyBanEventBestEffort(db,saved?.eventId);
    return {revoked:true};
  }
  if (type==="ip-bans") {
    const rows=ensure(await db.from("pup_web_ip_bans")
      .select("id,ip_address,reason,expires_at,revoked_at,actor_player_uuid,created_at")
      .order("created_at",{ascending:false}).limit(200)) || [];
    const names=await playerNames(db,rows.map(r=>r.actor_player_uuid));
    return {ipBans:rows.map(r=>({...r,actorName:names.get(r.actor_player_uuid)||null}))};
  }
  if (type==="ban-ip") {
    const ip=typeof body.ipAddress==="string"?body.ipAddress.trim():"";
    const ipv4=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(ip)&&
      ip.split(".").every(part=>Number(part)<=255);
    const ipv6=ip.length<=45&&/^[0-9a-fA-F:]+$/.test(ip)&&ip.includes(":");
    if (!ipv4&&!ipv6) throw new AdminError(400,"INVALID_IP_ADDRESS");
    const {reason,expiresAt}=validateBanInput(body);
    const existing=ensure(await db.from("pup_web_ip_bans").select("id")
      .eq("ip_address",ip).is("revoked_at",null)
      .or("expires_at.is.null,expires_at.gt."+new Date().toISOString()).limit(1));
    if (existing?.length) return {created:true,unchanged:true};
    const saved=ensure(await db.from("pup_web_ip_bans").insert({
      ip_address:ip,reason,expires_at:expiresAt,actor_player_uuid:actor.player.id
    }).select("id").maybeSingle());
    await audit(db,actor,null,"WEB_IP_BANNED",{ipAddress:ip,expiresAt});
    return {created:true,banId:saved?.id||null};
  }
  if (type==="unban-ip") {
    const id=requireId(body.banId);
    const row=ensure(await db.from("pup_web_ip_bans")
      .select("id,ip_address,revoked_at").eq("id",id).maybeSingle());
    if (!row) throw new AdminError(404,"BAN_NOT_FOUND");
    if (row.revoked_at) return {revoked:true,unchanged:true};
    ensure(await db.from("pup_web_ip_bans")
      .update({revoked_at:new Date().toISOString()}).eq("id",id).is("revoked_at",null));
    await audit(db,actor,null,"WEB_IP_UNBANNED",{ipAddress:row.ip_address});
    return {revoked:true};
  }
  if (typeof type==="string"&&type.startsWith("alt-review-")) {
    const result=await altReviewAction(db,actor,body,audit);
    if(result)return result;
  }
  if (typeof type==="string"&&type.startsWith("kofi-")) {
    return kofiAdminAction(db,actor,body);
  }
  if (typeof type==="string"&&type.startsWith("migration-")) {
    const result=await accountMigrationAction(db,actor,body,audit);
    if(result)return result;
  }
  throw new AdminError(400,"INVALID_ADMIN_ACTION");
}
async function activity(db,filter){
 const day=new Date(Date.now()-86400000).toISOString();
 const online=new Date(Date.now()-90000).toISOString();
 let eventsQuery=db.from("pup_web_activity_events").select(
  "id,account_uuid,event_code,source,outcome,provider,error_code,error_message,login_hint,path,ip_address,user_agent,created_at"
 ).gte("created_at",day).order("created_at",{ascending:false}).limit(200);
 if(filter==="errors")eventsQuery=eventsQuery.eq("outcome","failure");
 if(filter==="auth")eventsQuery=eventsQuery.in("event_code",["login_success","login_failed","register_success","register_failed","discord_authorized","discord_registration_required","auth_error"]);
 if(filter==="connections")eventsQuery=eventsQuery.in("event_code",["page_view","session_end","logout"]);
 const results=await Promise.all([
  db.from("pup_web_sessions").select("id,account_uuid,ip_address,user_agent,path,started_at,last_seen_at,ended_at")
   .gte("last_seen_at",day).order("last_seen_at",{ascending:false}).limit(150),
  eventsQuery,
  db.from("pup_web_sessions").select("id",{count:"exact",head:true}).gte("last_seen_at",online).is("ended_at",null),
  db.from("pup_web_sessions").select("account_uuid").gte("last_seen_at",online).is("ended_at",null).not("account_uuid","is",null),
  db.from("pup_web_activity_events").select("id",{count:"exact",head:true}).gte("created_at",day).eq("outcome","failure"),
  db.from("pup_accounts").select("id,username,display_name"),
  db.from("pup_account_devices").select("id,account_uuid,installation_uuid,last_seen_at").order("last_seen_at",{ascending:false}).limit(100)
 ]);
 results.forEach(ensure);
 const [sessions,events,,, ,accounts,devices]=results.map(r=>r.data||[]);
 const names=new Map(accounts.map(a=>[a.id,a.display_name||('@'+a.username)]));
 const installationIds=devices.map(d=>d.installation_uuid).filter(Boolean);
 const installations=installationIds.length?ensure(await db.from("pupeye_installations")
  .select("id,device_model,platform,app_version,active,last_seen_at,revoked_at")
  .in("id",installationIds))||[]:[];
 const byInstallation=new Map(installations.map(i=>[i.id,i]));
 return {sessions:sessions.map(s=>({...s,accountName:names.get(s.account_uuid)||null})),
  events:events.map(e=>({...e,accountName:names.get(e.account_uuid)||null})),
  androidDevices:devices.filter(d=>names.has(d.account_uuid)&&byInstallation.has(d.installation_uuid))
   .map(d=>({...byInstallation.get(d.installation_uuid),accountName:names.get(d.account_uuid),linkedLastSeen:d.last_seen_at})),
  summary:{onlineSessions:results[2].count||0,
   onlineAccounts:new Set((results[3].data||[]).map(s=>s.account_uuid)).size,
   errors24h:results[4].count||0},generatedAt:new Date().toISOString()};
}
async function adminHandler(req,res) {
  noStore(res);
  if(req.method!=="POST") {res.setHeader("Allow","POST");return res.status(405).json({error:"METHOD_NOT_ALLOWED"});}
  const origin=req.headers.origin;
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.host || new URL(origin).protocol!=="https:" && process.env.VERCEL==="1")
        throw new AdminError(403,"ORIGIN_NOT_ALLOWED");
    } catch {return res.status(403).json({error:"ORIGIN_NOT_ALLOWED"});}
  }
  const length=Number(req.headers["content-length"] || 0);
  if (length>8192) return res.status(413).json({error:"REQUEST_TOO_LARGE"});
  try {
    const db=dbClient();
    const actor=await authorize(req,db);
    // PupEye Web protects privileged actions with the same account identity.
    await checkWebPupEye(db,actor.account.id,'admin',req.headers,{vercel:process.env.VERCEL==='1'});
    const result=await action(db,actor,req.body || {});
    return res.status(200).json({ok:true,...result});
  } catch(e) {
    const known=e instanceof AdminError||e instanceof WebPupEyeError;
    const status=known?e.status:503;
    if(!known)console.error("Web admin request error; details withheld");
    const payload={error:known?e.code:"ADMIN_UNAVAILABLE"};
    if(known&&typeof e.step==="string")payload.step=e.step;
    return res.status(status).json(payload);
  }
}
// ===== merged dispatcher: /api/privacy and /api/support rewrite here =====
// /api/support is a dedicated API (own handler + allowlist in
// _lib/supportApi.js); it rides this function via ?svc=support only to
// keep the settled 4-Vercel-functions rule. The admin gate is untouched.
export default async function handler(req,res){
 if(req.query?.svc==="privacy")return privacyHandler(req,res);
 if(req.query?.svc==="support")return supportHandler(req,res);
 return adminHandler(req,res);
}
