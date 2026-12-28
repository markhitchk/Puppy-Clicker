import React,{useEffect,useRef,useState} from "react";

// New-deployment popup (Mark, 2026-12-28). Polls the public /deploy
// endpoint; the first answer after page load is the baseline build.
// When a later answer shows a different deployment id, offer a
// refresh. Checks every 3 minutes while visible and on tab focus.
// Dismissing hides it for that deployment for the rest of the tab
// session; the next deploy asks again.
const CHECK_MS=3*60*1000;
export default function DeployUpdatePopup(){
 const baseline=useRef(null);
 const [update,setUpdate]=useState(null);
 useEffect(()=>{
  let stopped=false;
  async function check(){
   if(document.visibilityState==="hidden")return;
   try{
    const res=await fetch("/deploy",{cache:"no-store",headers:{Accept:"application/json"}});
    if(!res.ok)return;
    const data=await res.json();
    const id=data?.deploymentId;
    if(!id||stopped)return;
    if(!baseline.current){baseline.current=id;return;}
    if(id!==baseline.current){
     let dismissed=null;
     try{dismissed=sessionStorage.getItem("pup-deploy-dismissed");}catch{}
     if(dismissed!==id)setUpdate(id);
    }
   }catch{}
  }
  check();
  const timer=setInterval(check,CHECK_MS);
  const onVisible=()=>{if(document.visibilityState==="visible")check();};
  document.addEventListener("visibilitychange",onVisible);
  return()=>{stopped=true;clearInterval(timer);document.removeEventListener("visibilitychange",onVisible);};
 },[]);
 if(!update)return null;
 const dismiss=()=>{
  try{sessionStorage.setItem("pup-deploy-dismissed",update);}catch{}
  setUpdate(null);
 };
 return <div role="alert" aria-live="polite" style={{
   position:"fixed",left:"50%",transform:"translateX(-50%)",
   bottom:"calc(14px + env(safe-area-inset-bottom, 0px))",zIndex:9999,
   width:"min(92vw,420px)",display:"flex",gap:12,alignItems:"center",
   padding:"14px 16px",borderRadius:16,
   background:"rgba(8,12,28,.94)",border:"1px solid rgba(0,255,255,.45)",
   boxShadow:"0 12px 40px rgba(0,0,0,.5)",color:"#eaf6ff",
   fontFamily:"inherit"}}>
  <i className="fas fa-rocket" aria-hidden="true" style={{color:"#00ffff",fontSize:20}}/>
  <div style={{flex:1,minWidth:0}}>
   <strong style={{display:"block"}}>A new update is live</strong>
   <span style={{fontSize:13,opacity:.85}}>Refresh to get the latest Puppy Clicker. Your progress is saved.</span>
  </div>
  <button type="button" onClick={()=>window.location.reload()} style={{
    border:0,borderRadius:999,padding:"10px 16px",fontWeight:800,cursor:"pointer",
    background:"#00ffff",color:"#06202b"}}>Refresh</button>
  <button type="button" onClick={dismiss} aria-label="Dismiss update notice" style={{
    border:0,background:"transparent",color:"#eaf6ff",cursor:"pointer",
    fontSize:16,padding:6}}><i className="fas fa-xmark" aria-hidden="true"/></button>
 </div>;
}
