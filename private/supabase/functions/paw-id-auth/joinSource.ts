// Optional discovery data. It does not prove account ownership or grant referral credits.
const SOURCES=new Set(["friend","discord","youtube","tiktok","instagram","reddit","google","play_store","other","snapchat","facebook","x","twitch"]);
export function parseJoinSource(body:any,PublicError:any){
 const raw=body?.joinSource;
 const details=body?.joinDetails==null?"":typeof body.joinDetails==="string"?body.joinDetails.trim():null;
 if(details===null||details.length>120||/[\x00-\x1f\x7f]/.test(details))
  throw new PublicError(400,"PUP_JOIN_SOURCE_INVALID");
 if(raw==null||raw===""){
  if(details)throw new PublicError(400,"PUP_JOIN_SOURCE_INVALID");
  return {source:null,details:null};
 }
 if(typeof raw!=="string"||!SOURCES.has(raw))
  throw new PublicError(400,"PUP_JOIN_SOURCE_INVALID");
 return {source:raw,details:details||null};
}
export async function recordJoinSource(admin:any,authUserId:string,answer:{source:string|null,details:string|null},method?:"password"|"discord",inviteCode?:unknown){
 if(!answer.source&&!method)return;
 try{
  const {data:link,error:lookupError}=await admin.from("pup_web_auth_links")
   .select("account_uuid").eq("auth_user_id",authUserId).maybeSingle();
  if(lookupError||!link?.account_uuid)throw Error("lookup");
  let inviterAccountId:string|null=null;
  const rawCode=typeof inviteCode==="string"?inviteCode.trim():"";
  const code=rawCode.toUpperCase();
  const pupCode=/^(?:PUP-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}|PUP-HARLEYTG-DEV|PUP-SYSTEM)$/.test(code);
  const kittyCode=/^(?:KITTY-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}|KITTY-HARLEYTG-DEV|KITTY-SYSTEM)$/.test(code);
  if(pupCode||kittyCode){
   // v1 invite link: the inviter's friend code. Puppy codes live on
   // pupeye_players, Kitty Tap codes on cateye_players (PupEye is the
   // shared anti-cheat system; cateye_* is the legacy internal name).
   // A missing Kitty table yields no inviter, never an error.
   // Stored codes are shared Paw ID identity (PUP-… in both player
   // views); a KITTY- invite code translates back to the stored form.
   const storedCode=kittyCode?"PUP-"+code.slice(6):code;
   const {data:inviterPlayer}=await admin.from(kittyCode?"cateye_players":"pupeye_players").select("id").eq("friend_code",storedCode).eq("status","active").maybeSingle();
   if(inviterPlayer?.id){
    const {data:inviter}=await admin.from("pup_accounts").select("id,is_protected").eq("player_uuid",inviterPlayer.id).eq("status","active").maybeSingle();
    // Protected official inviters (@system QR) earn no referral credit.
    if(inviter?.id&&inviter.is_protected!==true&&inviter.id!==link.account_uuid)inviterAccountId=inviter.id;
   }
  }else if(/^[A-Za-z0-9_-]{3,20}$/.test(rawCode)){
   // v2 invite link: the inviter's public username (verified against an active account).
   const escaped=rawCode.replace(/[%_\\]/g,"\\$&");
   const {data:inviter}=await admin.from("pup_accounts").select("id,is_protected").ilike("username",escaped).eq("status","active").maybeSingle();
   if(inviter?.id&&inviter.is_protected!==true&&inviter.id!==link.account_uuid)inviterAccountId=inviter.id;
  }
  // Only a server-verified, active, non-self inviter overrides the manual answer.
  const base={account_uuid:link.account_uuid,source:inviterAccountId?"friend":answer.source,details:inviterAccountId?null:answer.details};
  const {error}=await admin.from("pup_registration_sources").insert(method?{...base,registration_method:method,inviter_account_uuid:inviterAccountId}:base);
  if(error){
   if(method&&answer.source&&["PGRST204","42703"].includes(error.code)){
    // A legacy schema cannot retain the verified inviter; do not falsely attribute it.
    const legacy=await admin.from("pup_registration_sources").insert({account_uuid:link.account_uuid,source:answer.source,details:answer.details});
    if(legacy.error)throw Error("legacy insert");
   }else throw Error("insert");
  }
 }catch{
  // Optional analytics cannot invalidate a newly created player account.
  console.error("Pup registration discovery feedback could not be saved");
 }
}
