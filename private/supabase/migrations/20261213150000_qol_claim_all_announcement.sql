-- Website QoL pack: notification inbox Claim All + reusable announcement.
--
-- pup_reward_claim_all redeems every unclaimed reward-inbox row for an
-- account in one transaction through public.pup_reward_redeem, so ban,
-- referral/player eligibility, balances and the puppy-replacement
-- fallback behave exactly like claiming one by one. Rows that are
-- individually ineligible (REWARD_GIFT_INELIGIBLE) are skipped and
-- counted instead of blocking every other reward; any other failure
-- raises and rolls the whole batch back. Revision advances per save.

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
  if redeemed->>'status'='REWARD_GIFT_INELIGIBLE' then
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

-- One reusable in-game announcement, set from the admin portal. The
-- Christmas banner stays event-specific; this covers everything else
-- (new accessories, features, maintenance) without a code push.
create table if not exists public.pup_announcement(
 id integer primary key check (id=1),
 title text not null default '' check (char_length(title)<=120),
 body text not null default '' check (char_length(body)<=300),
 url text check (url is null or (char_length(url)<=300 and url ~ '^/[A-Za-z0-9/_?=&%#.-]*$')),
 enabled boolean not null default false,
 starts_at timestamptz,
 ends_at timestamptz,
 updated_at timestamptz not null default now(),
 updated_by uuid
);
insert into public.pup_announcement(id,title,body,url,enabled,ends_at)
 values (1,'🎅 Free Santa Hat in the Shop','Claim it free in the Pup Coins tab and wear it on any puppy. Merry Christmas!','/play?tab=shop',true,'2027-01-01 08:00:00+00')
 on conflict (id) do nothing;
alter table public.pup_announcement enable row level security;
revoke all on table public.pup_announcement from public,anon,authenticated;
grant all on table public.pup_announcement to service_role;

create or replace function public.pup_announcement_public()
 returns jsonb
 language sql
 stable
 security definer
 set search_path to ''
as $function$
 select case when a.enabled and char_length(trim(a.title))>0
   and (a.starts_at is null or a.starts_at<=now())
   and (a.ends_at is null or a.ends_at>now())
  then jsonb_build_object('title',a.title,'body',a.body,'url',a.url,
   'updatedAt',a.updated_at)
  else null end
 from public.pup_announcement a where a.id=1;
$function$;

revoke all on function public.pup_announcement_public() from public;
grant execute on function public.pup_announcement_public() to anon,authenticated,service_role;
