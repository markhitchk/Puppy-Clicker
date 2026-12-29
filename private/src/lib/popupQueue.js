// One bottom popup at a time, sitewide. Cookie consent already gates
// both notice systems; this queue stops the QoL notice and the Web App
// install banner from stacking on top of each other (Mark's /account
// screenshot, 2026-12-21: Getting started + the app banner overlapped).
let activeOwner=null;
const listeners=new Set();
const notify=()=>{for(const fn of [...listeners])try{fn(activeOwner);}catch{}};
export function claimPopup(owner){
 if(!owner)return false;
 if(activeOwner===null||activeOwner===owner){activeOwner=owner;notify();return true;}
 return false;
}
export function releasePopup(owner){
 if(activeOwner!==owner)return false;
 activeOwner=null;notify();return true;
}
export function activePopupOwner(){return activeOwner;}
export function subscribePopupQueue(fn){
 listeners.add(fn);return()=>listeners.delete(fn);
}
export function resetPopupQueueForTests(){activeOwner=null;listeners.clear();}
