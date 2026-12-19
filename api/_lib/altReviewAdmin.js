// Server side of the PupEye alt-account review queue. Runs inside the
// existing /api/admin function (no new Vercel function). Staff approval is
// required before any player is notified; approval queues in-game
// notifications and prepares an email notice for manual sending. This
// module never bans or deletes an account.
import {createHash} from "node:crypto";
import {detectAltReviewCases} from "../../private/src/lib/altReview.js";
import {AdminError,UUID_PATTERN} from "./adminPolicy.js";

const ensure=(result)=>{
  if(result.error)throw new AdminError(503,"ADMIN_DATA_UNAVAILABLE");
  return result.data;
};
// Alt detection uses IPs server-side only; evidence sent to the Admin UI is
// signal types/counts/severity, never raw addresses (Mark, 2026-12-19).
const IP_EVIDENCE_KEYS=new Set(["ip","ips","ip_address","ipAddress","registrationIp","registrationIps","last_ip","client_ip","location"]);
function stripIpEvidence(value){
  if(Array.isArray(value))return value.map(stripIpEvidence);
  if(value&&typeof value==="object"){
    const out={};
    for(const [key,item] of Object.entries(value))
      if(!IP_EVIDENCE_KEYS.has(key))out[key]=stripIpEvidence(item);
    return out;
  }
  return value;
}
export const altReviewDedupeKey=(accountIds)=>
  createHash("sha256").update([...accountIds].sort().join("|")).digest("hex");

export function validateAltReviewAction(body){
  const type=body?.action;
  if(type==="alt-review-list")return {type,force:body.force===true};
  if(type==="alt-review-scan")return {type,force:true};
  if(["alt-review-approve","alt-review-close"].includes(type)){
    if(typeof body.caseId!=="string"||!UUID_PATTERN.test(body.caseId))
      throw new AdminError(400,"ACTION_INVALID");
    if(type==="alt-review-approve")return {type,caseId:body.caseId};
    const resolution=body.resolution;
    if(!["separate_users","alt_removed","dismiss"].includes(resolution))
      throw new AdminError(400,"ACTION_INVALID");
    const note=String(body.note||"").trim();
    if(note.length>500)throw new AdminError(400,"ACTION_INVALID");
    return {type,caseId:body.caseId,resolution,note:note||null};
  }
  return null;
}

async function loadNormalizedAccounts(db){
  const accounts=ensure(await db.from("pup_accounts")
    .select("id,player_uuid,username,display_name,status,contact_email,discord_user_id,created_at")
    .eq("status","active").order("created_at",{ascending:true}).limit(500))||[];
  if(!accounts.length)return [];
  const accountIds=accounts.map(a=>a.id);
  const playerIds=[...new Set(accounts.map(a=>a.player_uuid).filter(Boolean))];
  const [players,events,sessions,devices,links]=await Promise.all([
    db.from("pupeye_players").select("id,guild_role,status").in("id",playerIds),
    db.from("pup_web_activity_events")
      .select("account_uuid,browser_session_id,ip_address,user_agent,event_code,created_at")
      .in("account_uuid",accountIds).order("created_at",{ascending:false}).limit(5000),
    db.from("pup_web_sessions")
      .select("account_uuid,browser_session_id,ip_address,user_agent,started_at,last_seen_at")
      .in("account_uuid",accountIds).order("last_seen_at",{ascending:false}).limit(2000),
    db.from("pup_account_devices").select("account_uuid,installation_uuid").in("account_uuid",accountIds).limit(1000),
    db.from("pupeye_identity_links")
      .select("player_uuid,installation_uuid,web_installation_id,discord_user_id")
      .in("player_uuid",playerIds).limit(1000),
  ]);
  const roles=new Map((ensure(players)||[]).map(p=>[p.id,p.guild_role]));
  const byId=new Map(accounts.map(a=>[a.id,{
    id:a.id,playerUuid:a.player_uuid,username:a.username,
    displayName:a.display_name||a.username,status:a.status,
    role:roles.get(a.player_uuid)||null,contactEmail:a.contact_email||null,
    discordUserId:a.discord_user_id||null,createdAt:a.created_at,
    registrationIps:[],ips:[],browserSessionIds:[],installationIds:[],
    userAgents:[],activeWindows:[],
  }]));
  const byPlayer=new Map(accounts.map(a=>[a.player_uuid,a.id]));
  for(const e of ensure(events)||[]){
    const row=byId.get(e.account_uuid);if(!row)continue;
    if(e.ip_address)row.ips.push(e.ip_address);
    if(e.event_code==="register_success"&&e.ip_address)row.registrationIps.push(e.ip_address);
    if(e.browser_session_id)row.browserSessionIds.push(e.browser_session_id);
    if(e.user_agent&&row.userAgents.length<5)row.userAgents.push(e.user_agent);
    if(row.activeWindows.length<60)row.activeWindows.push([e.created_at,e.created_at]);
  }
  for(const s of ensure(sessions)||[]){
    const row=byId.get(s.account_uuid);if(!row)continue;
    if(s.ip_address)row.ips.push(s.ip_address);
    if(s.browser_session_id)row.browserSessionIds.push(s.browser_session_id);
    if(s.user_agent&&row.userAgents.length<5)row.userAgents.push(s.user_agent);
    if(row.activeWindows.length<80)row.activeWindows.push([s.started_at,s.last_seen_at]);
  }
  for(const d of ensure(devices)||[]){
    const row=byId.get(d.account_uuid);
    if(row&&d.installation_uuid)row.installationIds.push(d.installation_uuid);
  }
  for(const l of ensure(links)||[]){
    const row=byId.get(byPlayer.get(l.player_uuid));if(!row)continue;
    if(l.installation_uuid)row.installationIds.push(l.installation_uuid);
    if(l.web_installation_id)row.installationIds.push(l.web_installation_id);
    if(!row.discordUserId&&l.discord_user_id)row.discordUserId=l.discord_user_id;
  }
  return [...byId.values()];
}

