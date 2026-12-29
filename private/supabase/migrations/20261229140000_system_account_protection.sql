-- System account protection, Tier C (Mark, 2026-12-29).
--
-- The official @system account (username 'system', friend code
-- PUP-SYSTEM) gets an explicit is_protected flag. Every guard in the
-- API/Edge layers checks it, and the triggers below enforce it in the
-- database itself so no caller (admin API, pupbot support-ban, strict
-- auto-ban, migration RPCs, exchange RPCs) can bypass it.
--
-- APPLY ORDER: run this migration BEFORE deploying the code/Edge
-- Functions that select is_protected. Old code keeps working against
-- this schema (new column defaults false; triggers only fire for
-- protected rows). New code against the old schema fails closed on
-- the missing column, so do not deploy code first.
--
-- OWNER UNLOCK (only way to lift protection; no web button):
--   update puppy_accounts.pup_accounts set is_protected=false
--    where lower(username)='system';
--   ... do the owner action (reset password as admin, grant, etc.) ...
--   update puppy_accounts.pup_accounts set is_protected=true
--    where lower(username)='system';
-- Pair any server-side account change made while unlocked with a
-- pup_system_notifications alert row, per standing rule.
--
-- ROLLBACK: drop the triggers/functions below, then
--   alter table puppy_accounts.pup_accounts drop column is_protected;
-- and recreate both views without the column. Referral cleanup and
-- the leaderboard exclusion at the end are one-way data changes;
-- re-attributing cleaned referrals is not attempted on rollback.

alter table puppy_accounts.pup_accounts
 add column if not exists is_protected boolean not null default false;

comment on column puppy_accounts.pup_accounts.is_protected is
 'Protected official account (@system): no sign-in, ban, erasure, migration, role change, identity change, gifts/trades/chat, or referral earning. Owner unlock via dashboard SQL only.';

update puppy_accounts.pup_accounts
 set is_protected=true, updated_at=now()
 where lower(username)='system' and is_protected=false;

-- Recreate views with the column appended (create or replace cannot
-- reorder/insert mid-list and preserves existing grants). View options
-- are intentionally unchanged: public.pup_accounts keeps its current
-- owner-semantics + anon read used by invite preview.
create or replace view public.pup_accounts as
 select id,player_uuid,discord_user_id,username,display_name,avatar_hash,
  active_installation_uuid,stage,status,created_at,updated_at,
  allow_multiple_devices,realtime_topic,contact_email,terms_version,
  privacy_version,terms_accepted_at,privacy_accepted_at,origin_platform,
  profile_avatar_path,profile_avatar_url,parental_settings,parental_pin,
  is_protected
 from puppy_accounts.pup_accounts;

create or replace view puppy_accounts.accounts as
 select id,player_uuid,discord_user_id,username,display_name,avatar_hash,
  active_installation_uuid,stage,status,created_at,updated_at,
  allow_multiple_devices,realtime_topic,contact_email,terms_version,
  privacy_version,terms_accepted_at,privacy_accepted_at,origin_platform,
  profile_avatar_path,profile_avatar_url,is_protected
 from puppy_accounts.pup_accounts;

