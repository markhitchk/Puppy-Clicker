-- Parental Controls: never queue Casino Chips for a casino-locked
-- account. Advent doors 4/9/14/19 (and the referral rotation) paid
-- 100 Casino Chips into balances the player is locked out of using.
-- Locked accounts now get Treats instead, at the Advent Treats-door
-- rate for that day (500 + day*25), or a flat 500 for referrals.
-- Any already-queued unclaimed chip rewards for locked accounts are
-- converted in place; claimed history is untouched.

create or replace function puppy_web.queue_one_reward(p_account uuid, p_source text, p_key text, p_ordinal integer, p_save jsonb)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare k text; n integer; pup text; lbl text; result uuid; slot integer; casino_locked boolean;
begin
 if p_source='advent' then
  if p_ordinal in (10,20,25) then k:='puppy'; n:=1;
  elsif p_ordinal in (5,15,24) then k:='upgrade_ticket_rare'; n:=1;
  else slot:=(p_ordinal-1)%5;
   k:=(array['treats','bones_v7','pup_coins_v7','casino_chips_v7','upgrade_ticket_common'])[slot+1];
   n:=(array[500+p_ordinal*25,5,10,100,1])[slot+1];
  end if;
 else
  slot:=(p_ordinal-1)%6;
  k:=(array['treats','upgrade_ticket_common','bones_v7','pup_coins_v7','casino_chips_v7','puppy'])[slot+1];
  n:=(array[500,1,5,10,100,1])[slot+1];
 end if;
 if k='casino_chips_v7' then
  select coalesce((a.parental_settings->>'lockCasino')::boolean,false) into casino_locked
   from puppy_accounts.pup_accounts a where a.id=p_account;
  if coalesce(casino_locked,false) then
   k:='treats';
   n:=case when p_source='advent' then 500+p_ordinal*25 else 500 end;
  end if;
 end if;
 if k='puppy' then
  select c.puppy_id into pup from puppy_rarity.catalog c
  where c.published and c.rarity in ('common','uncommon','rare','epic','legendary')
   and ((p_source='advent' and c.puppy_id in ('snowball','v2_frost','v2_flurry','santa')) or
        (p_source='referral' and c.acquisition='standard' and c.rarity in ('common','uncommon','rare') and c.puppy_id not like 'test_%' and c.puppy_id not in ('classic','golden','poodle','spotty')))
   and not (coalesce(p_save#>'{stores,puppy_clicker_save,values,unlocked_puppies}','[]') ? c.puppy_id)
   and not exists(select 1 from puppy_web.pup_reward_inbox q where q.account_uuid=p_account and q.claimed_at is null and q.puppy_id=c.puppy_id)
  order by case when p_source='advent' and p_ordinal=25 and c.puppy_id='santa' then 0 when p_source='advent' and c.puppy_id='santa' then 2 else 1 end,c.rarity,c.puppy_id limit 1;
  if pup is null then k:='treats'; n:=case when p_source='advent' and p_ordinal=25 then 10000 else 1000 end; end if;
 end if;
 lbl:=case k when 'puppy' then 'Puppy: '||replace(pup,'_',' ')
 when 'treats' then n||' Treats' when 'bones_v7' then n||' Bones'
 when 'pup_coins_v7' then n||' Pup Coins' when 'casino_chips_v7' then n||' Casino Chips'
 else n||' '||initcap(replace(k,'upgrade_ticket_',''))||' Upgrade Ticket' end;
 insert into puppy_web.pup_reward_inbox(account_uuid,source,source_key,reward_key,amount,puppy_id,label)
 values(p_account,p_source,p_key,k,n,pup,lbl) on conflict(account_uuid,source,source_key) do nothing returning id into result;
 return result;
end $function$;

update puppy_web.pup_reward_inbox q
set reward_key='treats',
    amount=case when q.source='advent' and q.source_key ~ '^2026-12-[0-9]{2}$'
                then 500+right(q.source_key,2)::integer*25 else 500 end,
    label=(case when q.source='advent' and q.source_key ~ '^2026-12-[0-9]{2}$'
                then 500+right(q.source_key,2)::integer*25 else 500 end)||' Treats'
from puppy_accounts.pup_accounts a
where a.id=q.account_uuid
  and q.claimed_at is null
  and q.reward_key='casino_chips_v7'
  and coalesce((a.parental_settings->>'lockCasino')::boolean,false);
