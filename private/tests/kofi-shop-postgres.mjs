// Ko-fi shop SQL executed against disposable PGlite. No prod connection.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite();
const file=p=>fs.readFile(new URL(p,import.meta.url),'utf8');
await db.exec(await file('./fixtures/kofi-shop-db.sql'));

const q=async(sql,args=[])=> (await db.query(sql,args)).rows;
const one=async(sql,args=[])=>Object.values((await q(sql,args))[0])[0];
const save=(values)=>JSON.stringify({format:'puppy-clicker-cloud-save',version:1,
 savedAtEpochMs:1,stores:{puppy_clicker_save:{values,types:Object.fromEntries(
  Object.keys(values).map(k=>[k,Array.isArray(values[k])?'string_set':'long']))}}});
async function makeAccount(name,values,role=null){
 const player=crypto.randomUUID(),account=crypto.randomUUID();
 await q('insert into puppy_pupeye.pupeye_players(id,username,friend_code,guild_role) values($1,$2,$3,$4)',
  [player,name,'PUP-'+name.toUpperCase(),role]);
 await q('insert into puppy_accounts.pup_accounts(id,player_uuid,username) values($1,$2,$3)',
  [account,player,name]);
 await q('insert into puppy_game.pup_account_saves(player_uuid,account_uuid,save_data) values($1,$2,$3)',
  [player,account,save(values)]);
 return {player,account,name};
}
const buyer=await makeAccount('buyer_one',{treats:100,lifetime_treats:1000,
 bones_v7:1,pup_coins_v7:5,unlocked_puppies:['classic','v2_fox'],
 owned_accessories_v7:['None'],accessory:'None'});
const friend=await makeAccount('friend_one',{treats:0,lifetime_treats:0,
 bones_v7:0,pup_coins_v7:0,unlocked_puppies:['classic'],
 owned_accessories_v7:['None'],accessory:'None'});
const dev=await makeAccount('dev_one',{treats:0,unlocked_puppies:['classic'],
 owned_accessories_v7:['None']},'DEVELOPER');
await q("insert into puppy_exchange.pup_exchange_transfer_policy(puppy_id) values('v2_fox'),('v2_biscuit'),('classic')");

await db.exec(await file('../supabase/migrations/20261230120000_pup_kofi_shop.sql'));
await db.exec(await file('../supabase/migrations/20261231010000_paw_id_rename.sql'));
// Backfill: pre-existing fox is tradeable, not bound.
assert.deepEqual(await one(
 "select jsonb_build_object('bound',bound_copy,'tradeable',tradeable_copy) from puppy_web.pup_puppy_copies where account_uuid=$1 and puppy_id='v2_fox'",
 [buyer.account]),{bound:false,tradeable:true});

// Map two products like Admin would after Ko-fi creation.
await one("select public.pup_kofi_admin_product_code($1,'treats_jar','code-jar')",[dev.account]);
await one("select public.pup_kofi_admin_product_code($1,'puppy_common','code-common')",[dev.account]);
await one("select public.pup_kofi_admin_product_code($1,'puppy_rare','code-rare')",[dev.account]);

let seq=0;
const order=(over={})=>one('select public.pup_kofi_process_order($1)',[JSON.stringify({
 message_id:'msg-'+(++seq),kofi_transaction_id:'tx-'+seq,type:'Shop Order',
 amount:'3.00',currency:'USD',from_name:'Buyer',email:'buyer@example.test',
 message:'Paw ID: buyer_one',timestamp:new Date().toISOString(),
 verification_token:'test-token-1234567890',
 shop_items:[{direct_link_code:'code-jar',quantity:1}],...over})]);
const vals=async(account)=>(await one(
 'select save_data from puppy_game.pup_account_saves where account_uuid=$1',[account]))
 .stores.puppy_clicker_save.values;

// Bad token: nothing recorded, nothing granted.
await assert.rejects(order({verification_token:'wrong-token-123456'}),/KOFI_TOKEN_INVALID/);
assert.equal(await one('select count(*)::int from puppy_web.pup_kofi_orders'),0);

