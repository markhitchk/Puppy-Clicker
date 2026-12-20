-- Puppy Clicker Account Migration (admin-only v1).
--
-- Staff-approved transfer of an old Pup Account into a surviving account:
-- combine both saves (or replace the target save with the source save),
-- move related rows, then delete the source account. Every migration is a
-- state machine row; execution is ONE transaction and either fully lands
-- or rolls back, leaving the migration retryable.
--
-- Proof rule (existing recovery policy, unchanged): a support/contact
-- email is NOT proof of ownership. Migrations recorded with only that
-- proof can be drafted and previewed but can never be approved or
-- executed. pup_recovery_requests is never read here and never grants
-- auth or transfers saves automatically. There is no player self-service
-- path in v1: every RPC below is service_role only and is reached through
-- the staff-checked /api/admin function.
--
-- Merge rules fail closed: an unknown save key, an active casino round,
-- unsettled AFK, an active ban, a parental PIN mismatch, or any other
-- blocking conflict stops execution instead of guessing. See
-- private/docs/account-migration-operator-note.md.

create table if not exists public.pup_account_migrations(
 id uuid primary key default gen_random_uuid(),
 reference text not null unique,
 source_account_uuid uuid not null,
 source_player_uuid uuid not null,
 target_account_uuid uuid not null,
 target_player_uuid uuid not null,
 source_username text not null,
 source_friend_code text,
 target_username text not null,
 target_friend_code text,
 mode text not null default 'combine' check (mode in ('combine','replace')),
 state text not null default 'draft' check (state in (
  'draft','awaiting_proof','pending_review','ready','executing','verifying',
  'completed','needs_info','rejected','cancelled','failed','expired')),
 proof_method text not null default 'none' check (proof_method in (
  'signed_in_both','discord_match','verified_recovery_email',
  'staff_manual_review','support_email_only','none')),
 proof_note text check (proof_note is null or char_length(proof_note)<=500),
 preview jsonb,
 snapshot jsonb,
 result jsonb,
 error_code text,
 error_detail text check (error_detail is null or char_length(error_detail)<=500),
 created_by_player_uuid uuid not null,
 approved_by_player_uuid uuid,
 idempotency_key uuid not null default gen_random_uuid() unique,
 expires_at timestamptz not null default (now()+interval '14 days'),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 completed_at timestamptz,
 check (source_account_uuid<>target_account_uuid),
 check (source_player_uuid<>target_player_uuid)
);
-- One live migration per account, on either side. Terminal states free the
-- account for a future migration.
create unique index if not exists pup_account_migrations_live_source_idx
 on public.pup_account_migrations(source_account_uuid)
 where state not in ('completed','rejected','cancelled','expired');
create unique index if not exists pup_account_migrations_live_target_idx
 on public.pup_account_migrations(target_account_uuid)
 where state not in ('completed','rejected','cancelled','expired');
create index if not exists pup_account_migrations_state_idx
 on public.pup_account_migrations(state,created_at desc);

