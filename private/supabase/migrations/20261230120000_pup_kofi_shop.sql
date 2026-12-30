-- Puppy Clicker Ko-fi shop (Mark approved catalog + bound rules 2026-12-30).
--
-- APPLY ORDER: run this migration BEFORE deploying the webhook/Admin/UI
-- code that calls these RPCs. Old code keeps working against this schema
-- (new tables only, plus exchange/reward wrappers that preserve existing
-- behaviour for non-purchased puppies). New code against the old schema
-- fails closed on the missing RPCs, so do not deploy code first.
--
-- GO-LIVE still needs, in order: (1) Mark rotates the Ko-fi verification
-- token and stores the NEW value in Supabase Vault as KOFI_VERIFICATION_TOKEN
-- (never in chat/env/code), (2) Ko-fi Shop products created manually and
-- their direct_link_codes entered in Admin -> Ko-fi orders, (3) Ko-fi
-- webhook URL set to https://puppy-clicker.vercel.app/api/kofi-webhook,
-- (4) Vercel Hobby non-commercial call resolved, (5) a Ko-fi test payment.
-- Until (1)+(2) exist every order queues as pending and nothing grants:
-- the webhook fails closed on a missing Vault secret.
--
-- Bound model: purchase ledger (pup_kofi_entitlements) is authoritative;
-- pup_puppy_copies / pup_accessory_copies carry per-account bound vs
-- tradeable/earned copy state. Species transfer policy is unchanged.
-- A save trigger unions bound unlocks back into every save write, so a
-- cloud save can never unbind, duplicate, or move a purchased item.

create table puppy_web.pup_kofi_products(
 product_key text primary key,
 direct_link_code text unique,
 price_usd numeric(10,2) not null check(price_usd>0),
 rarity text check(rarity in ('common','uncommon','rare','epic','legendary')),
 conversion_coins integer check(conversion_coins>0),
 grants jsonb not null default '[]'::jsonb,
 active boolean not null default true,
 updated_at timestamptz not null default now()
);
alter table puppy_web.pup_kofi_products enable row level security;
revoke all on puppy_web.pup_kofi_products from public,anon,authenticated,service_role;

insert into puppy_web.pup_kofi_products(product_key,price_usd,rarity,conversion_coins,grants) values
('treats_jar',3,null,null,'[{"kind":"currency","itemKey":"treats","amount":5000,"label":"5,000 Treats"},{"kind":"currency","itemKey":"bones_v7","amount":10,"label":"10 Bones"}]'::jsonb),
('treats_sack',5,null,null,'[{"kind":"currency","itemKey":"treats","amount":12000,"label":"12,000 Treats"},{"kind":"currency","itemKey":"bones_v7","amount":25,"label":"25 Bones"}]'::jsonb),
('coin_purse',5,null,null,'[{"kind":"currency","itemKey":"pup_coins_v7","amount":60,"label":"60 Pup Coins"}]'::jsonb),
('royal_pack',8,null,null,'[{"kind":"accessory","itemKey":"Crown","amount":1,"label":"Crown accessory","conversionCoins":150},{"kind":"currency","itemKey":"treats","amount":5000,"label":"5,000 Treats"}]'::jsonb),
('supporter_bundle',15,null,null,'[{"kind":"currency","itemKey":"treats","amount":30000,"label":"30,000 Treats"},{"kind":"currency","itemKey":"bones_v7","amount":50,"label":"50 Bones"},{"kind":"currency","itemKey":"pup_coins_v7","amount":100,"label":"100 Pup Coins"},{"kind":"accessory","itemKey":"Bandana","amount":1,"label":"Bandana accessory","conversionCoins":50},{"kind":"accessory","itemKey":"Bow","amount":1,"label":"Bow accessory","conversionCoins":75},{"kind":"accessory","itemKey":"Crown","amount":1,"label":"Crown accessory","conversionCoins":150}]'::jsonb),
('puppy_common',3,'common',25,'[]'::jsonb),
('puppy_uncommon',4,'uncommon',40,'[]'::jsonb),
('puppy_rare',5,'rare',60,'[]'::jsonb),
('puppy_epic',8,'epic',100,'[]'::jsonb),
('puppy_legendary',10,'legendary',150,'[]'::jsonb)
on conflict(product_key) do nothing;

-- 78 sellable Puppy Code puppies. Starters, seasonal/event, developer,
-- community, test puppies and Rory (unverified) are absent on purpose.
create table puppy_web.pup_kofi_sellable(
 puppy_id text primary key,
 puppy_name text not null,
 rarity text not null check(rarity in ('common','uncommon','rare','epic','legendary')),
 conversion_coins integer not null check(conversion_coins>0)
);
alter table puppy_web.pup_kofi_sellable enable row level security;
revoke all on puppy_web.pup_kofi_sellable from public,anon,authenticated,service_role;
insert into puppy_web.pup_kofi_sellable(puppy_id,puppy_name,rarity,conversion_coins) values
('cocoa','Cocoa','common',25),('v2_biscuit','Biscuit','common',25),('v2_rosie','Rosie','common',25),
('v2_bee','Bee','common',25),('v2_gamer','Gamer','common',25),('v2_donut','Donut','common',25),
('v2_waffles','Waffles','common',25),('v2_penguin','Penguin','common',25),('v2_frog','Frog','common',25),
('v2_bat','Bat','common',25),('v2_popcorn','Popcorn','common',25),('v2_cupcake','Cupcake','common',25),
('v2_cookie','Cookie','common',25),('v2_strawberry','Strawberry','common',25),('v2_lemon','Lemon','common',25),
('v2_watermelon','Watermelon','common',25),('v2_sailor','Sailor','common',25),
('cloud','Cloud','uncommon',40),('snowball','Snowball','uncommon',40),('v2_honey','Honey','uncommon',40),
('v2_chestnut','Chestnut','uncommon',40),('v2_clover','Clover','uncommon',40),('v2_ladybug','Ladybug','uncommon',40),
('v2_firefighter','Firefighter','uncommon',40),('v2_chef','Chef','uncommon',40),('v2_boba','Boba','uncommon',40),
('v2_sushi','Sushi','uncommon',40),('v2_avocado','Avocado','uncommon',40),('v2_mushroom','Mushroom','uncommon',40),
('v2_cactus','Cactus','uncommon',40),('v2_graduate','Graduate','uncommon',40),('v2_deer','Deer','uncommon',40),
('v2_hedgehog','Hedgehog','uncommon',40),('v2_turtle','Turtle','uncommon',40),('v2_butterfly','Butterfly','uncommon',40),
('v2_octopus','Octopus','uncommon',40),('v2_koala','Koala','uncommon',40),('v2_ice_cream','Ice Cream','uncommon',40),
('v2_farmer','Farmer','uncommon',40),
('midnight','Midnight','rare',60),('v2_frost','Frost','rare',60),('v2_onyx','Onyx','rare',60),
('v2_domino','Domino','rare',60),('v2_flurry','Flurry','rare',60),('v2_ember','Ember','rare',60),
('v2_panda','Panda','rare',60),('v2_shark','Shark','rare',60),('v2_robot','Robot','rare',60),
('v2_pirate','Pirate','rare',60),('v2_wizard','Wizard','rare',60),('v2_knight','Knight','rare',60),
('v2_sakura','Sakura','rare',60),('v2_maple','Maple','rare',60),('v2_storm','Storm','rare',60),
('v2_tiger','Tiger','rare',60),('v2_fox','Fox','rare',60),('v2_owl','Owl','rare',60),
('v2_scientist','Scientist','rare',60),('v2_artist','Artist','rare',60),('v2_cowboy','Cowboy','rare',60),
('v2_detective','Detective','rare',60),('v2_magician','Magician','rare',60),('v2_rockstar','Rockstar','rare',60),
('aurora','Aurora','epic',100),('neon_buddy','Neon Buddy','epic',100),('golden_night','Golden Night','epic',100),
('v2_nova','Nova','epic',100),('v2_dragon','Dragon','epic',100),('v2_unicorn','Unicorn','epic',100),
('v2_astronaut','Astronaut','epic',100),
('galaxy','Galaxy','legendary',150),('secret_snoot','Secret Snoot','legendary',150),
('classic_forever','Classic Forever','legendary',150),('v2_prism','Prism','legendary',150),
('v2_ruby','Ruby','legendary',150),('v2_sapphire','Sapphire','legendary',150),
('v2_emerald','Emerald','legendary',150),('v2_rainbow','Rainbow','legendary',150)
on conflict(puppy_id) do nothing;

