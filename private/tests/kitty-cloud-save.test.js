import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const {kittyCrossPlay}=await import(
 "../supabase/functions/paw-id-auth/kittyCrossPlay.ts");

// Minimal fake Supabase admin: only the query shapes kittyCrossPlay
// uses. Records every table/rpc touched so tests can prove Kitty
// routing never reaches Puppy tables.
function fakeAdmin({save=null,installation=null,insertConflict=false}={}){
 const state={save,insertCalls:[],tables:[],rpcs:[],prefs:null,updates:[]};
 class Q{
  constructor(table){this.table=table;this.filters={};state.tables.push(table);}
  select(){return this;}
  eq(k,v){this.filters[k]=v;return this;}
  is(){return this;} not(){return this;} order(){return this;} limit(){return this;}
  insert(row){this.pendingInsert=row;return this;}
  update(row){this.pendingUpdate=row;return this;}
  upsert(row){state.prefs=row;return Promise.resolve({error:null});}
  async maybeSingle(){
   if(this.table==="cateye_installations")
    return {data:installation,error:null};
   if(this.table==="paw_id_saves")return {data:state.save,error:null};
   if(this.table==="cat_player_preferences")
    return {data:state.prefs?{preferences:state.prefs.preferences,
     updated_at:state.prefs.updated_at}:null,error:null};
   return {data:null,error:null};
  }
  async single(){
   if(this.pendingInsert){
    state.insertCalls.push({table:this.table,row:this.pendingInsert});
    if(insertConflict)return {data:null,error:{code:"23505"}};
    state.save={...this.pendingInsert};
    return {data:state.save,error:null};
   }
   if(this.pendingUpdate){
    state.updates.push({table:this.table,row:this.pendingUpdate});
    return {data:{display_name:this.pendingUpdate.display_name},error:null};
   }
   return {data:null,error:null};
  }
  // Awaited update chains (parental-settings) resolve here.
  then(resolve){
   if(this.pendingUpdate)
    state.updates.push({table:this.table,row:this.pendingUpdate});
   resolve({error:null});
  }
 }
 return {state,
  from:table=>new Q(table),
  rpc:async(name,args)=>{
   state.rpcs.push(name);
   if(name==="cateye_web_fairplay_status")
    return {data:{status:"ok"},error:null};
   if(name==="cat_web_gameplay_receipt")
    return {data:{status:"unknown"},error:null};
   if(name==="cat_web_gameplay_commit"||name==="cat_rarity_reward_commit"){
    state.save={...state.save,revision:args.p_expected_revision+1,
     save_data:args.p_save_data,updated_at:new Date().toISOString()};
    return {data:{status:"saved",revision:state.save.revision},error:null};
   }
   return {data:null,error:null};
  }};
}
const androidAccount={id:"acct-1",player_uuid:"player-1",username:"harleytg",
 display_name:"HarleyTG",origin_platform:"android",
 active_installation_uuid:"inst-1",parental_settings:null,parental_pin:null};
const owner={id:"inst-1",player_uuid:"player-1",active:true,revoked_at:null};
const webAccount={...androidAccount,origin_platform:"web",
 active_installation_uuid:null};

test("android Paw ID with no Kitty save seeds writable default on cloud-save-read",async()=>{
 const admin=fakeAdmin({installation:owner});
 const out=await kittyCrossPlay(admin,androidAccount,{action:"cloud-save-read"});
 assert.equal(out.verified,true);
 assert.equal(out.cloud.exists,true);
 assert.equal(out.cloud.revision,1);
 const save=JSON.parse(out.cloud.saveJson);
 assert.equal(save.format,"kitty-clicker-cloud-save");
 const values=save.stores.kitty_clicker_save.values;
 assert.deepEqual(values.unlocked_kitties,
  ["classic","golden","poodle","spotty"]);
 assert.equal(values.treats,0);
 assert.equal(admin.state.insertCalls.length,1);
 const row=admin.state.insertCalls[0].row;
 assert.equal(admin.state.insertCalls[0].table,"paw_id_saves");
 assert.equal(row.origin_platform,"android");
 assert.equal(row.installation_uuid,"inst-1");
 assert.equal(row.revision,1);assert.equal(row.generation,1);
 assert.equal(row.save_schema,1);
 assert.match(row.payload_hash_sha256,/^[0-9a-f]{64}$/);
 // Second read returns the seeded row, never re-seeds/overwrites.
 const again=await kittyCrossPlay(admin,androidAccount,{action:"cloud-save-read"});
 assert.equal(again.cloud.revision,1);
 assert.equal(admin.state.insertCalls.length,1);
 assert.ok(!admin.state.tables.some(t=>t.startsWith("pup_")));
});

test("web-origin Paw ID with no Kitty save seeds web row",async()=>{
 const admin=fakeAdmin({});
 const out=await kittyCrossPlay(admin,webAccount,{action:"cloud-save-read"});
 assert.equal(out.cloud.exists,true);
 assert.equal(out.cloud.revision,1);
 const row=admin.state.insertCalls[0].row;
 assert.equal(row.origin_platform,"web");
 assert.equal(row.installation_uuid,null);
});