create table if not exists public.pup_account_migration_events(
 id bigint generated always as identity primary key,
 migration_id uuid not null references public.pup_account_migrations(id) on delete cascade,
 from_state text,
 to_state text not null,
 actor_player_uuid uuid,
 detail jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index if not exists pup_account_migration_events_migration_idx
 on public.pup_account_migration_events(migration_id,created_at);

alter table public.pup_account_migrations enable row level security;
alter table public.pup_account_migration_events enable row level security;
revoke all on table public.pup_account_migrations from public,anon,authenticated;
revoke all on table public.pup_account_migration_events from public,anon,authenticated;
grant all on table public.pup_account_migrations to service_role;
grant all on table public.pup_account_migration_events to service_role;
grant usage,select on sequence public.pup_account_migration_events_id_seq to service_role;
comment on table public.pup_account_migrations is
 'Staff-approved account migrations. Support email is not proof of ownership; execution is staff-only and never automatic.';
comment on table public.pup_account_migration_events is
 'Append-only state transition log for pup_account_migrations.';

-- Legal state transitions. executing/verifying are entered only inside the
-- execute RPC transaction; staff actions never set them directly.
create or replace function public.pup_account_migration_transition_allowed(p_from text,p_to text)
returns boolean language sql immutable as $$
 select case p_from
  when 'draft' then p_to in ('awaiting_proof','pending_review','cancelled','expired')
  when 'awaiting_proof' then p_to in ('pending_review','needs_info','cancelled','expired')
  when 'needs_info' then p_to in ('awaiting_proof','pending_review','cancelled','expired')
  when 'pending_review' then p_to in ('ready','needs_info','rejected','cancelled','expired')
  when 'ready' then p_to in ('executing','pending_review','cancelled','expired')
  when 'executing' then p_to in ('verifying','failed')
  when 'verifying' then p_to in ('completed','failed')
  when 'failed' then p_to in ('ready','cancelled','expired')
  else false
 end
$$;

create or replace function public.pup_account_migration_sufficient_proof(p_method text)
returns boolean language sql immutable as $$
 select p_method in ('signed_in_both','discord_match','verified_recovery_email','staff_manual_review')
$$;

-- Public (admin API) shape of a migration. Snapshot saves are never
-- returned; preview carries totals/conflicts only.
create or replace function public.pup_account_migration_public(p_row public.pup_account_migrations)
returns jsonb language sql stable as $$
 select jsonb_build_object(
  'id',p_row.id,'reference',p_row.reference,
  'sourceAccountUuid',p_row.source_account_uuid,
  'sourcePlayerUuid',p_row.source_player_uuid,
  'targetAccountUuid',p_row.target_account_uuid,
  'targetPlayerUuid',p_row.target_player_uuid,
  'sourceUsername',p_row.source_username,
  'sourceFriendCode',p_row.source_friend_code,
  'targetUsername',p_row.target_username,
  'targetFriendCode',p_row.target_friend_code,
  'mode',p_row.mode,'state',p_row.state,
  'proofMethod',p_row.proof_method,'proofNote',p_row.proof_note,
  'preview',p_row.preview,'result',p_row.result,
  'errorCode',p_row.error_code,
  'createdByPlayerUuid',p_row.created_by_player_uuid,
  'approvedByPlayerUuid',p_row.approved_by_player_uuid,
  'expiresAt',p_row.expires_at,'createdAt',p_row.created_at,
  'updatedAt',p_row.updated_at,'completedAt',p_row.completed_at,
  'events',coalesce((select jsonb_agg(jsonb_build_object(
     'fromState',e.from_state,'toState',e.to_state,
     'actorPlayerUuid',e.actor_player_uuid,'detail',e.detail,
     'createdAt',e.created_at) order by e.created_at,e.id)
    from public.pup_account_migration_events e where e.migration_id=p_row.id),'[]'::jsonb)
 )
$$;

create or replace function public.pup_account_migration_log(
 p_migration uuid,p_from text,p_to text,p_actor uuid,p_detail jsonb default '{}'::jsonb)
returns void language sql as $$
 insert into public.pup_account_migration_events(migration_id,from_state,to_state,actor_player_uuid,detail)
 values (p_migration,p_from,p_to,p_actor,coalesce(p_detail,'{}'::jsonb))
$$;

revoke all on function public.pup_account_migration_transition_allowed(text,text) from public,anon,authenticated;
revoke all on function public.pup_account_migration_sufficient_proof(text) from public,anon,authenticated;
revoke all on function public.pup_account_migration_public(public.pup_account_migrations) from public,anon,authenticated;
revoke all on function public.pup_account_migration_log(uuid,text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.pup_account_migration_transition_allowed(text,text) to service_role;
grant execute on function public.pup_account_migration_sufficient_proof(text) to service_role;
grant execute on function public.pup_account_migration_public(public.pup_account_migrations) to service_role;
grant execute on function public.pup_account_migration_log(uuid,text,text,uuid,jsonb) to service_role;

-- ===== Save merge engine =====
-- Pure function: same inputs always produce the same merged save, totals,
-- conflicts, and discarded-by-cap amounts. Preview and execute both call
-- it, so what staff preview is what execute writes (recomputed under lock
-- at execute time). Unknown keys fail closed.

create or replace function public.pup_mig_num(p_vals jsonb,p_key text,p_default numeric default 0)
returns numeric language sql immutable as $$
 select coalesce((p_vals->>p_key)::numeric,p_default)
$$;

create or replace function public.pup_mig_set_union(p_a jsonb,p_b jsonb)
returns jsonb language sql immutable as $$
 select coalesce((select jsonb_agg(distinct elem order by elem) from (
   select jsonb_array_elements_text(coalesce(p_a,'[]'::jsonb)) as elem
   union select jsonb_array_elements_text(coalesce(p_b,'[]'::jsonb))) u),'[]'::jsonb)
$$;

create or replace function public.pup_mig_parse_json(p_text text)
returns jsonb language plpgsql immutable as $$
begin
 if p_text is null or btrim(p_text)='' then return null; end if;
 return p_text::jsonb;
exception when others then return null;
end $$;

create or replace function public.pup_mig_known_key(p_key text)
returns boolean language sql immutable as $$
 select p_key in (
  'accessory','achievement_rewarded_v1','afk_away_ms_v6','afk_background_at_v6',
  'afk_last_settled_id_v1','afk_pending_treats_v6','best_combo',
  'beta_afk_notifications_v1','beta_afk_started_at_v1','beta_casino_round_v1',
  'beta_casino_rounds_v1','beta_combo_v1','beta_gacha_pulls_v1',
  'beta_last_blackjack_result_v1','beta_last_casino_result_v1',
  'beta_last_gacha_result_v1','beta_last_sync_probe_at_v1','beta_last_tap_at_v1',
  'beta_legacy_casino_recovery_v1','bond_by_puppy_v1','bond_v5','bones_v7',
  'care_actions_v5','casino_active_round_v1','casino_chips_v7',
  'casino_completed_round_ids_v1','casino_puppy_reward_ledger_v1',
  'casino_ticket_reward_ledger_v1','cleanliness_v5','daily_care_start_v5',
  'daily_claim_day','daily_day_v5','daily_shop_start_v5','daily_streak_v5',
  'daily_tap_start_v5','daily_tasks_v5','energy','fair_play_cooldown_until',
  'favorite_puppies','fullness','happiness','last_seen','legitimate_taps_v7',
  'lifetime_treats','owned_accessories_v7','park_active','park_ready_at',
  'player_xp_legacy_backup_v1','player_xp_v1','prestige_count_v6',
  'prestige_skill_points_v6','prestige_total_points_v6','profile_badge_ids_v1',
  'pup_coins_v7','pup_eye_strikes','puppy_name','puppy_style',
  'redeemed_code_ids','release_claim_ids_v1','setting_animations',
  'setting_compact_numbers','setting_haptics','system_reward_claims_v1',
  'total_shop_purchases_v5','total_taps','total_tickets_found','treats',
  'unlocked_puppies','web_advent_2026_claimed_v1','web_advent_2026_rewards_v1',
  'web_christmas_2026_gift_v1','web_purchase_history_v1','xp_settlements_v1')
  or p_key ~ '^upgrade_(better_treats|chew_toy|golden_bowl|playmate|lucky_collar|training_whistle|puppy_power|dog_park_crew|treat_factory|legendary_snacks)$'
  or p_key ~ '^upgrade_ticket_(common|uncommon|rare|epic|legendary)$'
  or p_key ~ '^ticket_shop_purchase_(common|uncommon|rare|epic|legendary)_v7$'
  or p_key ~ '^prestige_skill_(tap_training|combo_keeper|crit|golden_paw|auto_training|nap_time|treat_machine|pack_leader|smart_shopper|bulk_buyer|bargain_finder|bargain_hound|ticket_sense|lucky_nose|rarity_sense|streak_saver)_v6$'
  or p_key ~ '^care_profile_v1_[a-z0-9_]{1,40}_(happiness|fullness|energy|cleanliness|bond|updated_at)$'
  or p_key ~ '^puppy_name_for_[a-z0-9_]{1,40}$'
$$;

revoke all on function public.pup_mig_num(jsonb,text,numeric) from public,anon,authenticated;
revoke all on function public.pup_mig_set_union(jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.pup_mig_parse_json(text) from public,anon,authenticated;
revoke all on function public.pup_mig_known_key(text) from public,anon,authenticated;
grant execute on function public.pup_mig_num(jsonb,text,numeric) to service_role;
grant execute on function public.pup_mig_set_union(jsonb,jsonb) to service_role;
grant execute on function public.pup_mig_parse_json(text) to service_role;
grant execute on function public.pup_mig_known_key(text) to service_role;

create or replace function public.pup_account_migration_merge_saves(
 p_source jsonb,p_target jsonb,p_mode text,p_now_ms bigint)
returns jsonb language plpgsql immutable as $merge$
declare
 max_safe constant numeric := 9007199254740991;
 s_vals jsonb := coalesce(p_source#>'{stores,puppy_clicker_save,values}','{}'::jsonb);
 t_vals jsonb := coalesce(p_target#>'{stores,puppy_clicker_save,values}','{}'::jsonb);
 s_types jsonb := coalesce(p_source#>'{stores,puppy_clicker_save,types}','{}'::jsonb);
 t_types jsonb := coalesce(p_target#>'{stores,puppy_clicker_save,types}','{}'::jsonb);
 s_season jsonb := coalesce(p_source#>'{stores,puppy_seasonal_v1,values}','{}'::jsonb);
 t_season jsonb := coalesce(p_target#>'{stores,puppy_seasonal_v1,values}','{}'::jsonb);
 merged jsonb;
 merged_types jsonb;
 merged_season jsonb;
 merged_save jsonb;
 conflicts jsonb := '[]'::jsonb;
 discarded jsonb := '{}'::jsonb;
 k text;
 v numeric;
 today bigint := floor(p_now_ms/86400000);
 sum_keys constant text[] := array[
  'treats','lifetime_treats','bones_v7','pup_coins_v7','casino_chips_v7',
  'total_tickets_found','total_taps','care_actions_v5','total_shop_purchases_v5',
  'beta_gacha_pulls_v1','beta_casino_rounds_v1','prestige_count_v6',
  'afk_pending_treats_v6','afk_away_ms_v6'];
 ticket_keys constant text[] := array[
  'upgrade_ticket_common','upgrade_ticket_uncommon','upgrade_ticket_rare',
  'upgrade_ticket_epic','upgrade_ticket_legendary'];
 shop_keys constant text[] := array[
  'ticket_shop_purchase_common_v7','ticket_shop_purchase_uncommon_v7',
  'ticket_shop_purchase_rare_v7','ticket_shop_purchase_epic_v7',
  'ticket_shop_purchase_legendary_v7'];
 upgrade_keys constant text[] := array[
  'upgrade_better_treats','upgrade_chew_toy','upgrade_golden_bowl',
  'upgrade_playmate','upgrade_lucky_collar','upgrade_training_whistle',
  'upgrade_puppy_power','upgrade_dog_park_crew','upgrade_treat_factory',
  'upgrade_legendary_snacks'];
 skill_keys constant text[] := array[
  'prestige_skill_tap_training_v6','prestige_skill_combo_keeper_v6',
  'prestige_skill_crit_v6','prestige_skill_golden_paw_v6',
  'prestige_skill_auto_training_v6','prestige_skill_nap_time_v6',
  'prestige_skill_treat_machine_v6','prestige_skill_pack_leader_v6',
  'prestige_skill_smart_shopper_v6','prestige_skill_bulk_buyer_v6',
  'prestige_skill_bargain_finder_v6','prestige_skill_bargain_hound_v6',
  'prestige_skill_ticket_sense_v6','prestige_skill_lucky_nose_v6',
  'prestige_skill_rarity_sense_v6','prestige_skill_streak_saver_v6'];
 union_keys constant text[] := array[
  'unlocked_puppies','owned_accessories_v7','achievement_rewarded_v1',
  'favorite_puppies','profile_badge_ids_v1','redeemed_code_ids',
  'release_claim_ids_v1','system_reward_claims_v1','xp_settlements_v1',
  'web_advent_2026_claimed_v1'];
 s_xp numeric; t_xp numeric; merged_xp numeric;
 s_legit numeric; t_legit numeric;
 s_spent numeric := 0; t_spent numeric := 0; merged_spent numeric := 0;
 s_total numeric; t_total numeric; merged_total numeric;
 rank_v int;
 s_progress numeric; t_progress numeric;
 obj_a jsonb; obj_b jsonb; obj_m jsonb;
 arr_a jsonb; arr_b jsonb;
 elem jsonb;
 seen_ids text[];
begin
 -- Unknown stores / seasonal keys fail closed.
 for k in select jsonb_object_keys(coalesce(p_source->'stores','{}'::jsonb))
          union select jsonb_object_keys(coalesce(p_target->'stores','{}'::jsonb)) loop
  if k not in ('puppy_clicker_save','puppy_seasonal_v1') then
   conflicts := conflicts || jsonb_build_object('code','unknown_store','blocking',true,'detail',k);
  end if;
 end loop;
 for k in select jsonb_object_keys(s_season) union select jsonb_object_keys(t_season) loop
  if k not in ('birthday_day','birthday_month','intro_seen') then
   conflicts := conflicts || jsonb_build_object('code','unknown_seasonal_key','blocking',true,'detail',k);
  end if;
 end loop;
 for k in select jsonb_object_keys(s_vals) union select jsonb_object_keys(t_vals) loop
  if not public.pup_mig_known_key(k) then
   conflicts := conflicts || jsonb_build_object('code','unknown_save_key','blocking',true,'detail',k);
  end if;
  if (s_types ? k) and (t_types ? k) and s_types->>k <> t_types->>k
     and not (s_types->>k in ('int','long') and t_types->>k in ('int','long')) then
   conflicts := conflicts || jsonb_build_object('code','save_type_mismatch','blocking',true,'detail',k);
  end if;
 end loop;

 -- Pending value that cannot be represented after a merge blocks.
 if coalesce(btrim(s_vals->>'beta_casino_round_v1'),'')<>''
    or coalesce(btrim(t_vals->>'beta_casino_round_v1'),'')<>''
    or (s_vals ? 'casino_active_round_v1') or (t_vals ? 'casino_active_round_v1') then
  conflicts := conflicts || jsonb_build_object('code','active_casino_round','blocking',true,
   'detail','Settle every casino round before migrating.');
 end if;
 if public.pup_mig_num(s_vals,'beta_afk_started_at_v1')<>0
    or public.pup_mig_num(t_vals,'beta_afk_started_at_v1')<>0 then
  conflicts := conflicts || jsonb_build_object('code','unsettled_afk','blocking',true,
   'detail','Settle AFK earnings before migrating.');
 end if;
 if coalesce((s_vals->>'park_active')::boolean,false)
    and coalesce((t_vals->>'park_active')::boolean,false) then
  conflicts := conflicts || jsonb_build_object('code','park_active_both','blocking',true,
   'detail','Both accounts have a park visit in progress; claim one first.');
 end if;
 if coalesce(s_vals->>'web_christmas_2026_gift_v1','')<>''
    and coalesce(t_vals->>'web_christmas_2026_gift_v1','')<>''
    and s_vals->>'web_christmas_2026_gift_v1' <> t_vals->>'web_christmas_2026_gift_v1' then
  conflicts := conflicts || jsonb_build_object('code','christmas_gift_differs','blocking',true,
   'detail','Both accounts made a different Christmas gift choice.');
 end if;

 if p_mode='replace' then
  merged := s_vals;
  merged_types := s_types;
  merged_season := s_season;
 else
  merged := t_vals;
  merged_types := s_types || t_types;
  -- Source-only keys carry over verbatim unless a rule below rewrites them.
  for k in select jsonb_object_keys(s_vals) loop
   if not (merged ? k) then merged := merged || jsonb_build_object(k,s_vals->k); end if;
  end loop;

  foreach k in array sum_keys loop
   if (s_vals ? k) or (t_vals ? k) then
    v := public.pup_mig_num(s_vals,k)+public.pup_mig_num(t_vals,k);
    if v>max_safe then
     discarded := discarded || jsonb_build_object(k,v-max_safe); v := max_safe;
    end if;
    merged := jsonb_set(merged,array[k],to_jsonb(v));
   end if;
  end loop;
  foreach k in array ticket_keys loop
   if (s_vals ? k) or (t_vals ? k) then
    v := public.pup_mig_num(s_vals,k)+public.pup_mig_num(t_vals,k);
    if v>9999 then discarded := discarded || jsonb_build_object(k,v-9999); v := 9999; end if;
    merged := jsonb_set(merged,array[k],to_jsonb(v));
   end if;
  end loop;
  foreach k in array shop_keys loop
   if (s_vals ? k) or (t_vals ? k) then
    merged := jsonb_set(merged,array[k],to_jsonb(
     public.pup_mig_num(s_vals,k)+public.pup_mig_num(t_vals,k)));
   end if;
  end loop;
  foreach k in array upgrade_keys loop
   if (s_vals ? k) or (t_vals ? k) then
    v := public.pup_mig_num(s_vals,k)+public.pup_mig_num(t_vals,k);
    if v>100 then discarded := discarded || jsonb_build_object(k,v-100); v := 100; end if;
    merged := jsonb_set(merged,array[k],to_jsonb(v));
   end if;
  end loop;
  foreach k in array union_keys loop
   if (s_vals ? k) or (t_vals ? k) then
    merged := jsonb_set(merged,array[k],
     public.pup_mig_set_union(s_vals->k,t_vals->k));
   end if;
  end loop;
  -- Starters and the default accessory are always owned.
  merged := jsonb_set(merged,'{unlocked_puppies}',public.pup_mig_set_union(
   merged->'unlocked_puppies','["classic","golden","poodle","spotty"]'::jsonb));
  merged := jsonb_set(merged,'{owned_accessories_v7}',public.pup_mig_set_union(
   merged->'owned_accessories_v7','["None"]'::jsonb));
  if merged ? 'favorite_puppies' then
   merged := jsonb_set(merged,'{favorite_puppies}',coalesce((
    select jsonb_agg(elem order by elem) from jsonb_array_elements_text(merged->'favorite_puppies') elem
     where merged->'unlocked_puppies' @> to_jsonb(array[elem])),'[]'::jsonb));
  end if;

  -- XP: materialize the lifetime fallback per side, sum, cap at level 100.
  s_xp := case when s_vals ? 'player_xp_v1' then public.pup_mig_num(s_vals,'player_xp_v1')
          else least(250000,public.pup_mig_num(s_vals,'lifetime_treats')) end;
  t_xp := case when t_vals ? 'player_xp_v1' then public.pup_mig_num(t_vals,'player_xp_v1')
          else least(250000,public.pup_mig_num(t_vals,'lifetime_treats')) end;
  merged_xp := least(250000,s_xp+t_xp);
  if s_xp+t_xp>250000 then
   discarded := discarded || jsonb_build_object('player_xp_v1',s_xp+t_xp-250000);
  end if;
  merged := jsonb_set(merged,'{player_xp_v1}',to_jsonb(merged_xp));
  merged_types := merged_types || '{"player_xp_v1":"long"}'::jsonb;
  if greatest(s_xp,t_xp)>250000 and not (merged ? 'player_xp_legacy_backup_v1') then
   merged := jsonb_set(merged,'{player_xp_legacy_backup_v1}',to_jsonb(greatest(s_xp,t_xp)));
   merged_types := merged_types || '{"player_xp_legacy_backup_v1":"long"}'::jsonb;
  elsif (s_vals ? 'player_xp_legacy_backup_v1') or (t_vals ? 'player_xp_legacy_backup_v1') then
   merged := jsonb_set(merged,'{player_xp_legacy_backup_v1}',to_jsonb(greatest(
    public.pup_mig_num(s_vals,'player_xp_legacy_backup_v1'),
    public.pup_mig_num(t_vals,'player_xp_legacy_backup_v1'))));
  end if;

  -- Legitimate taps: absent means "same as total taps" per side.
  s_legit := case when s_vals ? 'legitimate_taps_v7'
             then public.pup_mig_num(s_vals,'legitimate_taps_v7')
             else public.pup_mig_num(s_vals,'total_taps') end;
  t_legit := case when t_vals ? 'legitimate_taps_v7'
             then public.pup_mig_num(t_vals,'legitimate_taps_v7')
             else public.pup_mig_num(t_vals,'total_taps') end;
  merged := jsonb_set(merged,'{legitimate_taps_v7}',to_jsonb(least(max_safe,s_legit+t_legit)));

  -- Skill tree: MAX rank per node; unspent points recomputed so duplicate
  -- ranks refund exactly like a respec of the overlap.
  foreach k in array skill_keys loop
   rank_v := greatest(public.pup_mig_num(s_vals,k),public.pup_mig_num(t_vals,k))::int;
   if (s_vals ? k) or (t_vals ? k) then
    merged := jsonb_set(merged,array[k],to_jsonb(rank_v));
   end if;
   s_spent := s_spent + (case when k in ('prestige_skill_rarity_sense_v6','prestige_skill_streak_saver_v6')
     then 3*public.pup_mig_num(s_vals,k)
     else (array[0,1,2,4,6,9])[least(5,public.pup_mig_num(s_vals,k)::int)+1] end);
   t_spent := t_spent + (case when k in ('prestige_skill_rarity_sense_v6','prestige_skill_streak_saver_v6')
     then 3*public.pup_mig_num(t_vals,k)
     else (array[0,1,2,4,6,9])[least(5,public.pup_mig_num(t_vals,k)::int)+1] end);
   merged_spent := merged_spent + (case when k in ('prestige_skill_rarity_sense_v6','prestige_skill_streak_saver_v6')
     then 3*rank_v else (array[0,1,2,4,6,9])[least(5,rank_v)+1] end);
  end loop;
  s_total := greatest(public.pup_mig_num(s_vals,'prestige_total_points_v6'),
   public.pup_mig_num(s_vals,'prestige_skill_points_v6')+s_spent);
  t_total := greatest(public.pup_mig_num(t_vals,'prestige_total_points_v6'),
   public.pup_mig_num(t_vals,'prestige_skill_points_v6')+t_spent);
  merged_total := s_total+t_total;
  merged := jsonb_set(merged,'{prestige_total_points_v6}',to_jsonb(merged_total));
  merged := jsonb_set(merged,'{prestige_skill_points_v6}',
   to_jsonb(greatest(0,merged_total-merged_spent)));

  -- Daily reward pair travels together; later claim day wins.
  if public.pup_mig_num(s_vals,'daily_claim_day')>public.pup_mig_num(t_vals,'daily_claim_day') then
   merged := jsonb_set(merged,'{daily_claim_day}',to_jsonb(public.pup_mig_num(s_vals,'daily_claim_day')));
   merged := jsonb_set(merged,'{daily_streak_v5}',
    to_jsonb(least(365,public.pup_mig_num(s_vals,'daily_streak_v5'))));
  elsif public.pup_mig_num(t_vals,'daily_claim_day')>public.pup_mig_num(s_vals,'daily_claim_day') then
   merged := jsonb_set(merged,'{daily_claim_day}',to_jsonb(public.pup_mig_num(t_vals,'daily_claim_day')));
   merged := jsonb_set(merged,'{daily_streak_v5}',
    to_jsonb(least(365,public.pup_mig_num(t_vals,'daily_streak_v5'))));
  else
   merged := jsonb_set(merged,'{daily_claim_day}',to_jsonb(public.pup_mig_num(t_vals,'daily_claim_day')));
   merged := jsonb_set(merged,'{daily_streak_v5}',to_jsonb(least(365,greatest(
    public.pup_mig_num(s_vals,'daily_streak_v5'),public.pup_mig_num(t_vals,'daily_streak_v5')))));
  end if;

  -- Daily goals tuple: baselines recomputed from today's progress only.
  merged := jsonb_set(merged,'{daily_day_v5}',to_jsonb(today));
  s_progress := case when public.pup_mig_num(s_vals,'daily_day_v5')=today
   then greatest(0,public.pup_mig_num(s_vals,'total_taps')-public.pup_mig_num(s_vals,'daily_tap_start_v5')) else 0 end;
  t_progress := case when public.pup_mig_num(t_vals,'daily_day_v5')=today
   then greatest(0,public.pup_mig_num(t_vals,'total_taps')-public.pup_mig_num(t_vals,'daily_tap_start_v5')) else 0 end;
  merged := jsonb_set(merged,'{daily_tap_start_v5}',to_jsonb(greatest(0,
   public.pup_mig_num(merged,'total_taps')-s_progress-t_progress)));
  s_progress := case when public.pup_mig_num(s_vals,'daily_day_v5')=today
   then greatest(0,public.pup_mig_num(s_vals,'care_actions_v5')-public.pup_mig_num(s_vals,'daily_care_start_v5')) else 0 end;
  t_progress := case when public.pup_mig_num(t_vals,'daily_day_v5')=today
   then greatest(0,public.pup_mig_num(t_vals,'care_actions_v5')-public.pup_mig_num(t_vals,'daily_care_start_v5')) else 0 end;
  merged := jsonb_set(merged,'{daily_care_start_v5}',to_jsonb(greatest(0,
   public.pup_mig_num(merged,'care_actions_v5')-s_progress-t_progress)));
  s_progress := case when public.pup_mig_num(s_vals,'daily_day_v5')=today
   then greatest(0,public.pup_mig_num(s_vals,'total_shop_purchases_v5')-public.pup_mig_num(s_vals,'daily_shop_start_v5')) else 0 end;
  t_progress := case when public.pup_mig_num(t_vals,'daily_day_v5')=today
   then greatest(0,public.pup_mig_num(t_vals,'total_shop_purchases_v5')-public.pup_mig_num(t_vals,'daily_shop_start_v5')) else 0 end;
  merged := jsonb_set(merged,'{daily_shop_start_v5}',to_jsonb(greatest(0,
   public.pup_mig_num(merged,'total_shop_purchases_v5')-s_progress-t_progress)));
  merged := jsonb_set(merged,'{daily_tasks_v5}',public.pup_mig_set_union(
   case when public.pup_mig_num(s_vals,'daily_day_v5')=today then s_vals->'daily_tasks_v5' else '[]'::jsonb end,
   case when public.pup_mig_num(t_vals,'daily_day_v5')=today then t_vals->'daily_tasks_v5' else '[]'::jsonb end));

  -- Park tuple: a single pending visit carries over.
  if coalesce((s_vals->>'park_active')::boolean,false)
     and not coalesce((t_vals->>'park_active')::boolean,false) then
   merged := jsonb_set(merged,'{park_active}','true'::jsonb);
   merged := jsonb_set(merged,'{park_ready_at}',to_jsonb(public.pup_mig_num(s_vals,'park_ready_at')));
  end if;

  -- Enforcement and transient state.
  merged := jsonb_set(merged,'{best_combo}',to_jsonb(greatest(
   public.pup_mig_num(s_vals,'best_combo'),public.pup_mig_num(t_vals,'best_combo'))));
  merged := jsonb_set(merged,'{beta_combo_v1}','0'::jsonb);
  merged := jsonb_set(merged,'{fair_play_cooldown_until}',to_jsonb(greatest(
   public.pup_mig_num(s_vals,'fair_play_cooldown_until'),
   public.pup_mig_num(t_vals,'fair_play_cooldown_until'))));
  merged := jsonb_set(merged,'{pup_eye_strikes}',to_jsonb(greatest(
   public.pup_mig_num(s_vals,'pup_eye_strikes'),public.pup_mig_num(t_vals,'pup_eye_strikes'))));
  merged := jsonb_set(merged,'{last_seen}',to_jsonb(greatest(
   public.pup_mig_num(s_vals,'last_seen'),public.pup_mig_num(t_vals,'last_seen'))));
  merged := jsonb_set(merged,'{beta_last_tap_at_v1}',to_jsonb(greatest(
   public.pup_mig_num(s_vals,'beta_last_tap_at_v1'),public.pup_mig_num(t_vals,'beta_last_tap_at_v1'))));

  -- Care profiles: per puppy, per field MAX; merged profiles restart the
  -- decay clock so the merge itself cannot decay meters.
  for k in select jsonb_object_keys(s_vals) union select jsonb_object_keys(t_vals) loop
   if k ~ '^care_profile_v1_[a-z0-9_]{1,40}_(happiness|fullness|energy|cleanliness|bond)$' then
    merged := jsonb_set(merged,array[k],to_jsonb(least(100,greatest(
     public.pup_mig_num(s_vals,k),public.pup_mig_num(t_vals,k)))));
   elsif k ~ '^care_profile_v1_[a-z0-9_]{1,40}_updated_at$' then
    if (s_vals ? k) and (t_vals ? k) then
     merged := jsonb_set(merged,array[k],to_jsonb(p_now_ms));
    end if;
   elsif k ~ '^puppy_name_for_[a-z0-9_]{1,40}$' then
    if (s_vals ? k) and (t_vals ? k) and s_vals->>k <> t_vals->>k then
     conflicts := conflicts || jsonb_build_object('code','puppy_name_differs','blocking',false,
      'detail',k||': keeping target name');
    end if;
   end if;
  end loop;
  -- Global meters mirror the target puppy's merged profile.
  declare style text := coalesce(nullif(t_vals->>'puppy_style',''),'classic');
  begin
   merged := jsonb_set(merged,'{puppy_style}',to_jsonb(style));
   merged := jsonb_set(merged,'{happiness}',to_jsonb(coalesce(
    (merged->>('care_profile_v1_'||style||'_happiness'))::numeric,100)));
   merged := jsonb_set(merged,'{fullness}',to_jsonb(coalesce(
    (merged->>('care_profile_v1_'||style||'_fullness'))::numeric,100)));
   merged := jsonb_set(merged,'{energy}',to_jsonb(coalesce(
    (merged->>('care_profile_v1_'||style||'_energy'))::numeric,100)));
   merged := jsonb_set(merged,'{cleanliness_v5}',to_jsonb(coalesce(
    (merged->>('care_profile_v1_'||style||'_cleanliness'))::numeric,100)));
   merged := jsonb_set(merged,'{bond_v5}',to_jsonb(coalesce(
    (merged->>('care_profile_v1_'||style||'_bond'))::numeric,
    greatest(public.pup_mig_num(s_vals,'bond_v5',10),public.pup_mig_num(t_vals,'bond_v5',10)))));
   if merged ? ('puppy_name_for_'||style) then
    merged := jsonb_set(merged,'{puppy_name}',merged->('puppy_name_for_'||style));
   end if;
  end;

  -- bond_by_puppy_v1 JSON object: per-puppy MAX, profiles win ties upward.
  obj_a := public.pup_mig_parse_json(s_vals->>'bond_by_puppy_v1');
  obj_b := public.pup_mig_parse_json(t_vals->>'bond_by_puppy_v1');
  if (coalesce(btrim(s_vals->>'bond_by_puppy_v1'),'')<>'' and obj_a is null)
     or (coalesce(btrim(t_vals->>'bond_by_puppy_v1'),'')<>'' and obj_b is null) then
   conflicts := conflicts || jsonb_build_object('code','unparseable_save_json','blocking',true,
    'detail','bond_by_puppy_v1');
  elsif obj_a is not null or obj_b is not null then
   obj_m := coalesce(obj_b,'{}'::jsonb);
   for k in select jsonb_object_keys(coalesce(obj_a,'{}'::jsonb)) loop
    obj_m := jsonb_set(obj_m,array[k],to_jsonb(least(100,greatest(
     coalesce((obj_a->>k)::numeric,0),coalesce((obj_m->>k)::numeric,0)))));
   end loop;
   for k in select jsonb_object_keys(merged) loop
    if k ~ '^care_profile_v1_[a-z0-9_]{1,40}_bond$' then
     declare pup text := substring(k from '^care_profile_v1_(.+)_bond$');
     begin
      obj_m := jsonb_set(obj_m,array[pup],to_jsonb(least(100,greatest(
       coalesce((obj_m->>pup)::numeric,0),public.pup_mig_num(merged,k)))));
     end;
    end if;
   end loop;
   merged := jsonb_set(merged,'{bond_by_puppy_v1}',to_jsonb(obj_m::text));
  end if;

  -- Casino daily-award ledgers: union evaluated rounds, same-day flag OR.
  foreach k in array array['casino_ticket_reward_ledger_v1','casino_puppy_reward_ledger_v1'] loop
   obj_a := public.pup_mig_parse_json(s_vals->>k);
   obj_b := public.pup_mig_parse_json(t_vals->>k);
   if (coalesce(btrim(s_vals->>k),'')<>'' and obj_a is null)
      or (coalesce(btrim(t_vals->>k),'')<>'' and obj_b is null) then
    conflicts := conflicts || jsonb_build_object('code','unparseable_save_json','blocking',true,'detail',k);
   elsif obj_a is not null or obj_b is not null then
    declare flag_key text := case when k like '%ticket%' then 'dailyTicketAwards' else 'dailyPuppyUnlocks' end;
    begin
     obj_m := jsonb_build_object(
      'schemaVersion',1,'dailyEpochDay',today,
      flag_key,case when (obj_a->>'dailyEpochDay')::bigint=today
                      and coalesce((obj_a->>flag_key)::int,0)>0 then 1
                    when (obj_b->>'dailyEpochDay')::bigint=today
                      and coalesce((obj_b->>flag_key)::int,0)>0 then 1 else 0 end,
      'evaluatedRoundIds',public.pup_mig_set_union(
        obj_a->'evaluatedRoundIds',obj_b->'evaluatedRoundIds'));
     merged := jsonb_set(merged,array[k],to_jsonb(obj_m::text));
    end;
   end if;
  end loop;

  -- Completed legacy round ids: union (refund dedupe).
  arr_a := public.pup_mig_parse_json(s_vals->>'casino_completed_round_ids_v1');
  arr_b := public.pup_mig_parse_json(t_vals->>'casino_completed_round_ids_v1');
  if (coalesce(btrim(s_vals->>'casino_completed_round_ids_v1'),'')<>'' and arr_a is null)
     or (coalesce(btrim(t_vals->>'casino_completed_round_ids_v1'),'')<>'' and arr_b is null) then
   conflicts := conflicts || jsonb_build_object('code','unparseable_save_json','blocking',true,
    'detail','casino_completed_round_ids_v1');
  elsif arr_a is not null or arr_b is not null then
   merged := jsonb_set(merged,'{casino_completed_round_ids_v1}',
    to_jsonb(public.pup_mig_set_union(arr_a,arr_b)::text));
  end if;

  -- AFK notification inbox: union by id, claimed/read OR. Unclaimed
  -- entries are pending treats not yet in balances.
  arr_a := public.pup_mig_parse_json(s_vals->>'beta_afk_notifications_v1');
  arr_b := public.pup_mig_parse_json(t_vals->>'beta_afk_notifications_v1');
  if (coalesce(btrim(s_vals->>'beta_afk_notifications_v1'),'')<>'' and arr_a is null)
     or (coalesce(btrim(t_vals->>'beta_afk_notifications_v1'),'')<>'' and arr_b is null) then
   conflicts := conflicts || jsonb_build_object('code','unparseable_save_json','blocking',true,
    'detail','beta_afk_notifications_v1');
  elsif arr_a is not null or arr_b is not null then
   obj_m := '{}'::jsonb;
   for elem in select value from jsonb_array_elements(coalesce(arr_a,'[]'::jsonb))
               union all select value from jsonb_array_elements(coalesce(arr_b,'[]'::jsonb)) loop
    if obj_m ? (elem->>'id') then
     if (obj_m->(elem->>'id')->>'amount') is distinct from (elem->>'amount') then
      conflicts := conflicts || jsonb_build_object('code','afk_notification_mismatch',
       'blocking',true,'detail',elem->>'id');
     end if;
     obj_m := jsonb_set(obj_m,array[elem->>'id'],
      (obj_m->(elem->>'id')) || jsonb_build_object(
       'claimed',coalesce((obj_m->(elem->>'id')->>'claimed')::boolean,false)
                 or coalesce((elem->>'claimed')::boolean,false),
       'read',coalesce((obj_m->(elem->>'id')->>'read')::boolean,false)
              or coalesce((elem->>'read')::boolean,false)));
    else
     obj_m := obj_m || jsonb_build_object(elem->>'id',elem);
    end if;
   end loop;
   merged := jsonb_set(merged,'{beta_afk_notifications_v1}',to_jsonb(coalesce((
    select jsonb_agg(value order by (value->>'createdAt')::bigint desc nulls last)
      from jsonb_each(obj_m)),'[]'::jsonb)::text));
  end if;

  -- Advent reward labels: per-day merge, target wins ties.
  obj_a := public.pup_mig_parse_json(s_vals->>'web_advent_2026_rewards_v1');
  obj_b := public.pup_mig_parse_json(t_vals->>'web_advent_2026_rewards_v1');
  if (coalesce(btrim(s_vals->>'web_advent_2026_rewards_v1'),'')<>'' and obj_a is null)
     or (coalesce(btrim(t_vals->>'web_advent_2026_rewards_v1'),'')<>'' and obj_b is null) then
   conflicts := conflicts || jsonb_build_object('code','unparseable_save_json','blocking',true,
    'detail','web_advent_2026_rewards_v1');
  elsif obj_a is not null or obj_b is not null then
   merged := jsonb_set(merged,'{web_advent_2026_rewards_v1}',
    to_jsonb((coalesce(obj_a,'{}'::jsonb)||coalesce(obj_b,'{}'::jsonb))::text));
  end if;

  -- Purchase history: union by (at,label,detail), newest first, cap 30.
  arr_a := public.pup_mig_parse_json(s_vals->>'web_purchase_history_v1');
  arr_b := public.pup_mig_parse_json(t_vals->>'web_purchase_history_v1');
  if (coalesce(btrim(s_vals->>'web_purchase_history_v1'),'')<>'' and arr_a is null)
     or (coalesce(btrim(t_vals->>'web_purchase_history_v1'),'')<>'' and arr_b is null) then
   conflicts := conflicts || jsonb_build_object('code','unparseable_save_json','blocking',true,
    'detail','web_purchase_history_v1');
  elsif arr_a is not null or arr_b is not null then
   merged := jsonb_set(merged,'{web_purchase_history_v1}',to_jsonb(coalesce((
    select jsonb_agg(e order by (e->>'at')::bigint desc nulls last) from (
     select distinct on (coalesce(e->>'at',''),coalesce(e->>'label',''),coalesce(e->>'detail','')) e
     from (select jsonb_array_elements(coalesce(arr_a,'[]'::jsonb)) e
           union all select jsonb_array_elements(coalesce(arr_b,'[]'::jsonb))) u
     order by coalesce(e->>'at',''),coalesce(e->>'label',''),coalesce(e->>'detail','')) d
    limit 30),'[]'::jsonb)::text));
  end if;
  -- Equipped accessory must be owned after merge.
  if coalesce(merged->>'accessory','')<>'' and not (merged->'owned_accessories_v7' @> to_jsonb(array[merged->>'accessory'])) then
   conflicts := conflicts || jsonb_build_object('code','equipped_accessory_not_owned','blocking',true,
    'detail',merged->>'accessory');
  end if;

  -- Seasonal: birthday pair from target if set, else source; intro OR.
  merged_season := t_season;
  if coalesce((t_season->>'birthday_day')::int,0)=0
     and coalesce((s_season->>'birthday_day')::int,0)>0 then
   merged_season := merged_season || jsonb_build_object(
    'birthday_day',s_season->'birthday_day','birthday_month',s_season->'birthday_month');
  end if;
  if coalesce((s_season->>'intro_seen')::boolean,false)
     or coalesce((t_season->>'intro_seen')::boolean,false) then
   merged_season := jsonb_set(merged_season,'{intro_seen}','true'::jsonb);
  end if;
  if (coalesce((s_season->>'birthday_day')::int,0)>0)
     <> (coalesce((s_season->>'birthday_month')::int,0)>0)
     or (coalesce((t_season->>'birthday_day')::int,0)>0)
     <> (coalesce((t_season->>'birthday_month')::int,0)>0) then
   conflicts := conflicts || jsonb_build_object('code','birthday_half_set','blocking',true,
    'detail','Birthday day/month is half-set on one account.');
  end if;
 end if;

 merged_save := jsonb_build_object(
  'format',coalesce(p_target->>'format',p_source->>'format','puppy-clicker-cloud-save'),
  'version',coalesce((p_target->>'version')::int,(p_source->>'version')::int,1),
  'identity','{}'::jsonb,
  'savedAtEpochMs',p_now_ms,
  'stores',jsonb_build_object(
   'puppy_clicker_save',jsonb_build_object('values',merged,'types',merged_types),
   'puppy_seasonal_v1',jsonb_build_object(
    'values',merged_season,
    'types',coalesce(p_target#>'{stores,puppy_seasonal_v1,types}',
                     p_source#>'{stores,puppy_seasonal_v1,types}','{}'::jsonb))));

 return jsonb_build_object(
  'save',merged_save,
  'conflicts',conflicts,
  'discarded',discarded,
  'totals',jsonb_build_object(
   'source',public.pup_account_migration_totals(s_vals),
   'target',public.pup_account_migration_totals(t_vals),
   'result',public.pup_account_migration_totals(merged)));
end $merge$;

create or replace function public.pup_account_migration_totals(p_vals jsonb)
returns jsonb language sql immutable as $$
 select jsonb_build_object(
  'treats',public.pup_mig_num(p_vals,'treats'),
  'lifetimeTreats',public.pup_mig_num(p_vals,'lifetime_treats'),
  'totalTaps',public.pup_mig_num(p_vals,'total_taps'),
  'xp',case when p_vals ? 'player_xp_v1' then public.pup_mig_num(p_vals,'player_xp_v1') else least(250000,public.pup_mig_num(p_vals,'lifetime_treats')) end,
  'bones',public.pup_mig_num(p_vals,'bones_v7'),
  'pupCoins',public.pup_mig_num(p_vals,'pup_coins_v7'),
  'casinoChips',public.pup_mig_num(p_vals,'casino_chips_v7'),
  'upgradeTickets',
   public.pup_mig_num(p_vals,'upgrade_ticket_common')
   +public.pup_mig_num(p_vals,'upgrade_ticket_uncommon')
   +public.pup_mig_num(p_vals,'upgrade_ticket_rare')
   +public.pup_mig_num(p_vals,'upgrade_ticket_epic')
   +public.pup_mig_num(p_vals,'upgrade_ticket_legendary'),
  'unlockedPuppies',jsonb_array_length(coalesce(p_vals->'unlocked_puppies','[]'::jsonb)),
  'achievements',jsonb_array_length(coalesce(p_vals->'achievement_rewarded_v1','[]'::jsonb)),
  'accessories',jsonb_array_length(coalesce(p_vals->'owned_accessories_v7','[]'::jsonb)))
$$;

revoke all on function public.pup_account_migration_merge_saves(jsonb,jsonb,text,bigint) from public,anon,authenticated;
revoke all on function public.pup_account_migration_totals(jsonb) from public,anon,authenticated;
grant execute on function public.pup_account_migration_merge_saves(jsonb,jsonb,text,bigint) to service_role;
grant execute on function public.pup_account_migration_totals(jsonb) to service_role;

-- ===== Related-row conflicts, counts, preview =====
-- Blocking conditions from the related-tables review. An active ban is NOT
-- a block: it is carried to the target (warning only), so migration can
-- never be an unban path and banned players are not stranded.
create or replace function public.pup_account_migration_related_conflicts(
 p_source_account uuid,p_source_player uuid,p_target_account uuid,p_target_player uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare conflicts jsonb := '[]'::jsonb; s_discord text; t_discord text;
 s_pin boolean; t_pin boolean; n int;
begin
 select discord_user_id,parental_pin is not null into s_discord,s_pin
  from puppy_accounts.pup_accounts where id=p_source_account;
 select discord_user_id,parental_pin is not null into t_discord,t_pin
  from puppy_accounts.pup_accounts where id=p_target_account;
 if s_discord is not null and t_discord is not null and s_discord<>t_discord then
  conflicts := conflicts || jsonb_build_object('code','discord_differs','blocking',true,
   'detail','Both accounts have different Discord links; unlink one first.');
 end if;
 if s_pin and t_pin then
  conflicts := conflicts || jsonb_build_object('code','parental_pin_both_set','blocking',true,
   'detail','Both accounts have a Parental PIN; a parent must remove one first.');
 end if;
 if exists(select 1 from puppy_exchange.pup_exchange_offers
   where (sender=p_source_account or recipient=p_source_account)
     and state in ('pending','countered')) then
  conflicts := conflicts || jsonb_build_object('code','pending_exchange_offer','blocking',true,
   'detail','Old account has a pending trade/gift offer; cancel or expire it first.');
 end if;
 if exists(select 1 from puppy_exchange.pup_gift_requests
     where account_uuid=p_source_account and status='pending')
    and exists(select 1 from puppy_exchange.pup_gift_requests
     where account_uuid=p_target_account and status='pending') then
  conflicts := conflicts || jsonb_build_object('code','pending_gift_both','blocking',true,
   'detail','Both accounts have a pending gift request; review one first.');
 end if;
 if exists(select 1 from public.pup_creator_submissions s
   join public.pup_creator_submissions t
     on t.account_uuid=p_target_account and t.submitted_day=s.submitted_day
    and t.content_hash<>s.content_hash
   where s.account_uuid=p_source_account) then
  conflicts := conflicts || jsonb_build_object('code','creator_submission_day_clash','blocking',true,
   'detail','Creator submissions clash on the same day; archive one first.');
 end if;
 if exists(select 1 from puppy_pupeye.pupeye_device_migrations
   where player_uuid=p_source_player and status='pending') then
  conflicts := conflicts || jsonb_build_object('code','pending_device_migration','blocking',true,
   'detail','Old account has a pending device migration; resolve it first.');
 end if;
 if exists(select 1 from puppy_accounts.pup_recovery_requests r
   join puppy_accounts.pup_accounts a on a.id=p_source_account
   where r.status in ('pending','in_review')
     and r.username_key=lower(a.username)) then
  conflicts := conflicts || jsonb_build_object('code','pending_recovery_request','blocking',true,
   'detail','A recovery request for the old username is open; resolve it first.');
 end if;
 if exists(select 1 from puppy_privacy.requests
   where account_uuid in (p_source_account,p_target_account)
     and type='erase' and closed_at is null) then
  conflicts := conflicts || jsonb_build_object('code','open_privacy_erase','blocking',true,
   'detail','An open privacy erase request exists for one account.');
 end if;
 select count(*) into n from puppy_pupeye.pupeye_ban_targets bt
  join puppy_pupeye.pupeye_global_bans b on b.id=bt.ban_uuid
  where bt.target_type='PLAYER' and bt.player_uuid=p_source_player
    and b.status='active' and (b.expires_at is null or b.expires_at>now());
 if n>0 then
  conflicts := conflicts || jsonb_build_object('code','active_ban_carries','blocking',false,
   'detail','Old account has '||n||' active ban(s); the new account will inherit them.');
 end if;
 if exists(select 1 from puppy_accounts.pup_accounts
   where id in (p_source_account,p_target_account)
     and coalesce(parental_settings,'{}'::jsonb)<>'{}'::jsonb) then
  conflicts := conflicts || jsonb_build_object('code','parental_settings_merge','blocking',false,
   'detail','Parental Controls are set; the stricter combined settings will apply and may exclude the account from leaderboards.');
 end if;
 return conflicts;
end $$;

create or replace function public.pup_account_migration_related_counts(
 p_source_account uuid,p_source_player uuid)
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object(
  'notifications',(select count(*) from puppy_game.pup_system_notifications where player_uuid=p_source_player),
  'connections',(select count(*) from puppy_exchange.pup_exchange_connections
    where requester=p_source_account or recipient=p_source_account),
  'offers',(select count(*) from puppy_exchange.pup_exchange_offers
    where sender=p_source_account or recipient=p_source_account),
  'rewardInbox',(select count(*) from puppy_web.pup_reward_inbox where account_uuid=p_source_account),
  'codeRedemptions',(select count(*) from puppy_web.pup_code_redemptions where account_uuid=p_source_account),
  'gameplayOperations',(select count(*) from puppy_game.pup_web_gameplay_operations where account_uuid=p_source_account))
$$;

create or replace function public.pup_account_migration_build_preview(
 p_row public.pup_account_migrations)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare s_save jsonb; t_save jsonb; merged jsonb;
begin
 select save_data into s_save from puppy_game.pup_account_saves where account_uuid=p_row.source_account_uuid;
 select save_data into t_save from puppy_game.pup_account_saves where account_uuid=p_row.target_account_uuid;
 if s_save is null or t_save is null then
  raise exception 'MIGRATION_BLOCKED: a save is missing';
 end if;
 merged := public.pup_account_migration_merge_saves(s_save,t_save,p_row.mode,
  (extract(epoch from now())*1000)::bigint);
 return jsonb_build_object(
  'totals',merged->'totals','discarded',merged->'discarded',
  'conflicts',(merged->'conflicts') || public.pup_account_migration_related_conflicts(
    p_row.source_account_uuid,p_row.source_player_uuid,
    p_row.target_account_uuid,p_row.target_player_uuid),
  'related',public.pup_account_migration_related_counts(
    p_row.source_account_uuid,p_row.source_player_uuid),
  'mode',p_row.mode,'computedAt',now());
end $$;

-- ===== Staff RPCs (service_role only) =====
create or replace function public.pup_account_migration_list(p_actor uuid)
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce(jsonb_agg(public.pup_account_migration_public(m)
   order by m.created_at desc),'[]'::jsonb)
 from (select * from public.pup_account_migrations
       order by created_at desc limit 200) m
$$;

create or replace function public.pup_account_migration_get(p_actor uuid,p_migration uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare row_m public.pup_account_migrations;
begin
 select * into row_m from public.pup_account_migrations where id=p_migration;
 if not found then raise exception 'MIGRATION_NOT_FOUND'; end if;
 return public.pup_account_migration_public(row_m);
end $$;

create or replace function public.pup_account_migration_create(
 p_actor uuid,p_source text,p_target text,p_mode text,
 p_proof_method text,p_proof_note text,p_draft boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare s_acc record; t_acc record; row_m public.pup_account_migrations;
 ref text; initial_state text; tries int := 0;
begin
 if p_mode not in ('combine','replace') then raise exception 'MIGRATION_MODE_INVALID'; end if;
 if p_proof_method not in ('signed_in_both','discord_match','verified_recovery_email',
    'staff_manual_review','support_email_only','none') then
  raise exception 'MIGRATION_PROOF_INVALID'; end if;
 if public.pup_account_migration_sufficient_proof(p_proof_method)
    and char_length(coalesce(btrim(p_proof_note),''))<5 then
  raise exception 'MIGRATION_PROOF_NOTE_REQUIRED'; end if;
 select a.id,a.player_uuid,a.username,p.friend_code into s_acc
  from puppy_accounts.pup_accounts a
  join puppy_pupeye.pupeye_players p on p.id=a.player_uuid
  where lower(a.username)=lower(btrim(p_source))
     or upper(coalesce(p.friend_code,''))=upper(btrim(p_source)) limit 1;
 if not found then raise exception 'MIGRATION_SOURCE_NOT_FOUND'; end if;
 select a.id,a.player_uuid,a.username,p.friend_code into t_acc
  from puppy_accounts.pup_accounts a
  join puppy_pupeye.pupeye_players p on p.id=a.player_uuid
  where lower(a.username)=lower(btrim(p_target)) limit 1;
 if not found then raise exception 'MIGRATION_TARGET_NOT_FOUND'; end if;
 if s_acc.id=t_acc.id then raise exception 'MIGRATION_SAME_ACCOUNT'; end if;
 initial_state := case when coalesce(p_draft,false) then 'draft'
  when public.pup_account_migration_sufficient_proof(p_proof_method)
   then 'pending_review' else 'awaiting_proof' end;
 loop
  tries := tries+1;
  ref := 'PUP-MIG-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
  begin
   insert into public.pup_account_migrations(reference,
    source_account_uuid,source_player_uuid,target_account_uuid,target_player_uuid,
    source_username,source_friend_code,target_username,target_friend_code,
    mode,state,proof_method,proof_note,created_by_player_uuid)
   values (ref,s_acc.id,s_acc.player_uuid,t_acc.id,t_acc.player_uuid,
    s_acc.username,s_acc.friend_code,t_acc.username,t_acc.friend_code,
    p_mode,initial_state,p_proof_method,nullif(btrim(coalesce(p_proof_note,'')),''),p_actor)
   returning * into row_m;
   exit;
  exception when unique_violation then
   if tries>=5 then raise exception 'MIGRATION_ALREADY_ACTIVE'; end if;
   -- Reference collision retries; live-account collision must not.
   if exists(select 1 from public.pup_account_migrations
     where state not in ('completed','rejected','cancelled','expired')
       and (source_account_uuid in (s_acc.id,t_acc.id)
            or target_account_uuid in (s_acc.id,t_acc.id))) then
    raise exception 'MIGRATION_ALREADY_ACTIVE';
   end if;
  end;
 end loop;
 perform public.pup_account_migration_log(row_m.id,null,row_m.state,p_actor,
  jsonb_build_object('note','created','mode',p_mode,'proofMethod',p_proof_method));
 return public.pup_account_migration_public(row_m);
end $$;

create or replace function public.pup_account_migration_preview(p_actor uuid,p_migration uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare row_m public.pup_account_migrations;
begin
 select * into row_m from public.pup_account_migrations where id=p_migration for update;
 if not found then raise exception 'MIGRATION_NOT_FOUND'; end if;
 if row_m.state in ('completed','rejected','cancelled','expired') then
  raise exception 'MIGRATION_STATE_INVALID'; end if;
 update public.pup_account_migrations
  set preview=public.pup_account_migration_build_preview(row_m),updated_at=now()
  where id=p_migration returning * into row_m;
 return public.pup_account_migration_public(row_m);
end $$;

create or replace function public.pup_account_migration_transition(
 p_actor uuid,p_migration uuid,p_to_state text,p_note text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare row_m public.pup_account_migrations; from_state text;
begin
 select * into row_m from public.pup_account_migrations where id=p_migration for update;
 if not found then raise exception 'MIGRATION_NOT_FOUND'; end if;
 from_state := row_m.state;
 if row_m.expires_at<=now() and from_state not in ('completed','rejected','cancelled','expired') then
  update public.pup_account_migrations set state='expired',updated_at=now()
   where id=p_migration;
  perform public.pup_account_migration_log(p_migration,from_state,'expired',p_actor,
   jsonb_build_object('note','expired'));
  raise exception 'MIGRATION_EXPIRED';
 end if;
 -- Staff may never set executing/verifying/completed/failed directly.
 if p_to_state in ('executing','verifying','completed','failed')
    or not public.pup_account_migration_transition_allowed(from_state,p_to_state) then
  raise exception 'MIGRATION_STATE_INVALID';
 end if;
 if p_to_state='ready' and not public.pup_account_migration_sufficient_proof(row_m.proof_method) then
  raise exception 'MIGRATION_PROOF_INSUFFICIENT';
 end if;
 update public.pup_account_migrations set state=p_to_state,updated_at=now(),
  approved_by_player_uuid=case when p_to_state='ready' then p_actor
   else approved_by_player_uuid end,
  error_code=case when from_state='failed' and p_to_state='ready' then null else error_code end
  where id=p_migration returning * into row_m;
 perform public.pup_account_migration_log(p_migration,from_state,p_to_state,p_actor,
  jsonb_build_object('note',p_note));
 return public.pup_account_migration_public(row_m);
end $$;

-- Separate call after a rolled-back execute: the execute transaction cannot
-- record its own failure. Only a ready/executing migration can land here.
create or replace function public.pup_account_migration_record_failure(
 p_actor uuid,p_migration uuid,p_error_code text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare row_m public.pup_account_migrations; from_state text;
begin
 select * into row_m from public.pup_account_migrations where id=p_migration for update;
 if not found then raise exception 'MIGRATION_NOT_FOUND'; end if;
 from_state := row_m.state;
 if from_state not in ('ready','executing','verifying') then
  return public.pup_account_migration_public(row_m);
 end if;
 update public.pup_account_migrations set state='failed',updated_at=now(),
  error_code=left(coalesce(p_error_code,'MIGRATION_UNAVAILABLE'),80)
  where id=p_migration returning * into row_m;
 perform public.pup_account_migration_log(p_migration,from_state,'failed',p_actor,
  jsonb_build_object('errorCode',row_m.error_code));
 return public.pup_account_migration_public(row_m);
end $$;

-- ===== Execute: ONE transaction =====
-- Locks migration, both accounts, both players, both saves in deterministic
-- (uuid) order; revalidates everything under lock; snapshots; merges;
-- moves related rows with dedupe; carries enforcement; audits; deletes
-- source player (cascades account/save/links/sessions, retires friend
-- code) and source auth user(s); verifies; marks completed. Any raise
-- rolls the whole thing back; the API then records failed separately.
-- Idempotent: re-executing a completed migration returns its result.
create or replace function public.pup_account_migration_execute(
 p_actor uuid,p_migration uuid,p_confirmation text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $exec$
declare
 row_m public.pup_account_migrations;
 s_acct uuid; t_acct uuid; s_player uuid; t_player uuid;
 s_save jsonb; t_save jsonb; s_rev bigint; t_rev bigint;
 merged jsonb; preview_json jsonb; blocking int;
 now_ms bigint := (extract(epoch from now())*1000)::bigint;
 new_rev bigint; result_json jsonb; auth_ids uuid[]; keep_auth uuid;
 s_discord text; t_discord text; merged_parental jsonb; merged_pin text;
begin
 select * into row_m from public.pup_account_migrations where id=p_migration for update;
 if not found then raise exception 'MIGRATION_NOT_FOUND'; end if;
 if row_m.state='completed' then
  return public.pup_account_migration_public(row_m);
 end if;
 if row_m.state<>'ready' then raise exception 'MIGRATION_STATE_INVALID'; end if;
 if row_m.expires_at<=now() then raise exception 'MIGRATION_EXPIRED'; end if;
 if not public.pup_account_migration_sufficient_proof(row_m.proof_method) then
  raise exception 'MIGRATION_PROOF_INSUFFICIENT'; end if;
 if lower(btrim(coalesce(p_confirmation,'')))<>lower(row_m.source_username) then
  raise exception 'MIGRATION_CONFIRMATION_MISMATCH'; end if;
 s_acct := row_m.source_account_uuid; t_acct := row_m.target_account_uuid;
 s_player := row_m.source_player_uuid; t_player := row_m.target_player_uuid;
 -- Deterministic lock order: accounts then players then saves, by uuid.
 perform 1 from puppy_accounts.pup_accounts where id in (s_acct,t_acct) order by id for update;
 perform 1 from puppy_pupeye.pupeye_players where id in (s_player,t_player) order by id for update;
 perform 1 from puppy_game.pup_account_saves where account_uuid in (s_acct,t_acct)
  order by account_uuid for update;
 if not exists(select 1 from puppy_accounts.pup_accounts
    where id=s_acct and player_uuid=s_player and lower(username)=lower(row_m.source_username))
    or not exists(select 1 from puppy_accounts.pup_accounts
    where id=t_acct and player_uuid=t_player and lower(username)=lower(row_m.target_username)) then
  raise exception 'MIGRATION_BLOCKED: account identity changed since create';
 end if;
 select save_data,revision into s_save,s_rev from puppy_game.pup_account_saves where account_uuid=s_acct;
 select save_data,revision into t_save,t_rev from puppy_game.pup_account_saves where account_uuid=t_acct;
 if s_save is null or t_save is null then
  raise exception 'MIGRATION_BLOCKED: a save is missing'; end if;
 preview_json := public.pup_account_migration_build_preview(row_m);
 select count(*) into blocking from jsonb_array_elements(preview_json->'conflicts') c
  where (c->>'blocking')::boolean;
 if blocking>0 then raise exception 'MIGRATION_BLOCKED'; end if;
 merged := public.pup_account_migration_merge_saves(s_save,t_save,row_m.mode,now_ms);

 update public.pup_account_migrations set state='executing',preview=preview_json,
  snapshot=jsonb_build_object('sourceSave',s_save,'targetSave',t_save,
   'sourceRevision',s_rev,'targetRevision',t_rev,
   'related',preview_json->'related','capturedAt',now()),
  updated_at=now() where id=p_migration;
 perform public.pup_account_migration_log(p_migration,'ready','executing',p_actor,'{}'::jsonb);

 -- Enforcement carry FIRST: ban targets for target player, legacy web bans.
 insert into puppy_pupeye.pupeye_ban_targets(ban_uuid,target_type,player_uuid,attached_by)
 select bt.ban_uuid,'PLAYER',t_player,'account_migration'
 from puppy_pupeye.pupeye_ban_targets bt
 where bt.target_type='PLAYER' and bt.player_uuid=s_player
 on conflict do nothing;
 insert into puppy_pupeye.pupeye_ban_events(ban_uuid,event_code,actor,detail)
 select distinct bt.ban_uuid,'TARGET_ATTACHED','account_migration',
  jsonb_build_object('migration',row_m.reference,'fromPlayer',s_player,'toPlayer',t_player)
 from puppy_pupeye.pupeye_ban_targets bt
 where bt.target_type='PLAYER' and bt.player_uuid=s_player;
 update puppy_pupeye.pupeye_ban_hits set player_uuid=t_player where player_uuid=s_player;
 update public.pup_web_bans set account_uuid=t_acct,player_uuid=t_player
  where account_uuid=s_acct or player_uuid=s_player;

 -- Parental: stricter union, normalized to the 8 known keys; PIN moves
 -- only if exactly one side has one (both-set blocked in preview).
 select jsonb_build_object(
  'lockCasino',coalesce((s.parental_settings->>'lockCasino')::boolean,false)
    or coalesce((t.parental_settings->>'lockCasino')::boolean,false),
  'lockGacha',coalesce((s.parental_settings->>'lockGacha')::boolean,false)
    or coalesce((t.parental_settings->>'lockGacha')::boolean,false),
  'hideDonationMessages',coalesce((s.parental_settings->>'hideDonationMessages')::boolean,false)
    or coalesce((t.parental_settings->>'hideDonationMessages')::boolean,false),
  'easyMode',coalesce((s.parental_settings->>'easyMode')::boolean,false)
    or coalesce((t.parental_settings->>'easyMode')::boolean,false),
  'noWaiting',coalesce((s.parental_settings->>'noWaiting')::boolean,false)
    or coalesce((t.parental_settings->>'noWaiting')::boolean,false),
  'earningsMultiplier',least(20,greatest(1,
    coalesce((s.parental_settings->>'earningsMultiplier')::numeric,1),
    coalesce((t.parental_settings->>'earningsMultiplier')::numeric,1))),
  'priceDiscountPercent',least(95,greatest(0,
    coalesce((s.parental_settings->>'priceDiscountPercent')::numeric,0),
    coalesce((t.parental_settings->>'priceDiscountPercent')::numeric,0))),
  'pinPromptSeen',coalesce((s.parental_settings->>'pinPromptSeen')::boolean,false)
    and coalesce((t.parental_settings->>'pinPromptSeen')::boolean,false)),
  coalesce(t.parental_pin,s.parental_pin),s.discord_user_id,t.discord_user_id
 into merged_parental,merged_pin,s_discord,t_discord
 from puppy_accounts.pup_accounts s,puppy_accounts.pup_accounts t
 where s.id=s_acct and t.id=t_acct;
 -- Drop all-false/default parental object back to {} when nothing is set.
 if merged_parental='{"lockCasino":false,"lockGacha":false,"hideDonationMessages":false,"easyMode":false,"noWaiting":false,"earningsMultiplier":1,"priceDiscountPercent":0,"pinPromptSeen":false}'::jsonb
    and merged_pin is null then merged_parental := '{}'::jsonb; end if;
 update puppy_accounts.pup_accounts set parental_settings=merged_parental,
  parental_pin=merged_pin,
  contact_email=coalesce(contact_email,
   (select contact_email from puppy_accounts.pup_accounts where id=s_acct)),
  status=case when 'blocked' in (status,(select status from puppy_accounts.pup_accounts where id=s_acct)) then 'blocked'
              when 'review' in (status,(select status from puppy_accounts.pup_accounts where id=s_acct)) then 'review'
              else status end,
  allow_multiple_devices=allow_multiple_devices or
   coalesce((select allow_multiple_devices from puppy_accounts.pup_accounts where id=s_acct),false),
  updated_at=now() where id=t_acct;
 update puppy_pupeye.pupeye_players set
  status=case when 'blocked' in (status,(select status from puppy_pupeye.pupeye_players where id=s_player)) then 'blocked'
              when 'review' in (status,(select status from puppy_pupeye.pupeye_players where id=s_player)) then 'review'
              else status end,updated_at=now() where id=t_player;

 -- Discord: only-source-has-it moves atomically (differing blocked above).
 if s_discord is not null and t_discord is null then
  update puppy_accounts.pup_accounts set discord_user_id=null where id=s_acct;
  update puppy_pupeye.pupeye_players set discord_user_id=null where id=s_player;
  update puppy_accounts.pup_web_auth_links set discord_user_id=null where account_uuid=s_acct;
  update puppy_accounts.pup_accounts set discord_user_id=s_discord where id=t_acct;
  update puppy_pupeye.pupeye_players tp set discord_user_id=s_discord,
   discord_username=sp.discord_username,discord_global_name=sp.discord_global_name,
   discord_avatar_hash=sp.discord_avatar_hash,discord_email=sp.discord_email,
   guild_role=sp.guild_role,guild_verified_at=sp.guild_verified_at
   from puppy_pupeye.pupeye_players sp where tp.id=t_player and sp.id=s_player;
  update puppy_accounts.pup_web_auth_links set discord_user_id=s_discord where account_uuid=t_acct;
 end if;

 -- Fairplay stricter merge, then cases/evidence/enforcement move.
 insert into puppy_pupeye.web_fairplay_profiles as fp
  select t_acct,window_started,window_taps,window_rejected,volume_stage,
   reject_stage,regularity_noted,prior_high_windows,risk_score,restricted_until,updated_at
  from puppy_pupeye.web_fairplay_profiles where account_uuid=s_acct
 on conflict (account_uuid) do update set
  restricted_until=greatest(fp.restricted_until,excluded.restricted_until),
  risk_score=greatest(fp.risk_score,excluded.risk_score),
  updated_at=case when excluded.risk_score>fp.risk_score then excluded.updated_at else fp.updated_at end,
  volume_stage=greatest(fp.volume_stage,excluded.volume_stage),
  reject_stage=greatest(fp.reject_stage,excluded.reject_stage),
  prior_high_windows=greatest(fp.prior_high_windows,excluded.prior_high_windows),
  regularity_noted=fp.regularity_noted or excluded.regularity_noted;
 delete from puppy_pupeye.web_fairplay_profiles where account_uuid=s_acct;
 update puppy_pupeye.web_fairplay_cases set account_uuid=t_acct where account_uuid=s_acct;
 delete from puppy_pupeye.web_strict_evidence e where e.account_uuid=s_acct
  and exists(select 1 from puppy_pupeye.web_strict_evidence x
   where x.account_uuid=t_acct and x.signal=e.signal and x.reference=e.reference);
 update puppy_pupeye.web_strict_evidence set account_uuid=t_acct where account_uuid=s_acct;
 update puppy_pupeye.web_strict_enforcement set account_uuid=t_acct where account_uuid=s_acct;
 insert into puppy_pupeye.web_rate_buckets
  select t_acct,action_code,window_start,request_count
  from puppy_pupeye.web_rate_buckets where account_uuid=s_acct
 on conflict (account_uuid,action_code,window_start) do update
  set request_count=web_rate_buckets.request_count+excluded.request_count;
 delete from puppy_pupeye.web_rate_buckets where account_uuid=s_acct;
 update puppy_pupeye.web_security_events set account_uuid=t_acct where account_uuid=s_acct;
 update puppy_pupeye.pup_web_network_checks set account_uuid=t_acct where account_uuid=s_acct;
 update puppy_pupeye.pup_web_ip_bans set actor_player_uuid=t_player where actor_player_uuid=s_player;

 -- Leaderboard merge (excluded carries).
 insert into puppy_leaderboard.participants(account_uuid,opted_in,excluded,joined_at)
  select t_acct,opted_in,excluded,joined_at from puppy_leaderboard.participants
  where account_uuid=s_acct
 on conflict (account_uuid) do update set
  opted_in=participants.opted_in or excluded.opted_in,
  excluded=participants.excluded or excluded.excluded,
  joined_at=least(participants.joined_at,excluded.joined_at),updated_at=now();
 delete from puppy_leaderboard.participants where account_uuid=s_acct;

 -- Notifications, reward inbox (claimed wins), code redemptions (union).
 update puppy_game.pup_system_notifications set player_uuid=t_player where player_uuid=s_player;
 update puppy_game.pup_system_notifications set created_by_player_uuid=t_player
  where created_by_player_uuid=s_player;
 delete from puppy_web.pup_reward_inbox r where r.account_uuid=s_acct and exists(
  select 1 from puppy_web.pup_reward_inbox x where x.account_uuid=t_acct
   and x.source=r.source and x.source_key=r.source_key
   and (x.claimed_at is not null or r.claimed_at is null));
 delete from puppy_web.pup_reward_inbox r where r.account_uuid=t_acct and exists(
  select 1 from puppy_web.pup_reward_inbox x where x.account_uuid=s_acct
   and x.source=r.source and x.source_key=r.source_key and x.claimed_at is not null);
 update puppy_web.pup_reward_inbox set account_uuid=t_acct where account_uuid=s_acct;
 update puppy_web.pup_reward_inbox set sender_account_uuid=t_acct where sender_account_uuid=s_acct;
 delete from puppy_web.pup_code_redemptions r where r.account_uuid=s_acct and exists(
  select 1 from puppy_web.pup_code_redemptions x
  where x.account_uuid=t_acct and x.code_id=r.code_id);
 update puppy_web.pup_code_redemptions set account_uuid=t_acct where account_uuid=s_acct;

 -- Referrals + registration source.
 delete from puppy_web.pup_referral_rewards
  where (invited_account_uuid=t_acct and inviter_account_uuid=s_acct)
     or (invited_account_uuid=s_acct and (inviter_account_uuid=t_acct
        or exists(select 1 from puppy_web.pup_referral_rewards x
                  where x.invited_account_uuid=t_acct)));
 update puppy_web.pup_referral_rewards set invited_account_uuid=t_acct
  where invited_account_uuid=s_acct;
 update puppy_web.pup_referral_rewards set inviter_account_uuid=t_acct
  where inviter_account_uuid=s_acct;
 if exists(select 1 from puppy_web.pup_registration_sources where account_uuid=t_acct) then
  delete from puppy_web.pup_registration_sources where account_uuid=s_acct;
 else
  update puppy_web.pup_registration_sources set account_uuid=t_acct,
   inviter_account_uuid=case when inviter_account_uuid in (s_acct,t_acct)
    then null else inviter_account_uuid end where account_uuid=s_acct;
 end if;
 update puppy_web.pup_registration_sources set inviter_account_uuid=t_acct
  where inviter_account_uuid=s_acct;

 -- Exchange: connections dedupe blocked>accepted>pending>declined,
 -- terminal offers move, gift requests move, privileged OR.
 delete from puppy_exchange.pup_exchange_connections
  where (requester=s_acct and recipient=t_acct) or (requester=t_acct and recipient=s_acct);
 update puppy_exchange.pup_exchange_connections set blocked_by=t_acct where blocked_by=s_acct;
 delete from puppy_exchange.pup_exchange_connections c where
  (c.requester=s_acct or c.recipient=s_acct) and exists(
   select 1 from puppy_exchange.pup_exchange_connections x
   where (x.requester=t_acct or x.recipient=t_acct)
     and least(case when x.requester=t_acct then x.recipient else x.requester end,
               case when c.requester=s_acct then c.recipient else c.requester end)
         =greatest(case when x.requester=t_acct then x.recipient else x.requester end,
               case when c.requester=s_acct then c.recipient else c.requester end)
     and (case x.state when 'blocked' then 3 when 'accepted' then 2
           when 'pending' then 1 else 0 end)
         >=(case c.state when 'blocked' then 3 when 'accepted' then 2
           when 'pending' then 1 else 0 end));
 delete from puppy_exchange.pup_exchange_connections c where
  (c.requester=t_acct or c.recipient=t_acct) and exists(
   select 1 from puppy_exchange.pup_exchange_connections x
   where (x.requester=s_acct or x.recipient=s_acct)
     and (case when x.requester=s_acct then x.recipient else x.requester end)
         =(case when c.requester=t_acct then c.recipient else c.requester end)
     and (case x.state when 'blocked' then 3 when 'accepted' then 2
           when 'pending' then 1 else 0 end)
         >(case c.state when 'blocked' then 3 when 'accepted' then 2
           when 'pending' then 1 else 0 end));
 update puppy_exchange.pup_exchange_connections set requester=t_acct where requester=s_acct;
 update puppy_exchange.pup_exchange_connections set recipient=t_acct where recipient=s_acct;
 delete from puppy_exchange.pup_exchange_offers
  where (sender=s_acct and recipient=t_acct) or (sender=t_acct and recipient=s_acct);
 update puppy_exchange.pup_exchange_offers set sender=t_acct where sender=s_acct;
 update puppy_exchange.pup_exchange_offers set recipient=t_acct where recipient=s_acct;
 update puppy_exchange.pup_gift_requests set account_uuid=t_acct,player_uuid=t_player
  where account_uuid=s_acct;
 update puppy_exchange.pup_gift_requests set reviewed_by_player_uuid=t_player
  where reviewed_by_player_uuid=s_player;
 insert into puppy_exchange.pup_exchange_privileged_gifters(account_uuid,enabled)
  select t_acct,enabled from puppy_exchange.pup_exchange_privileged_gifters
  where account_uuid=s_acct
 on conflict (account_uuid) do update
  set enabled=pup_exchange_privileged_gifters.enabled or excluded.enabled;
 delete from puppy_exchange.pup_exchange_privileged_gifters where account_uuid=s_acct;

 -- Creator submissions dedupe by content hash; rarity history actor/target.
 delete from public.pup_creator_submissions c where c.account_uuid=s_acct and exists(
  select 1 from public.pup_creator_submissions x where x.account_uuid=t_acct
   and x.content_hash=c.content_hash);
 update public.pup_creator_submissions set account_uuid=t_acct,username=row_m.target_username
  where account_uuid=s_acct;
 update puppy_rarity.history set actor=t_player where actor=s_player;
 update puppy_rarity.history set target=t_player where target=s_player;

 -- Social: memberships/blocks union, messages/reports/moderation move,
 -- mutes latest wins, rules max version.
 delete from puppy_social.memberships m where m.account_uuid=s_acct and exists(
  select 1 from puppy_social.memberships x
  where x.account_uuid=t_acct and x.server_id=m.server_id);
 update puppy_social.memberships set account_uuid=t_acct where account_uuid=s_acct;
 delete from puppy_social.blocks where (blocker_account_uuid=s_acct and blocked_account_uuid=t_acct)
  or (blocker_account_uuid=t_acct and blocked_account_uuid=s_acct);
 delete from puppy_social.blocks b where b.blocker_account_uuid=s_acct and exists(
  select 1 from puppy_social.blocks x where x.blocker_account_uuid=t_acct
   and x.blocked_account_uuid=b.blocked_account_uuid);
 delete from puppy_social.blocks b where b.blocked_account_uuid=s_acct and exists(
  select 1 from puppy_social.blocks x where x.blocked_account_uuid=t_acct
   and x.blocker_account_uuid=b.blocker_account_uuid);
 update puppy_social.blocks set blocker_account_uuid=t_acct where blocker_account_uuid=s_acct;
 update puppy_social.blocks set blocked_account_uuid=t_acct where blocked_account_uuid=s_acct;
 delete from puppy_social.messages m where m.account_uuid=s_acct
  and m.idempotency_key is not null and exists(
   select 1 from puppy_social.messages x where x.account_uuid=t_acct
    and x.idempotency_key=m.idempotency_key);
 update puppy_social.messages set account_uuid=t_acct where account_uuid=s_acct;
 update puppy_social.messages set moderated_by=t_acct where moderated_by=s_acct;
 delete from puppy_social.reports r where r.reporter_account_uuid=s_acct and exists(
  select 1 from puppy_social.reports x where x.reporter_account_uuid=t_acct
   and x.message_id=r.message_id);
 update puppy_social.reports set reporter_account_uuid=t_acct where reporter_account_uuid=s_acct;
 update puppy_social.reports set resolved_by=t_acct where resolved_by=s_acct;
 update puppy_social.moderation_actions set actor_account_uuid=t_acct
  where actor_account_uuid=s_acct;
 insert into puppy_social.mutes(account_uuid,server_id,expires_at,reason,issued_by)
  select t_acct,server_id,expires_at,reason,
   case when issued_by=s_acct then t_acct else issued_by end
  from puppy_social.mutes where account_uuid=s_acct
 on conflict (account_uuid,server_id) do update set
  expires_at=greatest(mutes.expires_at,excluded.expires_at),
  reason=case when excluded.expires_at>mutes.expires_at then excluded.reason else mutes.reason end,
  issued_by=case when excluded.expires_at>mutes.expires_at then excluded.issued_by else mutes.issued_by end;
 delete from puppy_social.mutes where account_uuid=s_acct;
 update puppy_social.mutes set issued_by=t_acct where issued_by=s_acct;
 insert into puppy_social.rules(account_uuid,version,accepted_at)
  select t_acct,version,accepted_at from puppy_social.rules where account_uuid=s_acct
 on conflict (account_uuid) do update set
  version=greatest(rules.version,excluded.version),
  accepted_at=case when excluded.version>rules.version
   then excluded.accepted_at else rules.accepted_at end;
 delete from puppy_social.rules where account_uuid=s_acct;

 -- Alt review, privacy, activity, gameplay receipts, pupeye history.
 delete from public.pup_alt_review_case_accounts c where c.account_uuid=s_acct and exists(
  select 1 from public.pup_alt_review_case_accounts x
  where x.case_id=c.case_id and x.account_uuid=t_acct);
 update public.pup_alt_review_case_accounts set account_uuid=t_acct,
  player_uuid=t_player,username=row_m.target_username where account_uuid=s_acct;
 update public.pup_alt_review_events set actor_player_uuid=t_player
  where actor_player_uuid=s_player;
 update puppy_privacy.requests set account_uuid=t_acct where account_uuid=s_acct;
 update puppy_web.pup_web_activity_events set account_uuid=t_acct where account_uuid=s_acct;
 delete from puppy_game.pup_web_gameplay_operations o where o.account_uuid=s_acct and exists(
  select 1 from puppy_game.pup_web_gameplay_operations x
  where x.account_uuid=t_acct and x.operation_id=o.operation_id);
 update puppy_game.pup_web_gameplay_operations set account_uuid=t_acct,player_uuid=t_player
  where account_uuid=s_acct;
 update puppy_pupeye.pupeye_events set player_uuid=t_player where player_uuid=s_player;
 update puppy_pupeye.pupeye_transactions set player_uuid=t_player where player_uuid=s_player;
 update puppy_pupeye.pupeye_save_attestations set player_uuid=t_player where player_uuid=s_player;
 update puppy_admin.pup_admin_actions set actor_player_uuid=t_player
  where actor_player_uuid=s_player;
 update puppy_admin.pup_admin_actions set target_player_uuid=t_player
  where target_player_uuid=s_player;

 -- Devices/installations/identity: move, never delete installation rows
 -- (ban targets cascade from them). Deactivate source active first.
 update puppy_pupeye.pupeye_installations set active=false,revoked_at=now()
  where player_uuid=s_player and active
    and exists(select 1 from puppy_pupeye.pupeye_installations
               where player_uuid=t_player and active);
 update puppy_pupeye.pupeye_installations set player_uuid=t_player where player_uuid=s_player;
 if exists(select 1 from puppy_accounts.pup_account_devices where account_uuid=t_acct) then
  delete from puppy_accounts.pup_account_devices where account_uuid=s_acct;
 else
  update puppy_accounts.pup_account_devices set account_uuid=t_acct,player_uuid=t_player
   where account_uuid=s_acct;
 end if;
 delete from puppy_pupeye.pupeye_identity_links l where l.player_uuid=s_player and exists(
  select 1 from puppy_pupeye.pupeye_identity_links x where x.player_uuid=t_player
   and x.link_type=l.link_type
   and x.discord_user_id is not distinct from l.discord_user_id
   and x.installation_uuid is not distinct from l.installation_uuid
   and x.web_installation_id is not distinct from l.web_installation_id);
 update puppy_pupeye.pupeye_identity_links set player_uuid=t_player where player_uuid=s_player;
 delete from puppy_pupeye.pupeye_device_migrations d where d.player_uuid=s_player and exists(
  select 1 from puppy_pupeye.pupeye_device_migrations x where x.player_uuid=t_player
   and x.requested_installation_id=d.requested_installation_id
   and x.requested_device_key_id=d.requested_device_key_id);
 update puppy_pupeye.pupeye_device_migrations set player_uuid=t_player where player_uuid=s_player;
 update puppy_accounts.pup_beta_account_links set account_uuid=t_acct where account_uuid=s_acct;

 -- Credentials: keep target login. Only if target has none does the source
 -- credential link (and its auth user) survive as target's.
 select array_agg(distinct auth_id) into auth_ids from (
  select auth_user_id auth_id from puppy_accounts.pup_web_auth_links where account_uuid=s_acct
  union select auth_user_id from puppy_accounts.pup_credential_links where account_uuid=s_acct) u;
 if not exists(select 1 from puppy_accounts.pup_credential_links where account_uuid=t_acct)
    and exists(select 1 from puppy_accounts.pup_credential_links where account_uuid=s_acct) then
  select auth_user_id into keep_auth from puppy_accounts.pup_credential_links
   where account_uuid=s_acct;
  update puppy_accounts.pup_credential_links set account_uuid=t_acct where account_uuid=s_acct;
  auth_ids := array_remove(auth_ids,keep_auth);
 end if;
 if not exists(select 1 from puppy_accounts.pup_web_auth_links where account_uuid=t_acct)
    and exists(select 1 from puppy_accounts.pup_web_auth_links where account_uuid=s_acct) then
  select auth_user_id into keep_auth from puppy_accounts.pup_web_auth_links
   where account_uuid=s_acct;
  update puppy_accounts.pup_web_auth_links set account_uuid=t_acct where account_uuid=s_acct;
  auth_ids := array_remove(auth_ids,keep_auth);
 end if;
 -- Carry auth banned_until (max) to target auth user before deleting source.
 update auth.users tu set banned_until=greatest(tu.banned_until,su.banned_until)
  from auth.users su
  where su.id=any(coalesce(auth_ids,'{}'::uuid[])) and su.banned_until is not null
    and tu.id in (select auth_user_id from puppy_accounts.pup_web_auth_links
                  where account_uuid=t_acct);
 update puppy_accounts.pup_beta_account_links set credential_auth_user_id=null
  where credential_auth_user_id=any(coalesce(auth_ids,'{}'::uuid[]));

 -- Write merged save to target (canonical hash like every other writer).
 update puppy_game.pup_account_saves set save_data=merged->'save',
  revision=revision+1,generation=generation+1,updated_at=now(),
  payload_hash_sha256=encode(sha256(convert_to(
   public.pup_exchange_canonical(merged->'save'),'UTF8')),'hex')
  where account_uuid=t_acct returning revision into new_rev;
 if new_rev is null then raise exception 'MIGRATION_BLOCKED: target save write failed'; end if;

 -- Completion notification + audit (usernames/ids snapshotted in detail).
 insert into puppy_game.pup_system_notifications(player_uuid,kind,title,body,detail)
 values (t_player,'account_update','Old account progress combined',
  'Your old account @'||row_m.source_username||' was combined into this account. Refresh the game to see your combined progress.',
  jsonb_build_object('migration',row_m.reference,'mode',row_m.mode));
 insert into puppy_admin.pup_admin_actions(actor_player_uuid,target_player_uuid,action_code,detail)
 values (p_actor,t_player,'WEB_ACCOUNT_PROGRESS_COMBINED',jsonb_build_object(
  'source','web_admin','migration',row_m.reference,'mode',row_m.mode,
  'sourceUsername',row_m.source_username,'sourceAccountUuid',s_acct,
  'sourcePlayerUuid',s_player,'sourceFriendCode',row_m.source_friend_code,
  'targetUsername',row_m.target_username,'sourceRevision',s_rev,
  'targetRevisionBefore',t_rev,'targetRevisionAfter',new_rev,
  'totals',merged->'totals','discarded',merged->'discarded'));
 insert into puppy_admin.pup_admin_actions(actor_player_uuid,target_player_uuid,action_code,detail)
 values (p_actor,t_player,'WEB_ACCOUNT_DELETED',jsonb_build_object(
  'source','web_admin','migration',row_m.reference,
  'sourceUsername',row_m.source_username,'sourceAccountUuid',s_acct,
  'sourcePlayerUuid',s_player,'sourceFriendCode',row_m.source_friend_code));

 -- Revoke source sessions, delete source player (cascades account/save/
 -- links/sessions/activity; trigger retires player id + friend code),
 -- then source auth user(s).
 delete from puppy_web.pup_web_sessions where account_uuid=s_acct;
 delete from puppy_pupeye.pupeye_sessions where player_uuid=s_player;
 delete from puppy_pupeye.pupeye_players where id=s_player;
 if auth_ids is not null and array_length(auth_ids,1)>0 then
  delete from auth.users where id=any(auth_ids);
 end if;

 update public.pup_account_migrations set state='verifying',updated_at=now()
  where id=p_migration;
 perform public.pup_account_migration_log(p_migration,'executing','verifying',p_actor,'{}'::jsonb);
 -- Verify postconditions before completing.
 if exists(select 1 from puppy_accounts.pup_accounts where id=s_acct)
    or exists(select 1 from puppy_pupeye.pupeye_players where id=s_player)
    or exists(select 1 from puppy_game.pup_account_saves where account_uuid=s_acct)
    or not exists(select 1 from puppy_game.pup_account_saves
      where account_uuid=t_acct and revision=new_rev
        and payload_hash_sha256=encode(sha256(convert_to(
         public.pup_exchange_canonical(save_data),'UTF8')),'hex')) then
  raise exception 'MIGRATION_BLOCKED: post-migration verification failed';
 end if;
 result_json := jsonb_build_object('revision',new_rev,
  'treats',merged#>'{totals,result,treats}','totals',merged->'totals',
  'discarded',merged->'discarded','sourceDeleted',true,
  'sourceUsername',row_m.source_username,'targetUsername',row_m.target_username);
 update public.pup_account_migrations set state='completed',result=result_json,
  completed_at=now(),updated_at=now(),error_code=null where id=p_migration
  returning * into row_m;
 perform public.pup_account_migration_log(p_migration,'verifying','completed',p_actor,
  jsonb_build_object('revision',new_rev));
 return public.pup_account_migration_public(row_m);
end $exec$;

revoke all on function public.pup_account_migration_related_conflicts(uuid,uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function public.pup_account_migration_related_counts(uuid,uuid) from public,anon,authenticated;
revoke all on function public.pup_account_migration_build_preview(public.pup_account_migrations) from public,anon,authenticated;
revoke all on function public.pup_account_migration_list(uuid) from public,anon,authenticated;
revoke all on function public.pup_account_migration_get(uuid,uuid) from public,anon,authenticated;
revoke all on function public.pup_account_migration_create(uuid,text,text,text,text,text,boolean) from public,anon,authenticated;
revoke all on function public.pup_account_migration_preview(uuid,uuid) from public,anon,authenticated;
revoke all on function public.pup_account_migration_transition(uuid,uuid,text,text) from public,anon,authenticated;
revoke all on function public.pup_account_migration_record_failure(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.pup_account_migration_execute(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.pup_account_migration_related_conflicts(uuid,uuid,uuid,uuid) to service_role;
grant execute on function public.pup_account_migration_related_counts(uuid,uuid) to service_role;
grant execute on function public.pup_account_migration_build_preview(public.pup_account_migrations) to service_role;
grant execute on function public.pup_account_migration_list(uuid) to service_role;
grant execute on function public.pup_account_migration_get(uuid,uuid) to service_role;
grant execute on function public.pup_account_migration_create(uuid,text,text,text,text,text,boolean) to service_role;
grant execute on function public.pup_account_migration_preview(uuid,uuid) to service_role;
grant execute on function public.pup_account_migration_transition(uuid,uuid,text,text) to service_role;
grant execute on function public.pup_account_migration_record_failure(uuid,uuid,text) to service_role;
grant execute on function public.pup_account_migration_execute(uuid,uuid,text) to service_role;
