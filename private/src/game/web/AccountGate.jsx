import React,{createContext,useContext,useEffect,useRef,useState} from "react";
import {View,Text} from "react-native";
import WebLoading from "../../components/WebLoading.jsx";
import PupAccountBanned from "../../account/PupAccountBanned.jsx";
import PupAccountReview from "../../account/PupAccountReview.jsx";
import {client} from "../../lib/supabase.js";
import WebRegister from "../../account/WebRegister.jsx";
import PasswordField from "../../account/PasswordField.jsx";
import GameIcon from "../src/components/GameIcon.jsx";
import {beginPuppyDiscord,completePuppyDiscordCallback,hasPuppyDiscordCallback,
 clearPendingDiscord,clearPuppySessionVerification,getPendingDiscord,verifyPuppySession,signInPupUsername,puppyAuthMessage,puppyAuthHelp,requestPuppyAuth,applySessionChoice} from "./puppyOAuth.js";
import {AuthStepBar,VerifyStep,StaySignedInScreen,SignedInDone,AuthErrorPopup,MissingUsernameModal,DiscordButton,PasskeyButton,AuthOrDivider,PawIdLogoLockup} from "../../account/AuthFlow.jsx";
import {USERNAME_EXISTS_DEBOUNCE_MS,normalizeUsernameForCheck,usernameCheckKey,
 isCheckableUsername,fetchUsernameExists,createMissingUsernameGate} from "../../lib/usernameExists.js";
import DiscordDmVerify from "../../account/DiscordDmVerify.jsx";
import RequiredEmailGate from "../../account/RequiredEmailGate.jsx";
import {needsVerifiedEmail,verifiedRecoveryEmail} from "../../lib/emailGate.js";
import {currentPasskeySupport,passkeySupportMessage,passkeyErrorMessage,signInWithPupPasskey} from "../../lib/passkeys.js";
import {startSignupEmailVerification,emailVerificationCanResend} from "../../lib/emailVerification.js";
import {getActivitySessionId} from "../../lib/webActivity.js";
import {rememberedSessionChoice,isPublicSessionMode,setPublicSessionMode,pendingSessionChoice,clearPendingSessionChoice} from "../../lib/sessionDuration.js";
import {GUEST_SAVE_KEY,parseGuestSave,parseGuestSaveValue} from "../src/state/guestSave.js";
import {getPlayerCacheSync,initPlayerCache} from "../../storage/playerCacheWeb.js";
import {syncPlayerPreferences} from "../../storage/preferenceSync.js";
import {loadWebPreferences,saveWebPreferences} from "./preferences.js";
// Demo/guest progress preview for the sign-in page: shows what is saved
// on this device so creating an account never feels like losing it.
// Demo progress stays separate from the Paw ID (it is not merged,
// which would let demo Treats inflate a real account).
function guestPreview(){
 try{
  const raw=globalThis.localStorage?.getItem(GUEST_SAVE_KEY);
  if(!raw)return null;
  const game=parseGuestSave(raw);
  if(!game||(game.treats<=0&&game.totalTaps<=0))return null;
  return {treats:game.treats,puppies:game.unlockedPuppies?.length||0,taps:game.totalTaps};
 }catch{return null;}
}

const C=createContext(null);
export const useWebAccount=()=>useContext(C);
const text={color:"#f5fcff",fontSize:14};

