// React Native OS-notification adapter, selected by Metro's platform
// resolution (see osNotifications.js for the web implementation and the
// shared contract). Backed by expo-notifications:
//
// - permission state maps the OS status onto the same strings the web
//   hook uses ('granted' | 'denied' | 'default'), so the unified
//   Settings screen and the hook need no platform branches. It is async
//   on native, hence hydratePermission: the hook starts at 'default'
//   and corrects itself after mount. (Before this adapter existed the
//   app always reported 'unsupported', because there is no global
//   Notification constructor in React Native.)
// - the test notification is an immediate local notification.
// - syncSchedule reconciles the OS schedule with reminderPlan (the same
//   plan the in-game inbox is built from): the daily-reward reminder,
//   the dog-park completion, and the repeating puppy-attention nudge.
//   Scheduled entries are tracked by plan id, so category toggles and
//   changed times cancel/replace exactly their own notifications, and
//   revoking permission cancels everything this layer scheduled.
import * as Notifications from "expo-notifications";
import {Linking} from "react-native";

const mapStatus=status=>status==="granted"?"granted":status==="denied"?"denied":"default";

let handlerSet=false;
function ensureHandler(){
 if(handlerSet)return;
 handlerSet=true;
 try{
  Notifications.setNotificationHandler({
   handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:false,shouldSetBadge:false}),
  });
 }catch{}
}

const scheduled=new Map(); // plan id -> "at|repeatSeconds" fingerprint

export const osNotifications={
 initialPermission:()=>"default",
 hydratePermission:async()=>{
  try{
   const {status}=await Notifications.getPermissionsAsync();
   return mapStatus(status);
  }catch{return null;}
 },
 requestPermission:async()=>{
  try{
   ensureHandler();
   const {status}=await Notifications.requestPermissionsAsync();
   const permission=mapStatus(status);
   return {permission,granted:permission==="granted"};
  }catch{
   return {granted:false,error:"Notification permission was not granted."};
  }
 },
 showTest:async()=>{
  try{
   const {status}=await Notifications.getPermissionsAsync();
   if(status!=="granted")return {shown:false};
   ensureHandler();
   await Notifications.scheduleNotificationAsync({
    content:{title:"Puppy Clicker",body:"Your app notifications are working."},
    trigger:null,
   });
   return {shown:true};
  }catch{
   return {error:"This device cannot display a notification here. The test message is in your in-game inbox."};
  }
 },
 openSettings:async()=>{
  try{await Linking.openSettings();}catch{}
 },
 syncSchedule:async(plan,permission)=>{
  try{
   ensureHandler();
   const wanted=permission==="granted"&&Array.isArray(plan)?plan:[];
   const wantedIds=new Set(wanted.map(entry=>entry.id));
   for(const id of [...scheduled.keys()]){
    if(!wantedIds.has(id)){
     try{await Notifications.cancelScheduledNotificationAsync(id);}catch{}
     scheduled.delete(id);
    }
   }
   for(const entry of wanted){
    const fingerprint=entry.at+"|"+(entry.repeatSeconds||0);
    if(scheduled.get(entry.id)===fingerprint)continue;
    if(scheduled.has(entry.id)){
     try{await Notifications.cancelScheduledNotificationAsync(entry.id);}catch{}
     scheduled.delete(entry.id);
    }
    let trigger=null;
    if(entry.repeatSeconds){
     trigger={type:Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,seconds:entry.repeatSeconds,repeats:true};
    }else{
     if(!(entry.at>Date.now()))continue;
     trigger={type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(entry.at)};
    }
    await Notifications.scheduleNotificationAsync({
     identifier:entry.id,
     content:{title:entry.title,body:entry.body,data:{puppyNotificationId:entry.id,category:entry.category}},
     trigger,
    });
    scheduled.set(entry.id,fingerprint);
   }
  }catch{
   // Scheduling is best-effort: the in-game inbox remains the source of
   // truth and a notification failure must never break the game loop.
  }
 },
};
