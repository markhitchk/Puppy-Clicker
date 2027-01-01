import React,{useEffect,useRef,useState} from "react";
import {dmVerifyErrorMessage,dmVerifyPollDelay,normalizeDmVerifyStatus,
 dmVerifySecondsLeft,formatDmVerifyCountdown,formatDmVerifiedDate}
 from "../lib/discordDmVerify.js";

// Optional create-account step: prove control of a Discord account by
// DM before signup, so it can be linked to the new Paw ID. The normal
// signup fields/password are still required; no account is created
// from the DM alone.
export default function DiscordDmSignup({requestAuth,onVerified,onPhaseChange}){
 const [open,setOpen]=useState(false);
 const [discordId,setDiscordId]=useState("");
 const [phase,setPhase]=useState("idle");
 const [message,setMessage]=useState("");
 const [expiresAt,setExpiresAt]=useState(null);
 const [secondsLeft,setSecondsLeft]=useState(null);
 const timers=useRef([]);const alive=useRef(true);
 const clearTimers=()=>{timers.current.forEach(clearTimeout);timers.current=[];};
 useEffect(()=>{onPhaseChange?.(phase,message);},[phase,message]);
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false;clearTimers();};},[]);
 useEffect(()=>{
  if(phase!=="waiting"||!expiresAt)return;
  const tick=()=>setSecondsLeft(dmVerifySecondsLeft(expiresAt));tick();
  const id=setInterval(tick,1000);return ()=>clearInterval(id);
 },[phase,expiresAt]);
 const poll=(verificationId,browserToken,attempt,failures)=>{
  const id=setTimeout(async()=>{
   if(!alive.current)return;
   try{
    const data=await requestAuth("discord-dm-signup-status",
     {verificationId,browserToken});
    if(!alive.current)return;
    const status=normalizeDmVerifyStatus(data);
    if(status==="confirmed"){
     clearTimers();setPhase("confirmed");
     setMessage("Verified via Discord DM"+
      (formatDmVerifiedDate(data.discordDmVerifiedAt)
       ?" · "+formatDmVerifiedDate(data.discordDmVerifiedAt):"")+
      " — it will link to your new Paw ID when you finish creating your account.");
     onVerified?.(data.discordDmToken||null);
     return;
    }
    if(status==="expired"){
     clearTimers();setPhase("expired");
     setMessage("That DM verification expired. Send a new one, or skip this optional step.");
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
  const id=discordId.trim();
  if(!/^\d{15,22}$/.test(id)){
   setPhase("error");
   setMessage("Enter your Discord user ID (numbers only). In Discord: Settings → Advanced → Developer Mode, then right-click your name → Copy User ID.");
   return;
  }
  if(phase==="sending"||phase==="waiting"||phase==="confirmed")return;
  clearTimers();setPhase("sending");setMessage("");
  try{
   const data=await requestAuth("discord-dm-signup-start",{discordId:id});
   if(!alive.current)return;
   if(!data?.verificationId||!data?.browserToken)
    throw new Error("PAW_BOT_UNAVAILABLE");
   setExpiresAt(data.expiresAt||null);
   setSecondsLeft(dmVerifySecondsLeft(data.expiresAt));
   setPhase("waiting");
   setMessage("Check your Discord DMs — tap \u201cYes, this is me\u201d in the Paw ID bot message.");
   poll(data.verificationId,data.browserToken,0,0);
  }catch(error){
   if(!alive.current)return;
   setPhase("error");setMessage(dmVerifyErrorMessage(error?.message));
  }
 };
 // The countdown reaching zero ends the wait right away, so the
 // player is not left watching "Waiting for Discord…" after the
 // 10-minute DM has expired.
 useEffect(()=>{
  if(phase!=="waiting"||secondsLeft===null||secondsLeft>0)return;
  clearTimers();setPhase("expired");
  setMessage("That DM verification expired after 10 minutes. Send a new DM, or skip this optional step.");
 },[phase,secondsLeft]);
 const busy=phase==="sending"||phase==="waiting";
 if(!open)return <button type="button" className="cta cta-secondary stretch"
  onClick={()=>setOpen(true)} aria-expanded={false}>
  <i className="fab fa-discord" aria-hidden="true"/> Verify Discord via DM (optional)</button>;
 return <div className="dm-verify" aria-label="Verify Discord via DM">
  <p>Optional: prove this Discord account is yours and it links to your new Paw ID at signup. The Paw ID bot DMs a confirm button and code — it will never ask for your password. You can skip this and link Discord later.</p>
  <label htmlFor="dm-signup-discord-id">Discord user ID</label>
  <input id="dm-signup-discord-id" type="text" inputMode="numeric"
   autoComplete="off" spellCheck="false" placeholder="Discord user ID"
   value={discordId} onChange={e=>setDiscordId(e.target.value)}
   aria-invalid={phase==="error"&&!/^\d{15,22}$/.test(discordId.trim())?"true":undefined}
   onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void start();}}}
   disabled={busy||phase==="confirmed"}/>
  <button type="button" className="cta cta-primary stretch"
   disabled={busy||phase==="confirmed"} onClick={()=>void start()}
   aria-busy={phase==="sending"?"true":undefined}
   aria-label="Verify Discord via DM">
   <i className="fab fa-discord" aria-hidden="true"/>{" "}
   {phase==="sending"?"Sending DM…":phase==="waiting"?"Waiting for Discord…":
    phase==="confirmed"?<><i className="fas fa-check" aria-hidden="true"/> Verified via Discord DM</>:
    phase==="expired"||phase==="error"?"Send a new DM":"Verify Discord via DM"}
  </button>
  <div aria-live="polite">
   {phase==="waiting"?<p className="portal-message" role="status">{message}
    {secondsLeft!==null?" Expires in "+formatDmVerifyCountdown(secondsLeft)+".":""}</p>:null}
   {(phase==="expired"||phase==="error")&&message
    ?<p className="portal-message" role="alert">{message}</p>:null}
  </div>
 </div>;
}