// Pack grant: spendable Treats only, lifetime untouched, panel alert.
// Legacy pre-rename delivery label still resolves to the same account.
let result=await order({message:'Pup Account: buyer_one'});
assert.equal(result.status,'granted');
let v=await vals(buyer.account);
assert.equal(v.treats,5100); assert.equal(v.lifetime_treats,1000);
assert.equal(v.bones_v7,11);
assert.equal(await one(
 "select count(*)::int from puppy_game.pup_system_notifications where player_uuid=$1 and kind='item_grant'",
 [buyer.player]),1);
// Duplicate delivery: no double grant.
result=await one('select public.pup_kofi_process_order($1)',[JSON.stringify({
 message_id:'msg-2',kofi_transaction_id:'tx-2',type:'Shop Order',amount:'3.00',
 currency:'USD',message:'Paw ID: buyer_one',
 verification_token:'test-token-1234567890',
 shop_items:[{direct_link_code:'code-jar',quantity:1}]})]);
assert.equal(result.status,'duplicate');
assert.equal((await vals(buyer.account)).treats,5100);

// Own tradeable fox, buy rare fox: bound copy added alongside.
result=await order({amount:'5.00',message:'Paw ID: buyer_one\nPuppy: Fox',
 shop_items:[{direct_link_code:'code-rare',quantity:1}]});
assert.equal(result.status,'granted');
assert.deepEqual(await one(
 "select jsonb_build_object('bound',bound_copy,'tradeable',tradeable_copy) from puppy_web.pup_puppy_copies where account_uuid=$1 and puppy_id='v2_fox'",
 [buyer.account]),{bound:true,tradeable:true});
// Double-buy converts to Pup Coins.
const coinsBefore=(await vals(buyer.account)).pup_coins_v7;
result=await order({amount:'5.00',message:'Paw ID: buyer_one\nPuppy: Fox',
 shop_items:[{direct_link_code:'code-rare',quantity:1}]});
assert.equal(result.status,'granted');
assert.equal((await vals(buyer.account)).pup_coins_v7,coinsBefore+60);

// Rarity mismatch + typo username queue pending, grant nothing.
result=await order({amount:'3.00',message:'Paw ID: buyer_one\nPuppy: Fox',
 shop_items:[{direct_link_code:'code-common',quantity:1}]});
assert.deepEqual([result.status,result.reason],['pending','rarity_mismatch']);
result=await order({message:'Paw ID: buyer_typo'});
assert.deepEqual([result.status,result.reason],['pending','username_not_found']);
// Admin fulfills the typo order to the exact account.
const pendingId=await one(
 "select id from puppy_web.pup_kofi_orders where pending_reason='username_not_found'");
result=await one('select public.pup_kofi_admin_fulfill($1,$2,$3,null)',
 [dev.account,pendingId,'buyer_one']);
assert.equal(result.status,'granted');

// Buy bound-only biscuit for friend (gift purchase binds to recipient).
result=await order({message:'Paw ID: friend_one\nPuppy: Biscuit',
 shop_items:[{direct_link_code:'code-common',quantity:1}]});
assert.equal(result.status,'granted');
assert.ok((await vals(friend.account)).unlocked_puppies.includes('v2_biscuit'));
// Save edit removing the bound puppy is reconciled back (ledger wins).
await q(`update puppy_game.pup_account_saves set save_data=jsonb_set(save_data,
 '{stores,puppy_clicker_save,values,unlocked_puppies}','["classic"]'::jsonb)
 where account_uuid=$1`,[friend.account]);
assert.ok((await vals(friend.account)).unlocked_puppies.includes('v2_biscuit'));
// Exchange completion guard blocks bound-only, allows both-copy fox.
const offer1=await one(
 `insert into puppy_exchange.pup_exchange_offers(kind,state,sender,recipient,offered)
  values('gift','pending',$1,$2,array['v2_biscuit']) returning id`,
 [friend.account,buyer.account]);
await assert.rejects(
 one('select puppy_rarity.pup_exchange_confirm_from_inbox($1,$2)',[offer1,buyer.account]),
 /PURCHASED_ITEM_BOUND/);
