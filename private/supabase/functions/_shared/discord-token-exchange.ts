// Discord OAuth authorization-code exchange for Paw ID web sign-in
// (paw-id-auth, action discord-exchange / discord-link).
//
// Discord accepts a token request without client_secret only when the
// application has OAuth2 "Public Client" enabled; otherwise it answers
// 401 invalid_client. If the optional DISCORD_CLIENT_SECRET function
// secret is set, it is sent as client_secret. PKCE (code_verifier) is
// always sent. The secret lives only in Supabase function secrets.
//
// Failures log only the HTTP status and Discord's "error" and
// "error_description" fields, never the code, verifier, secret or tokens.

export class DiscordExchangeError extends Error{
 status:number;code:string;
 constructor(status:number,code:string){super(code);this.status=status;this.code=code;}
}

type FetchLike=(input:string,init?:RequestInit)=>Promise<Response>;

function optionalClientSecret():string{
 try{
  const value=(globalThis as any).Deno?.env?.get?.("DISCORD_CLIENT_SECRET");
  return typeof value==="string"?value.trim():"";
 }catch{return "";}
}

function safeField(value:unknown,sensitive:string[]):string|null{
 if(typeof value!=="string")return null;
 let text=value.slice(0,200);
 for(const s of sensitive)if(s)text=text.split(s).join("[redacted]");
 return text;
}

async function logDiscordFailure(step:string,response:Response,sensitive:string[]){
 let error:string|null=null,description:string|null=null;
 try{
  const body=await response.clone().json();
  if(body&&typeof body==="object"){
   error=safeField((body as any).error,sensitive);
   description=safeField((body as any).error_description,sensitive);
  }
 }catch{/* Non-JSON body: log the status only. */}
 console.error("Discord "+step+" failed",JSON.stringify({
  status:response.status,error,error_description:description
 }));
 return error;
}

export async function exchangeDiscordCodeForProfile(input:{
 code:string;verifier:string;redirectUri:string;clientId:string;fetchImpl?:FetchLike;
}):Promise<any>{
 const doFetch:FetchLike=input.fetchImpl||((u,i)=>fetch(u,i));
 const secret=optionalClientSecret();
 const sensitive=[input.code,input.verifier,secret];
 const form=new URLSearchParams({
  client_id:input.clientId,grant_type:"authorization_code",
  code:input.code,redirect_uri:input.redirectUri,code_verifier:input.verifier
 });
 if(secret)form.set("client_secret",secret);
 const exchanged=await doFetch("https://discord.com/api/oauth2/token",{
  method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
  body:form.toString()
 });
 if(!exchanged.ok){
  const error=await logDiscordFailure("token exchange",exchanged,[...sensitive]);
  if(error==="invalid_grant")throw new DiscordExchangeError(400,"PUP_DISCORD_CODE_EXPIRED");
  if(error==="invalid_client")throw new DiscordExchangeError(502,"PUP_DISCORD_EXCHANGE_FAILED");
  throw new DiscordExchangeError(401,"PUP_DISCORD_EXCHANGE_FAILED");
 }
 const token:any=await exchanged.json();
 if(typeof token?.access_token!=="string")
  throw new DiscordExchangeError(401,"PUP_DISCORD_EXCHANGE_FAILED");
 const response=await doFetch("https://discord.com/api/v10/users/@me",{
  headers:{Authorization:"Bearer "+token.access_token}
 });
 if(!response.ok){
  await logDiscordFailure("profile (/users/@me)",response,[...sensitive,token.access_token]);
  throw new DiscordExchangeError(401,"PUP_DISCORD_PROFILE_FAILED");
 }
 return await response.json();
}
