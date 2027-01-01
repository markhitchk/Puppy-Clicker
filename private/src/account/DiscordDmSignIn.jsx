import React,{useEffect,useRef,useState} from "react";
import {dmVerifyErrorMessage,dmVerifyPollDelay,normalizeDmVerifyStatus,
 dmVerifySecondsLeft,formatDmVerifyCountdown,formatDmVerifiedDate}
 from "../lib/discordDmVerify.js";
import {setPublicSessionMode,isPublicSessionMode,markPendingSessionChoice,
 clearPendingSessionChoice} from "../lib/sessionDuration.js";

// Sign in with Discord DM: enter Paw ID username, the Paw ID bot DMs
// the linked Discord account a confirm button + code, and confirming
// in Discord signs this browser in. The start response is generic
// whether or not the account has Discord linked (anti-enumeration),
// and status polling is bound to a browser-held token.
export default function DiscordDmSignIn({client,requestAuth,verifySession,siteName,initialUsername="",onSignedIn}){
 const [open,setOpen]=useState(false);
 const [username,setUsername]=useState(initialUsername);
 const [phase,setPhase]=useState("idle");
 const [message,setMessage]=useState("");
 const [expiresAt,setExpiresAt]=useState(null);
 const [secondsLeft,setSecondsLeft]=useState(null);
 const timers=useRef([]);const alive=useRef(true);
 const clearTimers=()=>{timers.current.forEach(clearTimeout);timers.current=[];};
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false;clearTimers();};},[]);
 useEffect(()=>{if(initialUsername&&!username)setUsername(initialUsername);},[initialUsername]);
 useEffect(()=>{
  if(phase!=="waiting"||!expiresAt)return;
  const tick=()=>setSecondsLeft(dmVerifySecondsLeft(expiresAt));tick();
  const id=setInterval(tick,1000);return ()=>clearInterval(id);
 },[phase,expiresAt]);
 const finish=async(data)=>{
  if(!data?.token_hash||data.otp_type!=="magiclink")
   throw new Error("PAW_BOT_UNAVAILABLE");
  const wasPublic=isPublicSessionMode();
  setPublicSessionMode(true);markPendingSessionChoice("signin");
  try{
   const {error}=await client.auth.verifyOtp(
    {token_hash:data.token_hash,type:"magiclink"});
   if(error)throw new Error("PAW_BOT_UNAVAILABLE");
   // Verified badge only after DM confirm (never pre-confirm, so
   // unauthenticated probes learn nothing about the account).
   setPhase("confirmed");
   setMessage("Verified via Discord DM"+
    (formatDmVerifiedDate(data.discordDmVerifiedAt)
     ?" · "+formatDmVerifiedDate(data.discordDmVerifiedAt):"")+
    " — signed in.");
   const account=await verifySession(client,{force:true});
   const {data:userData}=await client.auth.getUser();
   if(!userData?.user)throw new Error("PAW_BOT_UNAVAILABLE");
   onSignedIn?.(userData.user,account);
  }catch(e){
   clearPendingSessionChoice();setPublicSessionMode(wasPublic);throw e;
  }
 };
 const poll=(verificationId,browserToken,attempt,failures)=>{
  const id=setTimeout(async()=>{
   if(!alive.current)return;
   try{
    const data=await requestAuth("discord-dm-signin-status",
     {verificationId,browserToken});
    if(!alive.current)return;
    const status=normalizeDmVerifyStatus(data);
    if(status==="confirmed"){clearTimers();await finish(data);return;}
    if(status==="expired"){
     clearTimers();setPhase("expired");
     setMessage("That DM sign-in expired. Send a new one when you're ready.");
     return;
    }
    poll(verificationId,browserToken,attempt+1,0);
   }catch(error){
    if(!alive.current)return;
    if(failures>=2){clearTimers();setPhase("error");
     setMessage(dmVerifyErrorMessage(error?.message));return;}
    poll(verificationId,browserToken,attempt+1,failures+1);
   }
  },dmVerifyPollDelay(attempt));
  timers.current.push(id);
 };
 const start=async()=>{
  const name=username.trim();
  if(!name){setPhase("error");setMessage("Enter your Paw ID username first.");return;}
  if(phase==="sending"||phase==="waiting")return;
  clearTimers();setPhase("sending");setMessage("");
  try{
   const data=await requestAuth("discord-dm-signin-start",{username:name});
   if(!alive.current)return;
   if(!data?.verificationId||!data?.browserToken)
    throw new Error("PAW_BOT_UNAVAILABLE");
   setExpiresAt(data.expiresAt||null);
   setSecondsLeft(dmVerifySecondsLeft(data.expiresAt));
   setPhase("waiting");
   setMessage("If that account has Discord linked, check your Discord DMs and tap \u201cYes, this is me\u201d in the Paw ID bot message.");
   poll(data.verificationId,data.browserToken,0,0);
  }catch(error){
   if(!alive.current)return;
   setPhase("error");setMessage(dmVerifyErrorMessage(error?.message));
  }
 };
 const busy=phase==="sending"||phase==="waiting";
 if(!open)return <button type="button" className="cta cta-secondary stretch"
  onClick={()=>setOpen(true)} aria-expanded={false}>
  <i className="fab fa-discord" aria-hidden="true"/> Sign in with Discord DM</button>;
 return <div className="dm-verify" aria-label="Sign in with Discord DM">
  <p>Enter your Paw ID username and the Paw ID bot will DM your linked Discord account a confirm button and code. Confirming in Discord signs you in to {siteName}. The bot will never ask for your password.</p>
  <label htmlFor="dm-signin-username">Paw ID username</label>
  <input id="dm-signin-username" type="text" autoComplete="username"
   autoCapitalize="none" autoCorrect="off" spellCheck="false"
   placeholder="Paw ID username" value={username}
   onChange={e=>setUsername(e.target.value)} disabled={busy}/>
  <button type="button" className="cta cta-primary stretch" disabled={busy}
   onClick={()=>void start()} aria-label="Sign in with Discord DM">
   <i className="fab fa-discord" aria-hidden="true"/>{" "}
   {phase==="sending"?"Sending DM…":phase==="waiting"?"Waiting for Discord…":
    phase==="confirmed"?"✓ Verified via Discord DM":
    phase==="expired"||phase==="error"?"Try again":"Sign in with Discord DM"}
  </button>
  <div aria-live="polite">
   {phase==="waiting"?<p className="portal-message" role="status">{message}
    {secondsLeft!==null?" Expires in "+formatDmVerifyCountdown(secondsLeft)+".":""}</p>:null}
   {phase==="confirmed"?<p className="portal-message" role="status">✓ {message}</p>:null}
   {(phase==="expired"||phase==="error")&&message
    ?<p className="portal-message" role="alert">{message}</p>:null}
  </div>
 </div>;
}