const offer2=await one(
 `insert into puppy_exchange.pup_exchange_offers(kind,state,sender,recipient,offered)
  values('gift','pending',$1,$2,array['v2_fox']) returning id`,
 [buyer.account,friend.account]);
await one('select puppy_rarity.pup_exchange_confirm_from_inbox($1,$2)',[offer2,friend.account]);
assert.deepEqual(await one(
 "select jsonb_build_object('bound',bound_copy,'tradeable',tradeable_copy) from puppy_web.pup_puppy_copies where account_uuid=$1 and puppy_id='v2_fox'",
 [buyer.account]),{bound:true,tradeable:false});
assert.ok((await vals(buyer.account)).unlocked_puppies.includes('v2_fox'));
assert.ok((await vals(friend.account)).unlocked_puppies.includes('v2_fox'));

// Buy-then-earn: staff gift queues for bound-only biscuit, claim sets tradeable.
result=await one('select public.pup_rarity_gift($1,$2,$3,$4,$5,null)',
 [dev.account,friend.player,'v2_biscuit',crypto.randomUUID(),'earn copy']);
assert.equal(result.queued,true);
const revision=await one(
 'select revision from puppy_game.pup_account_saves where account_uuid=$1',[friend.account]);
result=await one('select puppy_web.pup_reward_redeem_checked($1,$2,$3)',
 [friend.account,result.notificationId,revision]);
assert.equal(result.status,'saved');
assert.deepEqual(await one(
 "select jsonb_build_object('bound',bound_copy,'tradeable',tradeable_copy) from puppy_web.pup_puppy_copies where account_uuid=$1 and puppy_id='v2_biscuit'",
 [friend.account]),{bound:true,tradeable:true});

// Revocation floor-at-zero: spend most Treats, revoke the jar order (tx-2).
v=await vals(buyer.account);
await q(`update puppy_game.pup_account_saves set save_data=jsonb_set(save_data,
 '{stores,puppy_clicker_save,values,treats}','10'::jsonb) where account_uuid=$1`,
 [buyer.account]);
result=await one('select public.pup_kofi_admin_revoke($1,$2,$3,false)',
 [dev.account,'tx-2','chargeback test']);
assert.equal(result.status,'revoked');
v=await vals(buyer.account);
assert.equal(v.treats,0); // floored, never negative
const shortfall=await one(
 "select shortfall from puppy_web.pup_kofi_orders where kofi_transaction_id='tx-2'");
assert.equal(shortfall.treats,4990);
assert.equal(await one(
 "select count(*)::int from puppy_game.pup_system_notifications where player_uuid=$1 and title='Ko-fi purchase removed'",
 [buyer.player]),1);

// Migration union: bound fox moves to target still bound.
const target=await makeAccount('target_one',{treats:0,unlocked_puppies:['classic'],
 owned_accessories_v7:['None']});
await q(`insert into public.pup_account_migrations(state,source_account_uuid,
 target_account_uuid,source_player_uuid,target_player_uuid)
 values('ready',$1,$2,$3,$4)`,[buyer.account,target.account,buyer.player,target.player]);
await q("update public.pup_account_migrations set state='executing'");
assert.deepEqual(await one(
 "select jsonb_build_object('bound',bound_copy,'tradeable',tradeable_copy) from puppy_web.pup_puppy_copies where account_uuid=$1 and puppy_id='v2_fox'",
 [target.account]),{bound:true,tradeable:false});

// Erasure scrub anonymizes orders and deletes copy state.
result=await one('select public.pup_kofi_erasure_scrub($1)',[friend.account]);
assert.ok(result.ordersAnonymized>=1);
assert.equal(await one(
 'select count(*)::int from puppy_web.pup_puppy_copies where account_uuid=$1',
 [friend.account]),0);
assert.equal(await one(
 `select count(*)::int from puppy_web.pup_kofi_orders
  where recipient_account_uuid is null and buyer_email is null and message is null
   and kofi_transaction_id is not null`),result.ordersAnonymized);

console.log('kofi-shop-postgres: all assertions passed');
await db.close();
