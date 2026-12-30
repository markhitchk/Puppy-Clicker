-- PupEye ban/suspension Discord notifications read their webhook from
-- Supabase Vault (PUPEYE_BAN_WEBHOOK), same pattern as AUTH_WEBHOOK.
-- The webhook URL never lives in code and is never returned to callers:
-- this SECURITY DEFINER function is the only reader, it posts the
-- already-built Discord payload with pg_net, and only the service role
-- may call it. When the Vault secret is missing or invalid it returns
-- PUPEYE_BAN_WEBHOOK_NOT_SET so callers leave the ban event pending for
-- backfill after rotation instead of marking it failed.

create or replace function public.pup_notify_ban_discord(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_req bigint;
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object'
     or octet_length(p_payload::text) > 8000 then
    return jsonb_build_object('queued', false, 'reason', 'INVALID_PAYLOAD');
  end if;

  select decrypted_secret into v_url
  from vault.decrypted_secrets
  where name = 'PUPEYE_BAN_WEBHOOK'
  limit 1;

  if v_url is null
     or v_url !~ '^https://discord[.]com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$' then
    return jsonb_build_object('queued', false, 'reason', 'PUPEYE_BAN_WEBHOOK_NOT_SET');
  end if;

  select net.http_post(
    url := v_url,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := p_payload,
    timeout_milliseconds := 3500
  ) into v_req;

  return jsonb_build_object('queued', true, 'request_id', v_req);
exception when others then
  -- Notifications are best effort; never break a moderation action.
  return jsonb_build_object('queued', false, 'reason', 'NOTIFY_FAILED');
end;
$$;

revoke all on function public.pup_notify_ban_discord(jsonb)
  from public, anon, authenticated;
grant execute on function public.pup_notify_ban_discord(jsonb)
  to service_role;

-- Web Admin ban/suspend/unban previously discarded the ban event_id, so
-- no Discord notification was ever sent for those actions. Return it
-- (additions only; every existing guard, including the Tier C @system
-- protection triggers on the ban tables, is preserved verbatim from the
-- live definition).
create or replace function public.moderate_registered_pup_account(
 p_actor_player_uuid uuid, p_target_player_uuid uuid, p_action text,
 p_reason text default null, p_expires_at timestamptz default null,
 p_ban_uuid uuid default null
) returns jsonb language plpgsql set search_path = 'public' as $$
declare
 v_actor puppy_pupeye.pupeye_players%rowtype;
 v_target puppy_pupeye.pupeye_players%rowtype;
 v_ban puppy_pupeye.pupeye_global_bans%rowtype;
 v_created record;
 v_revoked record;
 v_target_id uuid:=p_target_player_uuid;
 v_action_code text;
begin
 if p_action is null or p_action not in ('ban-account','suspend-account','unban-account') then
  raise exception 'INVALID_ADMIN_ACTION' using errcode='22023';
 end if;
 -- Serialize web moderation, including role changes that take row locks.
 select * into v_actor from puppy_pupeye.pupeye_players where id=p_actor_player_uuid for update;
 if not found or v_actor.status<>'active' or coalesce(v_actor.guild_role,'') not in ('ADMIN','DEVELOPER') or not exists(
  select 1 from puppy_accounts.pup_accounts where player_uuid=p_actor_player_uuid and status='active'
 ) then raise exception 'STAFF_ACCESS_REQUIRED' using errcode='42501'; end if;
 if exists(select 1 from public.pupeye_resolve_global_ban(p_actor_player_uuid,v_actor.discord_user_id,null,null,null)) then
  raise exception 'ACCOUNT_BANNED' using errcode='42501';
 end if;
 if p_action='unban-account' then
  select * into v_ban from puppy_pupeye.pupeye_global_bans where id=p_ban_uuid for update;
  if not found then raise exception 'BAN_NOT_FOUND' using errcode='P0002'; end if;
  if v_ban.issued_by not like 'web_admin:%' then raise exception 'MANAGE_FROM_ORIGINAL_SYSTEM' using errcode='42501'; end if;
  if (select count(*) from puppy_pupeye.pupeye_ban_targets where ban_uuid=p_ban_uuid)<>1 then
   raise exception 'MANAGE_FROM_ORIGINAL_SYSTEM' using errcode='42501';
  end if;
  select player_uuid into v_target_id from puppy_pupeye.pupeye_ban_targets where ban_uuid=p_ban_uuid and target_type='PLAYER';
 end if;
 select * into v_target from puppy_pupeye.pupeye_players where id=v_target_id for update;
 if not found or not exists(select 1 from puppy_accounts.pup_accounts where player_uuid=v_target_id) then
  raise exception 'REGISTERED_PUP_ACCOUNT_REQUIRED' using errcode='22023';
 end if;
 if p_actor_player_uuid=v_target_id or (v_actor.guild_role<>'DEVELOPER' and v_target.guild_role in ('ADMIN','DEVELOPER')) then
  raise exception 'CANNOT_SANCTION_STAFF' using errcode='42501';
 end if;
 if p_action='unban-account' then
  if v_ban.status<>'active' then return jsonb_build_object('revoked',true,'unchanged',true); end if;
  select * into v_revoked from public.pupeye_revoke_global_ban(p_ban_uuid,'web_admin:'||p_actor_player_uuid::text,'Lifted through website administration');
  insert into puppy_admin.pup_admin_actions(actor_player_uuid,target_player_uuid,action_code,detail)
   values(p_actor_player_uuid,v_target_id,'WEB_BAN_REVOKED',jsonb_build_object('source','web_admin','banId',p_ban_uuid));
  return jsonb_build_object('revoked',true,'banId',p_ban_uuid,
   'publicBanId',v_revoked.public_ban_id,'eventId',v_revoked.event_id);
 end if;
 if char_length(trim(coalesce(p_reason,''))) not between 3 and 300 then
  raise exception 'INVALID_BAN_REASON' using errcode='22023';
 end if;
 if p_expires_at is not null and (p_expires_at<=now() or p_expires_at>now()+interval '5 years') then
  raise exception 'INVALID_BAN_EXPIRY' using errcode='22023';
 end if;
 if p_action='suspend-account' and p_expires_at is null then
  raise exception 'SUSPENSION_EXPIRY_REQUIRED' using errcode='22023';
 end if;
 select * into v_created from public.pupeye_create_global_ban(
  case when p_expires_at is null then 'permanent' else 'temporary' end,
  case when p_action='suspend-account' then 'WEB_ADMIN_SUSPENSION' else 'WEB_ADMIN' end,
  trim(p_reason),'Issued through protected web admin',p_expires_at,'web_admin:'||p_actor_player_uuid::text,null,
  jsonb_build_array(jsonb_build_object('type','PLAYER','playerUuid',v_target_id))
 );
 v_action_code:=case when p_action='suspend-account' then 'WEB_SUSPENSION_CREATED' else 'WEB_BAN_CREATED' end;
 insert into puppy_admin.pup_admin_actions(actor_player_uuid,target_player_uuid,action_code,detail)
  values(p_actor_player_uuid,v_target_id,v_action_code,jsonb_build_object('source','web_admin','banId',v_created.ban_uuid,
   'reason',trim(p_reason),'expiresAt',p_expires_at));
 return jsonb_build_object('created',true,'banId',v_created.ban_uuid,
  'publicBanId',v_created.public_ban_id,'eventId',v_created.event_id);
end;
$$;

revoke all on function public.moderate_registered_pup_account(uuid,uuid,text,text,timestamptz,uuid)
  from public, anon, authenticated;
grant execute on function public.moderate_registered_pup_account(uuid,uuid,text,text,timestamptz,uuid)
  to service_role;

-- Strict-lift unban also creates a ban event through
-- pupeye_revoke_global_ban and discarded its event_id; return it the
-- same way so the Admin API can notify. Guards preserved verbatim.
create or replace function public.pupeye_web_strict_lift(p_actor uuid, p_ban uuid, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare e puppy_pupeye.web_strict_enforcement%rowtype; actor_player uuid; target_player uuid; target_role text; revoked record;
begin
 select p.id into actor_player from puppy_pupeye.pupeye_players p join puppy_accounts.pup_accounts a on a.player_uuid=p.id
 where p.id=p_actor and p.status='active' and a.status='active' and p.guild_role in ('ADMIN','DEVELOPER');
 if not found then raise exception 'STAFF_ACCESS_REQUIRED'; end if;
 if coalesce(length(trim(p_note)),0) not between 5 and 500 then raise exception 'FAIRPLAY_REVIEW_INVALID'; end if;
 select * into e from puppy_pupeye.web_strict_enforcement where ban_uuid=p_ban;
 if not found or e.account_uuid is null then raise exception 'BAN_NOT_FOUND'; end if;
 perform pg_advisory_xact_lock(hashtextextended('pupeye-strict:'||e.account_uuid::text,0));
 select * into e from puppy_pupeye.web_strict_enforcement where ban_uuid=p_ban for update;
 if e.lifted_at is not null then return jsonb_build_object('revoked',true,'unchanged',true); end if;
 select a.player_uuid,p.guild_role into target_player,target_role from puppy_accounts.pup_accounts a join puppy_pupeye.pupeye_players p on p.id=a.player_uuid where a.id=e.account_uuid;
 if target_player is null or target_player=actor_player or target_role in ('ADMIN','DEVELOPER') then raise exception 'CANNOT_SANCTION_STAFF'; end if;
 select * into revoked from public.pupeye_revoke_global_ban(p_ban,'web_admin:'||actor_player::text,trim(p_note));
 update puppy_pupeye.web_strict_enforcement set lifted_at=now(),lifted_by=actor_player,lift_note=trim(p_note) where ban_uuid=p_ban;
 update puppy_pupeye.web_fairplay_cases set status='dismissed',reviewed_at=now(),reviewed_by=actor_player,review_note='Enforcement lifted: '||trim(p_note)
 where account_uuid=e.account_uuid and signal in ('OPERATION_TAMPER','FOREIGN_GIFT_PROBE') and status<>'dismissed';
 update puppy_pupeye.web_fairplay_profiles set risk_score=0,restricted_until=null,prior_high_windows=0 where account_uuid=e.account_uuid;
 insert into puppy_admin.pup_admin_actions(actor_player_uuid,target_player_uuid,action_code,detail) values(actor_player,target_player,'WEB_STRICT_BAN_LIFTED',jsonb_build_object('banId',p_ban,'note',trim(p_note)));
 return jsonb_build_object('revoked',true,'banId',p_ban,
  'publicBanId',revoked.public_ban_id,'eventId',revoked.event_id);
end $$;

revoke all on function public.pupeye_web_strict_lift(uuid,uuid,text)
  from public, anon, authenticated;
grant execute on function public.pupeye_web_strict_lift(uuid,uuid,text)
  to service_role;