create or replace function public.pup_is_protected_account(p_account uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select coalesce((select is_protected from puppy_accounts.pup_accounts
  where id=p_account),false)
$$;
revoke all on function public.pup_is_protected_account(uuid)
 from public,anon,authenticated;
grant execute on function public.pup_is_protected_account(uuid)
 to service_role;

create or replace function public.pup_is_protected_player(p_player uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select coalesce((select is_protected from puppy_accounts.pup_accounts
  where player_uuid=p_player),false)
$$;
revoke all on function public.pup_is_protected_player(uuid)
 from public,anon,authenticated;
grant execute on function public.pup_is_protected_player(uuid)
 to service_role;

-- Ban targets: covers moderate_registered_pup_account,
-- pupeye_create_global_ban (all callers incl. strict auto-ban and
-- pupeye-support-ban) and pupeye_attach_ban_target. Resolves every
-- identifier type that can point at the protected account.
create or replace function puppy_pupeye.reject_protected_ban_target()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
 v_player uuid;
begin
 v_player:=new.player_uuid;
 if v_player is null and new.discord_user_id is not null then
  select player_uuid into v_player from puppy_accounts.pup_accounts
   where discord_user_id=new.discord_user_id limit 1;
 end if;
 if v_player is null and new.installation_uuid is not null then
  select player_uuid into v_player from puppy_pupeye.pupeye_installations
   where id=new.installation_uuid limit 1;
 end if;
 if v_player is null and new.device_reputation_uuid is not null then
  select player_uuid into v_player from puppy_pupeye.pupeye_installations
   where device_reputation_uuid=new.device_reputation_uuid limit 1;
 end if;
 if v_player is null and new.web_installation_id is not null then
  select player_uuid into v_player from puppy_pupeye.pupeye_identity_links
   where web_installation_id=new.web_installation_id limit 1;
 end if;
 if v_player is not null
    and public.pup_is_protected_player(v_player) then
  raise exception 'SYSTEM_ACCOUNT_PROTECTED' using errcode='42501';
 end if;
 return new;
end;
$$;
drop trigger if exists pupeye_ban_targets_reject_protected
 on puppy_pupeye.pupeye_ban_targets;
create trigger pupeye_ban_targets_reject_protected
 before insert on puppy_pupeye.pupeye_ban_targets
 for each row execute function puppy_pupeye.reject_protected_ban_target();

-- Account migrations: neither side may be protected. Fires on create
-- (insert) and on any state transition (approve/execute), so a row
-- created before protection still cannot execute after it.
create or replace function public.reject_protected_account_migration()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if public.pup_is_protected_account(new.source_account_uuid)
    or public.pup_is_protected_account(new.target_account_uuid) then
  raise exception 'SYSTEM_ACCOUNT_PROTECTED';
 end if;
 return new;
end;
$$;
drop trigger if exists pup_account_migrations_reject_protected
 on public.pup_account_migrations;
create trigger pup_account_migrations_reject_protected
 before insert or update on public.pup_account_migrations
 for each row execute function public.reject_protected_account_migration();

-- Referral attribution: a protected inviter earns nothing. Null the
-- attribution instead of raising, so registration never fails because
-- of the invite link; invite=system stays a valid official invite.
create or replace function puppy_web.drop_protected_inviter()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.inviter_account_uuid is not null
    and public.pup_is_protected_account(new.inviter_account_uuid) then
  new.inviter_account_uuid:=null;
 end if;
 return new;
end;
$$;
drop trigger if exists pup_registration_sources_drop_protected_inviter
 on puppy_web.pup_registration_sources;
create trigger pup_registration_sources_drop_protected_inviter
 before insert or update of inviter_account_uuid
 on puppy_web.pup_registration_sources
 for each row execute function puppy_web.drop_protected_inviter();

-- Exchange: no friend connections or offers with a protected account,
-- in either direction, whatever path inserts them. Decline/cancel/
-- remove of pre-existing rows stays possible (state updates to
-- declined/cancelled/blocked are not blocked).
create or replace function puppy_exchange.reject_protected_exchange_peer()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if tg_table_name='pup_exchange_connections' then
  if public.pup_is_protected_account(new.requester)
     or public.pup_is_protected_account(new.recipient) then
   raise exception 'SYSTEM_ACCOUNT_PROTECTED';
  end if;
 else
  if public.pup_is_protected_account(new.sender)
     or public.pup_is_protected_account(new.recipient) then
   raise exception 'SYSTEM_ACCOUNT_PROTECTED';
  end if;
 end if;
 return new;
end;
$$;
drop trigger if exists pup_exchange_connections_reject_protected
 on puppy_exchange.pup_exchange_connections;
create trigger pup_exchange_connections_reject_protected
 before insert on puppy_exchange.pup_exchange_connections
 for each row
 execute function puppy_exchange.reject_protected_exchange_peer();
drop trigger if exists pup_exchange_connections_reject_protected_accept
 on puppy_exchange.pup_exchange_connections;
create trigger pup_exchange_connections_reject_protected_accept
 before update of state on puppy_exchange.pup_exchange_connections
 for each row when (new.state='accepted')
 execute function puppy_exchange.reject_protected_exchange_peer();
drop trigger if exists pup_exchange_offers_reject_protected
 on puppy_exchange.pup_exchange_offers;
create trigger pup_exchange_offers_reject_protected
 before insert on puppy_exchange.pup_exchange_offers
 for each row
 execute function puppy_exchange.reject_protected_exchange_peer();
drop trigger if exists pup_exchange_offers_reject_protected_counter
 on puppy_exchange.pup_exchange_offers;
create trigger pup_exchange_offers_reject_protected_counter
 before update of state on puppy_exchange.pup_exchange_offers
 for each row when (new.state in ('countered','completed'))
 execute function puppy_exchange.reject_protected_exchange_peer();

-- Chat membership: protected accounts cannot join chat servers.
create or replace function public.reject_protected_chat_member()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if public.pup_is_protected_account(new.account_uuid) then
  raise exception 'SYSTEM_ACCOUNT_PROTECTED';
 end if;
 return new;
end;
$$;
drop trigger if exists pup_social_memberships_reject_protected
 on puppy_social.memberships;
create trigger pup_social_memberships_reject_protected
 before insert on puppy_social.memberships
 for each row execute function public.reject_protected_chat_member();

-- Leaderboard: protected accounts are always excluded, even if a
-- participant row is inserted or opted in later.
create or replace function puppy_leaderboard.force_protected_excluded()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if public.pup_is_protected_account(new.account_uuid) then
  new.excluded:=true;
  new.opted_in:=false;
 end if;
 return new;
end;
$$;
drop trigger if exists participants_force_protected_excluded
 on puppy_leaderboard.participants;
create trigger participants_force_protected_excluded
 before insert or update on puppy_leaderboard.participants
 for each row execute function puppy_leaderboard.force_protected_excluded();

-- One-time ship data changes (idempotent):
-- 1) Leaderboard exclusion row for @system.
insert into puppy_leaderboard.participants(account_uuid,opted_in,excluded)
 select id,false,true from puppy_accounts.pup_accounts
 where lower(username)='system'
on conflict (account_uuid) do update
 set opted_in=false,excluded=true,updated_at=now();

-- 2) Referral cleanup: existing attributions to a protected inviter
-- are unlinked so no gift can ever queue from them, paired with a
-- notifications-panel alert on the protected account (standing rule
-- for server-side account changes). Alert only when rows changed.
do $$
declare
 v_cleaned integer;
 v_player uuid;
