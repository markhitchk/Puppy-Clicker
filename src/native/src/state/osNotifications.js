// OS-notification adapter: the platform half of useNotifications.
// The hook (useNotifications.js) owns the in-game side — the inbox check
// timer and the test-notification inbox entry — and delegates everything
// that touches the operating system to this module. It is imported
// extensionlessly ("./osNotifications") so Metro resolves
// osNotifications.native.js in the app; this default module is the web
// implementation and preserves the exact behavior the hook used to have
// inline: the browser Notification API, its permission strings, and no
// OS-level scheduling (web reminders live in the in-game inbox only).
export const osNotifications={
 initialPermission:()=>typeof Notification!=="undefined"?Notification.permission:"unsupported",
 // Web permission is readable synchronously, so there is nothing to
 // hydrate after mount.
 hydratePermission:async()=>null,
 requestPermission:async()=>{
  if(typeof Notification==="undefined")return {permission:"unsupported",granted:false};
  try{
   const permission=await Notification.requestPermission();
   return {permission,granted:permission==="granted"};
  }catch{
   return {granted:false,error:"Browser notification permission was not granted."};
  }
 },
 showTest:async()=>{
  if(typeof Notification==="undefined"||Notification.permission!=="granted")return {shown:false};
  try{
   new Notification("Puppy Clicker",{body:"Your browser notifications are working."});
   return {shown:true};
  }catch{
   return {error:"This browser cannot display a notification here. The test message is in your in-game inbox."};
  }
 },
 // Browsers have no system-settings page for site permissions; the hook
 // falls back to requestPermission, exactly as before.
 openSettings:null,
 // No OS-level scheduling on web: reminderPlan still drives the in-game
 // inbox through the hook's check timer.
 syncSchedule:async()=>{},
};
