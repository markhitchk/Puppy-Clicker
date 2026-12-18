-- Claim All: skip balance-capped rewards instead of failing the batch.
--
-- A player at the 9,999 Rare Upgrade Ticket cap had every Claim All
-- roll back: pup_reward_redeem_checked returns REWARD_BALANCE_LIMIT,
-- pup_advent_claim_all / pup_reward_claim_all raised on it, the Edge
-- Function masked the raise as 503 PUP_REWARD_UNAVAILABLE, and the
-- client outbox retried the queued operation forever, blocking sync.
-- Treat REWARD_BALANCE_LIMIT like REWARD_GIFT_INELIGIBLE in both
-- Claim All functions: skip the row, count it in 'skipped', keep
-- going. The inbox row stays unclaimed so it can be claimed later
-- once the player spends tickets and has room again. Advent doors
-- that were opened stay opened; their reward waits in notifications.
-- Function bodies are otherwise identical to the live definitions
-- (20261213083000 / 20261213150000).

create or replace function public.pup_advent_claim_all(p_account uuid, p_revision bigint)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
 s puppy_game.pup_account_saves%rowtype; claims jsonb; rewards jsonb; updated jsonb;
 settings jsonb; day_num integer; day_id text; inbox_id uuid; inbox_claimed timestamptz;
 lbl text; redeemed jsonb; labels jsonb:='[]'::jsonb; days jsonb:='[]'::jsonb; skipped integer:=0;
