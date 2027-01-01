import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import roster from "../src/data/roster.js";
import {LEGACY_V6_PUPPIES} from "../src/game/src/engine/rosterV6.js";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("public roster uses published roster metadata rather than hardcoded placeholder puppies",()=>{
 const gallery=read("src/pages/MeetPuppies.jsx");
 assert.match(gallery,/import roster from "\.\.\/data\/roster\.js"/);
 assert.match(gallery,/LEGACY_V6_PUPPIES/);
 assert.doesNotMatch(gallery,/\.filter\(p=>p\.group!=="test"\)/);
 assert.match(gallery,/Object\.keys\(PUPPY_IMAGES\)/);
 assert.match(gallery,/\["test","Test puppies"\]/);
 // Test puppies stay in the full roster (not filtered); home preview features obtainable pups.
 assert.doesNotMatch(gallery,/featuredIds=\[[^\]]*(dev_pup|crash_dummy)/);
 const card=read("src/components/PuppyCollectionCard.jsx");
 assert.match(gallery,/<PuppyCollectionCard puppy=\{p\}/);
 assert.match(card,/import PuppyArtwork from ['"]\.\.\/game\/web\/PuppyArtwork\.jsx['"]/);
 assert.match(card,/<PuppyArtwork[^>]*id=\{puppy\.id\}/);
 assert.match(card,/size=\{215\} lazy/);
 assert.match(gallery,/\/assets\/transparent\/\$1/);
 assert.doesNotMatch(gallery,/<img[^>]+src=\{[^}]*p\.image/);
 assert.match(gallery,/Search puppies/);
 assert.ok(roster.some(p=>p.id==="classic")&&roster.some(p=>p.id==="v2_frost"));
 assert.ok(LEGACY_V6_PUPPIES.some(p=>p.id==="classic"&&p.description));
});

test("site routing exposes puppy roster and explicit 400 and 404 errors",()=>{
 const app=(read("src/App.jsx")+read("src/components/SiteHeader.jsx")+read("src/components/SiteFooter.jsx")+read("src/pages/Home.jsx")+read("src/pages/InfoPages.jsx")+read("src/account/AccountDashboard.jsx"));
 assert.match(app,/href="\/pupdex"/);
 assert.match(app,/"pupdex":/);
 assert.match(app,/<MeetPuppies preview\/>/);
 assert.match(app,/"error":\(\)=><WebErrorPage/);
 assert.ok(app.includes('["/","home"]'));
 assert.match(app,/errorRoute\?Number\(errorRoute\[1\]\):404/);
 const errors=read("src/pages/WebErrorPage.jsx");
 for(const code of [400,401,403,404,408,409,429,500,502,503,504])
  assert.match(errors,new RegExp(" "+code+":\\{title:"));
 assert.doesNotMatch(errors,/\.stack|service_role|session\.access_token/);
});

test("sign-in and sign-up use standard browser password manager autofill semantics",()=>{
 const signIn=read("src/game/web/AccountGate.jsx");
 const register=read("src/account/WebRegister.jsx");
 assert.match(signIn,/autoComplete="on"/);
 assert.match(signIn,/name="username" autoComplete="username"/);
 assert.match(signIn,/name="password" autoComplete="current-password"/);
 assert.match(signIn,/type="submit"/);
 assert.match(register,/name="username" autoComplete="username"/);
 assert.match(register,/name="new-password" autoComplete="new-password"/);
 assert.match(register,/name="email" autoComplete="email"/);
});

test("loading phases use one branded component without fake progress",()=>{
 const gate=read("src/game/web/AccountGate.jsx");
 const native=read("src/game/App.jsx");
 const page=(read("src/App.jsx")+read("src/components/SiteHeader.jsx")+read("src/components/SiteFooter.jsx")+read("src/pages/Home.jsx")+read("src/pages/InfoPages.jsx")+read("src/account/AccountDashboard.jsx"));
 const loading=read("src/components/WebLoading.jsx");
 assert.match(gate,/const screen=hasPuppyDiscordCallback\(\)\?"callback"/);
 assert.match(gate,/<WebLoading[^>]*screen=\{screen\}/);
 assert.match(native,/<WebLoading key="progress" screen="progress"\/>/);
 assert.match(native,/<WebLoading key="play" screen="play" compact\/>/);
 assert.match(page,/<WebLoading key="callback" screen="callback"\/>/);
 // The bar eases toward the next real milestone but is capped below it
 // until that step actually completes (8971011), so it never fakes completion.
 assert.match(loading,/fraction >= 1 \? 1/);
 assert.match(loading,/Math\.min\(0\.99/);
 assert.doesNotMatch(loading,/progress=100|progress:\s*100/);
 assert.match(loading,/role="status"/);
});

test("legacy register URL canonicalizes to /account and retains registration mode",()=>{
 const app=(read("src/App.jsx")+read("src/components/SiteHeader.jsx")+read("src/components/SiteFooter.jsx")+read("src/pages/Home.jsx")+read("src/pages/InfoPages.jsx")+read("src/account/AccountDashboard.jsx")),gate=read("src/game/web/AccountGate.jsx");
 assert.match(app,/replaceState\?\./);
 assert.match(app,/\/account\?mode=register/);
 assert.match(gate,/get\("mode"\)==="register"/);
});


test("published catalog keeps both crash test puppies as well as developers and V2 pups",()=>{
 const catalog=read("src/data/roster.js");
 const gallery=read("src/pages/MeetPuppies.jsx");
 for(const id of ["test_v1_crash_dummy","test_v2_crash_dummy","v2_dev_pup","v2_rory"]){
  assert.match(catalog,new RegExp('id: "'+id+'"'));
 }
 assert.match(gallery,/p\.group==="test"\?"Test puppies"/);
});

test("desktop and mobile play retain roster switching with a desktop-only yard scene",()=>{
 const platform=read("src/game/web/WebsiteDesign.jsx");
 const play=read("src/game/App.jsx");
 assert.doesNotMatch(platform,/platform-arrow|onPrevious|onNext/);
 assert.doesNotMatch(play,/cycle\(-1\)|cycle\(1\)|onPrevious=\{|onNext=\{/);
 // Roster switching is an RN Pressable (testID switch-puppy-action) that
 // opens the roster: in the platform name block on mobile, and in the
 // identity block on desktop.
 // The Play switch controls were removed on purpose (20965e7, 1c3ae26);
 // roster switching lives in the Puppies tab.
 assert.doesNotMatch(platform,/switch-puppy-action/);
 assert.doesNotMatch(play,/switch-puppy-action/);
 assert.match(play,/tabs:\['roster'\]/);
 // The desktop yard scene is the Play root's ImageBackground (RN port of
 // the former CSS background), rendered only in the desktop branch.
 assert.match(play,/ImageBackground source=\{\{uri:'\/assets\/scenes\/night-yard-v1\.webp'\}\}/);
 // The Play render path is React Native primitives only (phase-3 port):
 // no DOM tags, className or onClick between DailyGoalCard and CareScreen.
 const playPath=play.slice(play.indexOf('function DailyGoalCard'),play.indexOf('function CareScreen'));
 assert.doesNotMatch(playPath,/className=|onClick=|<(section|div|span|button|article|aside)\b/);
});
