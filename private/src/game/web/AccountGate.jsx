import React,{createContext,useContext,useEffect,useRef,useState} from "react";
import {View,Text,Pressable,Image} from "react-native";
import WebLoading from "../../components/WebLoading.jsx";
import PupAccountBanned from "../../account/PupAccountBanned.jsx";
import PupAccountReview from "../../account/PupAccountReview.jsx";
import {client} from "../../lib/supabase.js";
import WebRegister from "../../account/WebRegister.jsx";
import PasswordField from "../../account/PasswordField.jsx";
import GameIcon from "../src/components/GameIcon.jsx";
import {DISCORD_ICON_URL} from "../../lib/discordIcon.js";
import {beginPuppyDiscord,completePuppyDiscordCallback,hasPuppyDiscordCallback,
 clearPendingDiscord,clearPuppySessionVerification,getPendingDiscord,verifyPuppySession,signInPupUsername,puppyAuthMessage,puppyAuthHelp,requestPuppyAuth} from "./puppyOAuth.js";
import {getActivitySessionId} from "../../lib/webActivity.js";
import {SESSION_CHOICES,normalizeSessionChoice,rememberedSessionChoice,isPublicSessionMode,setPublicSessionMode} from "../../lib/sessionDuration.js";
import {GUEST_SAVE_KEY,parseGuestSave} from "../src/state/guestSave.js";
// Demo/guest progress preview for the sign-in page: shows what is saved
// on this device so creating an account never feels like losing it.
// Demo progress stays separate from the Pup Account (it is not merged,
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
const action={backgroundColor:"#00b8f0",padding:15,borderRadius:13,alignItems:"center",marginTop:10};
const text={color:"#f5fcff",fontSize:14};

