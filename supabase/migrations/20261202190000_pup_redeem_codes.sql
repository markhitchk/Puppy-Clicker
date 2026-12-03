-- Puppy Code redemption service: registry + once-per-account redemptions + inbox delivery.

-- Puppy Code redemption: server-side code registry, once-per-account
-- redemptions, and rewards delivered through the shared reward inbox.
alter table puppy_web.pup_reward_inbox drop constraint pup_reward_inbox_source_check;
alter table puppy_web.pup_reward_inbox add constraint pup_reward_inbox_source_check
 check(source in ('advent','referral','admin','player','redeem'));

create table puppy_web.pup_redeem_codes(
 id text primary key,
 code_hash text not null unique,
 status text not null default 'active' check(status in ('active','disabled')),
 rewards jsonb not null,
 message text not null,
 flags text[] not null default '{}',
 starts_at timestamptz,
 expires_at timestamptz,
 created_at timestamptz not null default now()
);
alter table puppy_web.pup_redeem_codes enable row level security;
revoke all on puppy_web.pup_redeem_codes from public,anon,authenticated,service_role;

create table puppy_web.pup_code_redemptions(
 account_uuid uuid not null references puppy_accounts.pup_accounts(id) on delete cascade,
 code_id text not null references puppy_web.pup_redeem_codes(id),
 redeemed_at timestamptz not null default now(),
 primary key(account_uuid,code_id)
);
alter table puppy_web.pup_code_redemptions enable row level security;
revoke all on puppy_web.pup_code_redemptions from public,anon,authenticated,service_role;

