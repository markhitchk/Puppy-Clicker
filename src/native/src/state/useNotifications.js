
import React,{useCallback,useEffect,useState} from "react";
import {reminderPlan} from "../engine/inbox.js";
import {osNotifications} from "./osNotifications";
// In-game notification state: this hook owns the inbox side (the periodic
// checkNotifications that builds inbox entries, and the test entry) and
// delegates everything OS-level — permission, the test notification, the
// reminder schedule — to the platform adapter in osNotifications.js /
// osNotifications.native.js. The returned API is unchanged.
export function useNotifications({game,ready,act,onOpen}){
 const [permission,setPermission]=useState(()=>osNotifications.initialPermission());
 const [error,setError]=useState("");
 // Native permission is async: hydrate the real OS status after mount.
 // The web adapter resolves null and this is a no-op there.
 useEffect(()=>{
  let alive=true;
  osNotifications.hydratePermission().then(status=>{if(alive&&status)setPermission(status);}).catch(()=>{});
  return()=>{alive=false;};
 },[]);
 useEffect(()=>{
  if(!ready)return;
  act({type:"checkNotifications",now:Date.now()});
  const timer=setInterval(()=>act({type:"checkNotifications",now:Date.now()}),60000);
  return()=>clearInterval(timer);
 },[act,ready]);
 // Keep the OS reminder schedule in step with the same reminderPlan the
 // inbox uses. Web adapter: no-op (web reminders are inbox-only, as
 // before). Native: schedules/cancels local notifications by plan id.
 useEffect(()=>{
  if(!ready)return;
  void osNotifications.syncSchedule(reminderPlan(game,Date.now()),permission);
 },[ready,permission,game?.dailyRewardNotifications,game?.gameEventNotifications,game?.puppyAttentionNotifications,game?.parkActive,game?.parkReadyAtMs,game?.lastDailyClaimDay]);
 const request=useCallback(async()=>{
  const result=await osNotifications.requestPermission();
  if(result.permission)setPermission(result.permission);
  if(result.error)setError(result.error);
  return result.granted;
 },[]);
 const sendTest=useCallback(()=>{
  act({type:"testNotification",now:Date.now()});
  void osNotifications.showTest().then(result=>{
   if(!result)return;
   if(result.error)setError(result.error);
   else if(result.shown)setError("");
  }).catch(()=>{});
 },[act]);
 const openSystemSettings=useCallback(async()=>{
  // Web has no settings page for site permissions: fall back to the
  // permission request, which is what this used to be on every platform.
  if(!osNotifications.openSettings)return request();
  await osNotifications.openSettings();
  const status=await osNotifications.hydratePermission();
  if(status)setPermission(status);
  return status==="granted";
 },[request]);
 return {permission,error,request,sendTest,openSystemSettings,check:()=>act({type:"checkNotifications",now:Date.now()})};
}
