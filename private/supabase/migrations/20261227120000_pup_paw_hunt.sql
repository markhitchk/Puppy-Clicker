-- Paw Hunt daily reward: server-validated claim into the shared reward
-- inbox. Applied to production 2026-12-27 as part of the overlay ship
-- (Mark approved); kept in-repo as the record of the change.
--
-- Anti-cheat shape (honest limits): the server owns the day (UTC), the
-- amount (100 Treats), once-per-account-per-day (unique inbox row), and a
-- minimum hunt duration from a server-recorded start. It cannot prove
-- the player visually found the paws — a scripted client could start,
-- wait, and claim — so the reward is deliberately small and capped at
-- one per day, the same trust level as other daily claims.

alter table puppy_web.pup_reward_inbox drop constraint pup_reward_inbox_source_check;
alter table puppy_web.pup_reward_inbox add constraint pup_reward_inbox_source_check
 check(source in ('advent','referral','admin','player','redeem','christmas','paw_hunt'));

create table puppy_web.pup_paw_hunt_runs(
 account_uuid uuid not null references puppy_accounts.pup_accounts(id) on delete cascade,
 hunt_day date not null,
 started_at timestamptz not null default now(),
 claimed_at timestamptz,
 primary key(account_uuid,hunt_day)
);
alter table puppy_web.pup_paw_hunt_runs enable row level security;
revoke all on puppy_web.pup_paw_hunt_runs from public,anon,authenticated,service_role;

create function public.pup_paw_hunt_start(p_account uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare day date:=(now() at time zone 'utc')::date; run puppy_web.pup_paw_hunt_runs%rowtype;
begin
 insert into puppy_web.pup_paw_hunt_runs(account_uuid,hunt_day)
 values(p_account,day) on conflict(account_uuid,hunt_day) do nothing;
 select * into run from puppy_web.pup_paw_hunt_runs
  where account_uuid=p_account and hunt_day=day;
 if run.claimed_at is not null
    or exists(select 1 from puppy_web.pup_reward_inbox
     where account_uuid=p_account and source='paw_hunt' and source_key=day::text) then
  return jsonb_build_object('status','already','day',day::text);
 end if;
 return jsonb_build_object('status','started','day',day::text,
  'startedAt',run.started_at);
end $$;

create function public.pup_paw_hunt_claim(p_account uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare day date:=(now() at time zone 'utc')::date; run puppy_web.pup_paw_hunt_runs%rowtype;
begin
 -- Lock the run row so concurrent claims serialize; a missing run is
 -- created now and rejected as too fast, so a client whose start call
 -- was lost can retry the pending claim later instead of looping.
 insert into puppy_web.pup_paw_hunt_runs(account_uuid,hunt_day)
 values(p_account,day) on conflict(account_uuid,hunt_day) do nothing;
 select * into run from puppy_web.pup_paw_hunt_runs
  where account_uuid=p_account and hunt_day=day for update;
 if run.claimed_at is not null
    or exists(select 1 from puppy_web.pup_reward_inbox
     where account_uuid=p_account and source='paw_hunt' and source_key=day::text) then
  return jsonb_build_object('status','already','day',day::text);
 end if;
 if run.started_at>now()-interval '20 seconds' then
  return jsonb_build_object('status','too-fast','day',day::text);
 end if;
 insert into puppy_web.pup_reward_inbox
  (account_uuid,source,source_key,reward_key,amount,puppy_id,label)
 values(p_account,'paw_hunt',day::text,'treats',100,null,'Paw Hunt · 100 Treats')
 on conflict(account_uuid,source,source_key) do nothing;
 update puppy_web.pup_paw_hunt_runs set claimed_at=now()
  where account_uuid=p_account and hunt_day=day;
 return jsonb_build_object('status','claimed','day',day::text,'rewardTreats',100);
end $$;

revoke all on function public.pup_paw_hunt_start(uuid),public.pup_paw_hunt_claim(uuid)
 from public,anon,authenticated;
grant execute on function public.pup_paw_hunt_start(uuid),public.pup_paw_hunt_claim(uuid)
 to service_role;
