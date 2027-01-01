// Discord OAuth2 code exchange + profile fetch, shared by paw-id-auth
// (web.ts) and the legacy pup-web-auth. Pure and dependency-injected so
// Node unit tests can mock Discord; callers pass the optional client
// secret from Deno.env. Never log the code, PKCE verifier, secret or
// tokens: only Discord's HTTP status and its error/error_description.

// Discord only accepts a secretless (public-client) token request when
// the app has "Public Client" enabled in the Developer Portal; otherwise
// it answers 401 invalid_client. When DISCORD_CLIENT_SECRET is set in
// Supabase secrets we send it as well; PKCE is kept either way.
const safeField=(value,sensitive=[])=>{
 if(typeof value!=="string")return null;
 let text=value.slice(0,200);
 for(const secret of sensitive)if(secret)text=text.split(secret).join("[redacted]");
 return text;
};

export async function exchangeDiscordCode({fetchImpl,clientId,code,
 redirectUri,verifier,clientSecret=null,log=console.error}){
 const form=new URLSearchParams({
  client_id:clientId,grant_type:"authorization_code",
  code,redirect_uri:redirectUri,code_verifier:verifier
 });
 const secret=typeof clientSecret==="string"?clientSecret.trim():"";
 if(secret)form.set("client_secret",secret);
 let exchanged;
 try{
  exchanged=await fetchImpl("https://discord.com/api/oauth2/token",{
   method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
   body:form.toString()
  });
 }catch{
  log("discord token exchange failed",{status:null,error:"network_error",
   error_description:null});
  return {ok:false,status:502,errorCode:"PUP_DISCORD_EXCHANGE_FAILED"};
 }
 if(!exchanged.ok){
  let failure={};try{failure=await exchanged.json();}catch{}
  const sensitive=[code,verifier,secret];
  const error=safeField(failure?.error,sensitive);
  log("discord token exchange failed",{status:exchanged.status,error,
   error_description:safeField(failure?.error_description,sensitive)});
  // Expired, reused or redirect-mismatched code: the user can retry.
  if(error==="invalid_grant")
   return {ok:false,status:400,errorCode:"PUP_DISCORD_CODE_EXPIRED"};
  // invalid_client (and anything else) is a server-side credential or
  // Discord outage problem, not the user's fault.
  return {ok:false,status:502,errorCode:"PUP_DISCORD_EXCHANGE_FAILED"};
 }
 let token=null;try{token=await exchanged.json();}catch{}
 if(typeof token?.access_token!=="string"||!token.access_token){
  log("discord token exchange failed",{status:exchanged.status,
   error:"missing_access_token",error_description:null});
  return {ok:false,status:502,errorCode:"PUP_DISCORD_EXCHANGE_FAILED"};
 }
 return {ok:true,token};
}

export async function fetchDiscordProfile({fetchImpl,accessToken,
 log=console.error}){
 let response;
 try{
  response=await fetchImpl("https://discord.com/api/v10/users/@me",{
   headers:{Authorization:"Bearer "+accessToken}
  });
 }catch{
  log("discord profile fetch failed",{status:null,error:"network_error",
   error_description:null});
  return {ok:false,status:401,errorCode:"PUP_DISCORD_PROFILE_FAILED"};
 }
 if(!response.ok){
  let failure={};try{failure=await response.json();}catch{}
  log("discord profile fetch failed",{status:response.status,
   error:safeField(failure?.error,[accessToken]),
   error_description:safeField(failure?.error_description,[accessToken])});
  return {ok:false,status:401,errorCode:"PUP_DISCORD_PROFILE_FAILED"};
 }
 let profile=null;try{profile=await response.json();}catch{}
 if(!profile||typeof profile!=="object")
  return {ok:false,status:401,errorCode:"PUP_DISCORD_PROFILE_FAILED"};
 return {ok:true,profile};
}