async function loadCases(db){
  const cases=ensure(await db.from("pup_alt_review_cases")
    .select("id,dedupe_key,status,severity,score,evidence,last_scanned_at,last_notified_at,approved_at,closed_at,close_note,created_at,updated_at")
    .order("created_at",{ascending:false}).limit(200))||[];
  if(!cases.length)return [];
  const members=ensure(await db.from("pup_alt_review_case_accounts")
    .select("case_id,account_uuid,player_uuid,username").in("case_id",cases.map(c=>c.id)))||[];
  const accountIds=[...new Set(members.map(m=>m.account_uuid))];
  const accounts=accountIds.length?ensure(await db.from("pup_accounts")
    .select("id,username,display_name,contact_email,created_at,status").in("id",accountIds))||[]:[];
  const byAccount=new Map(accounts.map(a=>[a.id,a]));
  return cases.map(c=>({
    id:c.id,status:c.status,severity:c.severity,score:c.score,evidence:stripIpEvidence(c.evidence),
    lastScannedAt:c.last_scanned_at,lastNotifiedAt:c.last_notified_at,
    approvedAt:c.approved_at,closedAt:c.closed_at,closeNote:c.close_note,
    createdAt:c.created_at,updatedAt:c.updated_at,
    accounts:members.filter(m=>m.case_id===c.id).map(m=>{
      const a=byAccount.get(m.account_uuid);
      return {id:m.account_uuid,playerUuid:m.player_uuid,
        username:a?.username||m.username,displayName:a?.display_name||m.username,
        createdAt:a?.created_at||null,status:a?.status||null,
        contactEmail:a?.contact_email||null};
    }).sort((x,y)=>String(x.createdAt).localeCompare(String(y.createdAt))),
  }));
}

async function recordEvent(db,caseId,actor,actionCode,detail={}){
  ensure(await db.from("pup_alt_review_events").insert({
    case_id:caseId,actor_player_uuid:actor?.player?.id||null,
    action_code:actionCode,detail,
  }));
}

export async function scanAltReview(db,actor,{force=false}={}){
  if(!force){
    const last=ensure(await db.from("pup_alt_review_events")
      .select("created_at").eq("action_code","scan")
      .order("created_at",{ascending:false}).limit(1).maybeSingle());
    if(last&&Date.parse(last.created_at)>Date.now()-5*60000)
      return {scanned:false,throttled:true,created:0,updated:0};
  }
  const existing=await loadCases(db);
  const detected=detectAltReviewCases(await loadNormalizedAccounts(db),
    existing.map(c=>({status:c.status,accountIds:c.accounts.map(a=>a.id)})));
  const byKey=new Map(existing.map(c=>[altReviewDedupeKey(c.accounts.map(a=>a.id)),c]));
  let created=0,updated=0;
  const now=new Date().toISOString();
  for(const found of detected){
    const key=altReviewDedupeKey(found.accountIds);
    const prior=byKey.get(key);
    if(prior){
      // Closed/dismissed/approved cases are never reopened by a rescan.
      ensure(await db.from("pup_alt_review_cases").update({
        last_scanned_at:now,updated_at:now,
        ...(prior.status==="pending_approval"
          ?{severity:found.severity,score:found.score,evidence:found.evidence}:{}),
      }).eq("id",prior.id));
      updated++;
      continue;
    }
    const inserted=ensure(await db.from("pup_alt_review_cases").insert({
      dedupe_key:key,status:"pending_approval",severity:found.severity,
      score:found.score,evidence:found.evidence,last_scanned_at:now,
    }).select("id").maybeSingle());
    if(!inserted)continue;
    ensure(await db.from("pup_alt_review_case_accounts").insert(
      found.accounts.map(a=>({case_id:inserted.id,account_uuid:a.id,
        player_uuid:a.playerUuid,username:a.username}))));
    await recordEvent(db,inserted.id,actor,"detected",
      {severity:found.severity,score:found.score,accountCount:found.accounts.length});
    created++;
  }
  await recordEvent(db,null,actor,"scan",{created,updated,detected:detected.length});
  return {scanned:true,created,updated,detected:detected.length};
}

