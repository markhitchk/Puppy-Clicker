import test from "node:test";
import assert from "node:assert/strict";
import {
 COOKIE_CHOICE_KEY,COOKIE_CONSENT_VERSION,COOKIE_POLICY_VERSION,
 readCookieChoice,saveCookieChoice,clearCookieChoice,
 canPersistCustomization,globalPrivacyControlEnabled
} from "../src/privacy/cookiePreferences.js";
import {clearSelectedWebsiteData} from "../src/privacy/clearWebsiteData.js";
import {
 WEB_PREFERENCES_KEY,WEB_PREFERENCE_DEFAULTS,
 loadWebPreferences,saveWebPreferences,resetVolatileWebPreferences
} from "../src/game/web/preferences.js";
import {LANGUAGE_KEY} from "../src/lib/communityI18n.js";
import {privacyApi} from "../src/privacy/privacyClient.js";

function createStorage(seed={}){
 const map=new Map(Object.entries(seed));
 return {
  map,getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,String(value)),
  removeItem:key=>map.delete(key),key:index=>[...map.keys()][index]??null,
  get length(){return map.size;}
 };
}
test("only necessary keeps encrypted session entries and removes optional customizations",()=>{
 const box=createStorage({
  [WEB_PREFERENCES_KEY]:'{"themeMode":"light"}',[LANGUAGE_KEY]:"es",
  "sb-foo-auth-token":"puppy-auth-aesgcm-v1:SECRET",
  "unrelated-not-ours":"keep"
 });
 const choice=saveCookieChoice(false,box);
 assert.equal(choice?.functional,false);
 assert.equal(choice?.essential,true);
 assert.equal(choice?.analytics,false);
 assert.equal(choice?.advertising,false);
 assert.equal(box.getItem(WEB_PREFERENCES_KEY),null);
 assert.equal(box.getItem(LANGUAGE_KEY),null);
 assert.equal(box.getItem("sb-foo-auth-token"),"puppy-auth-aesgcm-v1:SECRET");
 assert.equal(box.getItem("unrelated-not-ours"),"keep");
 assert.equal(canPersistCustomization(box),false);
 assert.deepEqual(readCookieChoice(box),choice);
});
test("legacy preferences are respected until an explicit choice, then optional saving is opt-in",()=>{
 const storage=createStorage({[WEB_PREFERENCES_KEY]:JSON.stringify(WEB_PREFERENCE_DEFAULTS)});
 assert.equal(canPersistCustomization(storage),true);
 assert.equal(readCookieChoice(storage),null);
 saveCookieChoice(false,storage);
 assert.equal(canPersistCustomization(storage),false);
 saveCookieChoice(true,storage);
 assert.equal(canPersistCustomization(storage),true);
});
test("new visitors without consent never persist new customizations",()=>{
 const prior=globalThis.localStorage;
 const storage=createStorage();
 globalThis.localStorage=storage;
 try{
  resetVolatileWebPreferences();
  assert.equal(canPersistCustomization(),false);
  assert.equal(saveWebPreferences({...WEB_PREFERENCE_DEFAULTS,themeMode:"light"}),true);
  assert.equal(storage.getItem(WEB_PREFERENCES_KEY),null);
  assert.equal(loadWebPreferences().themeMode,"light");
  resetVolatileWebPreferences();
  assert.equal(loadWebPreferences().themeMode,WEB_PREFERENCE_DEFAULTS.themeMode);
  saveCookieChoice(true);
  assert.equal(saveWebPreferences({...WEB_PREFERENCE_DEFAULTS,themeMode:"light"}),true);
  // Player Cache v2: persisted in the bootstrap mirror + pc:v2 store,
  // not the legacy key.
  assert.equal(storage.getItem(WEB_PREFERENCES_KEY),null);
  assert.ok((storage.getItem("pc:v2:bootstrap")||"").includes('"light"'));
 }finally{resetVolatileWebPreferences();if(prior===undefined)delete globalThis.localStorage;else globalThis.localStorage=prior;}
});
test("malformed cookie records cannot enable unused trackers",()=>{
 const storage=createStorage({[COOKIE_CHOICE_KEY]:JSON.stringify({
  version:1,functional:true,analytics:true,advertising:true,savedAt:0
 })});
 const choice=readCookieChoice(storage);
 assert.equal(choice?.functional,true);
 assert.equal(choice?.analytics,false);
 assert.equal(choice?.advertising,false);
 storage.setItem(COOKIE_CHOICE_KEY,"not json");
 assert.equal(readCookieChoice(storage),null);
 assert.equal(clearCookieChoice(storage),true);
});
test("selective clear only touches known keys, never queued gameplay or unrelated storage",async()=>{
 const notification1="puppy-clicker-notification-ui:v1:abc";
 const storage=createStorage({
  [WEB_PREFERENCES_KEY]:"{}",[LANGUAGE_KEY]:"es",
  [notification1]:"{read:true}","sb-x-auth-token":"sealed",
  "puppy-clicker-gameplay-cache":"KEEP_PROGRESS",
  "puppy_android_install_last_seen_v1":"123",
  [COOKIE_CHOICE_KEY]:JSON.stringify({version:1,functional:true})
 });
 const cleared=await clearSelectedWebsiteData(["customization","notificationDisplay","appReminder","cookieDecision"],{storage});
 assert.equal(cleared.length,4);
 assert.equal(storage.getItem(WEB_PREFERENCES_KEY),null);
 assert.equal(storage.getItem(LANGUAGE_KEY),null);
 assert.equal(storage.getItem(notification1),null);
 assert.equal(storage.getItem("puppy_android_install_last_seen_v1"),null);
 assert.equal(storage.getItem(COOKIE_CHOICE_KEY),null);
 assert.equal(storage.getItem("sb-x-auth-token"),"sealed");
 assert.equal(storage.getItem("puppy-clicker-gameplay-cache"),"KEEP_PROGRESS");
 assert.equal(storage.map.size,2);
});
test("clearing login invokes Supabase local signout, never global revocation",async()=>{
 const storage=createStorage({"sb-foo-auth-token":"sealed","puppy-web-discord-pkce-pending-v3":"pending"});
 let scope=null;
 const auth={signOut:async options=>{scope=options.scope;storage.removeItem("sb-foo-auth-token");return {error:null};}};
 await clearSelectedWebsiteData(["login"],{auth,storage,temporary:createStorage()});
 assert.equal(scope,"local");
 assert.equal(storage.getItem("sb-foo-auth-token"),null);
 assert.equal(storage.getItem("puppy-web-discord-pkce-pending-v3"),null);
});
test("failed signout does not silently remove a valid auth session",async()=>{
 const storage=createStorage({"sb-foo-auth-token":"sealed",[WEB_PREFERENCES_KEY]:"original"});
 const auth={signOut:async()=>({error:new Error("offline")})};
 await assert.rejects(clearSelectedWebsiteData(["login","customization"],{auth,storage}),/SIGN_OUT_FAILED/);
 assert.equal(storage.getItem("sb-foo-auth-token"),"sealed");
 assert.equal(storage.getItem(WEB_PREFERENCES_KEY),"original");
 await assert.rejects(clearSelectedWebsiteData([], {storage}),/SELECT_DATA_CATEGORY/);
});

