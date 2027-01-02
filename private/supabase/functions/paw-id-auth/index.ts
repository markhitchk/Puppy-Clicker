// paw-id-auth: ONE Paw ID auth Edge Function for BOTH Puppy
// Clicker (puppy-clicker.vercel.app) and Kitty Tap
// (kittytap.vercel.app), replacing pup-web-auth + paw-id-passkey.
//
// Routing is by body.action only; site/RP identity is derived
// exclusively from the exact Origin allowlist (both production
// origins), never from the body.
// Unknown origins get 403 with no access-control-allow-origin.
// Passkey actions go to passkey.ts (custom WebAuthn verifier, same
// paw_id_passkeys/challenges tables and RP IDs as paw-id-passkey,
// so registered passkeys keep working); every other action goes to
// web.ts (the former pup-web-auth handler, all 24 actions verbatim).
// Both paths share ONE #auth-log notify module
// (_shared/auth-discord-webhook.ts) which logs every post attempt
// outcome (scheduled/queued/posted/failed + reason, never the
// webhook URL), so a silent no-post is diagnosable from function
// logs. Notify is background/best-effort and never delays or fails
// auth. Webhook URL stays in Vault behind pup_web_notify_auth_discord.
//
// Deploy: Supabase dashboard -> Edge Functions -> new function
// "paw-id-auth", Verify JWT OFF (register/password-login/
// discord-exchange/discord-dm-signup-*/username-exists/
// auth-options/auth-verify are unauthenticated by
// design; signed-in actions validate the bearer in code, same as
// both predecessor functions). Files: this index.ts, web.ts,
// passkey.ts, crossPlay.ts, kittyCrossPlay.ts (Kitty-origin
// cloud-save/gameplay, Kitty tables only), discordRegistration.ts,
// discordSignup.ts, discordDm.ts, joinSource.ts,
// legacyCasinoRecovery.ts, usernameExists.ts, plus
// the ../_shared modules web.ts/passkey.ts import (auth-discord-
// webhook, auth-errors, beta-economy, web-activity,
// reserved-names, parental-settings, session-policy, the
// _shared/kitty/* economy variants and their transitive deps). Old pup-web-auth and paw-id-passkey
// stay deployed as rollback until both clients are verified here.
import {handleWebAuthRequest,admin,SAFE_ORIGINS} from "./web.ts";
import {handlePasskeyRequest} from "./passkey.ts";
import {notifyAuthResponse} from "../_shared/auth-discord-webhook.ts";
import {auditAuthResponse} from "../_shared/web-activity.ts";

export const PASSKEY_ACTIONS=new Set([
 "auth-options","auth-verify","register-options","register-verify",
 "list","remove"
]);
export function isPasskeyAction(action){
 return typeof action==="string"&&PASSKEY_ACTIONS.has(action);
}
const corsHeaders=origin=>({
 "content-type":"application/json","cache-control":"no-store",
 ...(SAFE_ORIGINS.has(origin)?{"access-control-allow-origin":origin}:{}),
 "access-control-allow-headers":"authorization,apikey,content-type,x-client-info,x-pup-session-id,x-pup-path",
 "access-control-allow-methods":"POST,OPTIONS","vary":"Origin"
});
const json=(status,body,origin)=>new Response(JSON.stringify(body),{
 status,headers:corsHeaders(origin)});

export async function handlePawIdAuthRequest(req){
 const origin=req.headers.get("origin")||"";
 if(req.method==="OPTIONS")
  return SAFE_ORIGINS.has(origin)?json(200,{},origin)
   :json(403,{error:"ORIGIN_NOT_ALLOWED"},origin);
 if(req.method!=="POST")return json(405,{error:"METHOD_NOT_ALLOWED"},origin);
 if(!SAFE_ORIGINS.has(origin))return json(403,{error:"ORIGIN_NOT_ALLOWED"},origin);
 // Peek at the action on a clone; handlers read the original body.
 let action=null;
 try{
  const peek=await req.clone().json();
  action=peek?.action??null;
 }catch{/* Malformed body: web handler returns the canonical error. */}
 if(isPasskeyAction(action))return handlePasskeyRequest(req);
 const auditRequest=req.clone();
 const notifyRequest=req.clone();
 const auditContext={};
 const response=await handleWebAuthRequest(req,auditContext);
 // username-exists (sign-in typing check) is not an auth event: it
 // must never post to #auth-log or write an activity row, success
 // or failure (the audit path would otherwise record its 429/503s
 // as service_error activity).
 if(action==="username-exists")return response;
 // One shared notify path for register/password/Discord; passkey
 // sign-ins notify inside passkey.ts via the same module. Scheduled
 // (waitUntil) before the response is returned, logged either way.
 await notifyAuthResponse(notifyRequest,response,admin,auditContext);
 await auditAuthResponse(auditRequest,response,admin,auditContext);
 return response;
}
Deno.serve(handlePawIdAuthRequest);
