-- New Year 2027 Paw Drop (rolling local-midnight release) + Golden Paw
-- Hunt. READY-TO-SHIP: written 2026-12-28, NOT applied — Mark applies
-- on ship. Mirrors private/supabase/functions/_shared/new-year.js.
--
-- Anti-cheat shape (honest limits): the client sends its IANA timezone;
-- the server computes that zone's window from now() and enforces
-- once-per-account with unique rows. A spoofed zone can only claim
-- early, never claim more than the one 2,027 Treats. The sitewide VPN
-- gate is the hard check; tz_mismatch is a recorded flag, never a block.

alter table puppy_web.pup_reward_inbox drop constraint pup_reward_inbox_source_check;
alter table puppy_web.pup_reward_inbox add constraint pup_reward_inbox_source_check
 check(source in ('advent','referral','admin','player','redeem','christmas','paw_hunt','new_year'));

create table puppy_web.pup_new_year_claims(
 account_uuid uuid primary key references puppy_accounts.pup_accounts(id) on delete cascade,
 timezone text not null,
 tz_mismatch boolean not null default false,
 claimed_at timestamptz not null default now()
);
alter table puppy_web.pup_new_year_claims enable row level security;
revoke all on puppy_web.pup_new_year_claims from public,anon,authenticated,service_role;

create table puppy_web.pup_golden_paw_hunt_runs(
 account_uuid uuid primary key references puppy_accounts.pup_accounts(id) on delete cascade,
 timezone text not null,
 started_at timestamptz not null default now(),
 claimed_at timestamptz
);
alter table puppy_web.pup_golden_paw_hunt_runs enable row level security;
revoke all on puppy_web.pup_golden_paw_hunt_runs from public,anon,authenticated,service_role;

create function public.pup_new_year_claim(p_account uuid,p_timezone text,p_tz_mismatch boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare local_now timestamp;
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
 if not found then
  return jsonb_build_object('status','already');
 end if;
 insert into puppy_web.pup_reward_inbox
  (account_uuid,source,source_key,reward_key,amount,puppy_id,label)
 values(p_account,'new_year','midnight_paw_drop_2027','treats',2027,null,
        'Midnight Paw Drop · 2,027 Treats')
 on conflict(account_uuid,source,source_key) do nothing;
 return jsonb_build_object('status','claimed','rewardTreats',2027);
end $$;

create function public.pup_golden_paw_hunt_start(p_account uuid,p_timezone text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare local_now timestamp; run puppy_web.pup_golden_paw_hunt_runs%rowtype;
begin
 begin
  local_now:=now() at time zone p_timezone;
 exception when others then
  return jsonb_build_object('status','bad-timezone');
 end;
 if local_now < timestamp '2026-12-31 00:00:00'
    or local_now >= timestamp '2027-01-02 00:00:00' then
  return jsonb_build_object('status','closed');
 end if;
 insert into puppy_web.pup_golden_paw_hunt_runs(account_uuid,timezone)
 values(p_account,p_timezone) on conflict(account_uuid) do nothing;
 select * into run from puppy_web.pup_golden_paw_hunt_runs
  where account_uuid=p_account;
 if run.claimed_at is not null then
  return jsonb_build_object('status','already');
 end if;
 return jsonb_build_object('status','started','startedAt',run.started_at);
end $$;

create function public.pup_golden_paw_hunt_claim(p_account uuid,p_timezone text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare local_now timestamp; run puppy_web.pup_golden_paw_hunt_runs%rowtype;
begin
 begin
  local_now:=now() at time zone p_timezone;
 exception when others then
  return jsonb_build_object('status','bad-timezone');
 end;
 if local_now < timestamp '2026-12-31 00:00:00'
    or local_now >= timestamp '2027-01-03 00:00:00' then
  return jsonb_build_object('status','closed');
 end if;
 insert into puppy_web.pup_golden_paw_hunt_runs(account_uuid,timezone)
 values(p_account,p_timezone) on conflict(account_uuid) do nothing;
 select * into run from puppy_web.pup_golden_paw_hunt_runs
  where account_uuid=p_account for update;
 if run.claimed_at is not null
    or exists(select 1 from puppy_web.pup_reward_inbox
     where account_uuid=p_account and source='new_year'
       and source_key='golden_paw_hunt_2027') then
  return jsonb_build_object('status','already');
 end if;
 if run.started_at>now()-interval '30 seconds' then
  return jsonb_build_object('status','too-fast');
 end if;
 insert into puppy_web.pup_reward_inbox
  (account_uuid,source,source_key,reward_key,amount,puppy_id,label)
 values(p_account,'new_year','golden_paw_hunt_2027','treats',270,null,
        'Golden Paw Hunt · 270 Treats')
 on conflict(account_uuid,source,source_key) do nothing;
 update puppy_web.pup_golden_paw_hunt_runs set claimed_at=now()
  where account_uuid=p_account;
 return jsonb_build_object('status','claimed','rewardTreats',270);
end $$;

revoke all on function public.pup_new_year_claim(uuid,text,boolean),
 public.pup_golden_paw_hunt_start(uuid,text),
 public.pup_golden_paw_hunt_claim(uuid,text)
 from public,anon,authenticated;
grant execute on function public.pup_new_year_claim(uuid,text,boolean),
 public.pup_golden_paw_hunt_start(uuid,text),
 public.pup_golden_paw_hunt_claim(uuid,text)
 to service_role;
