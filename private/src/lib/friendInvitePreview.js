import {friendInviteUrl,readInviteCode} from "./friendInvite.js";
const SITE="https://puppy-clicker.vercel.app";
const usernamePattern=/^[A-Za-z0-9_-]{3,20}$/;
export function invitePreview(search,username){
 const params=new URLSearchParams(search);
 if(params.get("mode")!=="register")return null;
 const code=readInviteCode(search);
 if(!code)return null;
 const name=typeof username==="string"&&usernamePattern.test(username)?username:null;
 return {
  title:name?"🐾 @"+name+"’s Invite to Puppy Clicker":"🐾 You’re invited to Puppy Clicker!",
  description:name?"Join @"+name+" in Puppy Clicker! Collect adorable puppies, earn treats and grow your pack. Create your free Paw ID to get started.":"Collect adorable puppies, earn treats and grow your pack. Create your free Paw ID to get started.",
  url:friendInviteUrl(code),image:SITE+"/assets/logos/puppy_clicker.png",
  imageAlt:"Puppy Clicker game logo",card:"summary",imageWidth:null,imageHeight:null
 };
}
// Inviter identity is looked up by the website API. The browser never
// reads locked account views, and never receives private columns.
export async function lookupInviteUsername(search,{fetcher=fetch,origin}={}){
 const code=readInviteCode(search);
 if(!code||new URLSearchParams(search).get("mode")!=="register")return null;
 try{
  const base=origin||globalThis.location?.origin||SITE;
  const endpoint=new URL("/api/invite-lookup",base);
  endpoint.searchParams.set("invite",code);
  const response=await fetcher(endpoint,{
   cache:"no-store",credentials:"same-origin",signal:AbortSignal.timeout(2500)
  });
  if(!response.ok)return null;
  const body=await response.json();
  const username=typeof body?.username==="string"?body.username:null;
  return body?.exists===true&&username&&usernamePattern.test(username)?username:null;
 }catch{return null;}
}

// /invite/<code> landing previews (PUP-SYSTEM, a friend code, or a public
// username). Same card as the register-form invite link, canonicalized to
// the /invite/ URL that was shared.
export function invitePathPreview(code,username){
 const search="?mode=register&invite="+encodeURIComponent(String(code??""));
 const preview=invitePreview(search,username);
 if(!preview)return null;
 const ref=readInviteCode(search);
 return {...preview,url:SITE+"/invite/"+encodeURIComponent(ref)};
}
export function inviteCodeFromPath(pathname){
 const match=String(pathname??"").match(/^\/invite\/([^/]+)\/?$/);
 if(!match)return null;
 let code;try{code=decodeURIComponent(match[1]);}catch{return null;}
 return readInviteCode("?invite="+encodeURIComponent(code))?code:null;
}
