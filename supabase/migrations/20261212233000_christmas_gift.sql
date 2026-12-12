-- Christmas Day choice gift: each eligible Pup Account picks Elf or
-- Reindeer once, delivered through the shared reward inbox.
-- Window: Dec 25 00:00 Pacific through Dec 31 23:59 Pacific. The queued
-- gift does not expire. Accounts created on/after Christmas Day and the
-- 'test' account are not eligible, so the gift cannot be farmed with new
-- accounts after it is announced.

alter table puppy_web.pup_reward_inbox drop constraint pup_reward_inbox_source_check;
alter table puppy_web.pup_reward_inbox add constraint pup_reward_inbox_source_check
 check(source in ('advent','referral','admin','player','redeem','christmas'));

create or replace function public.pup_christmas_gift_queue(p_account uuid,p_puppy text,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 s puppy_game.pup_account_saves%rowtype;
 acct puppy_accounts.pup_accounts%rowtype;
 existing puppy_web.pup_reward_inbox%rowtype;
 settings jsonb;
 owned jsonb;
 chosen text;
 lbl text;
 updated jsonb;
begin
 if p_puppy not in ('v2_elf','v2_reindeer') then
  return jsonb_build_object('status','CHRISTMAS_GIFT_INVALID');
 end if;
 lbl:=case p_puppy when 'v2_elf' then 'Puppy: Elf' else 'Puppy: Reindeer' end;

 select * into s from puppy_game.pup_account_saves where account_uuid=p_account for update;
 if not found then return jsonb_build_object('status','CLOUD_SAVE_REQUIRED'); end if;

 -- One choice per account. A repeat call returns the original choice,
 -- whatever puppy was asked for this time, and repairs the save marker
 -- if a native rewrite dropped it.
 select * into existing from puppy_web.pup_reward_inbox
  where account_uuid=p_account and source='christmas' and source_key='2026';
 if found then
  if s.save_data#>>'{stores,puppy_clicker_save,values,web_christmas_2026_gift_v1}'
     is distinct from existing.puppy_id then
   updated:=jsonb_set(s.save_data,'{stores,puppy_clicker_save,values,web_christmas_2026_gift_v1}',to_jsonb(existing.puppy_id));
   updated:=jsonb_set(updated,'{stores,puppy_clicker_save,types,web_christmas_2026_gift_v1}',to_jsonb('string'::text));
   updated:=jsonb_set(updated,'{savedAtEpochMs}',to_jsonb(floor(extract(epoch from now())*1000)::bigint));
   update puppy_game.pup_account_saves
    set save_data=updated,revision=revision+1,updated_at=now(),
        payload_hash_sha256=encode(extensions.digest(public.pup_exchange_canonical(updated),'sha256'),'hex')
    where account_uuid=p_account and player_uuid=s.player_uuid;
  end if;
  return jsonb_build_object('status','duplicate','label',existing.label,'puppy',existing.puppy_id);
 end if;

 select * into acct from puppy_accounts.pup_accounts where id=p_account;
 if not found or acct.status<>'active' or acct.username='test'
    or acct.created_at>='2026-12-25 08:00:00+00'::timestamptz
    or not exists(select 1 from puppy_pupeye.pupeye_players p
                  where p.id=acct.player_uuid and p.status='active') then
  return jsonb_build_object('status','CHRISTMAS_GIFT_INELIGIBLE');
 end if;

 settings:=public.pup_event_settings_public();
 if not coalesce((settings->>'all_events')::boolean,false)
    or not coalesce((settings->>'christmas_2026')::boolean,false) then
  return jsonb_build_object('status','CHRISTMAS_GIFT_DISABLED');
 end if;
 if now()<'2026-12-25 08:00:00+00'::timestamptz
    or now()>='2027-01-01 08:00:00+00'::timestamptz then
  return jsonb_build_object('status','CHRISTMAS_GIFT_CLOSED');
 end if;
 if s.revision<>p_revision then
  return jsonb_build_object('status','CLOUD_SAVE_CONFLICT');
 end if;

 owned:=s.save_data#>'{stores,puppy_clicker_save,values,unlocked_puppies}';
 if jsonb_typeof(owned) is distinct from 'array' then
  raise exception 'INVALID_CHRISTMAS_GIFT_SAVE';
 end if;
 if owned ? p_puppy then
  return jsonb_build_object('status','CHRISTMAS_GIFT_ALREADY_OWNED');
 end if;
 if not exists(select 1 from puppy_rarity.catalog c
               join puppy_exchange.pup_exchange_transfer_policy p on p.puppy_id=c.puppy_id
               where c.puppy_id=p_puppy and c.published
                 and c.rarity<>'unobtainable' and p.giftable
                 and not p.bound and not p.source_copy) then
  return jsonb_build_object('status','CHRISTMAS_GIFT_INELIGIBLE');
 end if;

 insert into puppy_web.pup_reward_inbox(account_uuid,source,source_key,reward_key,amount,puppy_id,label)
 values(p_account,'christmas','2026','puppy',1,p_puppy,lbl)
 on conflict(account_uuid,source,source_key) do nothing
 returning puppy_id into chosen;
 if chosen is null then
  select * into existing from puppy_web.pup_reward_inbox
   where account_uuid=p_account and source='christmas' and source_key='2026';
  return jsonb_build_object('status','duplicate','label',existing.label,'puppy',existing.puppy_id);
 end if;

 updated:=jsonb_set(s.save_data,'{stores,puppy_clicker_save,values,web_christmas_2026_gift_v1}',to_jsonb(p_puppy));
 updated:=jsonb_set(updated,'{stores,puppy_clicker_save,types,web_christmas_2026_gift_v1}',to_jsonb('string'::text));
 updated:=jsonb_set(updated,'{savedAtEpochMs}',to_jsonb(floor(extract(epoch from now())*1000)::bigint));
 update puppy_game.pup_account_saves
  set save_data=updated,revision=revision+1,updated_at=now(),
      payload_hash_sha256=encode(extensions.digest(public.pup_exchange_canonical(updated),'sha256'),'hex')
  where account_uuid=p_account and player_uuid=s.player_uuid;
 return jsonb_build_object('status','saved','label',lbl,'puppy',p_puppy);
end $$;
revoke all on function public.pup_christmas_gift_queue(uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.pup_christmas_gift_queue(uuid,text,bigint) to service_role;

-- Notification title/body for the Christmas gift.
create or replace function public.pup_reward_inbox(p_account uuid)
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind','reward','title',case source when 'advent' then 'Santa Paws Advent gift' when 'admin' then 'System gift' when 'player' then 'Gift from a player' when 'redeem' then 'Puppy Code reward' when 'christmas' then '🎁 Christmas gift' else 'Invite reward earned' end,
 'body',case when source='player' then 'From @'||coalesce((select a.username from puppy_accounts.pup_accounts a where a.id=q.sender_account_uuid),'Player')||': ' when source='christmas' then 'Merry Christmas from HarleyTG! ' else '' end||label||'. Claim your reward to add it to your collection or balance.'||
 case when reward_key='puppy' and source in ('referral','advent','redeem','christmas') then ' If already owned or unavailable, you receive Treats instead.' else '' end,
 'createdAt',created_at,'read',read_at is not null,'claimable',true) order by created_at),'[]'::jsonb)
 from (select * from puppy_web.pup_reward_inbox where account_uuid=p_account and claimed_at is null and (source<>'player' or exists(select 1 from puppy_exchange.pup_exchange_offers o where o.id::text=source_key and o.recipient=p_account and o.kind='gift' and o.state='pending' and o.expires_at>now())) order by created_at,id limit 50) q
$function$;
