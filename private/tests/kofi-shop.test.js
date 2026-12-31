import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync,existsSync,statSync} from "node:fs";
import {
 KOFI_BOUND_DISCLOSURE,KOFI_PRODUCTS,KOFI_SELLABLE_PUPPIES,
 boundCopyText,kofiProductUrl,parseKofiMessage,sellablePuppyByName,
} from "../src/lib/kofiCatalog.js";
import {parseKofiBody} from "../../api/_lib/kofiWebhook.js";
import {transferText} from "../src/lib/puppyRarity.js";
import {
 ERASURE_STEPS,RETAINED_CATEGORIES,SUMMARY_CATEGORIES,buildExportDocument,
} from "../../api/_lib/privacyData.js";

const read=path=>readFileSync(new URL("../../"+path,import.meta.url),"utf8");
const migration=read("private/supabase/migrations/20261230120000_pup_kofi_shop.sql");

test("catalog: 5 packs + 5 rarity tiers at approved prices, no chips/tickets",()=>{
 assert.equal(KOFI_PRODUCTS.length,10);
 const byKey=Object.fromEntries(KOFI_PRODUCTS.map(p=>[p.key,p]));
 assert.equal(byKey.treats_jar.priceUsd,3);
 assert.equal(byKey.treats_sack.priceUsd,5);
 assert.equal(byKey.coin_purse.priceUsd,5);
 assert.equal(byKey.royal_pack.priceUsd,8);
 assert.equal(byKey.supporter_bundle.priceUsd,15);
 assert.deepEqual(
  ["puppy_common","puppy_uncommon","puppy_rare","puppy_epic","puppy_legendary"]
   .map(k=>[byKey[k].priceUsd,byKey[k].conversionCoins]),
  [[3,25],[4,40],[5,60],[8,100],[10,150]]);
 const grants=KOFI_PRODUCTS.flatMap(p=>p.grants||[]);
 assert.ok(grants.every(g=>!["casino_chips_v7","ticket"].includes(g.itemKey)));
 assert.ok(!JSON.stringify(KOFI_PRODUCTS).match(/casino|gacha ticket/i));
 // Purchased Treats are the spendable counter only, never lifetime.
 assert.ok(grants.filter(g=>g.itemKey.includes("treats"))
  .every(g=>g.itemKey==="treats"));
});


test("store: every product has live Ko-fi code, URL and picture",()=>{
 const codes=KOFI_PRODUCTS.map(p=>p.directLinkCode);
 assert.equal(new Set(codes).size,10);
 for(const product of KOFI_PRODUCTS){
  assert.match(product.directLinkCode,/^[a-z0-9]{10}$/);
  assert.equal(kofiProductUrl(product),"https://ko-fi.com/s/"+product.directLinkCode);
  assert.equal(product.image,"/assets/store/"+product.key+".svg");
  const file=new URL("../../public"+product.image,import.meta.url);
  assert.ok(existsSync(file)&&statSync(file).size>1000,product.key+" picture");
 }
 assert.equal(kofiProductUrl({}),null);
 const info=read("private/src/pages/InfoPages.jsx");
 assert.match(info,/export function StorePage/);
 assert.match(info,/kofi-store-grid/);
 assert.match(info,/Buy on Ko-fi/);
 assert.match(read("private/src/App.jsx"),/store/);
});

test("sellable pool: exactly 78 by rarity, excluded puppies absent",()=>{
 assert.equal(KOFI_SELLABLE_PUPPIES.length,78);
 const counts={};
 for(const p of KOFI_SELLABLE_PUPPIES)counts[p.rarity]=(counts[p.rarity]||0)+1;
 assert.deepEqual(counts,{common:17,uncommon:22,rare:24,epic:7,legendary:8});
 const ids=new Set(KOFI_SELLABLE_PUPPIES.map(p=>p.id));
 assert.equal(ids.size,78);
 for(const banned of ["classic","golden","poodle","spotty","v2_elf","v2_reindeer",
  "v2_countdown","v2_dev_pup","dev_pup","v2_discord_pup","v2_rory","rory"])
  assert.ok(!ids.has(banned),banned+" must not be sellable");
 assert.ok(KOFI_SELLABLE_PUPPIES.every(p=>!p.id.includes("test")&&!p.id.endsWith("_girl")));
 const total=KOFI_SELLABLE_PUPPIES.reduce((sum,p)=>sum+
  KOFI_PRODUCTS.find(x=>x.rarity===p.rarity).priceUsd,0);
 assert.equal(total,395);
});

test("migration seed mirrors the JS catalog exactly",()=>{
 for(const p of KOFI_SELLABLE_PUPPIES){
  const coins=KOFI_PRODUCTS.find(x=>x.rarity===p.rarity).conversionCoins;
  assert.ok(migration.includes(`('${p.id}','${p.name}','${p.rarity}',${coins})`),
   p.id+" seed row");
 }
 for(const product of KOFI_PRODUCTS)
  assert.ok(migration.includes(`('${product.key}',${product.priceUsd},`),
   product.key+" seed row");
});