test("existing Kitty save is never overwritten by seeding",async()=>{
 const existing={player_uuid:"player-1",account_uuid:"acct-1",revision:42,
  generation:3,installation_uuid:"inst-1",origin_platform:"android",
  save_schema:1,updated_at:new Date().toISOString(),
  save_data:{format:"kitty-clicker-cloud-save",version:1,stores:{
   kitty_clicker_save:{values:{treats:777,unlocked_kitties:["classic"]},
    types:{}}}}};
 const admin=fakeAdmin({save:existing,installation:owner});
 const out=await kittyCrossPlay(admin,androidAccount,{action:"cloud-save-read"});
 assert.equal(out.cloud.revision,42);
 assert.equal(JSON.parse(out.cloud.saveJson)
  .stores.kitty_clicker_save.values.treats,777);
 assert.equal(admin.state.insertCalls.length,0);
});

test("seed race: insert conflict returns winner row, no overwrite",async()=>{
 const winner={player_uuid:"player-1",account_uuid:"acct-1",revision:5,
  generation:1,installation_uuid:null,origin_platform:"web",save_schema:1,
  updated_at:new Date().toISOString(),
  save_data:{format:"kitty-clicker-cloud-save",version:1,stores:{
   kitty_clicker_save:{values:{treats:9},types:{}}}}};
 // maybeSingle must see no row first, then the winner after conflict.
 const admin=fakeAdmin({insertConflict:true});
 let reads=0;const origFrom=admin.from;
 admin.from=table=>{const q=origFrom(table);
  if(table==="paw_id_saves"){const ms=q.maybeSingle.bind(q);
   q.maybeSingle=async()=>{reads++;return reads===1?{data:null,error:null}
    :{data:winner,error:null};};}
  return q;};
 const out=await kittyCrossPlay(admin,webAccount,{action:"cloud-save-read"});
 assert.equal(out.cloud.revision,5);
});

test("missing owner device still blocks seeding",async()=>{
 const admin=fakeAdmin({installation:null});
 await assert.rejects(
  kittyCrossPlay(admin,androidAccount,{action:"cloud-save-read"}),
  e=>e.code==="CAT_OWNER_DEVICE_UNAVAILABLE");
 assert.equal(admin.state.insertCalls.length,0);
});

test("gameplay tap commits through cat_web_gameplay_commit after seed",async()=>{
 const admin=fakeAdmin({installation:owner});
 await kittyCrossPlay(admin,androidAccount,{action:"cloud-save-read"});
 const out=await kittyCrossPlay(admin,androidAccount,
  {action:"gameplay",expectedRevision:1,intent:{type:"tap"},
   operationId:"123e4567-e89b-42d3-a456-426614174000"});
 assert.equal(out.saved,true);
 assert.equal(out.cloud.revision,2);
 const values=JSON.parse(out.cloud.saveJson)
  .stores.kitty_clicker_save.values;
 assert.ok(values.total_taps>=1);
 assert.ok(admin.state.rpcs.includes("cat_web_gameplay_commit"));
 assert.ok(admin.state.rpcs.every(n=>n.startsWith("cat_")||
  n.startsWith("cateye_")),admin.state.rpcs.join(","));
 assert.ok(!admin.state.tables.some(t=>t.startsWith("pup_")));
});

test("preferences use cat_player_preferences only",async()=>{
 const admin=fakeAdmin({installation:owner});
 const readOut=await kittyCrossPlay(admin,androidAccount,
  {action:"preferences-read"});
 assert.equal(readOut.preferences,null);
 const upd=await kittyCrossPlay(admin,androidAccount,
  {action:"preferences-update",updatedAt:Date.now(),
   preferences:{kittyAttentionNotifications:true}});
 assert.equal(upd.updated,true);
 assert.ok(admin.state.tables.includes("cat_player_preferences"));
 assert.ok(!admin.state.tables.includes("pup_player_preferences"));
});

test("routing: kitty origin to kittyCrossPlay + cat names, puppy intact",()=>{
 const web=read("../supabase/functions/paw-id-auth/web.ts");
 assert.match(web,/origin===KITTY_ORIGIN\s*\n?\s*\?await kittyCrossPlay/);
 assert.match(web,/:await crossPlay\(admin,account,body,sessionPolicy\)/);
 for(const name of ["cat_referral_claim","cat_system_notifications",
  "cateye_web_gate","cateye_web_fairplay_status","paw_id_saves",
  "cat_player_gift_inbox_sync","cat_reward_inbox"])
  assert.match(web,new RegExp(name),name);
 for(const name of ["pup_referral_claim","pup_system_notifications",
  "pupeye_web_gate","pup_account_saves"])
  assert.match(web,new RegExp(name),name);
 const kitty=read("../supabase/functions/paw-id-auth/kittyCrossPlay.ts");
 assert.doesNotMatch(kitty,/pup_account_saves|pup_player_preferences/);
 assert.doesNotMatch(kitty,/admin\.rpc\("pup_|admin\.rpc\("pupeye_/);
 assert.match(kitty,/newBetaKotlinSave\(\)/);
 // Seed body is server-generated; body save data is never read.
 assert.doesNotMatch(kitty,/body\.(save|saveData|save_data)/);
 assert.match(kitty,/_shared\/kitty\/beta-economy\.ts/);
});