test("saved choices carry a v2 consent receipt with policy version and timestamp",()=>{
 const storage=createStorage();
 const before=Date.now();
 const choice=saveCookieChoice(true,storage);
 assert.equal(choice.consentVersion,2);
 assert.equal(choice.version,COOKIE_CONSENT_VERSION);
 assert.equal(choice.policyVersion,COOKIE_POLICY_VERSION);
 assert.equal(COOKIE_POLICY_VERSION,3);
 assert.ok(choice.savedAt>=before);
 assert.equal(choice.needsReview,false);
 assert.deepEqual(readCookieChoice(storage),choice);
});
test("v1 choice migrates forward for review without wiping the functional preference",()=>{
 const storage=createStorage({
  [COOKIE_CHOICE_KEY]:JSON.stringify({version:1,functional:true,savedAt:123}),
  [WEB_PREFERENCES_KEY]:'{"themeMode":"light"}'
 });
 const choice=readCookieChoice(storage);
 assert.equal(choice.functional,true);
 assert.equal(choice.consentVersion,1);
 assert.equal(choice.policyVersion,null);
 assert.equal(choice.savedAt,123);
 assert.equal(choice.needsReview,true);
 // Existing functional value stays applied until the player saves again.
 assert.equal(canPersistCustomization(storage,{}),true);
 assert.equal(storage.getItem(WEB_PREFERENCES_KEY),'{"themeMode":"light"}');
 // Reading never rewrites the stored receipt.
 assert.equal(JSON.parse(storage.getItem(COOKIE_CHOICE_KEY)).version,1);
 // Keeping the same choice writes a fresh v2 receipt, preference intact.
 const kept=saveCookieChoice(choice.functional,storage);
 assert.equal(kept.consentVersion,2);
 assert.equal(kept.needsReview,false);
 assert.equal(storage.getItem(WEB_PREFERENCES_KEY),'{"themeMode":"light"}');
});
test("v1 necessary-only choice also needs review and stays off",()=>{
 const storage=createStorage({[COOKIE_CHOICE_KEY]:JSON.stringify({version:1,functional:false,savedAt:5})});
 const choice=readCookieChoice(storage);
 assert.equal(choice.functional,false);
 assert.equal(choice.needsReview,true);
 assert.equal(canPersistCustomization(storage,{}),false);
});
test("Global Privacy Control stops new customization persistence without deleting saved prefs",()=>{
 const storage=createStorage({[WEB_PREFERENCES_KEY]:'{"themeMode":"light"}'});
 saveCookieChoice(true,storage);
 const gpcNav={globalPrivacyControl:true};
 assert.equal(globalPrivacyControlEnabled(gpcNav),true);
 assert.equal(globalPrivacyControlEnabled({}),false);
 assert.equal(globalPrivacyControlEnabled({globalPrivacyControl:false}),false);
 assert.equal(canPersistCustomization(storage,gpcNav),false);
 assert.equal(canPersistCustomization(storage,{}),true);
 // GPC alone never deletes the saved choice or preferences.
 assert.equal(readCookieChoice(storage)?.functional,true);
 assert.equal(storage.getItem(WEB_PREFERENCES_KEY),'{"themeMode":"light"}');
});
test("privacyApi returns requests for list/create and full body for summary/export",async()=>{
 const client={auth:{getSession:async()=>({data:{session:{access_token:"token"}},error:null})}};
 const calls=[];
 const priorFetch=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{
  calls.push([url,JSON.parse(options.body)]);
  const action=JSON.parse(options.body).action;
  const body=action==="summary"?{ok:true,summary:{categories:[]}}
   :action==="export"?{ok:true,filename:"export.json",export:{account:{}}}
   :{ok:true,requests:[{requestId:"r1"}]};
  return {ok:true,status:200,json:async()=>body};
 };
 try{
  assert.deepEqual(await privacyApi(client,"list"),[{requestId:"r1"}]);
  assert.deepEqual(await privacyApi(client,"create",{type:"access"}),[{requestId:"r1"}]);
  assert.deepEqual((await privacyApi(client,"summary")).summary,{categories:[]});
  const exported=await privacyApi(client,"export");
  assert.equal(exported.filename,"export.json");
  assert.deepEqual(exported.export,{account:{}});
  assert.deepEqual(calls.map(([,body])=>body.action),["list","create","summary","export"]);
 }finally{globalThis.fetch=priorFetch;}
});
test("privacyApi surfaces HTTP status so export can show the rate-limit state",async()=>{
 const client={auth:{getSession:async()=>({data:{session:{access_token:"token"}},error:null})}};
 const priorFetch=globalThis.fetch;
 globalThis.fetch=async()=>({ok:false,status:429,json:async()=>({ok:false,error:"EXPORT_RATE_LIMITED"})});
 try{
  await assert.rejects(privacyApi(client,"export"),error=>{
   assert.equal(error.status,429);
   assert.equal(error.code,"EXPORT_RATE_LIMITED");
   return true;
  });
 }finally{globalThis.fetch=priorFetch;}
});
