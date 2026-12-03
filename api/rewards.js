import {checkWebPupEye,WebPupEyeError} from './_lib/webPupEye.js';
import {createHash} from "node:crypto";
import {dbClient,ensure,validateRequest,getPupIdentity,PupError,fail} from "./_lib/pupIdentity.js";
// Must match CODE_SALT in src/redeem.js: codes hash as sha256(salt + exact code text).
const CODE_SALT="PUPPY_CLICKER_LOCAL_2026_V1|";
async function redeem(db,actor,body){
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
export default async function handler(req,res){
 try{
  validateRequest(req,res);
  const db=dbClient();
  const actor=await getPupIdentity(req,db);
  await checkWebPupEye(db,actor.account.id,'redeem',req.headers,{vercel:process.env.VERCEL==='1'});
  const {action}=req.body||{};
  let result;
  if(action==="redeem"){
   result=await redeem(db,actor,req.body);
  }else if(action==="overview"){
   const data=ensure(await db.rpc("pup_rewards_overview",{p_account:actor.account.id}));
   result={pending:data?.pending||[],claimed:data?.claimed||[],redemptions:data?.redemptions||[]};
  }else throw new PupError(400,"PUP_ACTION_INVALID");
  return res.status(200).json({ok:true,...result});
 }catch(error){
  return fail(res,error instanceof WebPupEyeError?new PupError(error.status,error.code):error);
 }
}