test("message parser: exact fields only, missing stays null",()=>{
 assert.deepEqual(parseKofiMessage("Paw ID: some_user\nPuppy: Ice Cream"),
  {username:"some_user",puppyName:"Ice Cream"});
 // Legacy label from before the Paw ID rename still delivers.
 assert.deepEqual(parseKofiMessage("Pup Account: some_user\nPuppy: Ice Cream"),
  {username:"some_user",puppyName:"Ice Cream"});
 assert.deepEqual(parseKofiMessage("thanks!"),{username:null,puppyName:null});
 assert.deepEqual(parseKofiMessage(""),{username:null,puppyName:null});
 assert.equal(sellablePuppyByName("ice cream")?.id,"v2_ice_cream");
 assert.equal(sellablePuppyByName("v2_fox")?.name,"Fox");
 assert.equal(sellablePuppyByName("Rory"),null);
});

test("webhook body parser accepts every Vercel shape, rejects junk",()=>{
 const payload={message_id:"m1",type:"Shop Order",verification_token:"x"};
 assert.deepEqual(parseKofiBody({data:JSON.stringify(payload)}),payload);
 assert.deepEqual(parseKofiBody({data:payload}),payload);
 assert.deepEqual(parseKofiBody(JSON.stringify(payload)),payload);
 assert.deepEqual(
  parseKofiBody("data="+encodeURIComponent(JSON.stringify(payload))),payload);
 assert.throws(()=>parseKofiBody("not json"),/KOFI_PAYLOAD_INVALID/);
 assert.throws(()=>parseKofiBody([1,2]),/KOFI_PAYLOAD_INVALID/);
 assert.throws(()=>parseKofiBody(null),/KOFI_PAYLOAD_INVALID/);
});

