import {getClientIp} from "./networkRisk.js";
import {
 normalizeInviteLookupInput,lookupInviteFromDatabase,
 createInviteLookupRateLimiter,inviteLookupBackend,INVITE_LOOKUP_MAX_LENGTH
} from "./inviteLookup.js";

const limiter=createInviteLookupRateLimiter();

function respond(res,status,body){
 res.setHeader("Cache-Control","private, no-store, max-age=0");
 res.setHeader("Content-Type","application/json; charset=utf-8");
 res.setHeader("X-Content-Type-Options","nosniff");
 return res.status(status).json(body);
}

export async function inviteLookupHandler(req,res){
 if(req.method!=="GET"&&req.method!=="HEAD"){
  res.setHeader("Allow","GET, HEAD");
  return respond(res,405,{ok:false,error:"METHOD_NOT_ALLOWED"});
 }
 const raw=req.query?.invite;
 if(typeof raw==="string"&&raw.length>INVITE_LOOKUP_MAX_LENGTH)
  return respond(res,400,{ok:false,error:"INVITE_INVALID"});
 const invite=normalizeInviteLookupInput(raw);
 if(!invite)return respond(res,400,{ok:false,error:"INVITE_INVALID"});
 const ip=getClientIp(req.headers||{},process.env.VERCEL==="1");
 if(!limiter.allow(ip||"unknown"))
  return respond(res,429,{ok:false,error:"INVITE_LOOKUP_RATE_LIMITED"});
 const backend=inviteLookupBackend();
 if(!backend)return respond(res,503,{ok:false,error:"INVITE_LOOKUP_UNAVAILABLE"});
 const username=await lookupInviteFromDatabase(invite,backend);
 const body=username
  ?{ok:true,exists:true,username}
  :{ok:true,exists:false,username:null};
 if(req.method==="HEAD"){
  res.setHeader("Cache-Control","private, no-store, max-age=0");
  return res.status(200).end();
 }
 return respond(res,200,body);
}
