// One shared wording for cloud save/sync state across the website game,
// Settings, and notification inbox. Pure helper: no React, no storage, so it
// is unit-testable and cannot drift between screens.
//
// States come from useGame's syncStatus.state. Unknown states fall back to a
// neutral "checking" message instead of leaking a raw internal code.
const PRESENTATION={
 LOADING:{kind:"loading",label:"Loading your saved progress…",tone:"neutral",showBanner:false,canRetry:false},
 READY:{kind:"saved",label:"Saved",tone:"ok",showBanner:false,canRetry:false},
 SAVED:{kind:"saved",label:"Saved",tone:"ok",showBanner:false,canRetry:false},
 NO_CHANGE:{kind:"saved",label:"Saved — no change was needed",tone:"ok",showBanner:false,canRetry:false},
 QUEUED:{kind:"queued",label:"Saving soon…",tone:"neutral",showBanner:false,canRetry:false},
 SAVING:{kind:"saving",label:"Saving…",tone:"neutral",showBanner:false,canRetry:false},
 VERIFYING_SAVE:{kind:"saving",label:"Confirming your last cloud save…",tone:"neutral",showBanner:false,canRetry:false},
 RECONNECTING:{kind:"retrying",label:"Reconnecting to your cloud save…",tone:"warn",showBanner:true,canRetry:true},
 QUEUED_OFFLINE:{kind:"offline",label:"Offline — progress is queued on this device and will sync when you reconnect.",tone:"warn",showBanner:true,canRetry:true},
 RETRYING:{kind:"retrying",label:"Save needs another try — retrying automatically. Your progress stays queued.",tone:"warn",showBanner:true,canRetry:true},
 BLOCKED:{kind:"blocked",label:"Save needs attention — check your connection or browser storage. Queued progress has not been sent yet.",tone:"danger",showBanner:true,canRetry:true},
 ERROR:{kind:"blocked",label:"Save needs attention — check your connection or browser storage.",tone:"danger",showBanner:true,canRetry:true},
 SAVED_DISPLAY_ERROR:{kind:"blocked",label:"Progress saved, but this screen could not refresh. Reload to see the confirmed result.",tone:"warn",showBanner:true,canRetry:true},
 REJECTED:{kind:"rejected",label:"The last action was not applied.",tone:"danger",showBanner:true,canRetry:false}
};

export function saveStatusPresentation(syncStatus,{pendingActions=0,queuedTaps=0}={}){
 const base=PRESENTATION[syncStatus?.state]||PRESENTATION.LOADING;
 const pending=Math.max(0,Number(pendingActions)||0);
 const taps=Math.max(0,Number(queuedTaps)||0);
 let detail="";
 if(base.showBanner&&(pending>0||taps>0)){
  const parts=[];
  if(taps>0)parts.push(taps+" tap"+(taps===1?"":"s")+" queued");
  const other=pending-taps;
  if(other>0)parts.push(other+" action"+(other===1?"":"s")+" queued");
  detail=parts.join(" · ");
 }
 return {...base,detail,pendingActions:pending,queuedTaps:taps,
  hasUnsavedWork:pending>0||taps>0||["QUEUED","SAVING","QUEUED_OFFLINE","RETRYING"].includes(syncStatus?.state)};
}

// "Last saved 2:41 PM" / "Last saved just now"; empty string when unknown so
// callers can omit the line instead of showing a fake time.
export function formatLastSaved(lastSavedAt,now=Date.now()){
 const at=Number(lastSavedAt);
 if(!Number.isFinite(at)||at<=0)return "";
 const seconds=Math.max(0,Math.floor((now-at)/1000));
 if(seconds<10)return "Last saved just now";
 if(seconds<60)return "Last saved "+seconds+"s ago";
 const minutes=Math.floor(seconds/60);
 if(minutes<60)return "Last saved "+minutes+"m ago";
 return "Last saved "+new Date(at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
}