begin
 update puppy_web.pup_registration_sources s
  set inviter_account_uuid=null
  from puppy_accounts.pup_accounts a
  where s.inviter_account_uuid=a.id and a.is_protected;
 get diagnostics v_cleaned=row_count;
 if v_cleaned>0 then
  select player_uuid into v_player from puppy_accounts.pup_accounts
   where lower(username)='system' limit 1;
  if v_player is not null then
   insert into puppy_game.pup_system_notifications
    (player_uuid,kind,title,body,detail)
   values (v_player,'account_update','System account protected',
    'Referral attributions to this official account were unlinked. '
    ||'Official invites earn no referral rewards.',
    jsonb_build_object('source','system_account_protection',
     'cleanedAttributions',v_cleaned));
  end if;
 end if;
end;
$$;


-- Referral payout backstop: even if an attribution predates the
-- cleanup, no referral reward row can land for a protected inviter.
create or replace function puppy_web.drop_protected_referral_reward()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if tg_table_name='pup_reward_inbox' then
  if new.source='referral'
     and public.pup_is_protected_account(new.account_uuid) then
   return null;
  end if;
 else
  if public.pup_is_protected_account(new.inviter_account_uuid) then
   return null;
  end if;
 end if;
 return new;
end;
$$;
drop trigger if exists pup_reward_inbox_drop_protected_referral
 on puppy_web.pup_reward_inbox;
create trigger pup_reward_inbox_drop_protected_referral
 before insert on puppy_web.pup_reward_inbox
 for each row execute function puppy_web.drop_protected_referral_reward();
drop trigger if exists pup_referral_rewards_drop_protected
 on puppy_web.pup_referral_rewards;
create trigger pup_referral_rewards_drop_protected
 before insert on puppy_web.pup_referral_rewards
 for each row execute function puppy_web.drop_protected_referral_reward();

-- Support force sign-out: same function as
-- 20261220143000_support_force_signout.sql plus the protected check,
-- so the RPC itself refuses even if an API caller forgets.
create or replace function public.pup_support_force_signout(
  p_actor_player_uuid uuid,
  p_target_player_uuid uuid
)
returns jsonb
language plpgsql
security definer
set search_path = auth, public
as $$
declare
  v_actor_role text;
  v_target_role text;
  v_account_uuid uuid;
  v_auth_user_id uuid;
  v_auth_sessions integer := 0;
  v_web_sessions integer := 0;
  v_pupeye_sessions integer := 0;
begin
  select guild_role into v_actor_role
    from public.pupeye_players
   where id = p_actor_player_uuid and status = 'active';
  if v_actor_role is null or v_actor_role not in ('SUPPORT', 'ADMIN', 'DEVELOPER') then
    raise exception 'SUPPORT_ACCESS_REQUIRED';
  end if;
  if p_actor_player_uuid = p_target_player_uuid then
    raise exception 'CANNOT_FORCE_SIGN_OUT_STAFF';
  end if;
  select a.id, p.guild_role into v_account_uuid, v_target_role
    from public.pup_accounts a
    join public.pupeye_players p on p.id = a.player_uuid
   where a.player_uuid = p_target_player_uuid;
  if v_account_uuid is null then
    raise exception 'TARGET_NOT_FOUND';
  end if;
  if public.pup_is_protected_account(v_account_uuid) then
    raise exception 'SYSTEM_ACCOUNT_PROTECTED';
  end if;
  if v_target_role in ('SUPPORT', 'ADMIN', 'DEVELOPER') then
    raise exception 'CANNOT_FORCE_SIGN_OUT_STAFF';
  end if;
  select auth_user_id into v_auth_user_id
    from public.pup_web_auth_links
   where account_uuid = v_account_uuid;
  if v_auth_user_id is not null then
    delete from auth.sessions where user_id = v_auth_user_id;
    get diagnostics v_auth_sessions = row_count;
  end if;
  update public.pup_web_sessions
     set ended_at = now()
   where account_uuid = v_account_uuid and ended_at is null;
  get diagnostics v_web_sessions = row_count;
  update public.pupeye_sessions
     set revoked_at = now()
   where player_uuid = p_target_player_uuid and revoked_at is null;
  get diagnostics v_pupeye_sessions = row_count;
  return jsonb_build_object(
    'sessionsRevoked', v_auth_sessions + v_web_sessions + v_pupeye_sessions,
    'authSessions', v_auth_sessions,
    'webSessions', v_web_sessions,
    'pupeyeSessions', v_pupeye_sessions
  );
end;
$$;
revoke all on function public.pup_support_force_signout(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.pup_support_force_signout(uuid, uuid)
  to service_role;

notify pgrst,'reload schema';