const GUEST_PAGES={
 "/play":{label:"PLAY",title:"Play Puppy Clicker",why:"The full game saves to your Pup Account, so sign in to keep your puppies, Treats and progress. Just looking? The demo needs no account.",links:[["/demo","Try the free demo"],["/pupdex","Meet the puppies"]]},
 "/leaderboard":{label:"LEADERBOARD",title:"Leaderboard",why:"Rankings are opt-in: only players who chose to appear are listed, with just their public name and game stats. Sign in to choose whether you appear on the board.",links:[["/pupdex","Meet the puppies"],["/help?topic=parental","How ranking privacy works"]]},
 "/chat":{label:"COMMUNITY CHAT",title:"Community Chat",why:"Chat is for signed-in players. Messages are screened by PupEye before they publish, staff can review and remove messages, and chat is not end-to-end encrypted — never share personal information.",links:[["/pupeye","How PupEye keeps chat safer"],["/legal/terms","Community terms"]]},
 "/account/inventory":{label:"INVENTORY",title:"Your Inventory",why:"Your puppies and items belong to your Pup Account, so sign in to see them.",links:[["/pupdex","Browse the PupDex"]]},
 "/pupeye/status":{label:"PUPEYE STATUS",title:"Your PupEye Status",why:"PupEye status is private to your account, so sign in to check your own standing. There is no public player lookup.",links:[["/pupeye","About PupEye"]]},
 "/account":{label:"PUP ACCOUNT",title:"Pup Account",why:"One Pup Account for your puppies, rewards and linked progress across the website and Android.",links:[["/recovery","Forgot your login?"]]},
 "/register":{label:"PUP ACCOUNT",title:"Create your Pup Account",why:"One Pup Account for your puppies, rewards and linked progress across the website and Android.",links:[["/demo","Try the demo first"]]},
};
export default function WebAccountGate({children,guestFallback=null,compact=false,guestTitle=null,guestWhy=null,guestLinks=null,loadingStage=null}){
 const recovery=globalThis.location?.pathname==="/recovery";
 const guestBase=GUEST_PAGES[globalThis.location?.pathname]||{label:"PUP ACCOUNT",title:"Pup Account",why:"This page belongs to your Pup Account, so sign in to continue.",links:[["/help","Help & Support"]]};
 const guestPage={...guestBase,title:guestTitle||guestBase.title,why:guestWhy||guestBase.why,links:guestLinks||guestBase.links};
 const [user,setUser]=useState(null),[pupAccount,setPupAccount]=useState(null);
 const panelRef=useRef(null);
 const [loading,setLoading]=useState(true),[login,setLogin]=useState(""),[password,setPassword]=useState("");
 const [loadStep,setLoadStep]=useState(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[errorCode,setErrorCode]=useState("");
 const [sessionEnded,setSessionEnded]=useState(false);
 const [sessionChoice,setSessionChoice]=useState(()=>rememberedSessionChoice());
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
  setError("");setPassword("");
  if(panelRef.current)panelRef.current.scrollTop=0;
  setMode(next);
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
    if(alive&&request===verification){setUser(sessionUser);setPupAccount(account);setLoading(false);setError("");setSessionEnded(false);}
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
     if(alive){setError(puppyAuthMessage(e));setErrorCode(typeof e?.message==="string"?e.message:"");setCallbackFailed(true);
      setCallbackLinkFailed(wasLinking);setLoading(false);}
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
   const url=await beginPuppyDiscord({sessionChoice});
   // Discord returns to /auth/discord/callback in this same browser on
   // Android, iOS, and desktop, never to the Android app's custom URI.
   window.location.assign(url);
  }catch(e){
   setError(puppyAuthMessage(e));setErrorCode(typeof e?.message==="string"?e.message:"");
   setBusy(false);
  }
 };
 const loginPup=async(fields=null)=>{
  // Password managers sometimes fill native inputs before React updates its state.
  const enteredLogin=String(fields?.get('username')??login).trim();
  const enteredPassword=String(fields?.get('password')??password);
  if(!enteredLogin||!enteredPassword){setError("Enter your Pup username and password.");setErrorCode("");return;}
  setBusy(true);setError("");setErrorCode("");setSessionEnded(false);
  try{
   clearPendingDiscord();
   const account=await signInPupUsername(client,enteredLogin,enteredPassword,sessionChoice);
   const {data}=await client.auth.getUser();
   if(data?.user){setUser(data.user);setPupAccount(account);}
  }catch(e){setError(puppyAuthMessage(e));setErrorCode(typeof e?.message==="string"?e.message:"");}
  finally{setBusy(false);setPassword("");}
 };
 if(callbackFailed)return <div role="presentation" style={{position:"fixed",inset:0,zIndex:99999,background:"rgba(3,8,18,.78)",display:"flex",alignItems:"center",justifyContent:"center",padding:18}}>
  <section role="alertdialog" aria-modal="true" aria-labelledby="pup-auth-error-title" style={{width:"min(100%,420px)",boxSizing:"border-box",background:"#111827",border:"1px solid #245568",borderRadius:22,padding:22,boxShadow:"0 24px 80px rgba(0,0,0,.55)",display:"grid",gap:14,color:"#f5fcff"}}>
   <div style={{fontSize:30,textAlign:"center"}}><i className="fas fa-lock" aria-hidden="true"/></div>
   <Text accessibilityRole="header" nativeID="pup-auth-error-title" style={{...text,fontSize:21,fontWeight:"900",textAlign:"center"}}>{callbackLinkFailed?"Discord linking could not complete":"Pup Account verification failed"}</Text>
   <Text accessibilityRole="alert" style={{...text,color:"#c8d9e5",lineHeight:21,textAlign:"center"}}>{error||"Pup Account verification could not complete. Retry sign-in in this browser. If it keeps failing, use Account recovery or contact support."}</Text>
   {!!errorCode&&!!puppyAuthHelp(errorCode)&&<a className="pup-link-button" href={puppyAuthHelp(errorCode).href} style={{textAlign:"center",color:"#9fdff5",fontSize:14}}>{puppyAuthHelp(errorCode).label} <i className="fas fa-arrow-right" aria-hidden="true"/></a>}
   {!!errorCode&&<Text style={{...text,fontSize:12,color:"#8fa3b0",textAlign:"center"}}>Support ref: {(getActivitySessionId()||"").slice(0,8)} — quote this if you contact support.</Text>}
   <a className="pup-link-button" href={callbackLinkFailed?"/account":"/account"} style={{display:"block",textAlign:"center",padding:14,borderRadius:12,background:"#00b8f0",color:"#001622",fontWeight:900,textDecoration:"none"}}>Return to sign-in</a>
   <a className="pup-link-button" href="/recovery" style={{display:"block",textAlign:"center",padding:12,borderRadius:12,border:"1px solid #426173",color:"#eaf7ff",textDecoration:"none"}}>Account recovery</a>
  </section>
 </div>;
 if(loading){const screen=hasPuppyDiscordCallback()?"callback":loadingStage||"account";
  return <WebLoading key={screen} compact={compact} screen={screen} completed={screen==="admin"?undefined:loadStep}/>;}
 // Banned and under-review users may inspect their own standing at
 // /pupeye/status. Other protected routes and all gameplay mutations
 // remain server-denied.
 if(user&&pupAccount?.status==="BANNED"&&!/^\/pupeye\/status\/?$/.test(globalThis.location?.pathname||""))
  return <PupAccountBanned account={pupAccount} onRefresh={()=>setStandingRefresh(n=>n+1)}
   onSignOut={()=>client.auth.signOut()}/>;
 if(user&&pupAccount?.status==="REVIEW"&&!/^\/pupeye\/status\/?$/.test(globalThis.location?.pathname||""))
  return <PupAccountReview account={pupAccount} onRefresh={()=>setStandingRefresh(n=>n+1)}
   onSignOut={()=>client.auth.signOut()}/>;
 // Public seasonal pages may show a read-only guest preview after verification.
 if((!user||!pupAccount)&&guestFallback!==null)return guestFallback;
 if(!user||!pupAccount)return <div className="pup-auth-page" data-testid="pup-auth-page">
  <aside className="pup-auth-intro" aria-label="Welcome to Pup Account">
   <a className="pup-auth-home pup-link-button" href="/"><i className="fas fa-arrow-left" aria-hidden="true"/> Back to Puppy Clicker Home</a>
   <div className="pup-auth-intro-body">
    <img className="pup-auth-intro-logo" src="/assets/logos/puppy_clicker.png" alt="" />
    <p className="pup-auth-eyebrow">PUPPY CLICKER · PUP ACCOUNT</p>
    <h1>{recovery?"Recover your Pup Account":mode==="register"?"Your puppy journey starts here.":"Sign in to your puppy world."}</h1>
    <p>One Pup Account for your puppies, rewards and linked progress across the website and Android.</p>
    <div className="pup-auth-benefits"><span><i className="fas fa-paw" aria-hidden="true"/> Your puppy collection</span><span><i className="fas fa-lock" aria-hidden="true"/> Verified account protection</span><span><i className="fas fa-cloud" aria-hidden="true"/> Linked cloud progress</span></div>
    {(()=>{const preview=guestPreview();return preview?<p className="pup-auth-intro-foot"><i className="fas fa-gamepad" aria-hidden="true"/> Demo progress on this device: {preview.treats.toLocaleString("en-US")} Treats · {preview.puppies} puppies · {preview.taps.toLocaleString("en-US")} taps. It stays saved here in the demo; your Pup Account keeps its own progress.</p>:null;})()}
   </div>
   <p className="pup-auth-intro-foot">Harley's Studios · Puppy Clicker</p>
  </aside>
  <section ref={panelRef} className="pup-auth-form" aria-label="Pup Account authentication" data-testid="pup-auth-form">
   <Image source={{uri:"/assets/logos/puppy_clicker.png"}} resizeMode="contain" style={{height:85,width:110,alignSelf:"center"}}/>
   <Text style={{...text,fontSize:11,color:"#00e5ff",fontWeight:"900",textAlign:"center"}}>PUPPY CLICKER · {guestPage.label}</Text>
   <Text accessibilityRole="header" style={{fontSize:27,fontWeight:"900",color:"#fff",textAlign:"center"}}>{recovery?<><GameIcon name="fa-lock" size={24}/> Pup Account Recovery</>:mode==="register"?<><GameIcon name="fa-dog" size={24}/> Create your Pup Account</>:<><GameIcon name="fa-dog" size={24}/> {guestPage.title}</>}</Text>
   {!recovery?<div className="pup-auth-guest-why"><p>{guestPage.why}</p><p>After signing in you will stay on this page.</p>{guestPage.links?.length?<p>{guestPage.links.map(([href,label])=><a key={href} className="pup-link-button" href={href}>{label} <i className="fas fa-arrow-right" aria-hidden="true"/></a>)}</p>:null}</div>:null}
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
   {(mode==="signin"||recovery)?<>
    <Text style={{...text,color:"#bcd1df",textAlign:"center"}}>{recovery
     ?"Use the Discord account already linked to your Pup Account. Ownership is verified before recovery."
     :"Sign in with your existing Pup Account. Discord returns to this website after authorization."}</Text>
    <section className="android-auth-provider">
     <div className="android-auth-provider-heading"><i className="fas fa-clock" aria-hidden="true" style={{fontSize:22,color:"#00e5ff"}}/><div><strong>Stay signed in for</strong><small>How long this browser session lasts</small></div></div>
     <label htmlFor="pup-session-choice">Session length</label>
     <select id="pup-session-choice" value={sessionChoice} disabled={busy}
      onChange={event=>setSessionChoice(normalizeSessionChoice(event.target.value))}
      style={{width:"100%",padding:"13px 12px",borderRadius:12,border:"1px solid #426173",background:"#0d1e29",color:"#f5fcff",fontSize:15}}>
      {SESSION_CHOICES.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}
     </select>
     {sessionChoice==="public"
      ?<p><i className="fas fa-shield-halved" aria-hidden="true"/> Public mode: your token is kept only for this browser tab and removed instantly when you close it or sign out. The server also ends this session within about a minute of the tab closing, and after 4 hours at most.</p>
      :<p><i className="fas fa-triangle-exclamation" aria-hidden="true"/> On a library or shared computer, choose the public option instead — do not use 30 days or 1 year there.</p>}
    </section>
    <section className="android-auth-provider">
     <div className="android-auth-provider-heading"><img src="/assets/logos/puppy_clicker.png" alt="" /><div><strong>Pup Account</strong><small>Username and password sign-in</small></div></div>
     <p>Sign in using the same Pup Account you use on Android. Your linked progress is preserved.</p>
    <form className="pup-signin-form" autoComplete="on" onSubmit={event=>{event.preventDefault();void loginPup(new FormData(event.currentTarget));}}>
     <label htmlFor="pup-login-username">Pup username</label>
     <input id="pup-login-username" type="text" name="username" autoComplete="username"
      autoCapitalize="none" autoCorrect="off" spellCheck="false" required
      placeholder="Pup Account username" value={login} onChange={event=>setLogin(event.target.value)} onInput={event=>setLogin(event.currentTarget.value)}
      disabled={busy||!client}/>
     <label htmlFor="pup-login-password">Password</label>
     <PasswordField id="pup-login-password" visibilityLabel="login password" name="password" autoComplete="current-password"
      required placeholder="Password" value={password} onChange={event=>setPassword(event.target.value)} onInput={event=>setPassword(event.currentTarget.value)}
      disabled={busy||!client}/>
     <button className="pup-signin-submit" type="submit" disabled={busy||!client}>
      {busy?"Verifying…":"Sign in to Pup Account"}
     </button>
    </form>
    </section>
    <section className="android-auth-provider">
     <div className="android-auth-provider-heading"><img src={DISCORD_ICON_URL} alt="" onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src="/assets/logos/discord.png";}} /><div><strong>Discord</strong><small>Alternative login or optional linked account</small></div></div>
     <p>Sign in with the Discord identity linked to your Pup Account. New Discord users are offered registration.</p>
     <Pressable accessibilityRole="button" disabled={busy||!client} onPress={loginDiscord} style={{...action,flexDirection:"row",justifyContent:"center",gap:10}}>
      <img className="pup-discord-login-icon" src={DISCORD_ICON_URL} alt="" onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src="/assets/logos/discord.png";}} />
      <Text style={{fontWeight:"900",color:"#001622"}}>{busy?"Opening Discord…":recovery?"Recover with linked Discord":"Sign in with Discord"}</Text>
     </Pressable>
    </section>
    {sessionEnded&&!error&&<Text accessibilityRole="alert" style={{color:"#ffd9a8",lineHeight:20}}>You were signed out. Pup Accounts have one session at a time: signing in on another device or browser, removing this session from your account page, or changing your account details ends this session. Sign in again to continue.</Text>}
    {!!error&&<Text accessibilityRole="alert" style={{color:"#ffb4ad"}}>{error}</Text>}
    {!!error&&!!errorCode&&!!puppyAuthHelp(errorCode)&&<a className="pup-link-button" href={puppyAuthHelp(errorCode).href}>{puppyAuthHelp(errorCode).label} <i className="fas fa-arrow-right" aria-hidden="true"/></a>}
    {!!error&&!!errorCode&&<Text style={{...text,fontSize:12,color:"#8fa3b0"}}>Support ref: {(getActivitySessionId()||"").slice(0,8)} — quote this if you contact support.</Text>}
    {recovery?<Text style={{...text,fontSize:12,color:"#bbccdc",lineHeight:20}}>
     No access to Discord or your password? Use the Android app's Settings → Support or another official Puppy Clicker support channel. Support requires independent proof of ownership.
    </Text>:null}
    <a className="pup-link-button" href={recovery?"/account":"/recovery"}>
     {recovery?<><i className="fas fa-arrow-left" aria-hidden="true"/> Back to Pup Account sign-in</>:"Forgot your username or password? Recover account"}
    </a>
    <Text style={{...text,fontSize:11,color:"#adc1ce"}}>Pup Account verification protects your identity and cloud progress on web and Android.</Text>
   </>:<>
   {!!error&&<Text accessibilityRole="alert" style={{color:"#ffb4ad"}}>{error}</Text>}
   <WebRegister onAuthenticated={(newUser,account)=>{
    setUser(newUser);setPupAccount(account);setError("");
    if(globalThis.location?.pathname==="/register")
     globalThis.history?.replaceState?.(globalThis.history.state,"","/account");
   }} onSignIn={()=>chooseMode("signin")}/></>}
  </section>
   {error&&mode!=="register"?<div role="presentation" onClick={()=>setError("")} style={{position:"fixed",inset:0,zIndex:99999,background:"rgba(3,8,18,.78)",display:"flex",alignItems:"center",justifyContent:"center",padding:18}}>
    <section role="alertdialog" aria-modal="true" aria-labelledby="pup-auth-error-title" onClick={event=>event.stopPropagation()} style={{width:"min(100%,420px)",boxSizing:"border-box",background:"#111827",border:"1px solid #245568",borderRadius:22,padding:22,boxShadow:"0 24px 80px rgba(0,0,0,.55)",display:"grid",gap:14,color:"#f5fcff"}}>
     <div style={{fontSize:30,textAlign:"center"}}><i className="fas fa-lock" aria-hidden="true"/></div>
     <Text accessibilityRole="header" nativeID="pup-auth-error-title" style={{...text,fontSize:21,fontWeight:"900",textAlign:"center"}}>{/_UNAVAILABLE$|_FAILED$/.test(errorCode)?"Server error — please try again shortly":"Sign-in could not complete"}</Text>
     <Text accessibilityRole="alert" style={{...text,color:"#c8d9e5",lineHeight:21,textAlign:"center"}}>{error}</Text>
     {!!errorCode&&!!puppyAuthHelp(errorCode)&&<a className="pup-link-button" href={puppyAuthHelp(errorCode).href} style={{textAlign:"center",color:"#9fdff5",fontSize:14}}>{puppyAuthHelp(errorCode).label} <i className="fas fa-arrow-right" aria-hidden="true"/></a>}
     {!!errorCode&&<Text style={{...text,fontSize:12,color:"#8fa3b0",textAlign:"center"}}>Support ref: {(getActivitySessionId()||"").slice(0,8)} — quote this if you contact support.</Text>}
     <button type="button" onClick={()=>setError("")} style={{padding:14,border:0,borderRadius:12,background:"#00b8f0",color:"#001622",fontWeight:900,fontSize:15}}>Close and retry</button>
     <a href="/recovery" style={{display:"block",textAlign:"center",padding:12,borderRadius:12,border:"1px solid #426173",color:"#eaf7ff",textDecoration:"none"}}>Account recovery</a>
     <a href="/account" style={{textAlign:"center",color:"#9fdff5",fontSize:13}}>Contact support / return to account</a>
    </section>
   </div>:null}
 </div>;
 // Warning only after a silent refresh failed for this exact token.
 const expirySoon=sessionExpiresAt>0&&expiryRefreshFailed===sessionExpiresAt&&sessionExpiresAt-nowTick<10*60*1000&&sessionExpiresAt-nowTick>-5*60*1000&&expiryDismissed!==sessionExpiresAt;
 // Warn near the real user-chosen expiry (not the hourly token refresh).
 const chosenExpiryAt=pupAccount?.session?.expiresAt?Date.parse(pupAccount.session.expiresAt):0;
 const chosenExpirySoon=chosenExpiryAt>0&&chosenExpiryAt-nowTick<60*60*1000&&chosenExpiryAt-nowTick>0&&expiryDismissed!==chosenExpiryAt;
 return <C.Provider value={{user,client,pupAccount,signOut:()=>{setPublicSessionMode(false);return client.auth.signOut();}}}>{children}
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