begin
 perform 1 from puppy_rarity.config for share;
 select * into s from puppy_game.pup_account_saves where account_uuid=p_account for update;
 if not found then return jsonb_build_object('status','CLOUD_SAVE_REQUIRED'); end if;
 claims:=coalesce(s.save_data#>'{stores,puppy_clicker_save,values,web_advent_2026_claimed_v1}','[]');
 if jsonb_typeof(claims)<>'array' then raise exception 'INVALID_ADVENT_SAVE'; end if;
 if s.revision<>p_revision then return jsonb_build_object('status','CLOUD_SAVE_CONFLICT'); end if;
 settings:=public.pup_event_settings_public();
 if not coalesce((settings->>'all_events')::boolean,false) or not coalesce((settings->>'christmas_2026')::boolean,false) then return jsonb_build_object('status','ADVENT_DISABLED'); end if;
 if now()<'2026-12-01 00:00:00+00'::timestamptz or now()>='2027-01-01 08:00:00+00'::timestamptz then return jsonb_build_object('status','ADVENT_CLOSED'); end if;
 updated:=s.save_data;
 rewards:=coalesce((updated#>>'{stores,puppy_clicker_save,values,web_advent_2026_rewards_v1}')::jsonb,'{}'::jsonb);
 if jsonb_typeof(rewards)<>'object' then rewards:='{}'::jsonb; end if;
 for day_num in 1..25 loop
  day_id:='2026-12-'||lpad(day_num::text,2,'0');
  if now()<(day_id||' 00:00:00+00')::timestamptz then continue; end if;
  select id,claimed_at into inbox_id,inbox_claimed
   from puppy_web.pup_reward_inbox
   where account_uuid=p_account and source='advent' and source_key=day_id;
  if found and inbox_claimed is not null then continue; end if;
  if not found then
   -- A claim marker with no inbox row means the reward already landed
   -- through another path; never queue a second one for the door.
   if claims ? day_id then continue; end if;
   inbox_id:=puppy_web.queue_one_reward(p_account,'advent',day_id,day_num,updated);
   if inbox_id is null then
    select id into inbox_id from puppy_web.pup_reward_inbox
     where account_uuid=p_account and source='advent' and source_key=day_id;
   end if;
   select label into lbl from puppy_web.pup_reward_inbox where id=inbox_id;
   rewards:=rewards||jsonb_build_object(day_id,lbl);
  end if;
  if not (claims ? day_id) then
   claims:=claims||to_jsonb(day_id);
   updated:=jsonb_set(updated,'{stores,puppy_clicker_save,values,web_advent_2026_claimed_v1}',claims);
   updated:=jsonb_set(updated,'{stores,puppy_clicker_save,types,web_advent_2026_claimed_v1}',to_jsonb('string_set'::text));
   updated:=jsonb_set(updated,'{stores,puppy_clicker_save,values,web_advent_2026_rewards_v1}',to_jsonb(rewards::text));
   updated:=jsonb_set(updated,'{stores,puppy_clicker_save,types,web_advent_2026_rewards_v1}',to_jsonb('string'::text));
   updated:=jsonb_set(updated,'{savedAtEpochMs}',to_jsonb(floor(extract(epoch from now())*1000)::bigint));
   update puppy_game.pup_account_saves set save_data=updated,revision=revision+1,updated_at=now(),payload_hash_sha256=encode(extensions.digest(public.pup_exchange_canonical(updated),'sha256'),'hex') where player_uuid=s.player_uuid and account_uuid=p_account;
   s.revision:=s.revision+1;
  end if;
  redeemed:=puppy_web.pup_reward_redeem_checked(p_account,inbox_id,s.revision);
  if redeemed->>'status' in ('REWARD_GIFT_INELIGIBLE','REWARD_BALANCE_LIMIT') then
   -- Skip instead of rolling back every other door: the reward stays
   -- unclaimed in the inbox (e.g. ticket storage full at the 9,999 cap)
   -- and can be claimed later from notifications once there is room.
   skipped:=skipped+1;
  elsif redeemed->>'status' not in ('saved','duplicate') then
   raise exception 'ADVENT_CLAIM_ALL_FAILED %',redeemed->>'status';
  else
   if redeemed->>'status'='saved' then s.revision:=s.revision+1; end if;
   labels:=labels||to_jsonb(coalesce(redeemed->>'label',''));
   days:=days||to_jsonb(day_id);
  end if;
  -- Refresh the working save so the next puppy door excludes puppies
  -- this batch just granted.
  select save_data into updated from puppy_game.pup_account_saves where account_uuid=p_account;
  claims:=coalesce(updated#>'{stores,puppy_clicker_save,values,web_advent_2026_claimed_v1}','[]');
  rewards:=coalesce((updated#>>'{stores,puppy_clicker_save,values,web_advent_2026_rewards_v1}')::jsonb,'{}'::jsonb);
  if jsonb_typeof(rewards)<>'object' then rewards:='{}'::jsonb; end if;
 end loop;
 if jsonb_array_length(labels)=0 and skipped=0 then
  return jsonb_build_object('status','empty','labels',labels,'days',days,'count',0,'skipped',0);
 end if;
 return jsonb_build_object('status','saved','labels',labels,'days',days,'count',jsonb_array_length(labels),'skipped',skipped);
end $function$;

revoke all on function public.pup_advent_claim_all(uuid,bigint) from public,anon,authenticated;
grant execute on function public.pup_advent_claim_all(uuid,bigint) to service_role;

create or replace function public.pup_reward_claim_all(p_account uuid, p_revision bigint)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
 s puppy_game.pup_account_saves%rowtype; row_id uuid; redeemed jsonb;
 labels jsonb:='[]'::jsonb; skipped integer:=0;
begin
 perform 1 from puppy_rarity.config for share;
 select * into s from puppy_game.pup_account_saves where account_uuid=p_account for update;
 if not found then return jsonb_build_object('status','CLOUD_SAVE_REQUIRED'); end if;
 if s.revision<>p_revision then return jsonb_build_object('status','CLOUD_SAVE_CONFLICT'); end if;
 for row_id in
  select id from puppy_web.pup_reward_inbox
  where account_uuid=p_account and claimed_at is null
  order by created_at asc, id asc
  limit 100
 loop
  redeemed:=public.pup_reward_redeem(p_account,row_id,s.revision);
  if redeemed->>'status' in ('REWARD_GIFT_INELIGIBLE','REWARD_BALANCE_LIMIT') then
   skipped:=skipped+1; continue;
  end if;
  if redeemed->>'status' not in ('saved','duplicate') then
   raise exception 'REWARD_CLAIM_ALL_FAILED %',redeemed->>'status';
  end if;
  if redeemed->>'status'='saved' then
   s.revision:=s.revision+1;
   labels:=labels||to_jsonb(coalesce(redeemed->>'label','Gift'));
  end if;
 end loop;
 if jsonb_array_length(labels)=0 then
  return jsonb_build_object('status','empty','labels',labels,'count',0,'skipped',skipped);
 end if;
 return jsonb_build_object('status','saved','labels',labels,
  'count',jsonb_array_length(labels),'skipped',skipped);
end $function$;

revoke all on function public.pup_reward_claim_all(uuid,bigint) from public,anon,authenticated;
grant execute on function public.pup_reward_claim_all(uuid,bigint) to service_role;
