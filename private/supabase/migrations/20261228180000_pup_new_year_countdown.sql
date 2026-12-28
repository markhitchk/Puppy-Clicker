-- Countdown joins the Midnight Paw Drop (Mark, 2026-12-28: "Ship this
-- art and make Countdown claimable at midnight"). Extends
-- pup_new_year_claim from 20261228120000 (applied, untouched): the same
-- rolling local-midnight claim now queues BOTH the 2,027 Treats row and
-- a Countdown puppy row. Puppy row shape mirrors the Christmas gift
-- (20261212233000): reward_key 'puppy', amount 1, puppy_id set.
-- Already-owned handling is the existing inbox behavior, unchanged:
-- pup_reward_redeem_checked converts a non-admin puppy row to
-- 1,000 Treats (puppy replacement) when the puppy is already owned or
-- not a published standard/event catalog puppy. v2_countdown is
-- epic/event/published in puppy_rarity.catalog (verified live
-- 2026-12-28), so owners via redeem get the Treats replacement.
-- Also fixes notification copy for source 'new_year', which previously
-- fell through to the invite title.

create or replace function public.pup_new_year_claim(p_account uuid,p_timezone text,p_tz_mismatch boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare local_now timestamp; claimed boolean;
begin
 begin
  local_now:=now() at time zone p_timezone;
 exception when others then
  return jsonb_build_object('status','bad-timezone');
 end;
 if local_now < timestamp '2027-01-01 00:00:00'
    or local_now >= timestamp '2027-01-03 00:00:00' then
  return jsonb_build_object('status','closed');
 end if;
 insert into puppy_web.pup_new_year_claims(account_uuid,timezone,tz_mismatch)
 values(p_account,p_timezone,coalesce(p_tz_mismatch,false))
 on conflict(account_uuid) do nothing;
 claimed:=found;
 -- Treats row (existing) + Countdown row. Both idempotent, so the
 -- 'already' path backfills the puppy row for anyone who claimed the
 -- Treats before this migration, without granting anything twice.
 insert into puppy_web.pup_reward_inbox
  (account_uuid,source,source_key,reward_key,amount,puppy_id,label)
 values(p_account,'new_year','midnight_paw_drop_2027','treats',2027,null,
        'Midnight Paw Drop · 2,027 Treats')
 on conflict(account_uuid,source,source_key) do nothing;
 insert into puppy_web.pup_reward_inbox
  (account_uuid,source,source_key,reward_key,amount,puppy_id,label)
 values(p_account,'new_year','midnight_countdown_2027','puppy',1,
        'v2_countdown','Puppy: Countdown · New Year 2027')
 on conflict(account_uuid,source,source_key) do nothing;
 if not claimed then
  return jsonb_build_object('status','already','puppy','v2_countdown');
 end if;
 return jsonb_build_object('status','claimed','rewardTreats',2027,
                           'puppy','v2_countdown');
end $$;

revoke all on function public.pup_new_year_claim(uuid,text,boolean)
 from public,anon,authenticated;
grant execute on function public.pup_new_year_claim(uuid,text,boolean)
 to service_role;

-- Notification title/body: add 'new_year' (was falling through to the
-- invite wording) and the already-owned Treats sentence for it.
create or replace function public.pup_reward_inbox(p_account uuid)
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind','reward','title',case source when 'advent' then 'Santa Paws Advent gift' when 'admin' then 'System gift' when 'player' then 'Gift from a player' when 'redeem' then 'Puppy Code reward' when 'christmas' then '🎁 Christmas gift' when 'new_year' then '🎆 New Year 2027 gift' else 'Invite reward earned' end,
 'body',case when source='player' then 'From @'||coalesce((select a.username from puppy_accounts.pup_accounts a where a.id=q.sender_account_uuid),'Player')||': ' when source='christmas' then 'Merry Christmas from HarleyTG! ' when source='new_year' then 'Happy New Year from HarleyTG! ' else '' end||label||'. Claim your reward to add it to your collection or balance.'||
 case when reward_key='puppy' and source in ('referral','advent','redeem','christmas','new_year') then ' If already owned or unavailable, you receive Treats instead.' else '' end,
 'createdAt',created_at,'read',read_at is not null,'claimable',true) order by created_at),'[]'::jsonb)
 from (select * from puppy_web.pup_reward_inbox where account_uuid=p_account and claimed_at is null and (source<>'player' or exists(select 1 from puppy_exchange.pup_exchange_offers o where o.id::text=source_key and o.recipient=p_account and o.kind='gift' and o.state='pending' and o.expires_at>now())) order by created_at,id limit 50) q
$function$;
