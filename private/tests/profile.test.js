import test from "node:test";
import assert from "node:assert/strict";
import {
 validUsername,escapeIlike,normalizeProfileRow,validateBio,xpLevel,
 ownedPetIds,extractStats,deriveAchievements,buildPublicProfile,
 validateProfileUpdate,ProfileError
} from "../../api/_lib/profileCore.js";
import {pagePreviewFor,isMetadataPath} from "../src/lib/pageMetadata.js";
import {readFileSync} from "node:fs";
const readSource=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

const catalog=Array.from({length:103},(_,i)=>({
 puppy_id:"pet_"+i,rarity:i===102?"unobtainable":"common"}));
const account={username:"harleytg",display_name:"HarleyTG",
 created_at:"2026-09-30T09:04:53.987369+00:00"};
const devValues={
 lifetime_treats:9000000013917092,player_xp_v1:250000,
 prestige_count_v6:999,total_taps:9000000439,
 unlocked_puppies:catalog.slice(0,102).map(p=>p.puppy_id),
 favorite_puppies:["pet_5","pet_102","pet_7"],
 puppy_style:"pet_5",puppy_name:"Dev Pup",
 achievement_rewarded_v1:["first_treat","level_hundred","treat_legend"]
};

test("username validation and ilike escaping",()=>{
 assert.equal(validUsername("harleytg"),true);
 assert.equal(validUsername("a.b-c_d"),true);
 assert.equal(validUsername(""),false);
 assert.equal(validUsername("bad name"),false);
 assert.equal(validUsername("x".repeat(41)),false);
 assert.equal(escapeIlike("a%b_c"),"a\\%b\\_c");
});

test("every account has a profile with no row and no save",()=>{
 // No customization row, never played this site: virtual defaults,
 // empty stats/collection, nothing fabricated.
 const profile=buildPublicProfile({account,row:null,values:{},
  catalog,boundIds:[],avatarUrl:null,online:true});
 assert.equal(profile.username,"harleytg");
 assert.equal(profile.bio,"");
 assert.equal(profile.banner,"classic");
 assert.equal(profile.theme,"cyan");
 assert.equal(profile.stats.lifetimeTreats,0);
 assert.equal(profile.stats.level,1);
 assert.equal(profile.collection.owned,0);
 assert.equal(profile.collection.total,103);
 assert.deepEqual(profile.collection.favorites,[]);
 assert.equal(profile.collection.featured,null);
 assert.deepEqual(profile.achievements.unlocked,[]);
 assert.equal("activity" in profile,false);
 assert.equal("online" in profile,false);
});

test("real dev-maxed data: level, huge numbers, 102/103",()=>{
 const profile=buildPublicProfile({account,row:null,values:devValues,
  catalog,boundIds:[],avatarUrl:"https://example.com/a.png",online:false});
 assert.equal(profile.stats.playerXp,250000);
 assert.equal(profile.stats.level,100);
 assert.equal(profile.stats.prestige,999);
 assert.equal(profile.stats.lifetimeTreats,9000000013917092);
 assert.equal(profile.collection.owned,102);
 assert.equal(profile.collection.total,103);
 // Favorite not owned (pet_102) is filtered out.
 assert.deepEqual(profile.collection.favorites.map(f=>f.id),["pet_5","pet_7"]);
 assert.equal(profile.collection.featured.id,"pet_5");
 assert.equal(profile.collection.featured.name,"Dev Pup");
 const ids=profile.achievements.unlocked.map(a=>a.id);
 assert.ok(ids.includes("level_hundred"));
 assert.ok(ids.includes("puppies_hundred"));
 assert.ok(profile.achievements.featured.length<=3);
});

test("bound copies reconcile the owned count",()=>{
 const owned=ownedPetIds(devValues.unlocked_puppies,["pet_102","not_real"],
  catalog.map(p=>p.puppy_id));
 assert.equal(owned.size,103);
});

test("privacy sections are omitted, private profile is unavailable",()=>{
 const row={privacy_stats:false,privacy_collection:false,
  privacy_achievements:false,privacy_activity:true,privacy_online:true};
 const profile=buildPublicProfile({account,row,values:devValues,
  catalog,boundIds:[],avatarUrl:null,online:true});
 assert.equal("stats" in profile,false);
 assert.equal("collection" in profile,false);
 assert.equal("achievements" in profile,false);
 assert.equal(profile.online,true);
 assert.ok(Array.isArray(profile.activity)&&profile.activity.length>0);
 assert.equal(buildPublicProfile({account,
  row:{privacy_profile:false},values:devValues,catalog,boundIds:[]}),null);
});

test("bio validation rejects links and markup",()=>{
 assert.equal(validateBio("  hello   pack "),"hello pack");
 assert.throws(()=>validateBio("see https://example.com"),
  e=>e instanceof ProfileError&&e.code==="BIO_LINKS_NOT_ALLOWED");
 assert.throws(()=>validateBio("visit example.gg"),
  e=>e.code==="BIO_LINKS_NOT_ALLOWED");
 assert.throws(()=>validateBio("<b>hi</b>"),e=>e.code==="BIO_INVALID");
 assert.throws(()=>validateBio("x".repeat(281)),e=>e.code==="BIO_TOO_LONG");
});

