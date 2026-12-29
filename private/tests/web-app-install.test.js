import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
  WEB_APP_INSTALL_COOLDOWN_MS,
  WEB_APP_INSTALL_LAST_SEEN,
  WEB_APP_INSTALL_PERMANENTLY_DISMISSED,
  createPwaInstallCapture,
  isAndroidPhone,
  isStandaloneDisplay,
  shouldShowWebAppInstall,
} from "../src/lib/pwaInstall.js";
import {PLAYER_CACHE_BY_ID} from "../src/storage/playerCacheRegistry.js";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

const storage = () => {
  const data = new Map();
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
};

test("Android phone detection does not catch desktop or tablets without mobile hints",()=>{
  assert.equal(isAndroidPhone("Mozilla/5.0 (Linux; Android 16; SM-A176U1) AppleWebKit Mobile Safari"),true);
  assert.equal(isAndroidPhone("Mozilla/5.0 (Linux; Android 14; Pixel C) Safari"),false);
  assert.equal(isAndroidPhone("Mozilla/5.0 (Windows NT 10.0) Chrome"),false);
  assert.equal(isAndroidPhone("Android tablet",true),true);
});

test("Web App offer cools down for three days and permanent dismissal wins",()=>{
  const s=storage(), now=1_800_000_000_000;
  assert.equal(shouldShowWebAppInstall(s,now),true);
  s.setItem(WEB_APP_INSTALL_LAST_SEEN,now);
  assert.equal(shouldShowWebAppInstall(s,now + 3600000),false);
  assert.equal(shouldShowWebAppInstall(s,now + WEB_APP_INSTALL_COOLDOWN_MS),true);
  // Every dismissal shape Player Cache migration has ever produced.
  for(const value of ["1",1,true]){
    const dismissed=storage();
    dismissed.setItem(WEB_APP_INSTALL_PERMANENTLY_DISMISSED,value);
    assert.equal(shouldShowWebAppInstall(dismissed,now + WEB_APP_INSTALL_COOLDOWN_MS*2),false,String(value));
  }
});

test("dismissing the old Android offer does not hide the Web App offer",()=>{
  const s=storage();
  s.setItem("puppy_android_install_no_thanks_v1","1");
  s.setItem("puppy_android_install_last_seen_v1",String(Date.now()));
  assert.equal(shouldShowWebAppInstall(s),true);
  // New keys are registered syncCritical; legacy keys stay registered
  // so migration and Privacy Center clearing still cover them.
  for(const id of ["webAppInstallLastSeen","webAppInstallDismissed",
   "androidBannerLastSeen","androidBannerDismissed"]){
    assert.equal(PLAYER_CACHE_BY_ID[id].syncCritical,true,id);
    assert.equal(PLAYER_CACHE_BY_ID[id].category,"appReminder",id);
  }
  const clear=read("src/privacy/clearWebsiteData.js");
  assert.match(clear,/pc:v2:webAppInstallDismissed/);
  assert.match(clear,/pc:v2:androidBannerDismissed/);
});

test("standalone display modes hide the offer",()=>{
  assert.equal(isStandaloneDisplay({displayModes:["standalone"]}),true);
  assert.equal(isStandaloneDisplay({displayModes:["fullscreen"]}),true);
  assert.equal(isStandaloneDisplay({displayModes:["minimal-ui"]}),true);
  assert.equal(isStandaloneDisplay({navigatorStandalone:true}),true);
  assert.equal(isStandaloneDisplay({displayModes:["browser"]}),false);
  assert.equal(isStandaloneDisplay(),false);
  const banner=read("src/components/WebAppInstallBanner.jsx");
  assert.match(banner,/!install\.installed && !currentStandaloneDisplay\(\)/);
});

const fakeTarget=()=>{
  const handlers=new Map();
  return {
    handlers,
    addEventListener:(name,fn)=>handlers.set(name,[...(handlers.get(name)||[]),fn]),
    fire:(name,event)=>{for(const fn of handlers.get(name)||[])fn(event);},
  };
};
const installEvent=outcome=>({
  prevented:false,
  promptCalls:0,
  preventDefault(){this.prevented=true;},
  async prompt(){this.promptCalls++;},
  userChoice:Promise.resolve({outcome}),
});

