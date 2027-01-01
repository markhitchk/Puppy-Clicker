import React,{useEffect,useRef,useState} from "react";
import {dmVerifyErrorMessage,dmVerifyPollDelay,normalizeDmVerifyStatus,
 dmVerifySecondsLeft,formatDmVerifyCountdown,formatDmVerifiedDate}
 from "../lib/discordDmVerify.js";

// "Verify with Discord DM": paw-id-auth asks the Paw ID bot (server
// to server) to DM the linked Discord account a confirm button +
// code. The browser never sees the bot URL or secret, and the bot
// never asks for a password.
export default function DiscordDmVerify({client,requestAuth,linked,siteName,verifiedAt:initialVerifiedAt}){
 const [phase,setPhase]=useState("idle"); // idle|sending|waiting|confirmed|expired|error
 const [message,setMessage]=useState("");
 const [expiresAt,setExpiresAt]=useState(null);
 // Persisted on the Paw ID (status response); survives reloads and
 // shows on both sites. A fresh confirm updates it in place.
 const [verifiedAt,setVerifiedAt]=useState(initialVerifiedAt||null);
 useEffect(()=>{setVerifiedAt(initialVerifiedAt||null);},[initialVerifiedAt]);
 const [secondsLeft,setSecondsLeft]=useState(null);
 const timers=useRef([]);
 const alive=useRef(true);
 const clearTimers=()=>{timers.current.forEach(clearTimeout);timers.current=[];};
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false;clearTimers();};},[]);
 useEffect(()=>{
  if(phase!=="waiting"||!expiresAt)return;
  const tick=()=>setSecondsLeft(dmVerifySecondsLeft(expiresAt));
  tick();
  const id=setInterval(tick,1000);
  return ()=>clearInterval(id);
 },[phase,expiresAt]);

 const token=async()=>{
  const {data,error}=await client.auth.getSession();
  const accessToken=data?.session?.access_token;
  if(error||!accessToken)throw new Error("PUP_ACCOUNT_SESSION_REQUIRED");
  return accessToken;
 };
 const poll=(verificationId,attempt,failures)=>{
  const id=setTimeout(async()=>{
   if(!alive.current)return;
   try{
    const data=await requestAuth("discord-dm-verify-status",
     {verificationId},await token());
    if(!alive.current)return;
    const status=normalizeDmVerifyStatus(data);
    if(status==="confirmed"){
     clearTimers();setPhase("confirmed");
     setVerifiedAt(data?.verifiedAt||new Date().toISOString());
     setMessage("Discord DM verified. This Paw ID and Discord account match.");
     return;
    }
    if(status==="expired"){
     clearTimers();setPhase("expired");
     setMessage("That DM verification expired. Send a new one when you're ready.");
     return;
    }
    poll(verificationId,attempt+1,0);
   }catch(error){
    if(!alive.current)return;
    // A couple of transient poll failures are fine; then stop and
    // say so plainly instead of spinning forever.
    if(failures>=2){
     clearTimers();setPhase("error");
     setMessage(dmVerifyErrorMessage(error?.message));
     return;
    }
    poll(verificationId,attempt+1,failures+1);
   }
  },dmVerifyPollDelay(attempt));
  timers.current.push(id);
 };
 const start=async()=>{
  if(phase==="sending"||phase==="waiting")return;
  clearTimers();setPhase("sending");setMessage("");
  try{
   const data=await requestAuth("discord-dm-verify-start",{},await token());
   if(!alive.current)return;
   if(!data?.verificationId)throw new Error("PAW_BOT_UNAVAILABLE");
   setExpiresAt(data.expiresAt||null);
   setSecondsLeft(dmVerifySecondsLeft(data.expiresAt));
   setPhase("waiting");
   setMessage("Check your Discord DMs — tap \u201cYes, this is me\u201d in the Paw ID bot message.");
   poll(data.verificationId,0,0);
  }catch(error){
   if(!alive.current)return;
   setPhase("error");
   setMessage(dmVerifyErrorMessage(error?.message));
  }
 };
 useEffect(()=>{
  if(phase!=="waiting"||secondsLeft===null||secondsLeft>0)return;
  clearTimers();setPhase("expired");
  setMessage("That DM verification expired after 10 minutes. Send a new DM when you're ready.");
 },[phase,secondsLeft]);
 const busy=phase==="sending"||phase==="waiting";
 return <div className="dm-verify">
  <p>The Paw ID bot will DM your linked Discord account a confirm button and a short code. Tap the button in Discord to prove this Paw ID is yours on {siteName}. The bot will never ask for your password.</p>
  {verifiedAt&&phase!=="waiting"?<p className="portal-message" role="status"><i className="fas fa-check" aria-hidden="true"/> Verified via Discord DM{formatDmVerifiedDate(verifiedAt)?" · "+formatDmVerifiedDate(verifiedAt):""}</p>:null}
  {!linked?<p className="account-security-note">Link your Discord account first (Discord account card above), then come back here to verify by DM.</p>:null}
  <button type="button" className="cta cta-primary stretch"
   onClick={()=>void start()} disabled={!linked||busy} aria-busy={phase==="sending"?"true":undefined}
   aria-label="Verify with Discord DM">
   <i className="fab fa-discord" aria-hidden="true"/>{" "}
   {phase==="sending"?"Sending DM…":
    phase==="waiting"?"Waiting for Discord…":
    phase==="confirmed"||verifiedAt?"Re-verify with Discord DM":
    phase==="expired"||phase==="error"?"Send a new DM":"Verify with Discord DM"}
  </button>
  <div aria-live="polite">
   {phase==="waiting"?<p className="portal-message" role="status">
    {message}{secondsLeft!==null?" Expires in "+formatDmVerifyCountdown(secondsLeft)+".":""}</p>:null}
   {phase==="confirmed"?<p className="portal-message" role="status"><i className="fas fa-check" aria-hidden="true"/> {message}</p>:null}
   {(phase==="expired"||phase==="error")&&message
    ?<p className="portal-message" role="alert">{message}</p>:null}
  </div>
 </div>;
}