create table puppy_web.pup_puppy_copies(
 account_uuid uuid not null references puppy_accounts.pup_accounts(id) on delete cascade,
 puppy_id text not null,
 bound_copy boolean not null default false,
 tradeable_copy boolean not null default false,
 updated_at timestamptz not null default now(),
 primary key(account_uuid,puppy_id)
);
alter table puppy_web.pup_puppy_copies enable row level security;
revoke all on puppy_web.pup_puppy_copies from public,anon,authenticated,service_role;

create table puppy_web.pup_accessory_copies(
 account_uuid uuid not null references puppy_accounts.pup_accounts(id) on delete cascade,
 accessory text not null,
 bound_copy boolean not null default false,
 earned_copy boolean not null default false,
 updated_at timestamptz not null default now(),
 primary key(account_uuid,accessory)
);
alter table puppy_web.pup_accessory_copies enable row level security;
revoke all on puppy_web.pup_accessory_copies from public,anon,authenticated,service_role;

create table puppy_web.pup_kofi_orders(
 id uuid primary key default gen_random_uuid(),
 message_id text unique,
 kofi_transaction_id text unique,
 type text not null,
 amount numeric(12,2),
 currency text,
 buyer_name text,
 buyer_email text,
 buyer_email_hash text,
 message text,
 shop_items jsonb not null default '[]'::jsonb,
 status text not null default 'pending'
  check(status in ('pending','granted','recorded','revoked','refunded','rejected')),
 pending_reason text,
 recipient_account_uuid uuid references puppy_accounts.pup_accounts(id) on delete set null,
 recipient_player_uuid uuid,
 recipient_username text,
 puppy_id text,
 product_keys text[] not null default '{}',
 grant_summary jsonb not null default '[]'::jsonb,
 shortfall jsonb not null default '{}'::jsonb,
 is_public boolean,
 kofi_timestamp timestamptz,
 created_at timestamptz not null default now(),
 granted_at timestamptz,
 revoked_at timestamptz,
 revoked_by_player_uuid uuid,
 revoke_reason text,
 fulfilled_by_player_uuid uuid
);
alter table puppy_web.pup_kofi_orders enable row level security;
revoke all on puppy_web.pup_kofi_orders from public,anon,authenticated,service_role;
create index pup_kofi_orders_pending_idx on puppy_web.pup_kofi_orders(created_at) where status='pending';
create index pup_kofi_orders_recipient_idx on puppy_web.pup_kofi_orders(recipient_account_uuid,created_at desc);

create table puppy_web.pup_kofi_entitlements(
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references puppy_web.pup_kofi_orders(id) on delete cascade,
 account_uuid uuid references puppy_accounts.pup_accounts(id) on delete set null,
 player_uuid uuid,
 kind text not null check(kind in ('currency','puppy','accessory','conversion')),
 item_key text not null,
 amount bigint not null default 1 check(amount>0),
 bound boolean not null default true,
 status text not null default 'granted' check(status in ('granted','revoked','converted')),
 label text not null,
 granted_at timestamptz not null default now(),
 revoked_at timestamptz,
 detail jsonb not null default '{}'::jsonb
);
alter table puppy_web.pup_kofi_entitlements enable row level security;
revoke all on puppy_web.pup_kofi_entitlements from public,anon,authenticated,service_role;
create index pup_kofi_entitlements_account_idx on puppy_web.pup_kofi_entitlements(account_uuid,status);

-- Repeat-chargeback shop block (buyer email hash and/or recipient account).
create table puppy_web.pup_kofi_shop_blocks(
 id uuid primary key default gen_random_uuid(),
 account_uuid uuid references puppy_accounts.pup_accounts(id) on delete cascade,
 buyer_email_hash text,
 reason text not null,
 created_by_player_uuid uuid,
 created_at timestamptz not null default now(),
 check(account_uuid is not null or buyer_email_hash is not null)
);
alter table puppy_web.pup_kofi_shop_blocks enable row level security;
revoke all on puppy_web.pup_kofi_shop_blocks from public,anon,authenticated,service_role;

-- Backfill copy state from existing saves: everything owned today was
-- earned/traded/gifted, so it is the tradeable (or species-bound) copy.
insert into puppy_web.pup_puppy_copies(account_uuid,puppy_id,bound_copy,tradeable_copy)
select s.account_uuid,owned.id,
 coalesce(p.bound,false) or coalesce(p.source_copy,false),
 not (coalesce(p.bound,false) or coalesce(p.source_copy,false))
