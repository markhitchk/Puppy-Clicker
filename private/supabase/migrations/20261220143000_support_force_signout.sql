-- Support Panel v1: force sign-out for the dedicated /api/support API.
--
-- Ending pup_web_sessions presence rows alone does not revoke a player's
-- Supabase Auth token, so this service-role-only RPC does the whole job in
-- one transaction: delete the target's auth.sessions rows, end their web
-- presence rows, and revoke their PupEye (Android/game) sessions.
--
-- Staff rules are re-checked in SQL (defense in depth behind the API):
-- the actor must be SUPPORT, ADMIN or DEVELOPER; the target must be a
-- registered Pup Account, must not be staff (SUPPORT/ADMIN/DEVELOPER),
-- and must not be the actor. SUPPORT never gains admin powers here.
--
-- NOTE: the live DB does have a guild_role CHECK constraint (not in the
-- repo migrations); 20261220143100_support_role_constraint.sql widens it
-- to allow SUPPORT. Apply both before/with shipping.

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

comment on function public.pup_support_force_signout(uuid, uuid) is
  'Support Panel force sign-out: SUPPORT/ADMIN/DEVELOPER actor, non-staff target only. Deletes auth.sessions, ends web presence, revokes PupEye sessions.';
