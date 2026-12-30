import {isPublicSessionMode,setPublicSessionMode,markPendingSessionChoice,clearPendingSessionChoice} from '../../lib/sessionDuration.js';
const attempts=new WeakMap();

// Supabase email links land on /recovery in one of two shapes:
//  - PKCE: ?code=... (the old {{ .ConfirmationURL }} templates). The
//    code can only be exchanged in the browser that requested the
//    email, because that browser holds the PKCE code verifier.
//  - Token hash: ?token_hash=...&type=... (templates built from
//    {{ .TokenHash }}). verifyOtp needs no verifier, so the link
//    works in whichever browser or app opens it.
//
// The type in the link is our label for which template sent it; the
// type passed to verifyOtp is Supabase's. They differ for sign-up
// confirmation and magic links: Supabase's own confirmation URL uses
// type=email for both, and the verifyOtp types 'signup' and
// 'magiclink' are deprecated in favour of 'email'
// (supabase.com/docs/reference/javascript/auth-verifyotp and
// supabase.com/docs/guides/auth/auth-email-templates). Recovery,
// invite and email-change keep their names. 'email' is also accepted
// as a link type, so a template using Supabase's canonical value
// still works.
export const EMAIL_LINK_VERIFY_TYPES={
 recovery:'recovery',
 email_change:'email_change',
 invite:'invite',
 signup:'email',
 magiclink:'email',
 email:'email'
};
export function emailLinkVerifyType(type){
 return Object.prototype.hasOwnProperty.call(EMAIL_LINK_VERIFY_TYPES,type)
  ?EMAIL_LINK_VERIFY_TYPES[type]:null;
}
// Player-facing confirmation per link type, shown on /recovery once
// the Pup Account session has been verified there.
export function emailLinkMessage(type){
 switch(type){
  case 'email_change':
   return 'Email verified. This address can now receive password-reset links for your Pup Account.';
  case 'signup':
   return "Email verified. You're signed in to your Pup Account.";
  case 'invite':
   return "Invite verified. You're signed in — if this email is not linked to a Pup Account yet, create your Pup Account to finish joining.";
  case 'magiclink':
  case 'email':
   return "Email link verified. You're signed in to your Pup Account.";
  default:
   return 'Email link verified. You can change the password for your linked Pup Account below.';
 }
}
const TOKEN_PATTERN=/^[A-Za-z0-9._~-]{8,1024}$/;
async function currentUserId(client){
 try{
  const {data}=await client.auth.getSession();
  return data?.session?.user?.id||null;
 }catch{return null;}
}
export function completeRecoveryCallback(client){
 if(attempts.has(client))return attempts.get(client);
 const location=globalThis.location;
 if(location?.pathname!=='/recovery')return Promise.resolve({status:'none'});
 const params=new URLSearchParams(location.search);
 const fragment=new URLSearchParams((location.hash||'').replace(/^#/,''));
 const code=params.get('code');
 const tokenHash=params.get('token_hash');
 const linkType=params.get('type');
 const hasError=params.has('error')||fragment.has('error');
 if(!code&&!tokenHash&&!linkType&&!hasError)
  return Promise.resolve({status:'none'});
 // Scrub the one-use code/token from the address bar before doing
 // anything else, success or failure.
 globalThis.history.replaceState(globalThis.history.state,'','/recovery');
 const attempt=(async()=>{
  // Strict validation before any session state is touched: an
  // unknown type or malformed token never reaches verifyOtp.
  const verifyType=tokenHash||linkType?emailLinkVerifyType(linkType):null;
  const useTokenHash=Boolean(tokenHash||linkType);
  if(hasError||!client
     ||(useTokenHash&&(!verifyType||!TOKEN_PATTERN.test(tokenHash||'')
        ||typeof client.auth?.verifyOtp!=='function'))
     ||(!useTokenHash&&(!TOKEN_PATTERN.test(code||'')
        ||typeof client.auth?.exchangeCodeForSession!=='function')))
   throw Error('EMAIL_LINK_INVALID');
  // Who is signed in now, read before flipping storage mode: a
  // persistent session is invisible once public (tab-only) mode is
  // on. Used to report an account switch and to clean up a
  // half-installed session after a failure.
  const previousUserId=await currentUserId(client);
  const wasPublic=isPublicSessionMode();
  // Provisional-public: token tab-only until the dedicated
  // "Stay signed in for" screen confirms a choice. This is the same
  // protection every other sign-in path gets; a Supabase session on
  // its own never grants Pup Account access (RecoveryPage still runs
  // verifyPuppySession before showing anything account-bound).
  setPublicSessionMode(true);
  markPendingSessionChoice('recovery');
  const cleanup=async()=>{
   clearPendingSessionChoice();
   // Never leave a half-session behind: if the failed attempt
   // installed a session for a different user than the one already
   // signed in, remove it (tab storage only, so a previous
   // persistent session survives). Then restore the storage mode a
   // failed attempt must not flip.
   const nowUserId=await currentUserId(client);
   if(nowUserId&&nowUserId!==previousUserId){
    try{await client.auth.signOut({scope:'local'});}catch{}
   }
   setPublicSessionMode(wasPublic);
  };
  let data,error;
  try{
   // Token hash wins if a link somehow carries both shapes: it is
   // the one that works cross-browser.
   ({data,error}=useTokenHash
    ?await client.auth.verifyOtp({token_hash:tokenHash,type:verifyType})
    :await client.auth.exchangeCodeForSession(code));
  }catch{error=Error('EMAIL_LINK_INVALID');}
  if(error){await cleanup();throw Error('EMAIL_LINK_INVALID');}
  const newUserId=data?.session?.user?.id||null;
  if(!newUserId){
   // An email-change confirmation can complete without creating a
   // session (first confirmation under Secure email change). The
   // address is verified either way; there is no new session to
   // choose a duration for, so restore the previous state.
   if(useTokenHash&&linkType==='email_change'){
    clearPendingSessionChoice();
    setPublicSessionMode(wasPublic);
    return {status:'complete',type:linkType,verifyType,
     session:false,switchedAccount:false};
   }
   await cleanup();
   throw Error('EMAIL_LINK_INVALID');
  }
  return {status:'complete',type:useTokenHash?linkType:'recovery',
   verifyType:useTokenHash?verifyType:null,session:true,
   switchedAccount:Boolean(previousUserId&&previousUserId!==newUserId)};
 })();
 attempts.set(client,attempt);
 return attempt;
}