test("bound wording is one shared string on every screen",()=>{
 assert.equal(boundCopyText({bound:true,tradeable:false}),
  "Account-bound · Bought on Ko-fi · Can't be traded or gifted");
 assert.match(boundCopyText({bound:true,tradeable:true}),/Bound copy \+ tradeable copy/);
 assert.equal(boundCopyText({bound:false,tradeable:true}),"");
 assert.equal(transferText({bound:false,giftable:true,tradeable:true},
  {bound:true,tradeable:false}),boundCopyText({bound:true,tradeable:false}));
 assert.match(KOFI_BOUND_DISCLOSURE,/can't be traded/);
 assert.match(KOFI_BOUND_DISCLOSURE,/refunded or charged back/);
});

test("webhook route: absorbed into gifts, VPN-exempt, still 4 functions",()=>{
 const apiFiles=readdirSync(new URL("../../api/",import.meta.url))
  .filter(name=>name.endsWith(".js")).sort();
 assert.deepEqual(apiFiles,["admin.js","chat.js","creator.js","gifts.js"]);
 const vercel=JSON.parse(read("vercel.json"));
 assert.ok(vercel.rewrites.some(r=>r.source==="/api/kofi-webhook"&&
  r.destination==="/api/gifts?svc=kofi"));
 const middleware=read("middleware.js");
 assert.match(middleware,/pathname==="\/api\/kofi-webhook"/);
 assert.match(read("api/gifts.js"),/svc==="kofi"/);
 assert.match(read("api/admin.js"),/kofi-/);
 // No token value anywhere in the new code; Vault name only.
 for(const path of ["api/_lib/kofiWebhook.js","api/_lib/kofiAdmin.js",
  "private/src/lib/kofiCatalog.js","private/src/admin/AdminKofiOrders.jsx"])
  assert.ok(!/verification_token\s*[:=]\s*["'][^"']+["']/.test(read(path)),path);
 assert.match(migration,/KOFI_VERIFICATION_TOKEN/);
 assert.match(migration,/vault\.decrypted_secrets/);
});

test("migration: idempotency, pending queue, fail-closed bound enforcement",()=>{
 assert.match(migration,/message_id text unique/);
 assert.match(migration,/kofi_transaction_id text unique/);
 assert.match(migration,/pup_kofi_orders_pending_idx/);
 assert.match(migration,/PURCHASED_ITEM_BOUND/);
 assert.match(migration,/kofi_exchange_guard/);
 assert.match(migration,/kofi_migration_union/);
 assert.match(migration,/pup_kofi_erasure_scrub/);
 assert.match(migration,/pup_rarity_gift_inner/);
 // Purchased Treats never touch lifetime_treats in the grant path.
 const grant=migration.slice(migration.indexOf("kofi_grant_order"),
  migration.indexOf("kofi_resolve_and_grant"));
 assert.ok(!/lifetime_treats[^\n]*(:=|jsonb_set)/.test(grant));
 // Revocation floors at zero and records shortfall.
 assert.match(migration,/greatest\(0,counter\)/);
 assert.match(migration,/shortfall/);
});

test("error catalog carries the bound + Ko-fi codes in both copies",()=>{
 for(const path of ["private/src/game/web/auth-errors.js",
  "private/supabase/functions/_shared/auth-errors.ts"]){
  const text=read(path);
  for(const code of ["PURCHASED_ITEM_BOUND","KOFI_TOKEN_INVALID",
   "KOFI_PAYLOAD_INVALID","KOFI_ORDER_NOT_FOUND","KOFI_WEBHOOK_UNAVAILABLE"])
   assert.ok(text.includes('"'+code+'"'),path+" "+code);
 }
});

test("UI wiring: bound labels, picker exclusion, admin tab, donate shop",()=>{
 assert.match(read("private/src/game/src/components/PuppyExchangeScreen.jsx"),
  /boundOnly/);
 assert.match(read("private/src/pages/MeetPuppies.jsx"),/Account-bound/);
 assert.match(read("private/src/pages/InventoryScreen.jsx"),/useBoundState/);
 assert.match(read("private/src/game/src/components/GameInventoryScreen.jsx"),
  /Account-bound/);
 const gameApp=read("private/src/game/App.jsx");
 assert.match(gameApp,/useBoundState/);
 // All similar screens: Care/Shop/Gacha/Roster bound notes, one
 // shared BoundNote + wording, native gate threaded to every caller.
 // Play intentionally has none (Mark 2026-12-30: clean Play screen).
 assert.match(gameApp,/function BoundNote/);
 assert.match(gameApp,/bothCopy/);
 assert.ok((gameApp.match(/useBoundState\(nativeBoundEnabled\(account\)\)/g)||[]).length>=4);
 assert.match(read("private/src/game/src/components/SettingsScreen.jsx"),
  /useBoundState\(nativeBoundEnabled\(account\)\)/);
 assert.match(read("private/src/game/src/components/GameInventoryScreen.jsx"),
  /useBoundState\(nativeBoundEnabled\(account\)\)/);
 assert.match(read("private/src/game/web/WebPlayPupDex.jsx"),/Account-bound/);
 assert.match(read("private/src/game/web/PuppyAssetViewer.jsx"),
  /transferText\(null,puppy\.copyState\)/);
 assert.match(read("private/src/account/PupGiftRequests.jsx"),/useBoundState/);
 const hook=read("private/src/hooks/useBoundState.js");
 assert.match(hook,/operation:'profile'/);
 assert.match(hook,/accessoryCopies/);
 assert.match(hook,/nativeBoundEnabled/);
 assert.match(read("private/supabase/functions/pup-exchange/index.ts"),
  /accessoryCopies/);
 // Live-DB-verified migration fixes: guard only live offers, gift inner
 // revoked from service_role, notification bodies fit the 1500 cap.
 assert.match(migration,/o\.state not in \('pending','countered'\)/);
 assert.match(migration,/pup_rarity_gift_inner\(uuid,uuid,text,uuid,text,uuid\)\n from public,anon,authenticated,service_role/);
 assert.ok((migration.match(/,1500\)/g)||[]).length>=2);
 assert.match(migration,/'item_remove','Ko-fi purchase removed'/);
 assert.match(migration,/create or replace view public\.pup_accessory_copies/);
 assert.match(read("private/src/admin/AdminPortal.jsx"),/AdminKofiOrders/);
 assert.match(read("private/src/App.jsx"),/migrations\|kofi\|api/);
 const donate=read("private/src/pages/InfoPages.jsx");
 assert.match(donate,/KOFI_BOUND_DISCLOSURE/);
 assert.match(donate,/hideDonationMessages/);
 assert.match(donate,/Paw ID: your-username/);
});

test("privacy: Ko-fi category, export allowlist, erasure scrub + retained",()=>{
 assert.ok(SUMMARY_CATEGORIES.includes("kofiOrders"));
 assert.ok(ERASURE_STEPS.some(s=>s.key==="kofiPurchases"));
 assert.ok(RETAINED_CATEGORIES.some(c=>c.key==="kofiTransactionRecords"));
 const doc=buildExportDocument({kofiOrders:[{
  kofi_transaction_id:"tx1",type:"Shop Order",amount:"5.00",currency:"USD",
  status:"granted",product_keys:["treats_sack"],buyer_email:"buyer@example.com",
  buyer_name:"Buyer",message:"Paw ID: x",verification_token:"secret",
 }]});
 assert.equal(doc.kofiOrders[0].transactionId,"tx1");
 const serialized=JSON.stringify(doc.kofiOrders);
 assert.ok(!serialized.includes("buyer@example.com"));
 assert.ok(!serialized.includes("secret"));
});