from puppy_game.pup_account_saves s
cross join lateral jsonb_array_elements_text(
 case when jsonb_typeof(s.save_data#>'{stores,puppy_clicker_save,values,unlocked_puppies}')='array'
  then s.save_data#>'{stores,puppy_clicker_save,values,unlocked_puppies}' else '[]'::jsonb end) owned(id)
left join puppy_exchange.pup_exchange_transfer_policy p on p.puppy_id=owned.id
where s.account_uuid is not null
on conflict(account_uuid,puppy_id) do nothing;

insert into puppy_web.pup_accessory_copies(account_uuid,accessory,bound_copy,earned_copy)
select s.account_uuid,owned.id,false,true
from puppy_game.pup_account_saves s
cross join lateral jsonb_array_elements_text(
 case when jsonb_typeof(s.save_data#>'{stores,puppy_clicker_save,values,owned_accessories_v7}')='array'
  then s.save_data#>'{stores,puppy_clicker_save,values,owned_accessories_v7}' else '[]'::jsonb end) owned(id)
where s.account_uuid is not null and owned.id<>'None'
on conflict(account_uuid,accessory) do nothing;

-- Token check inside Postgres: the Vault secret never leaves the DB.
-- Digest-compare so neither value is compared byte-by-byte in the clear.
create function puppy_web.kofi_token_ok(p_token text)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare v_secret text;
begin
 if p_token is null or length(p_token)<8 or length(p_token)>512 then return false; end if;
 select decrypted_secret into v_secret from vault.decrypted_secrets
  where name='KOFI_VERIFICATION_TOKEN' limit 1;
 if v_secret is null or length(v_secret)<8 then return false; end if;
 return extensions.digest(p_token,'sha256')=extensions.digest(v_secret,'sha256');
exception when others then
 return false;
end $$;
revoke all on function puppy_web.kofi_token_ok(text) from public,anon,authenticated,service_role;

create function public.pup_kofi_verify_token(p_token text)
returns boolean language sql stable security definer set search_path='' as $$
 select puppy_web.kofi_token_ok(p_token)
$$;
revoke all on function public.pup_kofi_verify_token(text) from public,anon,authenticated;
grant execute on function public.pup_kofi_verify_token(text) to service_role;

-- Save reconciliation: bound unlocks/accessories are unioned back into
-- every save write; newly appearing puppies/accessories that are not a
-- purchase become the tradeable/earned copy; disappearing ones lose the
-- tradeable/earned copy (the bound copy, if any, stays and is re-added).
create function puppy_web.kofi_reconcile_save()
returns trigger language plpgsql security definer set search_path='' as $$
declare
 vals jsonb; owned jsonb; accessories jsonb; old_owned jsonb; old_accessories jsonb;
 bound_ids jsonb; bound_accessories jsonb; before_save jsonb:=new.save_data;
begin
 if new.account_uuid is null then return new; end if;
 vals:=new.save_data#>'{stores,puppy_clicker_save,values}';
 if jsonb_typeof(vals) is distinct from 'object' then return new; end if;
 owned:=case when jsonb_typeof(vals->'unlocked_puppies')='array' then vals->'unlocked_puppies' else '[]'::jsonb end;
 accessories:=case when jsonb_typeof(vals->'owned_accessories_v7')='array' then vals->'owned_accessories_v7' else '["None"]'::jsonb end;
 if tg_op='UPDATE' then
  old_owned:=case when jsonb_typeof(old.save_data#>'{stores,puppy_clicker_save,values,unlocked_puppies}')='array'
   then old.save_data#>'{stores,puppy_clicker_save,values,unlocked_puppies}' else '[]'::jsonb end;
  old_accessories:=case when jsonb_typeof(old.save_data#>'{stores,puppy_clicker_save,values,owned_accessories_v7}')='array'
   then old.save_data#>'{stores,puppy_clicker_save,values,owned_accessories_v7}' else '[]'::jsonb end;
 else
  old_owned:='[]'::jsonb; old_accessories:='[]'::jsonb;
 end if;
 select coalesce(jsonb_agg(puppy_id),'[]'::jsonb) into bound_ids
  from puppy_web.pup_puppy_copies where account_uuid=new.account_uuid and bound_copy;
 select coalesce(jsonb_agg(accessory),'[]'::jsonb) into bound_accessories
  from puppy_web.pup_accessory_copies where account_uuid=new.account_uuid and bound_copy;
 -- Copy-state sync for earned/traded changes (purchase grants set their
 -- own rows before the save write, so bound additions are not re-marked).
 insert into puppy_web.pup_puppy_copies(account_uuid,puppy_id,bound_copy,tradeable_copy)
 select new.account_uuid,added.id,false,true
 from jsonb_array_elements_text(owned) added(id)
 where not (old_owned ? added.id) and not (bound_ids ? added.id)
 on conflict(account_uuid,puppy_id) do update
  set tradeable_copy=true,updated_at=now()
  where not puppy_web.pup_puppy_copies.tradeable_copy;
 update puppy_web.pup_puppy_copies c set tradeable_copy=false,updated_at=now()
 where c.account_uuid=new.account_uuid and c.tradeable_copy
  and (old_owned ? c.puppy_id) and not (owned ? c.puppy_id);
 insert into puppy_web.pup_accessory_copies(account_uuid,accessory,bound_copy,earned_copy)
 select new.account_uuid,added.id,false,true
 from jsonb_array_elements_text(accessories) added(id)
 where added.id<>'None' and not (old_accessories ? added.id)
  and not (bound_accessories ? added.id)
 on conflict(account_uuid,accessory) do update
  set earned_copy=true,updated_at=now()
  where not puppy_web.pup_accessory_copies.earned_copy;
 update puppy_web.pup_accessory_copies c set earned_copy=false,updated_at=now()
 where c.account_uuid=new.account_uuid and c.earned_copy
  and (old_accessories ? c.accessory) and not (accessories ? c.accessory);
 -- Ledger wins: bound items missing from the save are restored.
 select coalesce(jsonb_agg(distinct id),'[]'::jsonb) into owned
  from (select jsonb_array_elements_text(owned) id
        union select jsonb_array_elements_text(bound_ids)) u;
 select coalesce(jsonb_agg(distinct id),'[]'::jsonb) into accessories
  from (select jsonb_array_elements_text(accessories) id
        union select jsonb_array_elements_text(bound_accessories)
        union select 'None') u;
 new.save_data:=jsonb_set(new.save_data,'{stores,puppy_clicker_save,values,unlocked_puppies}',owned);
 new.save_data:=jsonb_set(new.save_data,'{stores,puppy_clicker_save,values,owned_accessories_v7}',accessories);
 -- If the ledger union changed the save, keep payload_hash in sync with
 -- the stored save_data (callers hash the save they sent).
 if new.save_data is distinct from before_save then
  new.payload_hash_sha256:=encode(
   extensions.digest(public.pup_exchange_canonical(new.save_data),'sha256'),'hex');
 end if;
 return new;
end $$;
revoke all on function puppy_web.kofi_reconcile_save() from public,anon,authenticated,service_role;
drop trigger if exists pup_kofi_reconcile_save on puppy_game.pup_account_saves;
create trigger pup_kofi_reconcile_save
 before insert or update of save_data on puppy_game.pup_account_saves
 for each row execute function puppy_web.kofi_reconcile_save();

-- Internal grant: applies one order's products to the recipient save,
-- writes entitlements + copy state + panel alert, marks the order granted.
-- Caller has already validated recipient/product/amount and locked the order.
create function puppy_web.kofi_grant_order(p_order uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 o puppy_web.pup_kofi_orders%rowtype;
 s puppy_game.pup_account_saves%rowtype;
 item jsonb; product puppy_web.pup_kofi_products%rowtype;
 grant_row jsonb; qty integer; i integer;
 vals jsonb; updated jsonb; owned jsonb; accessories jsonb;
 counter numeric; summary jsonb:='[]'::jsonb; label_text text;
 sellable puppy_web.pup_kofi_sellable%rowtype; copy_row puppy_web.pup_puppy_copies%rowtype;
 acc_row puppy_web.pup_accessory_copies%rowtype; coins bigint;
begin
 select * into strict o from puppy_web.pup_kofi_orders where id=p_order for update;
 if o.status='granted' then return jsonb_build_object('status','duplicate','orderId',o.id); end if;
 if o.recipient_account_uuid is null then raise exception 'KOFI_RECIPIENT_REQUIRED'; end if;
 select * into s from puppy_game.pup_account_saves
  where account_uuid=o.recipient_account_uuid for update;
 if not found then raise exception 'KOFI_CLOUD_SAVE_REQUIRED'; end if;
 updated:=s.save_data;
 vals:=updated#>'{stores,puppy_clicker_save,values}';
 if updated->>'format' is distinct from 'puppy-clicker-cloud-save'
  or jsonb_typeof(vals) is distinct from 'object' then
  raise exception 'KOFI_CLOUD_SAVE_REQUIRED';
 end if;
 owned:=case when jsonb_typeof(vals->'unlocked_puppies')='array' then vals->'unlocked_puppies' else '[]'::jsonb end;
 accessories:=case when jsonb_typeof(vals->'owned_accessories_v7')='array' then vals->'owned_accessories_v7' else '["None"]'::jsonb end;

 for item in select * from jsonb_array_elements(o.shop_items) loop
  select * into strict product from puppy_web.pup_kofi_products
   where direct_link_code=item->>'direct_link_code' and active;
  qty:=greatest(1,least(10,coalesce((item->>'quantity')::integer,1)));
  for i in 1..qty loop
   if product.rarity is not null then
    -- Puppy tier: named puppy was validated against the tier before grant.
    select * into strict sellable from puppy_web.pup_kofi_sellable where puppy_id=o.puppy_id;
    select * into copy_row from puppy_web.pup_puppy_copies
     where account_uuid=o.recipient_account_uuid and puppy_id=o.puppy_id for update;
    if found and copy_row.bound_copy then
     coins:=sellable.conversion_coins;
     counter:=coalesce((vals->>'pup_coins_v7')::numeric,0);
     vals:=jsonb_set(vals,'{pup_coins_v7}',to_jsonb((counter+coins)::bigint));
     label_text:=coins||' Pup Coins (already own bound '||sellable.puppy_name||')';
     insert into puppy_web.pup_kofi_entitlements(order_id,account_uuid,player_uuid,kind,item_key,amount,status,label)
     values(o.id,o.recipient_account_uuid,o.recipient_player_uuid,'conversion','pup_coins_v7',coins,'converted',label_text);
    else
     insert into puppy_web.pup_puppy_copies(account_uuid,puppy_id,bound_copy,tradeable_copy)
     values(o.recipient_account_uuid,o.puppy_id,true,
      coalesce(copy_row.tradeable_copy,false) or (owned ? o.puppy_id))
     on conflict(account_uuid,puppy_id) do update
      set bound_copy=true,updated_at=now();
     if not (owned ? o.puppy_id) then owned:=owned||to_jsonb(o.puppy_id); end if;
     label_text:=sellable.puppy_name||' puppy (account-bound)';
     insert into puppy_web.pup_kofi_entitlements(order_id,account_uuid,player_uuid,kind,item_key,amount,label)
     values(o.id,o.recipient_account_uuid,o.recipient_player_uuid,'puppy',o.puppy_id,1,label_text);
    end if;
    summary:=summary||to_jsonb(label_text);
   else
    for grant_row in select * from jsonb_array_elements(product.grants) loop
     if grant_row->>'kind'='currency' then
      counter:=coalesce((vals->>(grant_row->>'itemKey'))::numeric,0);
      if counter<0 or counter<>trunc(counter)
       or counter+(grant_row->>'amount')::bigint>9007199254740991 then
       raise exception 'KOFI_BALANCE_LIMIT';
      end if;
      -- Purchased Treats are spendable only: lifetime_treats, prestige
      -- and leaderboard inputs are deliberately untouched.
      vals:=jsonb_set(vals,array[grant_row->>'itemKey'],
       to_jsonb((counter+(grant_row->>'amount')::bigint)::bigint));
      updated:=jsonb_set(updated,array['stores','puppy_clicker_save','types',grant_row->>'itemKey'],
       to_jsonb('long'::text));
      label_text:=grant_row->>'label';
      insert into puppy_web.pup_kofi_entitlements(order_id,account_uuid,player_uuid,kind,item_key,amount,label)
      values(o.id,o.recipient_account_uuid,o.recipient_player_uuid,'currency',
       grant_row->>'itemKey',(grant_row->>'amount')::bigint,label_text);
     elsif grant_row->>'kind'='accessory' then
      select * into acc_row from puppy_web.pup_accessory_copies
       where account_uuid=o.recipient_account_uuid
        and accessory=grant_row->>'itemKey' for update;
      if (found and (acc_row.bound_copy or acc_row.earned_copy))
       or (accessories ? (grant_row->>'itemKey')) then
       coins:=(grant_row->>'conversionCoins')::bigint;
       counter:=coalesce((vals->>'pup_coins_v7')::numeric,0);
       vals:=jsonb_set(vals,'{pup_coins_v7}',to_jsonb((counter+coins)::bigint));
       label_text:=coins||' Pup Coins (already own '||(grant_row->>'itemKey')||')';
       insert into puppy_web.pup_kofi_entitlements(order_id,account_uuid,player_uuid,kind,item_key,amount,status,label)
       values(o.id,o.recipient_account_uuid,o.recipient_player_uuid,'conversion','pup_coins_v7',coins,'converted',label_text);
      else
       insert into puppy_web.pup_accessory_copies(account_uuid,accessory,bound_copy,earned_copy)
       values(o.recipient_account_uuid,grant_row->>'itemKey',true,false)
       on conflict(account_uuid,accessory) do update set bound_copy=true,updated_at=now();
       accessories:=accessories||to_jsonb(grant_row->>'itemKey');
       label_text:=grant_row->>'label'||' (account-bound)';
       insert into puppy_web.pup_kofi_entitlements(order_id,account_uuid,player_uuid,kind,item_key,amount,label)
       values(o.id,o.recipient_account_uuid,o.recipient_player_uuid,'accessory',
        grant_row->>'itemKey',1,label_text);
      end if;
     end if;
     summary:=summary||to_jsonb(label_text);
    end loop;
   end if;
  end loop;
 end loop;

 vals:=jsonb_set(vals,'{unlocked_puppies}',owned);
 vals:=jsonb_set(vals,'{owned_accessories_v7}',accessories);
 updated:=jsonb_set(updated,'{stores,puppy_clicker_save,values}',vals);
 updated:=jsonb_set(updated,'{savedAtEpochMs}',
  to_jsonb(floor(extract(epoch from now())*1000)::bigint));
 update puppy_game.pup_account_saves
  set save_data=updated,revision=revision+1,updated_at=now(),
   payload_hash_sha256=encode(extensions.digest(public.pup_exchange_canonical(updated),'sha256'),'hex')
  where account_uuid=o.recipient_account_uuid and player_uuid=s.player_uuid;
 update puppy_web.pup_kofi_orders
  set status='granted',pending_reason=null,granted_at=now(),grant_summary=summary
  where id=o.id;
 insert into puppy_game.pup_system_notifications(player_uuid,kind,title,body,detail)
 values(o.recipient_player_uuid,'item_grant','Your Ko-fi purchase arrived',
  left('Delivered: '||(select string_agg(x,', ') from jsonb_array_elements_text(summary) x)
  ||'. Bought puppies and accessories are account-bound to @'
  ||coalesce(o.recipient_username,'your account')
  ||' and can''t be traded or gifted. Thank you for supporting Puppy Clicker!',1500),
  jsonb_build_object('source','kofi','orderId',o.id,
   'transactionId',o.kofi_transaction_id,'summary',summary));
 return jsonb_build_object('status','granted','orderId',o.id,'summary',summary);
end $$;
revoke all on function puppy_web.kofi_grant_order(uuid) from public,anon,authenticated,service_role;

-- Resolve + validate an order, then grant or queue. Shared by the webhook
-- and Admin manual fulfillment (p_username_override / p_puppy_override).
create function puppy_web.kofi_resolve_and_grant(
 p_order uuid,p_username_override text default null,p_puppy_override text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 o puppy_web.pup_kofi_orders%rowtype;
 item jsonb; product puppy_web.pup_kofi_products%rowtype;
 expected numeric:=0; keys text[]:='{}'; tiers text[]:='{}';
 username_text text; puppy_text text; sellable puppy_web.pup_kofi_sellable%rowtype;
 acct record; reason text;
begin
 select * into strict o from puppy_web.pup_kofi_orders where id=p_order for update;
 if o.status='granted' then return jsonb_build_object('status','duplicate','orderId',o.id); end if;
 if o.status in ('revoked','refunded','rejected') then
  return jsonb_build_object('status',o.status,'orderId',o.id);
 end if;
 if o.type<>'Shop Order' then
  update puppy_web.pup_kofi_orders set status='recorded',pending_reason=null where id=o.id;
  return jsonb_build_object('status','recorded','orderId',o.id);
 end if;
 -- Product mapping + amount/currency check before any grant.
 if jsonb_typeof(o.shop_items)<>'array' or jsonb_array_length(o.shop_items)=0 then
  reason:='missing_shop_items';
 else
  for item in select * from jsonb_array_elements(o.shop_items) loop
   select * into product from puppy_web.pup_kofi_products
    where direct_link_code=item->>'direct_link_code' and active;
   if not found then reason:='unknown_product'; exit; end if;
   keys:=keys||product.product_key;
   if product.rarity is not null then tiers:=tiers||product.rarity; end if;
   expected:=expected+product.price_usd*greatest(1,least(10,coalesce((item->>'quantity')::integer,1)));
  end loop;
  if reason is null and (upper(coalesce(o.currency,''))<>'USD'
   or o.amount is null or abs(o.amount-expected)>0.01) then
   reason:='amount_mismatch';
  end if;
 end if;
 -- Delivery address: "Pup Account: name" (+ "Puppy: name" for tiers).
 username_text:=coalesce(nullif(trim(p_username_override),''),
  (regexp_match(coalesce(o.message,''),'pup\s*account\s*:\s*([A-Za-z0-9_.-]{1,64})','i'))[1]);
 puppy_text:=coalesce(nullif(trim(p_puppy_override),''),
  (regexp_match(coalesce(o.message,''),'puppy\s*:\s*([A-Za-z0-9_ -]{1,64})','i'))[1]);
 if reason is null and array_length(tiers,1) is not null then
  if puppy_text is null then
   reason:='missing_puppy_name';
  else
   select * into sellable from puppy_web.pup_kofi_sellable
    where puppy_id=lower(trim(puppy_text))
     or lower(regexp_replace(puppy_name,'[^a-zA-Z0-9]+',' ','g'))
        =lower(regexp_replace(trim(puppy_text),'[^a-zA-Z0-9]+',' ','g'))
    limit 1;
   if not found then reason:='puppy_not_sellable';
   elsif not (sellable.rarity=any(tiers)) then reason:='rarity_mismatch';
   end if;
  end if;
 end if;
 if reason is null and username_text is null then reason:='missing_username'; end if;
 if reason is null then
  select a.id,a.player_uuid,a.username,a.status,a.is_protected,a.created_at,p.status as player_status
   into acct
  from puppy_accounts.pup_accounts a
  join puppy_pupeye.pupeye_players p on p.id=a.player_uuid
  where lower(a.username)=lower(username_text)
     or upper(p.friend_code)=upper(username_text)
  limit 1;
  if not found then reason:='username_not_found';
  elsif acct.is_protected then reason:='protected_account';
  elsif acct.status<>'active' or acct.player_status<>'active' then reason:='account_not_active';
  elsif o.kofi_timestamp is not null and acct.created_at>o.kofi_timestamp then
   reason:='account_created_after_order';
  elsif exists(select 1 from puppy_pupeye.pupeye_ban_targets t
        join puppy_pupeye.pupeye_global_bans b on b.id=t.ban_uuid
        where t.player_uuid=acct.player_uuid and b.status='active'
         and b.revoked_at is null
         and (b.expires_at is null or b.expires_at>now())) then
   reason:='account_banned';
  elsif exists(select 1 from puppy_web.pup_kofi_shop_blocks bl
        where bl.account_uuid=acct.id
         or (o.buyer_email_hash is not null and bl.buyer_email_hash=o.buyer_email_hash)) then
   reason:='shop_blocked';
  elsif not exists(select 1 from puppy_game.pup_account_saves s
        where s.account_uuid=acct.id) then
   reason:='no_cloud_save';
  end if;
 end if;
 if reason is not null then
  update puppy_web.pup_kofi_orders
   set status='pending',pending_reason=reason,product_keys=keys,
    recipient_username=username_text,
    puppy_id=case when sellable.puppy_id is not null then sellable.puppy_id else puppy_id end
   where id=o.id;
  return jsonb_build_object('status','pending','orderId',o.id,'reason',reason);
 end if;
 update puppy_web.pup_kofi_orders
  set product_keys=keys,recipient_account_uuid=acct.id,
   recipient_player_uuid=acct.player_uuid,recipient_username=acct.username,
   puppy_id=sellable.puppy_id
  where id=o.id;
 return puppy_web.kofi_grant_order(o.id);
end $$;
revoke all on function puppy_web.kofi_resolve_and_grant(uuid,text,text)
 from public,anon,authenticated,service_role;

-- Webhook entry point. Payload is the parsed Ko-fi `data` JSON; the
-- verification token inside it is checked against Vault and never stored.
create function public.pup_kofi_process_order(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 existing puppy_web.pup_kofi_orders%rowtype; order_id uuid;
 email_text text;
begin
 if p_payload is null or jsonb_typeof(p_payload)<>'object' then
  raise exception 'KOFI_PAYLOAD_INVALID';
 end if;
 if not puppy_web.kofi_token_ok(p_payload->>'verification_token') then
  raise exception 'KOFI_TOKEN_INVALID';
 end if;
 select * into existing from puppy_web.pup_kofi_orders
  where (p_payload->>'message_id' is not null and message_id=p_payload->>'message_id')
     or (p_payload->>'kofi_transaction_id' is not null
         and kofi_transaction_id=p_payload->>'kofi_transaction_id')
  limit 1;
 if found then
  return jsonb_build_object('status','duplicate','orderId',existing.id,
   'orderStatus',existing.status);
 end if;
 email_text:=lower(nullif(trim(p_payload->>'email'),''));
 insert into puppy_web.pup_kofi_orders(
  message_id,kofi_transaction_id,type,amount,currency,buyer_name,buyer_email,
  buyer_email_hash,message,shop_items,is_public,kofi_timestamp)
 values(
  nullif(p_payload->>'message_id',''),nullif(p_payload->>'kofi_transaction_id',''),
  coalesce(nullif(p_payload->>'type',''),'Unknown'),
  case when (p_payload->>'amount') ~ '^[0-9]+(\.[0-9]{1,2})?$'
   then (p_payload->>'amount')::numeric end,
  nullif(p_payload->>'currency',''),
  left(nullif(p_payload->>'from_name',''),200),left(email_text,320),
  case when email_text is null then null
   else encode(extensions.digest(email_text,'sha256'),'hex') end,
  left(nullif(p_payload->>'message',''),4000),
  case when jsonb_typeof(p_payload->'shop_items')='array'
   then p_payload->'shop_items' else '[]'::jsonb end,
  case when jsonb_typeof(p_payload->'is_public')='boolean'
   then (p_payload->>'is_public')::boolean end,
  case when (p_payload->>'timestamp') ~ '^\d{4}-\d{2}-\d{2}T'
   then (p_payload->>'timestamp')::timestamptz end)
 returning id into order_id;
 return puppy_web.kofi_resolve_and_grant(order_id);
end $$;
revoke all on function public.pup_kofi_process_order(jsonb) from public,anon,authenticated;
grant execute on function public.pup_kofi_process_order(jsonb) to service_role;

-- Per-account bound state for UI labelling + Trade Hub picker exclusion.
create function public.pup_kofi_bound_state(p_account uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'puppies',coalesce((select jsonb_object_agg(puppy_id,
    jsonb_build_object('bound',bound_copy,'tradeable',tradeable_copy))
   from puppy_web.pup_puppy_copies where account_uuid=p_account),'{}'::jsonb),
  'accessories',coalesce((select jsonb_object_agg(accessory,
    jsonb_build_object('bound',bound_copy,'earned',earned_copy))
   from puppy_web.pup_accessory_copies where account_uuid=p_account),'{}'::jsonb))
$$;
revoke all on function public.pup_kofi_bound_state(uuid) from public,anon,authenticated;
grant execute on function public.pup_kofi_bound_state(uuid) to service_role;

create function puppy_web.kofi_actor(p_actor uuid,p_developer_only boolean default false)
returns uuid language plpgsql stable security definer set search_path='' as $$
declare actor_player uuid; actor_role text;
begin
 select a.player_uuid,p.guild_role into actor_player,actor_role
 from puppy_accounts.pup_accounts a
 join puppy_pupeye.pupeye_players p on p.id=a.player_uuid
 where a.id=p_actor and a.status='active' and p.status='active';
 if actor_player is null or actor_role not in ('ADMIN','DEVELOPER') then
  raise exception 'STAFF_REQUIRED';
 end if;
 if p_developer_only and actor_role<>'DEVELOPER' then
  raise exception 'DEVELOPER_REQUIRED';
 end if;
 return actor_player;
end $$;
revoke all on function puppy_web.kofi_actor(uuid,boolean) from public,anon,authenticated,service_role;

create function public.pup_kofi_admin_list(p_actor uuid,p_query text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare q text:=lower(nullif(trim(coalesce(p_query,'')),''));
begin
 perform puppy_web.kofi_actor(p_actor,false);
 return jsonb_build_object(
  'orders',coalesce((select jsonb_agg(row_to_json(x) order by x.created_at desc) from (
    select o.id,o.kofi_transaction_id,o.type,o.amount,o.currency,o.buyer_name,
     o.buyer_email,o.message,o.shop_items,o.status,o.pending_reason,
     o.recipient_username,o.puppy_id,o.product_keys,o.grant_summary,
     o.shortfall,o.created_at,o.granted_at,o.revoked_at,o.revoke_reason
    from puppy_web.pup_kofi_orders o
    where q is null or lower(coalesce(o.kofi_transaction_id,'')) like '%'||q||'%'
     or lower(coalesce(o.recipient_username,'')) like '%'||q||'%'
     or lower(coalesce(o.buyer_email,'')) like '%'||q||'%'
     or o.status=q
    order by o.created_at desc limit 100) x),'[]'::jsonb),
  'products',coalesce((select jsonb_agg(row_to_json(p) order by p.price_usd,p.product_key) from (
    select product_key,direct_link_code,price_usd,rarity,conversion_coins,active
    from puppy_web.pup_kofi_products) p),'[]'::jsonb),
  'pendingCount',(select count(*) from puppy_web.pup_kofi_orders where status='pending'));
end $$;
revoke all on function public.pup_kofi_admin_list(uuid,text) from public,anon,authenticated;
grant execute on function public.pup_kofi_admin_list(uuid,text) to service_role;

create function public.pup_kofi_admin_fulfill(
 p_actor uuid,p_order uuid,p_username text,p_puppy text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor_player uuid; result jsonb; o puppy_web.pup_kofi_orders%rowtype;
begin
 actor_player:=puppy_web.kofi_actor(p_actor,false);
 result:=puppy_web.kofi_resolve_and_grant(p_order,p_username,p_puppy);
 select * into o from puppy_web.pup_kofi_orders where id=p_order;
 if result->>'status'='granted' then
  update puppy_web.pup_kofi_orders set fulfilled_by_player_uuid=actor_player where id=p_order;
 end if;
 insert into puppy_admin.pup_admin_actions(actor_player_uuid,target_player_uuid,action_code,detail)
 values(actor_player,o.recipient_player_uuid,'KOFI_ORDER_FULFILL_ATTEMPT',
  jsonb_build_object('orderId',p_order,'transactionId',o.kofi_transaction_id,
   'result',result->>'status','reason',result->>'reason'));
 return result;
end $$;
revoke all on function public.pup_kofi_admin_fulfill(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.pup_kofi_admin_fulfill(uuid,uuid,text,text) to service_role;

create function public.pup_kofi_admin_product_code(
 p_actor uuid,p_product_key text,p_direct_link_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor_player uuid; code text:=nullif(trim(coalesce(p_direct_link_code,'')),'');
begin
 actor_player:=puppy_web.kofi_actor(p_actor,true);
 if code is not null and (length(code)>128 or code !~ '^[A-Za-z0-9_-]+$') then
  raise exception 'KOFI_PRODUCT_CODE_INVALID';
 end if;
 update puppy_web.pup_kofi_products
  set direct_link_code=code,updated_at=now() where product_key=p_product_key;
 if not found then raise exception 'KOFI_PRODUCT_NOT_FOUND'; end if;
 insert into puppy_admin.pup_admin_actions(actor_player_uuid,target_player_uuid,action_code,detail)
 values(actor_player,null,'KOFI_PRODUCT_CODE_UPDATED',
  jsonb_build_object('productKey',p_product_key,'mapped',code is not null));
 return jsonb_build_object('productKey',p_product_key,'mapped',code is not null);
end $$;
revoke all on function public.pup_kofi_admin_product_code(uuid,text,text) from public,anon,authenticated;
grant execute on function public.pup_kofi_admin_product_code(uuid,text,text) to service_role;

-- Refund/chargeback revocation by transaction ID (Developer only).
-- Currency deducts floor-at-zero, shortfall recorded, never negative.
-- Bound puppy/accessory copies are removed; earned/tradeable copies stay.
create function public.pup_kofi_admin_revoke(
 p_actor uuid,p_transaction_id text,p_reason text,p_block_shop boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor_player uuid; o puppy_web.pup_kofi_orders%rowtype;
 e puppy_web.pup_kofi_entitlements%rowtype;
 s puppy_game.pup_account_saves%rowtype; updated jsonb; vals jsonb;
 owned jsonb; accessories jsonb; counter numeric; deduct bigint;
 shortfall_json jsonb:='{}'::jsonb; removed jsonb:='[]'::jsonb;
begin
 actor_player:=puppy_web.kofi_actor(p_actor,true);
 if coalesce(length(trim(p_reason)),0) not between 3 and 500 then
  raise exception 'KOFI_REVOKE_REASON_REQUIRED';
 end if;
 select * into o from puppy_web.pup_kofi_orders
  where kofi_transaction_id=trim(p_transaction_id) for update;
 if not found then raise exception 'KOFI_ORDER_NOT_FOUND'; end if;
 if o.status='revoked' then return jsonb_build_object('status','duplicate','orderId',o.id); end if;
 if o.status<>'granted' then
  update puppy_web.pup_kofi_orders
   set status='refunded',revoked_at=now(),revoked_by_player_uuid=actor_player,
    revoke_reason=trim(p_reason)
   where id=o.id;
  return jsonb_build_object('status','refunded','orderId',o.id);
 end if;
 select * into s from puppy_game.pup_account_saves
  where account_uuid=o.recipient_account_uuid for update;
 updated:=s.save_data; vals:=updated#>'{stores,puppy_clicker_save,values}';
 owned:=case when jsonb_typeof(vals->'unlocked_puppies')='array' then vals->'unlocked_puppies' else '[]'::jsonb end;
 accessories:=case when jsonb_typeof(vals->'owned_accessories_v7')='array' then vals->'owned_accessories_v7' else '["None"]'::jsonb end;
 for e in select * from puppy_web.pup_kofi_entitlements
  where order_id=o.id and status in ('granted','converted') order by granted_at desc
  for update loop
  if e.kind in ('currency','conversion') then
   counter:=coalesce((vals->>e.item_key)::numeric,0);
   deduct:=least(e.amount,greatest(0,counter)::bigint);
   vals:=jsonb_set(vals,array[e.item_key],to_jsonb((counter-deduct)::bigint));
   if deduct<e.amount then
    shortfall_json:=jsonb_set(shortfall_json,array[e.item_key],
     to_jsonb(coalesce((shortfall_json->>e.item_key)::bigint,0)+(e.amount-deduct)));
   end if;
  elsif e.kind='puppy' then
   update puppy_web.pup_puppy_copies set bound_copy=false,updated_at=now()
    where account_uuid=o.recipient_account_uuid and puppy_id=e.item_key;
   if not exists(select 1 from puppy_web.pup_puppy_copies
      where account_uuid=o.recipient_account_uuid and puppy_id=e.item_key
       and tradeable_copy) then
    select coalesce(jsonb_agg(x),'[]'::jsonb) into owned
     from jsonb_array_elements_text(owned) x where x<>e.item_key;
   end if;
  elsif e.kind='accessory' then
   update puppy_web.pup_accessory_copies set bound_copy=false,updated_at=now()
    where account_uuid=o.recipient_account_uuid and accessory=e.item_key;
   if not exists(select 1 from puppy_web.pup_accessory_copies
      where account_uuid=o.recipient_account_uuid and accessory=e.item_key
       and earned_copy) then
    select coalesce(jsonb_agg(x),'[]'::jsonb) into accessories
     from jsonb_array_elements_text(accessories) x where x<>e.item_key;
    if vals->>'accessory'=e.item_key then
     vals:=jsonb_set(vals,'{accessory}',to_jsonb('None'::text));
    end if;
   end if;
  end if;
  update puppy_web.pup_kofi_entitlements
   set status='revoked',revoked_at=now() where id=e.id;
  removed:=removed||to_jsonb(e.label);
 end loop;
 vals:=jsonb_set(vals,'{unlocked_puppies}',owned);
 vals:=jsonb_set(vals,'{owned_accessories_v7}',accessories);
 updated:=jsonb_set(updated,'{stores,puppy_clicker_save,values}',vals);
 updated:=jsonb_set(updated,'{savedAtEpochMs}',
  to_jsonb(floor(extract(epoch from now())*1000)::bigint));
 if s.account_uuid is not null then
  update puppy_game.pup_account_saves
   set save_data=updated,revision=revision+1,updated_at=now(),
    payload_hash_sha256=encode(extensions.digest(public.pup_exchange_canonical(updated),'sha256'),'hex')
   where account_uuid=o.recipient_account_uuid and player_uuid=s.player_uuid;
 end if;
 update puppy_web.pup_kofi_orders
  set status='revoked',revoked_at=now(),revoked_by_player_uuid=actor_player,
   revoke_reason=trim(p_reason),shortfall=shortfall_json
  where id=o.id;
 if p_block_shop then
  insert into puppy_web.pup_kofi_shop_blocks(account_uuid,buyer_email_hash,reason,created_by_player_uuid)
  values(o.recipient_account_uuid,o.buyer_email_hash,trim(p_reason),actor_player);
 end if;
 insert into puppy_game.pup_system_notifications(player_uuid,kind,title,body,detail)
 values(o.recipient_player_uuid,'item_remove','Ko-fi purchase removed',
  left('A refund or chargeback removed this Ko-fi purchase from your account: '
  ||(select string_agg(x,', ') from jsonb_array_elements_text(removed) x)
  ||'. Anything you earned free stays yours. Contact support if this is a mistake.',1500),
  jsonb_build_object('source','kofi','orderId',o.id,
   'transactionId',o.kofi_transaction_id,'removed',removed));
 insert into puppy_admin.pup_admin_actions(actor_player_uuid,target_player_uuid,action_code,detail)
 values(actor_player,o.recipient_player_uuid,'KOFI_ORDER_REVOKED',
  jsonb_build_object('orderId',o.id,'transactionId',o.kofi_transaction_id,
   'shortfall',shortfall_json,'blockShop',p_block_shop));
 return jsonb_build_object('status','revoked','orderId',o.id,
  'removed',removed,'shortfall',shortfall_json);
end $$;
revoke all on function public.pup_kofi_admin_revoke(uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.pup_kofi_admin_revoke(uuid,text,text,boolean) to service_role;

-- Exchange completion guard: a purchased bound copy can never be the
-- copy that moves. Offer/counter checks live in pup-exchange eligible();
-- this is the completion-time re-check for web, native, and inbox gifts.
create function puppy_web.kofi_exchange_guard(p_offer uuid)
returns void language plpgsql security definer set search_path='' as $$
declare o puppy_exchange.pup_exchange_offers%rowtype; pid text;
begin
 select * into o from puppy_exchange.pup_exchange_offers where id=p_offer;
 -- Only live offers are guarded; completed/expired/cancelled replays keep
 -- the inner function's own state errors (EXCHANGE_OFFER_NOT_PENDING etc).
 if not found or o.state not in ('pending','countered') then return; end if;
 -- Privileged/Developer gifters mint restricted puppies as staff; their
 -- own bound copy is never consumed (save trigger restores it).
 if o.kind='gift' and (exists(select 1 from puppy_exchange.pup_exchange_privileged_gifters
      where account_uuid=o.sender and enabled)
    or exists(select 1 from puppy_accounts.pup_accounts a
      join puppy_pupeye.pupeye_players p on p.id=a.player_uuid
      where a.id=o.sender and p.guild_role='DEVELOPER' and p.status='active')) then
  return;
 end if;
 foreach pid in array coalesce(o.offered,'{}') loop
  if exists(select 1 from puppy_web.pup_puppy_copies
     where account_uuid=o.sender and puppy_id=pid and bound_copy
      and not tradeable_copy) then
   raise exception 'PURCHASED_ITEM_BOUND';
  end if;
  if not exists(select 1 from puppy_web.pup_puppy_copies
     where account_uuid=o.sender and puppy_id=pid and tradeable_copy) then
   raise exception 'EXCHANGE_NOT_TRANSFERABLE';
  end if;
 end loop;
 if o.kind='trade' then
  foreach pid in array coalesce(o.requested,'{}') loop
   if exists(select 1 from puppy_web.pup_puppy_copies
      where account_uuid=o.recipient and puppy_id=pid and bound_copy
       and not tradeable_copy) then
    raise exception 'PURCHASED_ITEM_BOUND';
   end if;
   if not exists(select 1 from puppy_web.pup_puppy_copies
      where account_uuid=o.recipient and puppy_id=pid and tradeable_copy) then
    raise exception 'EXCHANGE_NOT_TRANSFERABLE';
   end if;
  end loop;
 end if;
end $$;
revoke all on function puppy_web.kofi_exchange_guard(uuid) from public,anon,authenticated,service_role;

create function puppy_web.kofi_exchange_after(p_offer uuid)
returns void language plpgsql security definer set search_path='' as $$
declare o puppy_exchange.pup_exchange_offers%rowtype; pid text;
begin
 select * into o from puppy_exchange.pup_exchange_offers where id=p_offer;
 if not found or o.state<>'completed' then return; end if;
 foreach pid in array coalesce(o.offered,'{}') loop
  update puppy_web.pup_puppy_copies set tradeable_copy=false,updated_at=now()
   where account_uuid=o.sender and puppy_id=pid;
  insert into puppy_web.pup_puppy_copies(account_uuid,puppy_id,bound_copy,tradeable_copy)
  values(o.recipient,pid,false,true)
  on conflict(account_uuid,puppy_id) do update set tradeable_copy=true,updated_at=now();
 end loop;
 if o.kind='trade' then
  foreach pid in array coalesce(o.requested,'{}') loop
   update puppy_web.pup_puppy_copies set tradeable_copy=false,updated_at=now()
    where account_uuid=o.recipient and puppy_id=pid;
   insert into puppy_web.pup_puppy_copies(account_uuid,puppy_id,bound_copy,tradeable_copy)
   values(o.sender,pid,false,true)
   on conflict(account_uuid,puppy_id) do update set tradeable_copy=true,updated_at=now();
  end loop;
 end if;
end $$;
revoke all on function puppy_web.kofi_exchange_after(uuid) from public,anon,authenticated,service_role;

alter function puppy_rarity.pup_exchange_confirm_from_inbox(uuid,uuid)
 rename to pup_exchange_confirm_from_inbox_inner;
create function puppy_rarity.pup_exchange_confirm_from_inbox(p_offer uuid,p_actor uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform puppy_web.kofi_exchange_guard(p_offer);
 result:=puppy_rarity.pup_exchange_confirm_from_inbox_inner(p_offer,p_actor);
 perform puppy_web.kofi_exchange_after(p_offer);
 return result;
end $$;
revoke all on function puppy_rarity.pup_exchange_confirm_from_inbox(uuid,uuid),
 puppy_rarity.pup_exchange_confirm_from_inbox_inner(uuid,uuid)
 from public,anon,authenticated,service_role;

-- Buy-then-earn: claiming a free puppy reward (code/staff/event) while
-- holding only the bound copy grants the tradeable copy instead of the
-- already-owned replacement. Staff gifts never unbind the bought copy.
alter function puppy_web.pup_reward_redeem_checked(uuid,uuid,bigint)
 rename to pup_reward_redeem_checked_inner;
create function puppy_web.pup_reward_redeem_checked(p_account uuid,p_id uuid,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 q puppy_web.pup_reward_inbox%rowtype;
 s puppy_game.pup_account_saves%rowtype;
begin
 select * into q from puppy_web.pup_reward_inbox
  where id=p_id and account_uuid=p_account;
 if found and q.reward_key='puppy' and q.source<>'player'
  and q.claimed_at is null
  and exists(select 1 from puppy_web.pup_puppy_copies
   where account_uuid=p_account and puppy_id=q.puppy_id
    and bound_copy and not tradeable_copy) then
  select * into s from puppy_game.pup_account_saves
   where account_uuid=p_account for update;
  if not found then return jsonb_build_object('status','CLOUD_SAVE_REQUIRED'); end if;
  select * into q from puppy_web.pup_reward_inbox
   where id=p_id and account_uuid=p_account for update;
  if q.claimed_at is not null then
   return jsonb_build_object('status','duplicate','label',q.claimed_label);
  end if;
  if s.revision<>p_revision then
   return jsonb_build_object('status','CLOUD_SAVE_CONFLICT');
  end if;
  update puppy_web.pup_puppy_copies
   set tradeable_copy=true,updated_at=now()
   where account_uuid=p_account and puppy_id=q.puppy_id;
  update puppy_game.pup_account_saves
   set revision=revision+1,updated_at=now() where account_uuid=p_account;
  update puppy_web.pup_reward_inbox
   set claimed_at=now(),read_at=coalesce(read_at,now()),claimed_label=q.label
   where id=p_id;
  if q.source='admin' then
   update puppy_exchange.pup_gift_requests set gifted_revision=s.revision+1
    where id::text=split_part(q.source_key,':',2)
     and account_uuid=p_account and status='approved' and gifted_revision is null;
  end if;
  return jsonb_build_object('status','saved','label',q.label);
 end if;
 begin
  return puppy_web.pup_reward_redeem_checked_inner(p_account,p_id,p_revision);
 exception when raise_exception then
  if SQLERRM in ('PURCHASED_ITEM_BOUND','EXCHANGE_NOT_TRANSFERABLE')
   and q.source='player' then
   return jsonb_build_object('status','REWARD_GIFT_INELIGIBLE');
  end if;
  raise;
 end;
end $$;
revoke all on function puppy_web.pup_reward_redeem_checked(uuid,uuid,bigint),
 puppy_web.pup_reward_redeem_checked_inner(uuid,uuid,bigint)
 from public,anon,authenticated,service_role;

-- Staff gift queue: pup_rarity_gift rejects already-owned puppies, which
-- would block granting the tradeable copy to a bound-only owner. Wrap it:
-- for that one case, briefly hide the bound unlock inside the same
-- transaction so the inner function queues the gift, then restore the
-- exact save + bound state. Any inner failure rolls everything back, and
-- claiming the queued gift sets tradeable_copy via the wrapper above.
alter function public.pup_rarity_gift(uuid,uuid,text,uuid,text,uuid)
 rename to pup_rarity_gift_inner;
create function public.pup_rarity_gift(
 p_actor uuid,p_target uuid,p_puppy text,p_operation uuid,
 p_reason text,p_request uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 saved puppy_game.pup_account_saves%rowtype;
 result jsonb; owned jsonb;
begin
 select * into saved from puppy_game.pup_account_saves
  where player_uuid=p_target;
 if found and saved.account_uuid is not null
  and exists(select 1 from puppy_web.pup_puppy_copies
   where account_uuid=saved.account_uuid and puppy_id=p_puppy
    and bound_copy and not tradeable_copy)
  and not exists(select 1 from puppy_rarity.history
   where actor=p_actor and operation_id=p_operation)
  and not exists(select 1 from puppy_web.pup_reward_inbox q
   where q.account_uuid=saved.account_uuid and q.puppy_id=p_puppy
    and q.claimed_at is null and q.source<>'player') then
  select coalesce(jsonb_agg(x),'[]'::jsonb) into owned
   from jsonb_array_elements_text(coalesce(
    saved.save_data#>'{stores,puppy_clicker_save,values,unlocked_puppies}',
    '[]'::jsonb)) x where x<>p_puppy;
  update puppy_web.pup_puppy_copies set bound_copy=false
   where account_uuid=saved.account_uuid and puppy_id=p_puppy;
  update puppy_game.pup_account_saves
   set save_data=jsonb_set(save_data,
    '{stores,puppy_clicker_save,values,unlocked_puppies}',owned)
   where account_uuid=saved.account_uuid;
  result:=public.pup_rarity_gift_inner(
   p_actor,p_target,p_puppy,p_operation,p_reason,p_request);
  update puppy_web.pup_puppy_copies set bound_copy=true,updated_at=now()
   where account_uuid=saved.account_uuid and puppy_id=p_puppy;
  update puppy_game.pup_account_saves set save_data=saved.save_data
   where account_uuid=saved.account_uuid;
  return result;
 end if;
 return public.pup_rarity_gift_inner(
  p_actor,p_target,p_puppy,p_operation,p_reason,p_request);
end $$;
revoke all on function public.pup_rarity_gift(uuid,uuid,text,uuid,text,uuid),
 public.pup_rarity_gift_inner(uuid,uuid,text,uuid,text,uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.pup_rarity_gift(uuid,uuid,text,uuid,text,uuid)
 to service_role;

-- Account migration: bound ledger unions into the target in both Combine
-- and Replace, before the source account is closed/deleted. Fires when
-- execution starts; the merged save write then restores bound unlocks via
-- the reconcile trigger. Bound items arrive still bound.
create function puppy_web.kofi_migration_union()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.state='executing' and old.state is distinct from 'executing' then
  insert into puppy_web.pup_puppy_copies(account_uuid,puppy_id,bound_copy,tradeable_copy)
  select new.target_account_uuid,puppy_id,bound_copy,tradeable_copy
  from puppy_web.pup_puppy_copies where account_uuid=new.source_account_uuid
  on conflict(account_uuid,puppy_id) do update
   set bound_copy=puppy_web.pup_puppy_copies.bound_copy or excluded.bound_copy,
    tradeable_copy=puppy_web.pup_puppy_copies.tradeable_copy or excluded.tradeable_copy,
    updated_at=now();
  insert into puppy_web.pup_accessory_copies(account_uuid,accessory,bound_copy,earned_copy)
  select new.target_account_uuid,accessory,bound_copy,earned_copy
  from puppy_web.pup_accessory_copies where account_uuid=new.source_account_uuid
  on conflict(account_uuid,accessory) do update
   set bound_copy=puppy_web.pup_accessory_copies.bound_copy or excluded.bound_copy,
    earned_copy=puppy_web.pup_accessory_copies.earned_copy or excluded.earned_copy,
    updated_at=now();
  update puppy_web.pup_kofi_orders
   set recipient_account_uuid=new.target_account_uuid,
    recipient_player_uuid=new.target_player_uuid
   where recipient_account_uuid=new.source_account_uuid;
  update puppy_web.pup_kofi_entitlements
   set account_uuid=new.target_account_uuid,player_uuid=new.target_player_uuid
   where account_uuid=new.source_account_uuid;
  update puppy_web.pup_kofi_shop_blocks
   set account_uuid=new.target_account_uuid
   where account_uuid=new.source_account_uuid;
 end if;
 return new;
end $$;
revoke all on function puppy_web.kofi_migration_union() from public,anon,authenticated,service_role;
drop trigger if exists pup_kofi_migration_union on public.pup_account_migrations;
create trigger pup_kofi_migration_union
 before update of state on public.pup_account_migrations
 for each row execute function puppy_web.kofi_migration_union();

-- Erasure scrub: bound items die with the account; an anonymized
-- transaction record is retained (tax/refund/chargeback evidence) with
-- buyer/recipient links cleared. Called by the staff erasure cascade.
create function public.pup_kofi_erasure_scrub(p_account uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare orders integer; entitlements integer;
begin
 update puppy_web.pup_kofi_orders
  set recipient_account_uuid=null,recipient_player_uuid=null,
   recipient_username=null,buyer_name=null,buyer_email=null,message=null
  where recipient_account_uuid=p_account;
 get diagnostics orders=row_count;
 update puppy_web.pup_kofi_entitlements
  set account_uuid=null,player_uuid=null where account_uuid=p_account;
 get diagnostics entitlements=row_count;
 delete from puppy_web.pup_puppy_copies where account_uuid=p_account;
 delete from puppy_web.pup_accessory_copies where account_uuid=p_account;
 delete from puppy_web.pup_kofi_shop_blocks where account_uuid=p_account;
 return jsonb_build_object('ordersAnonymized',orders,'entitlementsAnonymized',entitlements);
end $$;
revoke all on function public.pup_kofi_erasure_scrub(uuid) from public,anon,authenticated;
grant execute on function public.pup_kofi_erasure_scrub(uuid) to service_role;

notify pgrst,'reload schema';

-- pup-exchange (Edge, service-role) reads copy state through PostgREST:
-- public security-invoker view, select-only, service_role only.
grant select on puppy_web.pup_puppy_copies to service_role;
create or replace view public.pup_puppy_copies with (security_invoker=true) as
 select account_uuid,puppy_id,bound_copy,tradeable_copy,updated_at
 from puppy_web.pup_puppy_copies;
revoke all on public.pup_puppy_copies from public,anon,authenticated;
grant select on public.pup_puppy_copies to service_role;
grant select on puppy_web.pup_accessory_copies to service_role;
create or replace view public.pup_accessory_copies with (security_invoker=true) as
 select account_uuid,accessory,bound_copy,earned_copy,updated_at
 from puppy_web.pup_accessory_copies;
revoke all on public.pup_accessory_copies from public,anon,authenticated;
grant select on public.pup_accessory_copies to service_role;

-- Privacy summary/export + erasure preview read orders through this
-- allowlisted view only: no buyer name/email/message, no token, ever.
grant select on puppy_web.pup_kofi_orders to service_role;
create or replace view public.pup_kofi_orders with (security_invoker=true) as
 select id,recipient_account_uuid,kofi_transaction_id,type,amount,currency,
  status,pending_reason,puppy_id,product_keys,grant_summary,shortfall,
  created_at,granted_at,revoked_at
 from puppy_web.pup_kofi_orders;
revoke all on public.pup_kofi_orders from public,anon,authenticated;
grant select on public.pup_kofi_orders to service_role;
notify pgrst,'reload schema';