create function public.pup_redeem_code(p_account uuid,p_code_hash text,p_role text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c puppy_web.pup_redeem_codes%rowtype; r jsonb; i integer:=0; k text; n integer; pup text; lbl text; labels text[]:='{}';
 allowed text[]:=array['HIDDEN_PROMO','SPECIAL_REVEAL','EVENT_CODE','PATREON_CODE','BUG_BOUNTY','NO_HISTORY_DETAILS','DEV_ONLY'];
begin
 select * into c from puppy_web.pup_redeem_codes where code_hash=p_code_hash for update;
 if not found then return jsonb_build_object('status','PUP_REDEEM_INVALID'); end if;
 if c.status<>'active' or (c.starts_at is not null and now()<c.starts_at) or (c.expires_at is not null and now()>=c.expires_at) then
  return jsonb_build_object('status','PUP_REDEEM_UNAVAILABLE'); end if;
 if exists(select 1 from unnest(c.flags) f where f not in (select unnest(allowed))) then
  return jsonb_build_object('status','PUP_REDEEM_RESTRICTED'); end if;
 if 'DEV_ONLY'=any(c.flags) and coalesce(p_role,'') not in ('ADMIN','DEVELOPER') then
  return jsonb_build_object('status','PUP_REDEEM_RESTRICTED'); end if;
 if jsonb_typeof(c.rewards)<>'array' or jsonb_array_length(c.rewards)=0 then
  return jsonb_build_object('status','PUP_REDEEM_INVALID_REWARD'); end if;
 -- Validate the whole bundle before granting anything (atomic, like the local engine).
 for r in select * from jsonb_array_elements(c.rewards) loop
  if r->>'type'='treats' then
   if not (r->>'amount' ~ '^[0-9]+$') or (r->>'amount')::bigint<1 or (r->>'amount')::bigint>10000 then
    return jsonb_build_object('status','PUP_REDEEM_INVALID_REWARD'); end if;
  elsif r->>'type'='puppy' then
   if not exists(select 1 from puppy_rarity.catalog pc where pc.puppy_id=r->>'puppyId' and pc.published) then
    return jsonb_build_object('status','PUP_REDEEM_INVALID_REWARD'); end if;
  elsif r->>'type'='upgrade_tickets' then
   if upper(coalesce(r->>'rarity','')) not in ('COMMON','UNCOMMON','RARE','EPIC','LEGENDARY')
    or not (r->>'amount' ~ '^[0-9]+$') or (r->>'amount')::int<1 or (r->>'amount')::int>100 then
    return jsonb_build_object('status','PUP_REDEEM_INVALID_REWARD'); end if;
  else return jsonb_build_object('status','PUP_REDEEM_INVALID_REWARD'); end if;
 end loop;
 if exists(select 1 from puppy_web.pup_code_redemptions where account_uuid=p_account and code_id=c.id) then
  return jsonb_build_object('status','PUP_REDEEM_ALREADY'); end if;
 insert into puppy_web.pup_code_redemptions(account_uuid,code_id) values(p_account,c.id);
 for r in select * from jsonb_array_elements(c.rewards) loop
  i:=i+1;
  if r->>'type'='treats' then k:='treats'; n:=(r->>'amount')::int; pup:=null; lbl:=n||' Treats';
  elsif r->>'type'='puppy' then k:='puppy'; n:=1; pup:=r->>'puppyId'; lbl:='Puppy: '||replace(pup,'_',' ');
  else k:='upgrade_ticket_'||lower(r->>'rarity'); n:=(r->>'amount')::int; pup:=null;
   lbl:=n||' '||initcap(lower(r->>'rarity'))||' Upgrade Ticket'; end if;
  insert into puppy_web.pup_reward_inbox(account_uuid,source,source_key,reward_key,amount,puppy_id,label)
  values(p_account,'redeem',c.id||':'||i,k,n,pup,lbl);
  labels:=labels||lbl;
 end loop;
 return jsonb_build_object('status','SAVED','message',c.message,'rewards',to_jsonb(labels));
end $$;

create function public.pup_rewards_overview(p_account uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'pending',coalesce((select jsonb_agg(jsonb_build_object('id',id,'source',source,'label',label,'rewardKey',reward_key,'amount',amount,'puppyId',puppy_id,'createdAt',created_at) order by created_at)
   from puppy_web.pup_reward_inbox where account_uuid=p_account and claimed_at is null),'[]'::jsonb),
 'claimed',coalesce((select jsonb_agg(jsonb_build_object('id',id,'source',source,'label',claimed_label,'claimedAt',claimed_at) order by claimed_at desc)
   from (select * from puppy_web.pup_reward_inbox where account_uuid=p_account and claimed_at is not null order by claimed_at desc limit 50) recent),'[]'::jsonb),
 'redemptions',coalesce((select jsonb_agg(jsonb_build_object('codeId',r.code_id,'message',c.message,'redeemedAt',r.redeemed_at) order by r.redeemed_at desc)
   from (select * from puppy_web.pup_code_redemptions where account_uuid=p_account order by redeemed_at desc limit 50) r
   join puppy_web.pup_redeem_codes c on c.id=r.code_id),'[]'::jsonb))
$$;

revoke all on function public.pup_redeem_code(uuid,text,text),public.pup_rewards_overview(uuid) from public,anon,authenticated;
grant execute on function public.pup_redeem_code(uuid,text,text),public.pup_rewards_overview(uuid) to service_role;

-- Puppy claims from codes: code-acquired puppies are claimable from the inbox.
CREATE OR REPLACE FUNCTION puppy_web.pup_reward_redeem_checked(p_account uuid, p_id uuid, p_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s puppy_game.pup_account_saves%rowtype; q puppy_web.pup_reward_inbox%rowtype;
 updated jsonb; v jsonb; owned jsonb; k text; n integer; lbl text; counter numeric; fields text[]; offer puppy_exchange.pup_exchange_offers%rowtype; cfg puppy_rarity.config%rowtype; restricted boolean; entry puppy_rarity.catalog%rowtype;
begin
 select * into strict cfg from puppy_rarity.config for share;
 -- Player gifts use the existing copy entitlement transaction. Lock the offer
 -- before any save, preserving the exchange lock order and all policy checks.
 select * into q from puppy_web.pup_reward_inbox where id=p_id and account_uuid=p_account;
 if found and q.source='player' then
  select * into offer from puppy_exchange.pup_exchange_offers where id=q.source_key::uuid for update;
  if not found or offer.recipient<>p_account or offer.kind<>'gift' then return jsonb_build_object('status','REWARD_NOT_FOUND'); end if;
  select * into q from puppy_web.pup_reward_inbox where id=p_id and account_uuid=p_account for update;
  if q.claimed_at is not null or offer.state='completed' then return jsonb_build_object('status','duplicate','label',q.label); end if;
  if offer.state<>'pending' or offer.expires_at<=now() then return jsonb_build_object('status','REWARD_GIFT_CLOSED'); end if;
  begin
   perform puppy_rarity.pup_exchange_confirm_from_inbox(offer.id,p_account);
  exception when raise_exception then
   if SQLERRM in ('EXCHANGE_OFFER_NOT_PENDING','EXCHANGE_OFFER_EXPIRED','EXCHANGE_CONFIRMATION_REQUIRED','EXCHANGE_FRIENDSHIP_REQUIRED','EXCHANGE_BLOCKED','EXCHANGE_ACCOUNT_NOT_ELIGIBLE','EXCHANGE_CLOUD_SAVE_REQUIRED','EXCHANGE_CLOUD_SAVE_UNSUPPORTED','EXCHANGE_INVENTORY_INVALID','EXCHANGE_GIFT_INVALID','EXCHANGE_INVALID_CONTENTS','EXCHANGE_SENDER_INVENTORY_INVALID','EXCHANGE_PUPPY_NOT_TRANSFERABLE','PUPPY_RESTRICTED','OWNER_REQUIRED') then
    return jsonb_build_object('status','REWARD_GIFT_INELIGIBLE');
   end if;
   raise;
  end;
  update puppy_web.pup_reward_inbox set claimed_at=now(),read_at=coalesce(read_at,now()),claimed_label=q.label where id=p_id;
  return jsonb_build_object('status','saved','label',q.label);
 end if;
 select * into s from puppy_game.pup_account_saves where account_uuid=p_account for update;
 if not found then return jsonb_build_object('status','CLOUD_SAVE_REQUIRED'); end if;
 select * into q from puppy_web.pup_reward_inbox where id=p_id and account_uuid=p_account for update;
 if not found then return jsonb_build_object('status','REWARD_NOT_FOUND'); end if;
 if q.claimed_at is not null then return jsonb_build_object('status','duplicate','label',q.claimed_label); end if;
 if s.revision<>p_revision then return jsonb_build_object('status','CLOUD_SAVE_CONFLICT'); end if;
 updated:=s.save_data;k:=q.reward_key;n:=q.amount;lbl:=q.label;
 if updated->>'format' is distinct from 'puppy-clicker-cloud-save' or jsonb_typeof(updated#>'{stores,puppy_clicker_save,values}') is distinct from 'object' or jsonb_typeof(updated#>'{stores,puppy_clicker_save,types}') is distinct from 'object' then raise exception 'INVALID_REWARD_SAVE'; end if;
 if k='puppy' then
  owned:=updated#>'{stores,puppy_clicker_save,values,unlocked_puppies}';
  if jsonb_typeof(owned) is distinct from 'array' then raise exception 'INVALID_REWARD_SAVE'; end if;
  if q.source='admin' then
   select * into entry from puppy_rarity.catalog where puppy_id=q.puppy_id and published;
   if not found then return jsonb_build_object('status','REWARD_GIFT_INELIGIBLE'); end if;
   select entry.rarity='unobtainable' or p.bound or not p.giftable or p.source_copy into restricted
    from puppy_exchange.pup_exchange_transfer_policy p where p.puppy_id=q.puppy_id for share;
   if not found then return jsonb_build_object('status','REWARD_GIFT_INELIGIBLE'); end if;
   if restricted and (q.sender_account_uuid is distinct from cfg.owner_id or cfg.owner_id is null or not exists(
    select 1 from puppy_exchange.pup_exchange_privileged_gifters g join puppy_accounts.pup_accounts a on a.id=g.account_uuid
    join puppy_pupeye.pupeye_players p on p.id=a.player_uuid
    where g.account_uuid=q.sender_account_uuid and g.enabled and a.status='active' and p.status='active' and p.guild_role in ('ADMIN','DEVELOPER')
   )) then return jsonb_build_object('status','REWARD_GIFT_INELIGIBLE'); end if;
   if owned ? q.puppy_id then
    update puppy_web.pup_reward_inbox set claimed_at=now(),read_at=coalesce(read_at,now()),claimed_label='Already owned' where id=p_id;
    update puppy_exchange.pup_gift_requests set gifted_revision=s.revision where id::text=split_part(q.source_key,':',2) and account_uuid=p_account and status='approved' and gifted_revision is null;
    return jsonb_build_object('status','saved','label','Already owned');
   end if;
   if restricted then perform set_config('puppy_rarity.grant',s.player_uuid::text||'/'||q.puppy_id,true); end if;
   updated:=jsonb_set(updated,'{stores,puppy_clicker_save,values,unlocked_puppies}',owned||to_jsonb(q.puppy_id));
  elsif owned ? q.puppy_id or not exists(select 1 from puppy_rarity.catalog c where c.puppy_id=q.puppy_id and c.published and c.rarity<>'unobtainable' and c.acquisition in ('standard','event','code')) then
   k:='treats'; n:=1000; lbl:='1,000 Treats (puppy replacement)';
  else updated:=jsonb_set(updated,'{stores,puppy_clicker_save,values,unlocked_puppies}',owned||to_jsonb(q.puppy_id)); end if;
 end if;
 if k<>'puppy' then
  fields:=case when k='treats' then array[k,'lifetime_treats'] when k like 'upgrade_ticket_%' then array[k,'total_tickets_found'] else array[k] end;
  foreach k in array fields loop
   v:=coalesce(updated#>array['stores','puppy_clicker_save','values',k],'0'::jsonb);
   if jsonb_typeof(v)<>'number' then raise exception 'INVALID_REWARD_COUNTER'; end if;
   counter:=(v#>>'{}')::numeric;
   if counter<0 or counter<>trunc(counter) or counter+n>9007199254740991 or (k like 'upgrade_ticket_%' and counter+n>9999) then return jsonb_build_object('status','REWARD_BALANCE_LIMIT'); end if;
   updated:=jsonb_set(updated,array['stores','puppy_clicker_save','values',k],to_jsonb((counter+n)::bigint));
   updated:=jsonb_set(updated,array['stores','puppy_clicker_save','types',k],to_jsonb(case when k like 'upgrade_ticket_%' then 'int' else 'long' end));
  end loop;
 end if;
 updated:=jsonb_set(updated,'{savedAtEpochMs}',to_jsonb(floor(extract(epoch from now())*1000)::bigint));
 update puppy_game.pup_account_saves set save_data=updated,revision=revision+1,updated_at=now(),payload_hash_sha256=encode(extensions.digest(public.pup_exchange_canonical(updated),'sha256'),'hex') where account_uuid=p_account and player_uuid=s.player_uuid;
 if q.source='admin' then
  perform set_config('puppy_rarity.grant','',true);
  update puppy_exchange.pup_gift_requests set gifted_revision=s.revision+1 where id::text=split_part(q.source_key,':',2) and account_uuid=p_account and status='approved' and gifted_revision is null;
  insert into puppy_admin.pup_admin_actions(actor_player_uuid,target_player_uuid,action_code,detail)
  select a.player_uuid,s.player_uuid,'WEB_SYSTEM_GIFT_CLAIMED',jsonb_build_object('notificationId',p_id,'reward',lbl,'revision',s.revision+1)
  from puppy_accounts.pup_accounts a where a.id=q.sender_account_uuid;
 end if;
 update puppy_web.pup_reward_inbox set claimed_at=now(),read_at=coalesce(read_at,now()),claimed_label=lbl where id=p_id;
 return jsonb_build_object('status','saved','label',lbl);
end $function$;

-- Notification title/body for redeem rewards.
CREATE OR REPLACE FUNCTION public.pup_reward_inbox(p_account uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind','reward','title',case source when 'advent' then 'Santa Paws Advent gift' when 'admin' then 'System gift' when 'player' then 'Gift from a player' when 'redeem' then 'Puppy Code reward' else 'Invite reward earned' end,
 'body',case when source='player' then 'From @'||coalesce((select a.username from puppy_accounts.pup_accounts a where a.id=q.sender_account_uuid),'Player')||': ' else '' end||label||'. Claim your reward to add it to your collection or balance.'||
 case when reward_key='puppy' and source in ('referral','advent','redeem') then ' If already owned or unavailable, you receive Treats instead.' else '' end,
 'createdAt',created_at,'read',read_at is not null,'claimable',true) order by created_at),'[]'::jsonb)
 from (select * from puppy_web.pup_reward_inbox where account_uuid=p_account and claimed_at is null and (source<>'player' or exists(select 1 from puppy_exchange.pup_exchange_offers o where o.id::text=source_key and o.recipient=p_account and o.kind='gift' and o.state='pending' and o.expires_at>now())) order by created_at,id limit 50) q
$function$;

-- Code registry seed (mirrors assets/redeem-codes.json).
insert into puppy_web.pup_redeem_codes(id,code_hash,status,rewards,message,flags) values
('buddy_hello_2026','7479bfe9cd2300a69ee03f08099a65c4b1584102df720332ab129dbe1197186c','active','[{"type": "treats", "amount": 750}]'::jsonb,'Buddy says hello! +750 treats.','{}'::text[]),
('paw_pass_2026','6a034a81325644219d0521630bbe7586ba6232b8bf30f2682d3fba0a348de5aa','active','[{"type": "treats", "amount": 1000}]'::jsonb,'Paw Pass redeemed! +1,000 treats.','{}'::text[]),
('pup_shop_boost','3c7f2f76a3310dbcbc787ca9be87a6530d7020a66df7614ea1b9bf052944f74c','active','[{"type": "treats", "amount": 2500}]'::jsonb,'Shop Boost redeemed! +2,500 treats.','{}'::text[]),
('midnight_moon','9c80a7116a0bdd3a9332f4935aa79ece71bc530c4ef44b656fdb67426277782b','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "midnight"}]'::jsonb,'Midnight unlocked and +500 treats.',array['SPECIAL_REVEAL']::text[]),
('cloud_cuddles','536e2496e91da7b3a56f27e2f433411ee5f70cd850da32f4515138fc07b9abed','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "cloud"}]'::jsonb,'Cloud unlocked and +500 treats.',array['SPECIAL_REVEAL']::text[]),
('htg_puppy_2026','336e4312e1b0e2242e87efb9420c54779f8751485f4d5f19e3168de4867f8997','active','[{"type": "treats", "amount": 10000}]'::jsonb,'HTG Puppy bonus! +10,000 treats.','{}'::text[]),
('treat_time_26','f19a941f5f46db9174fc6d6ebbe08be9298dc66705b939cc5a744dce0342f65d','active','[{"type": "treats", "amount": 2500}]'::jsonb,'+2,500 treats.','{}'::text[]),
('shop_tickets_3','8d260c767564ee705b207e3aef741d0c8050a573e0d312b74be9b2bb5e907912','active','[{"type": "treats", "amount": 4000}]'::jsonb,'Legacy Shop code converted to +4,000 treats. Tickets still come from taps.','{}'::text[]),
('good_boy_26','aa17ce8fbf9375841fd75ae90703a84bbeaeea589fd86d21065d72cdab9c043f','active','[{"type": "treats", "amount": 1000}]'::jsonb,'GOOD BOY! +1,000 treats.','{}'::text[]),
('boop_the_pup','296e559c14995f94e03a169998aa1897a65140b9b573fbcbb78c9fca03f824b4','active','[{"type": "treats", "amount": 750}]'::jsonb,'Boop successful. +750 treats.','{}'::text[]),
('dog_park_day','7038f93210d3087d5a7ce6ce42396cc99984570e637edd275940f4ba6e490805','active','[{"type": "treats", "amount": 2000}]'::jsonb,'Dog Park Day! +2,000 treats.','{}'::text[]),
('puppy_party_26','f975160dd567ceef544342259284be24b76de2c95528ce03df7cbfca221d32ba','active','[{"type": "treats", "amount": 2500}]'::jsonb,'Puppy Party! +2,500 treats.','{}'::text[]),
('big_treat_bag','38ab38ee32967937679fb23125a0471b84829fe5bb282e61c8ea5275fca11fb4','active','[{"type": "treats", "amount": 5000}]'::jsonb,'Big Treat Bag opened! +5,000 treats.','{}'::text[]),
('og_puppy','ddb40bb477b723a258f29d52c013a71e30801612edc51baa6ebd892021e7b5e2','active','[{"type": "treats", "amount": 7500}]'::jsonb,'OG Puppy bonus! +7,500 treats.','{}'::text[]),
('thank_you_pups','48a7fef7e5ee83e2b4b782220bf4e81f9ce7efa8d77ddb0e95f6e44e9b607535','active','[{"type": "treats", "amount": 10000}]'::jsonb,'Thank you, pups! +10,000 treats.','{}'::text[]),
('one_more_treat','6ee7c0b55cb72470dd834f94035f191088d51719875abb2e0e8e6bc928fcbcd6','active','[{"type": "treats", "amount": 250}]'::jsonb,'Okay... ONE more treat. +250 treats.','{}'::text[]),
('who_ate_the_treats','f05571f68faa9579c14922dd78b62657247ee502bb0f02717ec8faafd0540698','active','[{"type": "treats", "amount": 1}]'::jsonb,'Mystery solved. You found exactly 1 treat.','{}'::text[]),
('very_good_pup','777043e801354b065123db2f26d4b8320039fdcb2fb8714bc3431e719cb1b480','active','[{"type": "treats", "amount": 4000}]'::jsonb,'VERY good pup! +4,000 treats.','{}'::text[]),
('aurora_pup','32b5b00ec5412ba5d3e939dfc9eecf2ce163db5cb004096da95a391753f49469','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "aurora"}]'::jsonb,'Aurora unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('cocoa_cuddles','b424e3b4a21a52fcca0976118631e08b8dc95e6a25a26548e4fc542b652bcbf3','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "cocoa"}]'::jsonb,'Cocoa unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('snowball_26','f8c145053f3623125b58b65c5f17a5af55fab6ac3dfc5f67322ddbc2dc33db02','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "snowball"}]'::jsonb,'Snowball unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('galaxy_pup','7ac886c0c61146b74b431bb6f384cbc6a758259c6498c809d137654ac2007860','active','[{"type": "treats", "amount": 1000}, {"type": "puppy", "puppyId": "galaxy"}]'::jsonb,'Galaxy Pup unlocked +1,000 treats.',array['SPECIAL_REVEAL']::text[]),
('neon_buddy','b7fe2f5ab323b4d9f5d1a176d28581703bdfac2240d7a0dec2fc4b185c1ef58f','active','[{"type": "puppy", "puppyId": "neon_buddy"}]'::jsonb,'Neon Buddy unlocked!',array['SPECIAL_REVEAL']::text[]),
('golden_night','6a9996821524ca459ea88289aa945723c96139e823dacdf0d9d945470a965135','active','[{"type": "puppy", "puppyId": "golden_night"}]'::jsonb,'Golden Night unlocked!',array['SPECIAL_REVEAL']::text[]),
('dev_pup_26','2e4044740d61546f6f2a92793235bdbc03889cb8048caa672deca2c525215747','active','[{"type": "puppy", "puppyId": "dev_pup"}]'::jsonb,'Dev Pup unlocked!',array['SPECIAL_REVEAL']::text[]),
('secret_snoot','d700478fe4f3cda1f6120cf59e7f08742d7ee760949671ea60b52aca09d6efd0','active','[{"type": "puppy", "puppyId": "secret_snoot"}]'::jsonb,'Secret Snoot discovered!',array['SPECIAL_REVEAL']::text[]),
('classic_forever','cce8b78471c3a6ef1ae5d2e911bfb6c51c868adb3d021173952bc501e119301a','active','[{"type": "puppy", "puppyId": "classic_forever"}]'::jsonb,'Classic Forever unlocked — original Puppy Clicker forever.',array['SPECIAL_REVEAL']::text[]),
('v2_frost_code','78a9f1c7a2c13c59c739c112f6acd0856d410788139e02975c7315fe22816aa5','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_frost"}]'::jsonb,'V2 Frost unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_honey_code','d49990ca1f097a64a665898af7f011fc6432c1bb8749fd24402399ded6dd2d1e','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_honey"}]'::jsonb,'V2 Honey unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_biscuit_code','567f812bfafb3f3c340d90606cbe67266c96e59b4ff7e9e7984e0c5db9dab512','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_biscuit"}]'::jsonb,'V2 Biscuit unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_onyx_code','aca60e394b483e8dc009ddca2ff1cb5cc53675ed9335e8cddae8ac1104a58370','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_onyx"}]'::jsonb,'V2 Onyx unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_domino_code','bbdfc1541fa8f336f711e6e0218caa8dde577fcd493cf67d227d4af3f993e36f','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_domino"}]'::jsonb,'V2 Domino unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_chestnut_code','4d39730452fce3c022a5e1a47f509ba129cee2b244249ab4ee1ab07de12a1505','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_chestnut"}]'::jsonb,'V2 Chestnut unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_prism_code','6054e4ddf0904b42ee050cd5f2db42dd6544d664c92b5f9bc796b231d642fe15','active','[{"type": "treats", "amount": 1000}, {"type": "puppy", "puppyId": "v2_prism"}]'::jsonb,'V2 Prism unlocked +1,000 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_flurry_code','0e758fdc60de866c674c25cd335bdcea712d0f5c6a18815398941a641070b8f4','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_flurry"}]'::jsonb,'V2 Flurry unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_ember_code','7a2def331d2603a958b16d4d02a2f8aac79a14ff50d477645e926ceb02ce690a','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_ember"}]'::jsonb,'V2 Ember unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_nova_code','35a06b2fec7595c9607ff00d870737158e0d448308efa893450b568dbc4ddc46','active','[{"type": "treats", "amount": 1000}, {"type": "puppy", "puppyId": "v2_nova"}]'::jsonb,'V2 Nova unlocked +1000 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_rosie_code','1c4aebceed4a9224077c489d03d0f18c2e36a574605e3f8bc6338d1ea985fa01','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_rosie"}]'::jsonb,'V2 Rosie unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_clover_code','b0b648f21dc2a2a010acd6f22b45fade0be669bdc541d241b461469a11b92636','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_clover"}]'::jsonb,'V2 Clover unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_bee_code','9eb5fc3c3bd102d19ae466d9a01a7e36716ea41fe56c91774743b2ae26c4719d','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_bee"}]'::jsonb,'V2 Bee unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_ladybug_code','3c0f56993ea60507a65aa3d631e5d90b5224981befadf7ba55fb1d918ddc8072','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_ladybug"}]'::jsonb,'V2 Ladybug unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_panda_code','ddac2eaf3b777bc3095f4f1c83eac893ece56999532cf60016d0f9ee601ae9b6','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_panda"}]'::jsonb,'V2 Panda unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_shark_code','51f963faa62d4046b9c33e6475cc5e03a95fe0c2e9549309006bd67cf5e32ed0','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_shark"}]'::jsonb,'V2 Shark unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_dragon_code','30eee979cc7aea82805f6c7d40b2c079e5bff86b5bfeb56c95698052e2f04a6d','active','[{"type": "treats", "amount": 1000}, {"type": "puppy", "puppyId": "v2_dragon"}]'::jsonb,'V2 Dragon unlocked +1000 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_unicorn_code','cd7152ef9a23cad5a0aa02b7d8a68372d07fa6ee37443ec332313c02f44fc5d1','active','[{"type": "treats", "amount": 1000}, {"type": "puppy", "puppyId": "v2_unicorn"}]'::jsonb,'V2 Unicorn unlocked +1000 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_robot_code','c2ebe2d76fe5c5d36893f9062c51142d13a3408e654f31cbc909d6ed82cfc75a','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_robot"}]'::jsonb,'V2 Robot unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_pirate_code','29d2414fe674f7d7b0551396df74b42a7aed2f1df139e0f713ec24497e076ef0','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_pirate"}]'::jsonb,'V2 Pirate unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_firefighter_code','8425053bb96b441d6eeb3b8ea2bcdae4963bf3ef4a471f4b7f0014087188fcad','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_firefighter"}]'::jsonb,'V2 Firefighter unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_chef_code','8ea5e2b2fa900adfa72361dc977bc501687ce882af209ef6656b3f40ba746eb2','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_chef"}]'::jsonb,'V2 Chef unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_wizard_code','3f19cd48d4a3c73510415534a82611bf95e5010de6fd6659d2f07c840430e5c9','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_wizard"}]'::jsonb,'V2 Wizard unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_knight_code','b0bd0837cb7a8159dde60334276c8e69a29f975dc9a4debe8b19162b4c08082a','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_knight"}]'::jsonb,'V2 Knight unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_gamer_code','e178b2c967fc120d882321bed72780cb6b5f876facc409be794099a7d51b72ef','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_gamer"}]'::jsonb,'V2 Gamer unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_donut_code','55414ccadf8a5302c1477cee0af6683d3d073cd87f29b7cbc93320a1a9325f89','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_donut"}]'::jsonb,'V2 Donut unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_boba_code','a5d6c8387c60d48c420efb3c56a868cdb764e9adbb97f397dde61ecb73386a44','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_boba"}]'::jsonb,'V2 Boba unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_sushi_code','abb728b1789f34c3197b3ea2d18bd326cd7ed5b5169530ea6828e0b2a69bab43','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_sushi"}]'::jsonb,'V2 Sushi unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_waffles_code','5de9323594e549a40cfcfae90b844eb1eadabef3740f1675feb307bbf61b3800','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_waffles"}]'::jsonb,'V2 Waffles unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_avocado_code','52856fee7a7871523a02612dcb3fb3ac24c550ca868d200b0f7cc1da3d1cf401','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_avocado"}]'::jsonb,'V2 Avocado unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_sakura_code','18dc5264708ce1b31eb38aadc7f808e052c24889eba6e1c2b3a27884449979bc','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_sakura"}]'::jsonb,'V2 Sakura unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_maple_code','2c2801dbcccb3e7e2f77af1b1133b664937bc1831b28eaf6ba3d60118ce268b5','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_maple"}]'::jsonb,'V2 Maple unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_storm_code','9648dd06a0e8c6b98badf94f3d0bbb8451dbacaa429915c28bec9db07d74d0a4','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_storm"}]'::jsonb,'V2 Storm unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_mushroom_code','2520355d0be5820054182a997a1b308eb86d68105a8cb482e70dff341cabd289','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_mushroom"}]'::jsonb,'V2 Mushroom unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_cactus_code','e945a1b97a34c8d037a6c00e2d5456731fbdec52d25ec230bfe8fe165274a152','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_cactus"}]'::jsonb,'V2 Cactus unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_graduate_code','e1c2e19ea1be9560dff3b64b13857b7b69e5b4d5dd70c8a636731c9401e35868','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_graduate"}]'::jsonb,'V2 Graduate unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_tiger_code','92eac0e2846b9ad3e0ead1790e9684f15303320cff7c8e7a6625584299169e4b','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_tiger"}]'::jsonb,'V2 Tiger unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_penguin_code','b980c2a80a6f3bf51ecf44c2ede837fabe8e45c6eaae33d9683fe4c3bb07e78a','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_penguin"}]'::jsonb,'V2 Penguin unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_frog_code','8c9c5c428235c99e7f72e6cc9e12366549c30ed56f54b12cd1966288bdd404f3','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_frog"}]'::jsonb,'V2 Frog unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_fox_code','f4463a21d1b500c9217b69845d932484e6a298966ef09fddab8efc1f7826cc60','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_fox"}]'::jsonb,'V2 Fox unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_owl_code','5cfe6b9f266254f2e7352d5ffad4f0e83b0f6596bd0802fa9037e91b6edac656','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_owl"}]'::jsonb,'V2 Owl unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_deer_code','0ca9568481902bd4d039ad2ed4e61e2deb0e04d4965bc4e5c0a5777b80d8d9e7','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_deer"}]'::jsonb,'V2 Deer unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_hedgehog_code','557efc0784f5e67c7ce7200378aa583ba77264e39cf97160c8bc7ed00c77157d','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_hedgehog"}]'::jsonb,'V2 Hedgehog unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_turtle_code','75fb92d3fd39aab487a6af6a7467db34c3f48667ff1c8c16b4098d4f889239f8','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_turtle"}]'::jsonb,'V2 Turtle unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_butterfly_code','58bc9350cb7393ed60f15005b3cc7bc1d1ed593984148d0c4bb05fe28fb4bbfb','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_butterfly"}]'::jsonb,'V2 Butterfly unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_octopus_code','e3fad1f707fd47bf223f5fc15e0da2805645e40aee93d027652f97badb6d986b','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_octopus"}]'::jsonb,'V2 Octopus unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_koala_code','b9eb77b9b99060640a7b3eba5e0f2f792ba15550553b1076d3de56e8d3e99556','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_koala"}]'::jsonb,'V2 Koala unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_bat_code','1bba417860ad5addfab32021065a0eb7e0c817699a47804a16b27784fb89d25c','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_bat"}]'::jsonb,'V2 Bat unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_popcorn_code','ffe48d10b54547c30841360bbaf8df10a60faf39d2a92eb69b1d0fe8784c3f29','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_popcorn"}]'::jsonb,'V2 Popcorn unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_cupcake_code','af09c3fd9e9324469fb6633714ea440a947b66d6643c36dd37f053a0c5e5039e','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_cupcake"}]'::jsonb,'V2 Cupcake unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_ice_cream_code','f3b6259b2ebad4f90b348526da2311686a62cf01b80d70dbcbdc64d1db325a8b','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_ice_cream"}]'::jsonb,'V2 Ice Cream unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_cookie_code','79eafbd0232a08ef96c7d586908f4dd3523066e39a82563570406005a2933497','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_cookie"}]'::jsonb,'V2 Cookie unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_strawberry_code','9303cae20383fe8ac8a34b0126d1fc5f5c98f7c18381ec771293413fd643da93','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_strawberry"}]'::jsonb,'V2 Strawberry unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_lemon_code','965a4328481af55436c01652300ed0db692fb203456c83e50c2e9b3f57d02bc4','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_lemon"}]'::jsonb,'V2 Lemon unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_watermelon_code','c7d0eae6e947d3cb3b316a026ab297d1c6aea8ff856aefba45f43adbcec009da','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_watermelon"}]'::jsonb,'V2 Watermelon unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_ruby_code','e8e4ab39c19f9cab27c4ff323a07634ce431e64ee91f6ad799e7f11787f07fb6','active','[{"type": "treats", "amount": 1000}, {"type": "puppy", "puppyId": "v2_ruby"}]'::jsonb,'V2 Ruby unlocked +1000 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_sapphire_code','a06b38201d4c8ae1192054cbe1d2ca5815b1e202a7727791dfced6b667c1966d','active','[{"type": "treats", "amount": 1000}, {"type": "puppy", "puppyId": "v2_sapphire"}]'::jsonb,'V2 Sapphire unlocked +1000 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_emerald_code','1c00f27ff1eff7ed17954517aa93267bc59c21ae89796fc54b6720cd91b48ca0','active','[{"type": "treats", "amount": 1000}, {"type": "puppy", "puppyId": "v2_emerald"}]'::jsonb,'V2 Emerald unlocked +1000 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_rainbow_code','371ef4aeffd5b504b6b9945fad28c6851b82710a9821b716c05a3d20f587f435','active','[{"type": "treats", "amount": 1000}, {"type": "puppy", "puppyId": "v2_rainbow"}]'::jsonb,'V2 Rainbow unlocked +1000 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_astronaut_code','b4972a4a741adde3e6076a1e3ce465aefbb2d29c261fb6329444cb23d453d600','active','[{"type": "treats", "amount": 1000}, {"type": "puppy", "puppyId": "v2_astronaut"}]'::jsonb,'V2 Astronaut unlocked +1000 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_scientist_code','5a60d3c7a80a33041173647c7f1c895f0ea62f3885da6a1a0959a8e8d823db94','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_scientist"}]'::jsonb,'V2 Scientist unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_artist_code','29a266518a252e088f327237d4fff9c5fd06f13a91936b4ebca5a593e8058d35','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_artist"}]'::jsonb,'V2 Artist unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_cowboy_code','0db02be332e6f516cfe48308d2fea78864b7289e7ad37118f9fd539281d597be','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_cowboy"}]'::jsonb,'V2 Cowboy unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_detective_code','e7354a874a23f5fac783b29e90a04b00ad0d71ac1639f420cdee4fd4893f49ef','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_detective"}]'::jsonb,'V2 Detective unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_magician_code','80084ab7405fdc21667059bda6ff00e21d5d754bef7e19a42b08101b3787a943','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_magician"}]'::jsonb,'V2 Magician unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_rockstar_code','6e005885e835658f0a77d7d3c4608c2fc15dd99d31328df323ad1a84ed4b0143','active','[{"type": "treats", "amount": 750}, {"type": "puppy", "puppyId": "v2_rockstar"}]'::jsonb,'V2 Rockstar unlocked +750 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_sailor_code','907a9baf846600739ee2ccea764072f093bdb8fb8978c4fd1cc2ecc0c0fae91a','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_sailor"}]'::jsonb,'V2 Sailor unlocked +500 treats.',array['SPECIAL_REVEAL']::text[]),
('v2_farmer_code','4aaa2caf08371c1356c9f6f0a83e31f056c2d6ac2d5ba7cae0412f0b972acba9','active','[{"type": "treats", "amount": 500}, {"type": "puppy", "puppyId": "v2_farmer"}]'::jsonb,'V2 Farmer unlocked +500 treats.',array['SPECIAL_REVEAL']::text[])
on conflict(id) do update set code_hash=excluded.code_hash,status=excluded.status,rewards=excluded.rewards,message=excluded.message,flags=excluded.flags;