test("capture is idempotent and prompt outcomes are single-use",async()=>{
  const capture=createPwaInstallCapture();
  const target=fakeTarget();
  assert.equal(capture.attach(target),true);
  assert.equal(capture.attach(target),false); // no double registration
  assert.equal(target.handlers.get("beforeinstallprompt").length,1);
  assert.equal(await capture.promptInstall(),"unavailable");

  let notices=0;
  const unsub=capture.subscribe(()=>notices++);
  const accepted=installEvent("accepted");
  target.fire("beforeinstallprompt",accepted);
  assert.equal(accepted.prevented,true); // browser mini-infobar suppressed
  assert.equal(capture.getSnapshot().promptAvailable,true);
  assert.equal(await capture.promptInstall(),"accepted");
  assert.equal(accepted.promptCalls,1);
  assert.equal(capture.getSnapshot().promptAvailable,false);
  assert.equal(await capture.promptInstall(),"unavailable"); // single-use
  assert.ok(notices>=2);
  unsub();

  const dismissed=installEvent("dismissed");
  target.fire("beforeinstallprompt",dismissed);
  assert.equal(await capture.promptInstall(),"dismissed");

  const broken=installEvent("accepted");
  broken.prompt=async()=>{throw new Error("nope");};
  target.fire("beforeinstallprompt",broken);
  assert.equal(await capture.promptInstall(),"error");
  assert.equal(capture.getSnapshot().promptAvailable,false);
});

test("appinstalled clears the prompt and marks installed",async()=>{
  const capture=createPwaInstallCapture();
  const target=fakeTarget();
  capture.attach(target);
  target.fire("beforeinstallprompt",installEvent("accepted"));
  assert.equal(capture.getSnapshot().promptAvailable,true);
  target.fire("appinstalled",{});
  assert.deepEqual(capture.getSnapshot(),{promptAvailable:false,installed:true});
  assert.equal(await capture.promptInstall(),"unavailable");
});

test("popup is the only install offer and has no Play Store path",()=>{
  const banner=read("src/components/WebAppInstallBanner.jsx");
  assert.match(banner,/Install Puppy Clicker \[Web App\]/);
  assert.match(banner,/"Install Web App"/);
  assert.match(banner,/no Play Store download/);
  assert.match(banner,/Add to Home screen/); // manual fallback steps
  assert.match(banner,/setShowSteps\(true\)/);
  assert.doesNotMatch(banner,/play\.google\.com|Get the Android app|VITE_ANDROID_APP_URL/);
  // Capture starts at site entry, not after Player Cache init.
  assert.match(read("src/main.jsx"),/initPwaInstallCapture\(\)/);
  // QolNotices no longer runs a duplicate install notice.
  const qol=read("src/components/QolNotices.jsx");
  assert.doesNotMatch(qol,/beforeinstallprompt|installEvent/);
  assert.match(qol,/Getting started/);
  assert.match(qol,/Performance Mode/);
  // Mounted in the old banner's slot; installed name says [Web App]
  // in both manifest fields and the iOS home-screen title.
  const app=read("src/App.jsx");
  assert.match(app,/import WebAppInstallBanner from "\.\/components\/WebAppInstallBanner\.jsx"/);
  assert.match(app,/<WebAppInstallBanner\/>/);
  const manifest=JSON.parse(read("../public/manifest.webmanifest"));
  assert.equal(manifest.name,"Puppy Clicker [Web App]");
  assert.equal(manifest.short_name,"Puppy Clicker [Web App]");
  // Opens on the homepage, not straight into /play (Mark, Dec 29).
  assert.equal(manifest.start_url,"/");
  assert.equal(manifest.scope,"/");
  assert.equal(manifest.display,"standalone");
  assert.match(read("../index.html"),
    /apple-mobile-web-app-title" content="Puppy Clicker \[Web App\]"/);
});