const GUEST_PAGES={
 "/play":{label:"PLAY",title:"Play Puppy Clicker",why:"The full game saves to your Paw ID, so sign in to keep your puppies, Treats and progress. Just looking? The demo needs no account.",links:[["/demo","Try the free demo"],["/pupdex","Meet the puppies"]]},
 "/leaderboard":{label:"LEADERBOARD",title:"Leaderboard",why:"Rankings are opt-in: only players who chose to appear are listed, with just their public name and game stats. Sign in to choose whether you appear on the board.",links:[["/pupdex","Meet the puppies"],["/help?topic=parental","How ranking privacy works"]]},
 "/chat":{label:"COMMUNITY CHAT",title:"Community Chat",why:"Chat is for signed-in players. Messages are screened by PupEye before they publish, staff can review and remove messages, and chat is not end-to-end encrypted — never share personal information.",links:[["/pupeye","How PupEye keeps chat safer"],["/legal/terms","Community terms"]]},
 "/account/inventory":{label:"INVENTORY",title:"Your Inventory",why:"Your puppies and items belong to your Paw ID, so sign in to see them.",links:[["/pupdex","Browse the PupDex"]]},
 "/pupeye/status":{label:"PUPEYE STATUS",title:"Your PupEye Status",why:"PupEye status is private to your account, so sign in to check your own standing. There is no public player lookup.",links:[["/pupeye","About PupEye"]]},
 "/account":{label:"PAW ID",title:"Paw ID",why:"One Paw ID for your puppies, rewards and linked progress across the website and Android.",links:[["/recovery","Forgot your login?"]]},
 "/register":{label:"PAW ID",title:"Create your Paw ID",why:"One Paw ID for your puppies, rewards and linked progress across the website and Android.",links:[["/demo","Try the demo first"]]},
};
export default function WebAccountGate({children,guestFallback=null,compact=false,guestTitle=null,guestWhy=null,guestLinks=null,loadingStage=null}){
 const recovery=globalThis.location?.pathname==="/recovery";
 const guestBase=GUEST_PAGES[globalThis.location?.pathname]||{label:"PAW ID",title:"Paw ID",why:"This page belongs to your Paw ID, so sign in to continue.",links:[["/help","Help & Support"]]};
 const guestPage={...guestBase,title:guestTitle||guestBase.title,why:guestWhy||guestBase.why,links:guestLinks||guestBase.links};
 const [user,setUser]=useState(null),[pupAccount,setPupAccount]=useState(null);
 // Player Cache v2: account-synced preferences reconcile once per
 // verified sign-in (public mode / consent-off skip inside the sync).
 const syncedAccountRef=useRef(null);
 useEffect(()=>{
  const id=pupAccount?.id;
  if(!id||syncedAccountRef.current===id)return;
  syncedAccountRef.current=id;
  void initPlayerCache().then(cache=>syncPlayerPreferences(
   {client,cache,loadWebPreferences,saveWebPreferences})).catch(()=>{});
 },[pupAccount?.id]);
 const panelRef=useRef(null);
 const [loading,setLoading]=useState(true),[login,setLogin]=useState(""),[password,setPassword]=useState("");
 const [loadStep,setLoadStep]=useState(0);
 const [dmVerify,setDmVerify]=useState({phase:"idle",message:""});
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[errorCode,setErrorCode]=useState("");
 const [sessionEnded,setSessionEnded]=useState(false);
 const [sessionChoice,setSessionChoice]=useState(()=>rememberedSessionChoice());
 // Dedicated post-auth "Stay signed in for" screen: armed by the
 // provisional-public marker set at fresh auth initiation (password,
 // Discord, register, recovery), never for restored sessions.
 const [pendingChoice,setPendingChoice]=useState(()=>pendingSessionChoice());
 const [doneInfo,setDoneInfo]=useState(null);
 // Step 2 · Verify sits between credentials and 3 · Session for
 // every fresh-auth context except recovery. A verified email is
 // REQUIRED for every Paw ID (Mark, option C): while unverified,
 // Verify shows the required-email card above the optional
 // Discord DM card and Continue/Skip cannot reach Session — even
 // on the recovery context, so Stay-signed-in/SignedInDone stay
 // unreachable until verified (/recovery itself is never gated).
 // Keyed by the pending marker's context+timestamp so the
 // standing re-verify (which re-reads the marker) never bounces
 // the user back to Verify after they pass it; a fresh sign-in
 // re-marks the marker and shows Verify again.
 const [verifyPassedKey,setVerifyPassedKey]=useState(null);
 const pendingKey=pendingChoice?pendingChoice.context+":"+(pendingChoice.at||""):"";
 const showVerifyStep=!!pendingChoice&&!doneInfo&&!recovery
  &&pendingChoice.context!=="recovery"&&verifyPassedKey!==pendingKey;
 // Post-sign-up email verification notice (register only). While
 // the required-email gate is up the card itself carries the
 // sent-link state, so the notice only shows once verified.
 // Kept in gate state because confirmSessionChoice refreshes
 // pupAccount.
 const [emailNotice,setEmailNotice]=useState(null);
 // Set when sign-up created the Paw ID but could not link the
 // Discord account verified by DM (register returned discordLinked:false).
 const [discordLinkFailed,setDiscordLinkFailed]=useState(false);
 const [loginFieldErrors,setLoginFieldErrors]=useState({});
 const [emailResendBusy,setEmailResendBusy]=useState(false);
 const resendEmailVerification=async()=>{
  if(emailResendBusy||!emailNotice?.email)return;
  setEmailResendBusy(true);
  try{setEmailNotice(await startSignupEmailVerification(client,emailNotice.email));}
  finally{setEmailResendBusy(false);}
 };
 const [stayBusy,setStayBusy]=useState(false),[stayError,setStayError]=useState("");
 const [errorPopup,setErrorPopup]=useState(null);
 const [sessionExpiresAt,setSessionExpiresAt]=useState(0);
 const [expiryDismissed,setExpiryDismissed]=useState(0);
 const [expiryRefreshFailed,setExpiryRefreshFailed]=useState(0);
 const expiryRefreshRef=useRef({expiry:0,tries:0,nextAt:0,busy:false});
 const [nowTick,setNowTick]=useState(Date.now());
 useEffect(()=>{const timer=setInterval(()=>setNowTick(Date.now()),30000);return ()=>clearInterval(timer);},[]);
 const [mode,setMode]=useState(()=>(
  globalThis.location?.pathname==="/register"||
  new URLSearchParams(globalThis.location?.search||"").get("mode")==="register"
 )?"register":"signin");
 const chooseMode=next=>{
  if(busy||recovery)return;
  setError("");setPassword("");setDmVerify({phase:"idle",message:""});
  if(panelRef.current)panelRef.current.scrollTop=0;
  setMode(next);
 };
 // Username-exists pop-up (Mark, 2027-01-01): typing a Paw ID username
 // on the sign-in tab checks paw-id-auth (debounced, and on blur);
 // a missing username pops up "No Paw ID account with that username"
 // with Create account (switches tab, username prefilled) and Keep
 // typing. Once per distinct username; dismissal remembered until
 // the username changes. Any check failure is silent and sign-in is
 // never blocked. See lib/usernameExists.js.
 const [missingUsername,setMissingUsername]=useState(null);
 const [registerPrefill,setRegisterPrefill]=useState("");
 const missingGateRef=useRef(null);
 if(!missingGateRef.current)missingGateRef.current=createMissingUsernameGate();
 const usernameCheckRef=useRef({seq:0,cachedKey:"",cachedExists:null});
 const loginRef=useRef(login);
 loginRef.current=login;
 // show=false while typing: the debounced check only caches the
 // answer. The pop-up itself waits for blur, so pausing mid-username
 // (e.g. typing a longer Puppy Clicker Paw ID on Kitty Tap) never
 // pops "No Paw ID account" for the partial text.
 const checkUsernameExists=async (value,show=false)=>{
  const username=normalizeUsernameForCheck(value);
  if(recovery||mode!=="signin"||busy||user||pupAccount||missingUsername||errorPopup)return;
  if(!isCheckableUsername(username))return;
  const key=usernameCheckKey(username);
  const guard=usernameCheckRef.current;
  if(guard.cachedKey===key&&guard.cachedExists!==null){
   if(show&&missingGateRef.current.consider(username,guard.cachedExists))
    setMissingUsername(username);
   return;
  }
  const seq=++guard.seq;
  const exists=await fetchUsernameExists(username,requestPuppyAuth);
  // Stale reply: the username changed (or a newer check started)
  // while this one was in flight — never pop up for old text.
  if(seq!==guard.seq||usernameCheckKey(loginRef.current)!==key)return;
  if(exists!==null){guard.cachedKey=key;guard.cachedExists=exists;}
  if(show&&missingGateRef.current.consider(username,exists))
   setMissingUsername(username);
 };
 useEffect(()=>{
  missingGateRef.current.noteUsername(login);
  usernameCheckRef.current.seq++;
  if(recovery||mode!=="signin"||busy||user||pupAccount||missingUsername||errorPopup)return;
  if(!isCheckableUsername(login))return;
  const timer=setTimeout(()=>{void checkUsernameExists(login);},
   USERNAME_EXISTS_DEBOUNCE_MS);
  return ()=>clearTimeout(timer);
  // checkUsernameExists reads current state through refs/closure at
  // fire time; re-arming on every keystroke is the debounce.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[login,mode,recovery,busy,user,pupAccount,missingUsername,errorPopup]);
 const dismissMissingUsername=()=>{
  if(missingUsername)missingGateRef.current.dismiss(missingUsername);
  setMissingUsername(null);
  setTimeout(()=>globalThis.document?.getElementById?.("pup-login-username")?.focus?.(),0);
 };
 const createAccountForUsername=value=>{
  const username=normalizeUsernameForCheck(value);
  setMissingUsername(null);
  setRegisterPrefill(username);
  chooseMode("register");
  setTimeout(()=>globalThis.document?.getElementById?.("reg-name")?.focus?.(),0);
 };
 const [callbackFailed,setCallbackFailed]=useState(false);
 const [callbackLinkFailed,setCallbackLinkFailed]=useState(false);
 const [standingRefresh,setStandingRefresh]=useState(0);
 // Refresh account standing without destroying the signed-in Supabase session.
 // Server-side checks apply immediately even between these UI refreshes.
 useEffect(()=>{
  const recheck=()=>setStandingRefresh(n=>n+1);
  const interval=globalThis.setInterval?.(recheck,60000);
  globalThis.addEventListener?.("focus",recheck);
  return()=>{
   globalThis.clearInterval?.(interval);
   globalThis.removeEventListener?.("focus",recheck);
  };
 },[]);
 useEffect(()=>{
  let alive=true,starting=true,verification=0;
  const verify=async()=>{
   const request=++verification;
   if(!client){if(alive){setLoading(false);setError("Puppy account service is unavailable.");}return;}
   try{
    // Read the stored session locally instead of a network getUser():
    // verifyPuppySession revalidates the token with the server anyway, so
    // the extra round trip only added seconds to every signed-in page.
    const {data:sessionData}=await client.auth.getSession();
    if(alive&&sessionData?.session?.expires_at)setSessionExpiresAt(sessionData.session.expires_at*1000);
    const sessionUser=sessionData?.session?.user||null;
    if(sessionUser&&alive&&request===verification)setLoadStep(1);
    if(!sessionUser){
     if(alive&&request===verification){setUser(null);setPupAccount(null);setLoading(false);}return;
    }
    // Supabase Auth also hosts users of other services. Only the verified Pup
    // Account server link can grant access to this game's website.
    const account=await verifyPuppySession(client);
    if(alive&&request===verification){setUser(sessionUser);setPupAccount(account);setLoading(false);setError("");setSessionEnded(false);setPendingChoice(pendingSessionChoice());}
   }catch(e){
    if(alive&&request===verification){setUser(null);setPupAccount(null);setLoading(false);
     // A stale or revoked session is a signed-out state, not a failure to
     // report. Since one-session-per-account shipped, the usual reason is
     // that this session was ended on purpose — a sign-in on another device
     // or browser, a removal from the account page's Sessions card, or an
     // account change — so say that instead of leaving a bare sign-in form.
     const code=typeof e?.message==="string"?e.message:"";
     if(code==="PUP_AUTH_REQUIRED"||code==="PUP_ACCOUNT_SESSION_REQUIRED")
      setSessionEnded(true);
     else setError(puppyAuthMessage(e));}
   }
  };
  const {data}=client?.auth.onAuthStateChange((event,session)=>{
   if(event==="SIGNED_OUT")clearPuppySessionVerification();
   // TOKEN_REFRESHED (and sign-in) carries the new token expiry; keep the
   // countdown in step so a refreshed session never warns on the old one.
   if(session?.expires_at)setSessionExpiresAt(session.expires_at*1000);
   setTimeout(()=>{if(alive&&!starting)void verify();},0);
  })||{};
  const start=async()=>{
   if(client&&hasPuppyDiscordCallback()){
    const wasLinking=getPendingDiscord()?.mode==="link";
    try{await completePuppyDiscordCallback(client);if(alive)setLoadStep(1);}
    catch(e){
     if(alive){const code=typeof e?.message==="string"?e.message:"";
      clearPendingSessionChoice();setPendingChoice(null);
      setError(puppyAuthMessage(e));setErrorCode(code);setCallbackFailed(true);
      setCallbackLinkFailed(wasLinking);setLoading(false);
      setErrorPopup({title:wasLinking?"Discord linking could not complete":/_UNAVAILABLE$|_FAILED$/.test(code)?"Server error — please try again shortly":"Sign-in could not complete",
       message:puppyAuthMessage(e),code});}
     return;
    }
   }
   if(alive){starting=false;await verify();}
  };
  void start();
  return()=>{alive=false;data?.subscription?.unsubscribe();};
 },[standingRefresh]);

 // Access tokens live ~1h and auto-refresh silently; the session itself
 // does not time-box. So at the 10-minute mark refresh silently instead
 // of nagging hourly — the Stay Signed In warning only appears if that
 // silent refresh actually fails. One attempt per token expiry, then
 // backed-off retries (60s, 120s, 240s) while the warning is up.
 const refreshSessionNow=async()=>{
  const guard=expiryRefreshRef.current;
  if(!client||guard.busy)return false;
  guard.busy=true;
  try{
   const {data,error}=await client.auth.refreshSession();
   if(error||!data?.session?.expires_at)throw error||new Error("refresh failed");
   setSessionExpiresAt(data.session.expires_at*1000);
   setExpiryRefreshFailed(0);
   return true;
  }catch{
   setExpiryRefreshFailed(sessionExpiresAt);
   return false;
  }finally{guard.busy=false;}
 };
 useEffect(()=>{
  if(!user||!client||!sessionExpiresAt)return;
  const remaining=sessionExpiresAt-nowTick;
  if(remaining>=10*60*1000||remaining<-5*60*1000)return;
  const guard=expiryRefreshRef.current;
  if(guard.expiry!==sessionExpiresAt)expiryRefreshRef.current={expiry:sessionExpiresAt,tries:0,nextAt:0,busy:false};
  const attempt=expiryRefreshRef.current;
  if(attempt.busy||attempt.tries>=4||nowTick<attempt.nextAt)return;
  attempt.tries+=1;
  attempt.nextAt=nowTick+Math.min(240000,60000*2**(attempt.tries-1));
  void refreshSessionNow();
 },[user,sessionExpiresAt,nowTick]);

 // Public-computer mode: when the tab closes, beacon the server to
 // revoke this session (60s reload grace server-side). The token itself
 // is only in sessionStorage, so closing the tab removes it instantly.
 useEffect(()=>{
  if(!user||!isPublicSessionMode())return;
  const onPageHide=()=>{
   try{
    void client.auth.getSession().then(({data})=>{
     const token=data?.session?.access_token;
     if(token)void requestPuppyAuth("session-close-beacon",{},token).catch(()=>{});
    });
   }catch{}
  };
  globalThis.addEventListener?.("pagehide",onPageHide);
  return()=>globalThis.removeEventListener?.("pagehide",onPageHide);
 },[user]);
 const loginDiscord=async()=>{
  if(!client||busy)return;
  setBusy(true);setError("");setErrorCode("");setSessionEnded(false);
  try{
   try{globalThis.sessionStorage?.setItem("puppy-web-discord-return-v1",
    recovery?"/recovery":/^\/pupeye\/status\/?$/.test(globalThis.location?.pathname||"")?"/pupeye/status":globalThis.location?.pathname?.startsWith("/account/admin")?"/account/admin":
    /^\/26xmas\/?$/.test(globalThis.location?.pathname||"")?"/26xmas":
    ["/account","/register"].includes(globalThis.location?.pathname)?"/account":"/play");}catch{}
   const url=await beginPuppyDiscord();
   // Discord returns to /auth/discord/callback in this same browser on
   // Android, iOS, and desktop, never to the Android app's custom URI.
   window.location.assign(url);
  }catch(e){
   const code=typeof e?.message==="string"?e.message:"";
   setError(puppyAuthMessage(e));setErrorCode(code);
   setErrorPopup({title:/_UNAVAILABLE$|_FAILED$/.test(code)?"Server error — please try again shortly":"Sign-in could not complete",
    message:puppyAuthMessage(e),code});
   setBusy(false);
  }
 };
 const loginPup=async(fields=null)=>{
  // Password managers sometimes fill native inputs before React updates its state.
  const enteredLogin=String(fields?.get('username')??login).trim();
  const enteredPassword=String(fields?.get('password')??password);
  if(!enteredLogin||!enteredPassword){
   const missing={};
   if(!enteredLogin)missing.username="Enter your Paw ID username.";
   if(!enteredPassword)missing.password="Enter your password.";
   setLoginFieldErrors(missing);
   setError(!enteredLogin&&!enteredPassword?"Enter your Paw ID username and password to sign in."
    :!enteredLogin?"Enter your Paw ID username to sign in.":"Enter your password to sign in.");
   setErrorCode("");
   globalThis.document?.getElementById?.(!enteredLogin?"pup-login-username":"pup-login-password")?.focus?.();
   return;
  }
  setLoginFieldErrors({});
  setBusy(true);setError("");setErrorCode("");setSessionEnded(false);
  try{
   clearPendingDiscord();
   const account=await signInPupUsername(client,enteredLogin,enteredPassword);
   const {data}=await client.auth.getUser();
   if(data?.user){setUser(data.user);setPupAccount(account);setPendingChoice(pendingSessionChoice());}
  }catch(e){
   const code=typeof e?.message==="string"?e.message:"";
   setError(puppyAuthMessage(e));setErrorCode(code);
   setErrorPopup({title:/_UNAVAILABLE$|_FAILED$/.test(code)?"Server error — please try again shortly":"Sign-in could not complete",
    message:puppyAuthMessage(e),code});
   if(!/_UNAVAILABLE$|_FAILED$/.test(code))setTimeout(()=>globalThis.document?.getElementById?.("pup-login-password")?.focus?.(),0);
  }
  finally{
   setBusy(false);setPassword("");
  }
 };
 const passkeySupport=currentPasskeySupport();
 const loginPasskey=async()=>{
  if(!client||busy)return;
  setBusy(true);setError("");setErrorCode("");setSessionEnded(false);
  try{
   clearPendingDiscord();
   // Same gates as password sign-in: provisional-public token, the
   // Stay-signed-in choice screen, and server Paw ID verification.
   const account=await signInWithPupPasskey(client,verifyPuppySession);
   const {data}=await client.auth.getUser();
   if(data?.user){setUser(data.user);setPupAccount(account);setPendingChoice(pendingSessionChoice());}
  }catch(e){
   const code=typeof e?.message==="string"?e.message:"";
   // Passkey ceremony errors get passkey wording; Paw ID
   // verification failures keep the shared auth catalog wording.
   const message=e?.passkeyCode?passkeyErrorMessage(e):puppyAuthMessage(e);
   setError(message);setErrorCode(code);
   setErrorPopup({title:"Sign-in could not complete",message,code});
  }
  finally{setBusy(false);}
 };
 if(loading){const screen=hasPuppyDiscordCallback()?"callback":loadingStage||"account";
  return <WebLoading key={screen} compact={compact} screen={screen} completed={screen==="admin"?undefined:loadStep}/>;}
 // Banned and under-review users may inspect their own standing at
 // /pupeye/status. Other protected routes and all gameplay mutations
 // remain server-denied.
 if(user&&pupAccount?.status==="BANNED"&&!/^\/pupeye\/status\/?$/.test(globalThis.location?.pathname||""))
  return <PupAccountBanned account={pupAccount} onRefresh={()=>setStandingRefresh(n=>n+1)}
   onSignOut={()=>client.auth.signOut({scope:"local"})}/>;
 if(user&&pupAccount?.status==="REVIEW"&&!/^\/pupeye\/status\/?$/.test(globalThis.location?.pathname||""))
  return <PupAccountReview account={pupAccount} onRefresh={()=>setStandingRefresh(n=>n+1)}
   onSignOut={()=>client.auth.signOut({scope:"local"})}/>;
 // Public seasonal pages may show a read-only guest preview after verification.
 if((!user||!pupAccount)&&guestFallback!==null)return guestFallback;
 // Required verified email (option C): a signed-in account in good
 // standing without a verified recovery email is held at the
 // email gate — fresh flow inside 2 · Verify, restored sessions
 // instead of children. Banned/review screens above keep
 // precedence; guests/demo never reach here; /recovery is not
 // wrapped by this gate and stays the escape hatch.
 const emailGateRequired=!!user&&!!pupAccount&&!recovery
  &&needsVerifiedEmail(pupAccount);
 const recheckEmailGate=async()=>{
  const account=await verifyPuppySession(client,{force:true});
  setPupAccount(account);
  return account;
 };
 const gateSignOut=()=>{
  clearPendingSessionChoice();setPendingChoice(null);setDoneInfo(null);
  setPublicSessionMode(false);void client.auth.signOut({scope:"local"});
 };
 const requiredEmailCard=<RequiredEmailGate account={pupAccount}
  client={client} onRecheck={recheckEmailGate} onSignOut={gateSignOut}
  initialSentEmail={emailNotice?.status==="sent"?emailNotice.email:null}/>;
 const confirmSessionChoice=async()=>{
  if(stayBusy||emailGateRequired)return;
  setStayBusy(true);setStayError("");
  try{
   const session=await applySessionChoice(client,sessionChoice);
   try{setPupAccount(await verifyPuppySession(client,{force:true}));}catch{}
   setPendingChoice(null);
   setDoneInfo({choice:sessionChoice,expiresAt:session?.expiresAt||null,
    context:pendingChoice?.context||"signin"});
  }catch(e){
   setStayError(puppyAuthMessage(e)+" Your session is still signed in on this tab only — try again, continue for now, or sign out.");
  }finally{setStayBusy(false);}
 };
 const authPopup=errorPopup?<AuthErrorPopup title={errorPopup.title} message={errorPopup.message}
  help={errorPopup.code?puppyAuthHelp(errorPopup.code):null}
  supportRef={errorPopup.code?(getActivitySessionId()||"").slice(0,8):""}
  primaryLabel="Try again" secondaryLabel="Recover account" secondaryHref="/recovery"
  onClose={()=>{setErrorPopup(null);setCallbackFailed(false);}}/>:null;
 // Dedicated post-auth screens block the app until the choice is made:
 // the token is provisional tab-only until confirm applies it.
 if(user&&pupAccount&&(pendingChoice||doneInfo||emailGateRequired)&&pupAccount.status!=="BANNED"&&pupAccount.status!=="REVIEW")
  return <div className="pup-auth-page" data-testid="pup-auth-page">
  <aside className="pup-auth-intro" aria-label="Welcome to Paw ID">
   <a className="pup-auth-home pup-link-button" href="/"><i className="fas fa-arrow-left" aria-hidden="true"/> Back to Puppy Clicker Home</a>
   <div className="pup-auth-intro-body">
    <PawIdLogoLockup className="pawid-lockup--intro"/>
    <h1>{recovery?"Recover your Paw ID":mode==="register"?"Your puppy journey starts here.":"Sign in to your puppy world."}</h1>
    <p>Paw ID (formerly Pup Account) is your one account for Pup Clinker, Puppy Clicker and Kitty Tap. One Paw ID works across Pup Clinker, Puppy Clicker and Kitty Tap — each game keeps its own progress.</p>
    <div className="pup-auth-benefits"><span><i className="fas fa-paw" aria-hidden="true"/> Your puppy collection</span><span><i className="fas fa-lock" aria-hidden="true"/> Verified account protection</span><span><i className="fas fa-cloud" aria-hidden="true"/> Linked cloud progress</span></div>
    {(()=>{const preview=guestPreview();return preview?<p className="pup-auth-intro-foot"><i className="fas fa-gamepad" aria-hidden="true"/> Demo progress on this device: {preview.treats.toLocaleString("en-US")} Treats · {preview.puppies} puppies · {preview.taps.toLocaleString("en-US")} taps. It stays saved here in the demo; your Paw ID keeps its own progress.</p>:null;})()}
   </div>
   <p className="pup-auth-intro-foot">Harley's Studios · Puppy Clicker</p>
  </aside>
  <section ref={panelRef} className="pup-auth-form" aria-label="Paw ID authentication" data-testid="pup-auth-form">
   <PawIdLogoLockup/>
   {emailGateRequired&&!pendingChoice&&!doneInfo
    ?<><AuthStepBar step={2}/>{requiredEmailCard}</>
    :doneInfo&&!emailGateRequired
    ?<SignedInDone username={pupAccount.username} choice={doneInfo.choice} expiresAt={doneInfo.expiresAt}
      startLabel={doneInfo.context==="recovery"?"Continue":"Start playing"}
      onStart={()=>setDoneInfo(null)}/>
    :(showVerifyStep||emailGateRequired)
    ?<VerifyStep discordLinked={!!pupAccount.discordUserId}
      verifiedAt={pupAccount.discordDmVerifiedAt||null}
      emailRequired={emailGateRequired}
      verifiedEmail={verifiedRecoveryEmail(pupAccount)}
      emailGate={requiredEmailCard}
      onContinue={()=>{if(!emailGateRequired)setVerifyPassedKey(pendingKey);}}>
      <DiscordDmVerify client={client} requestAuth={requestPuppyAuth}
       linked={!!pupAccount.discordUserId}
       verifiedAt={pupAccount.discordDmVerifiedAt||null} siteName="Puppy Clicker"/>
     </VerifyStep>
    :<>
     <StaySignedInScreen choice={sessionChoice} onChoice={setSessionChoice}
      onContinue={()=>void confirmSessionChoice()} busy={stayBusy} error={stayError}/>
     {stayError?<div style={{display:"flex",gap:10,flexWrap:"wrap",justifyContent:"center"}}>
      <button type="button" className="pup-link-button" disabled={stayBusy}
       onClick={()=>{clearPendingSessionChoice();setPendingChoice(null);setStayError("");}}>Continue for now</button>
      <button type="button" className="pup-link-button" disabled={stayBusy}
       onClick={()=>{clearPendingSessionChoice();setPendingChoice(null);setPublicSessionMode(false);void client.auth.signOut({scope:"local"});}}>Sign out</button>
     </div>:null}
    </>}
   {discordLinkFailed?<div className="pup-auth-email-notice pawid-discord-link-failed" role="alert">
    <p className="pup-auth-small"><i className="fas fa-triangle-exclamation" aria-hidden="true"/> Your Paw ID was created, but the Discord account you verified by DM could not be linked.</p>
    <a className="pup-link-button" href="/account#discord-account">Link Discord from your account</a>
   </div>:null}
   {emailNotice?.message&&!emailGateRequired?<div className="pup-auth-email-notice" role="status">
    <p className="pup-auth-small"><i className="fas fa-envelope-open-text" aria-hidden="true"/> {emailNotice.message}</p>
    {emailVerificationCanResend(emailNotice)?<button type="button" className="pup-link-button"
     disabled={emailResendBusy} onClick={()=>void resendEmailVerification()}>
     {emailResendBusy?"Resending…":"Resend verification email"}</button>:null}
   </div>:null}
  </section>
  {authPopup}
 </div>;
 if(!user||!pupAccount)return <div className="pup-auth-page" data-testid="pup-auth-page">
  <aside className="pup-auth-intro" aria-label="Welcome to Paw ID">
   <a className="pup-auth-home pup-link-button" href="/"><i className="fas fa-arrow-left" aria-hidden="true"/> Back to Puppy Clicker Home</a>
   <div className="pup-auth-intro-body">
    <PawIdLogoLockup className="pawid-lockup--intro"/>
    <h1>{recovery?"Recover your Paw ID":mode==="register"?"Your puppy journey starts here.":"Sign in to your puppy world."}</h1>
    <p>One Paw ID for your puppies, rewards and linked progress across the website and Android.</p>
    <div className="pup-auth-benefits"><span><i className="fas fa-paw" aria-hidden="true"/> Your puppy collection</span><span><i className="fas fa-lock" aria-hidden="true"/> Verified account protection</span><span><i className="fas fa-cloud" aria-hidden="true"/> Linked cloud progress</span></div>
    {(()=>{const preview=guestPreview();return preview?<p className="pup-auth-intro-foot"><i className="fas fa-gamepad" aria-hidden="true"/> Demo progress on this device: {preview.treats.toLocaleString("en-US")} Treats · {preview.puppies} puppies · {preview.taps.toLocaleString("en-US")} taps. It stays saved here in the demo; your Paw ID keeps its own progress.</p>:null;})()}
   </div>
   <p className="pup-auth-intro-foot">Harley's Studios · Puppy Clicker</p>
  </aside>
  <section ref={panelRef} className="pup-auth-form" aria-label="Paw ID authentication" data-testid="pup-auth-form">
   <PawIdLogoLockup/>
   <Text accessibilityRole="header" style={{fontSize:27,fontWeight:"900",color:"#fff",textAlign:"center"}}>{recovery?<><GameIcon name="fa-lock" size={24}/> Recover your account</>:mode==="register"?"Create your Paw ID":guestPage.title==="Paw ID"?"Sign in with Paw ID":<><GameIcon name="fa-dog" size={24}/> {guestPage.title}</>}</Text>
   {!recovery?(guestPage.title==="Paw ID"||mode==="register"
    ?<p className="pup-auth-subtext">One account across Pup Clinker, Puppy Clicker &amp; Kitty Tap</p>
    :<div className="pup-auth-guest-why"><p>{guestPage.why}</p><p>After signing in you will stay on this page.</p>{guestPage.links?.length?<p>{guestPage.links.map(([href,label])=><a key={href} className="pup-link-button" href={href}>{label} <i className="fas fa-arrow-right" aria-hidden="true"/></a>)}</p>:null}</div>):null}
   {!recovery?<View style={{flexDirection:"row",backgroundColor:"#0d1e29",borderRadius:14,padding:4,gap:5}} accessibilityRole="tablist">
    <button type="button" role="tab" aria-selected={mode==="signin"}
     disabled={busy} onClick={()=>chooseMode("signin")}
     style={{flex:1,padding:"13px 8px",border:0,borderRadius:11,backgroundColor:mode==="signin"?"#00b8f0":"transparent",color:mode==="signin"?"#001622":"#bcd1df",fontWeight:900,cursor:"pointer"}}>
     Sign In
    </button>
    <button type="button" role="tab" aria-selected={mode==="register"}
     disabled={busy} onClick={()=>chooseMode("register")}
     style={{flex:1,padding:"13px 8px",border:0,borderRadius:11,backgroundColor:mode==="register"?"#00b8f0":"transparent",color:mode==="register"?"#001622":"#bcd1df",fontWeight:900,cursor:"pointer"}}>
     Create Account
    </button>
   </View>:null}
   <AuthStepBar step={!recovery&&(dmVerify.phase==="waiting"||dmVerify.phase==="confirmed"||dmVerify.phase==="sending")?2:1} labels={recovery?["1 · Recover","2 · Verify","3 · Session"]:undefined}/>
   {!recovery&&dmVerify.phase==="confirmed"&&dmVerify.message?<p className="portal-message" role="status"><i className="fas fa-check" aria-hidden="true"/> {dmVerify.message}</p>:null}
   {(mode==="signin"||recovery)?<>
    <Text style={{...text,color:"#bcd1df",textAlign:"center"}}>{recovery
     ?"Use the Discord account already linked to your Paw ID. Ownership is verified before recovery."
     :"Sign in using the same Paw ID (formerly Pup Account) you use on Android. Your linked progress is preserved."}</Text>
    {!recovery?<form className="pup-signin-form" autoComplete="on" noValidate onSubmit={event=>{event.preventDefault();void loginPup(new FormData(event.currentTarget));}}>
     <label htmlFor="pup-login-username">Paw ID Username</label>
     <input id="pup-login-username" type="text" name="username" autoComplete="username"
      autoCapitalize="none" autoCorrect="off" spellCheck="false" required
      placeholder="Paw ID Username" value={login} onChange={event=>{setLogin(event.target.value);if(loginFieldErrors.username)setLoginFieldErrors(old=>({...old,username:""}));}} onInput={event=>setLogin(event.currentTarget.value)}
      onBlur={event=>{void checkUsernameExists(event.currentTarget.value,true);}}
      aria-invalid={loginFieldErrors.username?"true":undefined} aria-describedby={loginFieldErrors.username?"pup-login-username-error":undefined}
      disabled={busy||!client}/>
     {loginFieldErrors.username?<p id="pup-login-username-error" className="pawid-field-error" role="alert"><i className="fas fa-circle-exclamation" aria-hidden="true"/> {loginFieldErrors.username}</p>:null}
     <label htmlFor="pup-login-password">Paw ID Password</label>
     <PasswordField id="pup-login-password" visibilityLabel="Paw ID Password" name="password" autoComplete="current-password"
      required placeholder="Paw ID Password" value={password} onChange={event=>{setPassword(event.target.value);if(loginFieldErrors.password)setLoginFieldErrors(old=>({...old,password:""}));}} onInput={event=>setPassword(event.currentTarget.value)}
      aria-invalid={loginFieldErrors.password?"true":undefined} aria-describedby={loginFieldErrors.password?"pup-login-password-error":undefined}
      disabled={busy||!client}/>
     {loginFieldErrors.password?<p id="pup-login-password-error" className="pawid-field-error" role="alert"><i className="fas fa-circle-exclamation" aria-hidden="true"/> {loginFieldErrors.password}</p>:null}
     <button className="pup-signin-submit" type="submit" disabled={busy||!client} aria-busy={busy?"true":undefined}>
      {busy?<><i className="fas fa-spinner fa-spin" aria-hidden="true"/> Signing in…</>:"Sign In"}
     </button>
     <p className="pup-auth-small">After Sign In: <strong>Verify</strong> (verified email required; Discord DM optional), then <strong>Stay signed in</strong>.</p>
    </form>:null}
    {!recovery?<AuthOrDivider/>:null}
    {!recovery?<>
     <PasskeyButton disabled={busy||!client||!passkeySupport.supported} onClick={()=>void loginPasskey()}>
      {busy?"Waiting for passkey…":"Sign in with a passkey"}
     </PasskeyButton>
     {passkeySupport.supported
      ?<p className="pup-auth-small">Use your Puppy Clicker passkey — fingerprint, face, PIN or security key, no password to type. Added one on Kitty Tap, or here before passkeys moved? Those can't sign in here: sign in with your password or Discord and add a Puppy Clicker passkey in Account → Security.</p>
      :<p className="pup-auth-small">{passkeySupportMessage(passkeySupport)}</p>}
    </>:null}
    <DiscordButton disabled={busy||!client} onClick={()=>void loginDiscord()}>
     {busy?"Opening Discord…":recovery?"Recover with linked Discord":"Sign in with Discord"}
    </DiscordButton>
    {recovery?<p className="pup-auth-small">Works if you created your account with Discord or added Discord auth to your Paw ID. After recovering, a verified email is required for every Paw ID before you continue.</p>:null}
    {sessionEnded&&!error&&<Text accessibilityRole="alert" style={{color:"#ffd9a8",lineHeight:20}}>You were signed out. Paw IDs allow one session per site: signing in on another device or browser on this site, removing this session from your account page, or changing your account details ends this session. Sign in again to continue.</Text>}
    {!!error&&<Text accessibilityRole="alert" style={{color:"#ffb4ad"}}>{error}</Text>}
    {!!error&&!recovery&&<p className="pup-auth-small">No Paw ID account yet? <button type="button" className="pup-link-button" disabled={busy}
      onClick={()=>createAccountForUsername(login)}>Create account</button> — it takes a minute, and the username you typed carries over.</p>}
    {!!error&&!!errorCode&&!!puppyAuthHelp(errorCode)&&<a className="pup-link-button" href={puppyAuthHelp(errorCode).href}>{puppyAuthHelp(errorCode).label} <i className="fas fa-arrow-right" aria-hidden="true"/></a>}
    {!!error&&!!errorCode&&<Text style={{...text,fontSize:12,color:"#8fa3b0"}}>Support ref: {(getActivitySessionId()||"").slice(0,8)} — quote this if you contact support.</Text>}
    {recovery?<Text style={{...text,fontSize:12,color:"#bbccdc",lineHeight:20}}>
     No access to Discord or your password? Use the <a className="pup-link-button" href="/recovery">full recovery page</a> for verified-email reset links and manual staff review, or the Android app's Settings → Support. Support requires independent proof of ownership.
    </Text>:null}
    <div className="pup-auth-footrow">
     <a className="pup-link-button" href={recovery?"/account":"/recovery"}>
      {recovery?<><i className="fas fa-arrow-left" aria-hidden="true"/> Back to Paw ID sign-in</>:"Forgot your login?"}
     </a>
     <span aria-hidden="true">|</span>
     <span>Formerly Pup Account</span>
    </div>
    <Text style={{...text,fontSize:11,color:"#adc1ce"}}>Paw ID verification protects your identity and cloud progress on web and Android.</Text>
   </>:<>
   <WebRegister initialUsername={registerPrefill} onDmPhaseChange={(phase,message)=>setDmVerify({phase,message})} onAuthenticated={(newUser,account)=>{
    setUser(newUser);setPupAccount(account);setError("");setPendingChoice(pendingSessionChoice());
    if(account?.signupEmailVerification?.message)
     setEmailNotice(account.signupEmailVerification);
    if(account?.signupDiscordLinkFailed){
     setDiscordLinkFailed(true);
     try{globalThis.sessionStorage?.setItem("paw-id-discord-link-failed","1");}catch{}
    }
    if(globalThis.location?.pathname==="/register")
     globalThis.history?.replaceState?.(globalThis.history.state,"","/account");
   }} onSignIn={()=>chooseMode("signin")}/></>}
  </section>
  {missingUsername&&mode==="signin"&&!recovery?<MissingUsernameModal username={missingUsername}
   onCreateAccount={()=>createAccountForUsername(missingUsername)}
   onDismiss={dismissMissingUsername}/>:null}
  {authPopup}
 </div>;
 // Warning only after a silent refresh failed for this exact token.
 const expirySoon=sessionExpiresAt>0&&expiryRefreshFailed===sessionExpiresAt&&sessionExpiresAt-nowTick<10*60*1000&&sessionExpiresAt-nowTick>-5*60*1000&&expiryDismissed!==sessionExpiresAt;
 // Warn near the real user-chosen expiry (not the hourly token refresh).
 const chosenExpiryAt=pupAccount?.session?.expiresAt?Date.parse(pupAccount.session.expiresAt):0;
 const chosenExpirySoon=chosenExpiryAt>0&&chosenExpiryAt-nowTick<60*60*1000&&chosenExpiryAt-nowTick>0&&expiryDismissed!==chosenExpiryAt;
 return <C.Provider value={{user,client,pupAccount,signOut:()=>{clearPendingSessionChoice();setPendingChoice(null);setDoneInfo(null);setPublicSessionMode(false);return client.auth.signOut({scope:"local"});}}}>{children}
  {chosenExpirySoon&&!expirySoon?<div role="alert" style={{position:"fixed",left:12,right:12,bottom:(globalThis.location?.pathname==='/play'||globalThis.location?.pathname==='/demo')?'calc(84px + env(safe-area-inset-bottom, 0px))':12,zIndex:99998,maxWidth:520,margin:"0 auto",background:"#111827",border:"1px solid #245568",borderRadius:16,padding:"12px 14px",display:"flex",gap:10,alignItems:"center",color:"#f5fcff",boxShadow:"0 18px 50px rgba(0,0,0,.5)"}}>
   <span style={{flex:1,fontSize:14}}><i className="fas fa-clock" aria-hidden="true"/> {pupAccount.session.public?"Public session":"Your session"} ends {new Date(chosenExpiryAt).toLocaleString()}. Sign in again or change it in Account, Sessions.</span>
   <button type="button" aria-label="Dismiss session expiry warning" style={{padding:"10px 12px",border:"1px solid #426173",borderRadius:10,background:"transparent",color:"#eaf7ff",cursor:"pointer"}}
    onClick={()=>setExpiryDismissed(chosenExpiryAt)}><i className="fas fa-xmark" aria-hidden="true"/></button>
  </div>:null}
  {expirySoon?<div role="alert" style={{position:"fixed",left:12,right:12,bottom:(globalThis.location?.pathname==='/play'||globalThis.location?.pathname==='/demo')?'calc(84px + env(safe-area-inset-bottom, 0px))':12,zIndex:99998,maxWidth:520,margin:"0 auto",background:"#111827",border:"1px solid #245568",borderRadius:16,padding:"12px 14px",display:"flex",gap:10,alignItems:"center",color:"#f5fcff",boxShadow:"0 18px 50px rgba(0,0,0,.5)"}}>
   <span style={{flex:1,fontSize:14}}><i className="fas fa-clock" aria-hidden="true"/> Couldn't refresh your session automatically. It ends in about {Math.max(1,Math.round((sessionExpiresAt-nowTick)/60000))} min — stay signed in?</span>
   <button type="button" style={{padding:"10px 14px",border:0,borderRadius:10,background:"#00b8f0",color:"#001622",fontWeight:900,cursor:"pointer"}}
    onClick={()=>{expiryRefreshRef.current.nextAt=0;void refreshSessionNow();}}>Stay signed in</button>
   <button type="button" aria-label="Dismiss session warning" style={{padding:"10px 12px",border:"1px solid #426173",borderRadius:10,background:"transparent",color:"#eaf7ff",cursor:"pointer"}}
    onClick={()=>setExpiryDismissed(sessionExpiresAt)}><i className="fas fa-xmark" aria-hidden="true"/></button>
  </div>:null}
 </C.Provider>;
}
