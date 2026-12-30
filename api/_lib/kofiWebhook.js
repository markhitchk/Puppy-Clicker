// Ko-fi webhook (absorbed into api/gifts.js as ?svc=kofi; public URL
// /api/kofi-webhook via vercel.json rewrite, VPN-exempt in middleware).
//
// Ko-fi POSTs application/x-www-form-urlencoded with one `data` field
// holding a JSON string. The verification token inside that JSON is
// checked in Postgres against Supabase Vault (KOFI_VERIFICATION_TOKEN) by
// pup_kofi_process_order — it is never compared, logged, stored, or
// returned here. Grants, pending queue, bound state, and the panel alert
// all happen in that one RPC transaction.
import {dbClient,PupError} from "./pupIdentity.js";

export const KOFI_WEBHOOK_MAX_BYTES=65536;

// Accept every shape Vercel's body parser can hand us: parsed urlencoded
// object with string `data`, JSON body object, or a raw string body.
export function parseKofiBody(body){
 let data=body;
 if(typeof data==="string"){
  const text=data.trim();
  if(text.startsWith("{"))data=JSON.parse(text);
  else data=Object.fromEntries(new URLSearchParams(text));
 }
 if(data&&typeof data==="object"&&!Array.isArray(data)&&"data" in data){
  data=typeof data.data==="string"?JSON.parse(data.data):data.data;
 }
 if(!data||typeof data!=="object"||Array.isArray(data)||
  typeof data.type!=="string"||!data.type||
  typeof data.message_id!=="string"||!data.message_id)
  throw new PupError(400,"KOFI_PAYLOAD_INVALID");
 return data;
}

export async function kofiWebhookHandler(req,res){
 res.setHeader("Cache-Control","private, no-store, max-age=0");
 res.setHeader("Content-Type","application/json; charset=utf-8");
 res.setHeader("X-Content-Type-Options","nosniff");
 try{
  if(req.method!=="POST"){
   res.setHeader("Allow","POST");
   throw new PupError(405,"METHOD_NOT_ALLOWED");
  }
  if(Number(req.headers["content-length"]||0)>KOFI_WEBHOOK_MAX_BYTES)
   throw new PupError(413,"REQUEST_TOO_LARGE");
  let payload;
  try{payload=parseKofiBody(req.body);}
  catch(error){
   if(error instanceof PupError)throw error;
   throw new PupError(400,"KOFI_PAYLOAD_INVALID");
  }
  const db=dbClient();
  const {data,error}=await db.rpc("pup_kofi_process_order",{p_payload:payload});
  if(error){
   // Token failures are final; anything else is a 503 so Ko-fi retries
   // instead of the order being lost. Details never leave the server.
   if(String(error.message||"").includes("KOFI_TOKEN_INVALID"))
    throw new PupError(401,"KOFI_TOKEN_INVALID");
   if(String(error.message||"").includes("KOFI_PAYLOAD_INVALID"))
    throw new PupError(400,"KOFI_PAYLOAD_INVALID");
   throw new PupError(503,"KOFI_WEBHOOK_UNAVAILABLE");
  }
  // Granted, pending (manual delivery), recorded, and duplicate deliveries
  // are all durably recorded: 200 so Ko-fi stops retrying.
  return res.status(200).json({ok:true,status:data?.status||"recorded"});
 }catch(error){
  const status=error instanceof PupError?error.status:503;
  const code=error instanceof PupError?error.code:"KOFI_WEBHOOK_UNAVAILABLE";
  return res.status(status).json({ok:false,error:code});
 }
}
