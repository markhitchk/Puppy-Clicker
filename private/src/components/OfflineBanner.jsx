import {useEffect,useRef,useState} from "react";
import {playWebSound} from "../game/web/soundEffects.js";

// Compact sitewide connection banner for website pages outside the game
// (the game has its own save-status banner). Shows only while offline, plus
// a brief confirmation after reconnecting. Never blocks the page.
export default function OfflineBanner(){
 const [offline,setOffline]=useState(()=>typeof navigator!=="undefined"&&navigator.onLine===false);
 const [reconnected,setReconnected]=useState(false);
 const timer=useRef(null);
 useEffect(()=>{
  const goOffline=()=>{clearTimeout(timer.current);setReconnected(false);setOffline(true);};
  const goOnline=()=>{
   setOffline(false);setReconnected(true);playWebSound("notification");
   clearTimeout(timer.current);
   timer.current=setTimeout(()=>setReconnected(false),4000);
  };
  window.addEventListener("offline",goOffline);
  window.addEventListener("online",goOnline);
  return()=>{
   clearTimeout(timer.current);
   window.removeEventListener("offline",goOffline);
   window.removeEventListener("online",goOnline);
  };
 },[]);
 if(!offline&&!reconnected)return null;
 return <div role="status" aria-live="polite" style={{
  position:"fixed",left:"50%",transform:"translateX(-50%)",
  bottom:"calc(14px + env(safe-area-inset-bottom, 0px))",zIndex:1200,
  maxWidth:"min(92vw,520px)",padding:"10px 16px",borderRadius:999,
  background:"linear-gradient(160deg,rgba(0,229,255,.16),rgba(16,20,34,.72) 44%,rgba(16,19,31,.78))",backdropFilter:"blur(18px) saturate(1.4)",WebkitBackdropFilter:"blur(18px) saturate(1.4)",color:"#eaf6ff",
  border:"1px solid "+(offline?"rgba(255,196,86,.65)":"rgba(94,234,170,.65)"),
  boxShadow:"0 8px 28px rgba(0,0,0,.45)",fontSize:14,fontWeight:700,
  textAlign:"center",pointerEvents:"none"
 }}>
  {offline?<>{I("plug-circle-xmark")} You're offline. Pages you've loaded still work; account actions need a connection.</>:<>{I("check")} Back online.</>}
 </div>;
}