test("owner update validation enforces owned/unlocked",()=>{
 const ownedIds=new Set(["pet_5"]);
 const unlockedIds=new Set(["first_treat"]);
 const base={bio:"hi",banner:"stars",theme:"pink",featuredPetId:"pet_5",
  featuredAchievements:["first_treat"],
  privacy:{profile:true,stats:true,collection:true,achievements:true,
   activity:false,online:false}};
 const value=validateProfileUpdate(base,{ownedIds,unlockedIds});
 assert.equal(value.featured_pet_id,"pet_5");
 assert.equal(value.privacy_activity,false);
 assert.throws(()=>validateProfileUpdate(
  {...base,featuredPetId:"pet_9"},{ownedIds,unlockedIds}),
  e=>e.code==="FEATURED_PET_NOT_OWNED");
 assert.throws(()=>validateProfileUpdate(
  {...base,featuredAchievements:["level_hundred"]},{ownedIds,unlockedIds}),
  e=>e.code==="FEATURED_ACHIEVEMENTS_INVALID");
 assert.throws(()=>validateProfileUpdate(
  {...base,banner:"custom"},{ownedIds,unlockedIds}),
  e=>e.code==="BANNER_INVALID");
 assert.throws(()=>validateProfileUpdate(
  {...base,privacy:{...base.privacy,online:"yes"}},{ownedIds,unlockedIds}),
  e=>e.code==="PRIVACY_INVALID");
});

test("level math and stats guards",()=>{
 assert.equal(xpLevel(0),1);
 assert.equal(xpLevel(250000),100);
 assert.equal(xpLevel(999999999),100);
 assert.equal(xpLevel("nope"),1);
 const stats=extractStats({lifetime_treats:-5,player_xp_v1:1.5},3,103);
 assert.equal(stats.lifetimeTreats,0);
 assert.equal(stats.playerXp,0);
 assert.equal(stats.petsOwned,3);
});

test("achievement derivation uses progress and rewarded ids",()=>{
 const unlocked=deriveAchievements(
  {lifetime_treats:1500,achievement_rewarded_v1:["casino_250"]},0);
 const ids=unlocked.map(a=>a.id);
 assert.ok(ids.includes("puppy_pro"));
 assert.ok(ids.includes("casino_250"));
 assert.ok(!ids.includes("treat_hoard"));
});

test("profile metadata routes",()=>{
 const preview=pagePreviewFor("/u/harleytg");
 assert.equal(preview.status,200);
 assert.equal(preview.noindex,false);
 assert.equal(preview.title,"@harleytg | Puppy Clicker");
 assert.match(preview.description,/Puppy Clicker Paw ID profile: puppies, stats and achievements/);
 assert.equal(pagePreviewFor("/account/profile").title,"Customize Profile | Puppy Clicker");
 assert.equal(pagePreviewFor("/account/profile").noindex,true);
 // Kitty parity: bad names still serve 200 with noindex, dotted names are pages.
 const bad=pagePreviewFor("/u/bad name!");
 assert.equal(bad.status,200);
 assert.equal(bad.noindex,true);
 assert.equal(isMetadataPath("/u/a.b"),true);
});

test("profile UI matches the Kitty Tap template (Puppy wording)",()=>{
 const pub=readSource("src/pages/PublicProfile.jsx");
 for(const marker of ["profile-hero","profile-banner-","profile-identity",
   "profile-avatar-ring","profile-online-dot","profile-bio-empty",
   "Puppy Clicker stats","Puppy collection","Featured puppy",
   "Favorite puppies","profile-favorite-grid","profile-achievement-list",
   "profile-featured-tag","profile-milestone-list","WebEmptyState",
   "Meet the puppies","Play Puppy Clicker","PuppyCollectionCard"])
  assert.ok(pub.includes(marker),"PublicProfile missing "+marker);
 const settings=readSource("src/pages/ProfileSettings.jsx");
 for(const marker of ["PAW ID · PROFILE","Customize profile",
   "puppy-clicker.vercel.app/u/","profile-settings-form","profile-picker",
   "profile-banner-swatch","profile-theme-swatch","profile-theme-dot",
   "Automatic (your active puppy)","profile-achievement-picker",
   "profile-success","profile-alert","useMyProfile"])
  assert.ok(settings.includes(marker),"ProfileSettings missing "+marker);
 const privacy=readSource("src/pages/ProfilePrivacySection.jsx");
 for(const marker of ["privacy-consent-row","privacy-switch",
   "Shown on your profile","Customize profile","View public profile",
   "PROFILE_PRIVACY_TOGGLES"])
  assert.ok(privacy.includes(marker),"ProfilePrivacySection missing "+marker);
 const css=readSource("src/styles/shared/profile.css");
 for(const marker of ["data-profile-theme","profile-banner-classic",
   "profile-stat-grid","profile-skeleton-banner","leaderboard-profile-link",
   'data-puppy-theme="light"'])
  assert.ok(css.includes(marker),"profile.css missing "+marker);
 for(const source of [pub,settings,privacy,css])
  assert.doesNotMatch(source,/kitty|catdex/i);
});

test("normalizeProfileRow defaults",()=>{
 const row=normalizeProfileRow(null);
 assert.equal(row.privacy_profile,true);
 assert.equal(row.privacy_activity,false);
 assert.equal(row.privacy_online,false);
});