function noticeFor(caseRow){
  const recipient=caseRow.accounts.find(a=>a.contactEmail)||caseRow.accounts[0];
  return {
    type:"alt-review",caseId:caseRow.id,
    accounts:caseRow.accounts.map(a=>({username:a.username,
      displayName:a.displayName,createdAt:a.createdAt})),
    evidence:stripIpEvidence(caseRow.evidence),
    contactEmail:recipient?.contactEmail||null,
    recipientUsername:recipient?.username||null,
  };
}

export async function altReviewAction(db,actor,body,audit){
  const input=validateAltReviewAction(body);
  if(!input)return null;
  if(input.type==="alt-review-list"||input.type==="alt-review-scan"){
    const scan=await scanAltReview(db,actor,{force:input.force});
    return {altReviewCases:await loadCases(db),altReviewScan:scan};
  }
  const cases=await loadCases(db);
  const caseRow=cases.find(c=>c.id===input.caseId);
  if(!caseRow)throw new AdminError(404,"TARGET_NOT_FOUND");
  const now=new Date().toISOString();
  if(input.type==="alt-review-approve"){
    if(!["pending_approval","approved"].includes(caseRow.status))
      throw new AdminError(409,"ACTION_INVALID");
    let notified=0;
    if(caseRow.status==="pending_approval"){
      const playerIds=caseRow.accounts.map(a=>a.playerUuid).filter(Boolean);
      const existing=playerIds.length?ensure(await db.from("pup_system_notifications")
        .select("player_uuid,detail").in("player_uuid",playerIds)
        .eq("kind","developer").limit(500))||[]:[];
      const already=new Set(existing
        .filter(n=>n.detail?.source==="pupeye_alt_review"&&n.detail?.caseId===caseRow.id)
        .map(n=>n.player_uuid));
      const rows=caseRow.accounts
        .filter(a=>a.playerUuid&&!already.has(a.playerUuid))
        .map(a=>({
          player_uuid:a.playerUuid,created_by_player_uuid:actor.player.id,
          kind:"developer",title:"Alt accounts are not accepted",
          body:"PupEye flagged linked Pup Accounts for review. Each player may only have one Pup Account. " +
            "If these accounts belong to separate people who share a school or household network, contact support " +
            "on Discord (discord.gg/HcZweHchbv) or email harleytg.hq@gmail.com so we can close the review. " +
            "Never send your password or Parental PIN.",
          detail:{source:"pupeye_alt_review",caseId:caseRow.id,version:"2026-12-17"},
        }));
      if(rows.length)ensure(await db.from("pup_system_notifications").insert(rows));
      notified=rows.length;
      ensure(await db.from("pup_alt_review_cases").update({
        status:"approved",approved_at:now,approved_by_player_uuid:actor.player.id,
        last_notified_at:now,updated_at:now,
      }).eq("id",caseRow.id).eq("status","pending_approval"));
      await recordEvent(db,caseRow.id,actor,"approved",{notified});
      if(audit)await audit(db,actor,null,"WEB_ALT_REVIEW_APPROVED",
        {caseId:caseRow.id,notified,accounts:caseRow.accounts.map(a=>a.username)});
    }
    return {approved:true,notified,notice:noticeFor(caseRow),
      altReviewCases:await loadCases(db)};
  }
  // close
  if(!["pending_approval","approved"].includes(caseRow.status))
    throw new AdminError(409,"ACTION_INVALID");
  const status={separate_users:"closed_separate_users",
    alt_removed:"closed_alt_removed",dismiss:"dismissed"}[input.resolution];
  ensure(await db.from("pup_alt_review_cases").update({
    status,closed_at:now,closed_by_player_uuid:actor.player.id,
    close_note:input.note,updated_at:now,
  }).eq("id",caseRow.id).in("status",["pending_approval","approved"]));
  await recordEvent(db,caseRow.id,actor,"closed",
    {resolution:input.resolution,note:input.note});
  if(audit)await audit(db,actor,null,"WEB_ALT_REVIEW_CLOSED",
    {caseId:caseRow.id,resolution:input.resolution});
  return {closed:true,status,altReviewCases:await loadCases(db)};
}
