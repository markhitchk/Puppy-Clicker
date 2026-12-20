-- Minimal synthetic schema for account-migration PGlite tests.
-- Mirrors only columns/constraints the migration SQL touches.
create role anon; create role authenticated; create role service_role;
create schema puppy_accounts; create schema puppy_game; create schema puppy_exchange;
create schema puppy_social; create schema puppy_web; create schema puppy_pupeye;
create schema puppy_leaderboard; create schema puppy_admin; create schema puppy_privacy;
create schema puppy_rarity; create schema auth;
create table auth.users(id uuid primary key,email text,banned_until timestamptz);
create or replace function public.pup_exchange_canonical(v jsonb) returns text
 language plpgsql immutable strict set search_path='' as $$
declare result text; begin
 if jsonb_typeof(v)='object' then
  select coalesce(string_agg(to_json(k)::text||':'||public.pup_exchange_canonical(value),',' order by k),'')
   into result from jsonb_each(v) as e(k,value);
  return '{'||result||'}';
 elsif jsonb_typeof(v)='array' then
  select coalesce(string_agg(public.pup_exchange_canonical(value),',' order by ord),'')
   into result from jsonb_array_elements(v) with ordinality as e(value,ord);
  return '['||result||']';
 else return v::text; end if; end $$;
create table puppy_pupeye.pupeye_players(id uuid primary key,player_id text,friend_code text,
 username text,discord_user_id text unique,discord_username text,discord_global_name text,
 discord_avatar_hash text,discord_email text,guild_role text,guild_verified_at timestamptz,
 status text default 'active',created_at timestamptz default now(),updated_at timestamptz default now());
create table puppy_accounts.pup_accounts(id uuid primary key,
 player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete cascade,
 discord_user_id text unique,username text,display_name text,status text default 'active',
 stage text default 'production',allow_multiple_devices boolean default false,
 contact_email text,parental_settings jsonb default '{}'::jsonb,parental_pin text,
 created_at timestamptz default now(),updated_at timestamptz default now());
create table puppy_game.pup_account_saves(player_uuid uuid,account_uuid uuid primary key
 references puppy_accounts.pup_accounts(id) on delete cascade,installation_uuid uuid,
 revision bigint default 1,generation bigint default 1,save_schema text,save_data jsonb,
 payload_hash_sha256 text,updated_at timestamptz default now(),origin_platform text);
create table puppy_game.pup_system_notifications(id bigint generated always as identity primary key,
 player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete cascade,
 created_by_player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete set null,
 kind text,title text,body text,detail jsonb,created_at timestamptz default now(),
 read_at timestamptz,dismissed_at timestamptz);
create table puppy_game.pup_web_gameplay_operations(account_uuid uuid,player_uuid uuid,
 operation_id text,intent_hash text,intent_type text,revision bigint,
 created_at timestamptz default now(),primary key(account_uuid,operation_id));
create table puppy_admin.pup_admin_actions(id bigint generated always as identity primary key,
 actor_player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete restrict,
 target_player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete set null,
 action_code text,detail jsonb,created_at timestamptz default now());
create table puppy_accounts.pup_web_auth_links(account_uuid uuid primary key
 references puppy_accounts.pup_accounts(id) on delete cascade,
 auth_user_id uuid unique references auth.users(id) on delete cascade,
 discord_user_id text unique,created_at timestamptz default now());
create table puppy_accounts.pup_credential_links(auth_user_id uuid primary key
 references auth.users(id) on delete cascade,
 account_uuid uuid unique references puppy_accounts.pup_accounts(id) on delete cascade,
 email text,linked_at timestamptz default now());
create table puppy_accounts.pup_beta_account_links(installation_uuid uuid primary key,
 account_uuid uuid references puppy_accounts.pup_accounts(id) on delete cascade,
 discord_user_id text,verified_at timestamptz,expires_at timestamptz,
 credential_auth_user_id uuid references auth.users(id) on delete cascade);
create table puppy_accounts.pup_account_devices(id uuid primary key default gen_random_uuid(),
 account_uuid uuid references puppy_accounts.pup_accounts(id) on delete cascade,
 player_uuid uuid unique,installation_uuid uuid unique,
 linked_at timestamptz default now(),last_seen_at timestamptz);
create table puppy_accounts.pup_recovery_requests(id uuid primary key default gen_random_uuid(),
 reference text,requested_username text,username_key text,contact_email text,email_key text,
 issue_type text,details text,requester_digest text,status text,staff_notes text,
 created_at timestamptz default now(),reviewed_at timestamptz);
create table puppy_web.pup_reward_inbox(id uuid primary key default gen_random_uuid(),
 account_uuid uuid references puppy_accounts.pup_accounts(id) on delete cascade,
 source text,source_key text,reward_key text,amount numeric,puppy_id text,label text,
 created_at timestamptz default now(),read_at timestamptz,claimed_at timestamptz,
 claimed_label text,sender_account_uuid uuid,unique(account_uuid,source,source_key));
create table puppy_web.pup_code_redemptions(account_uuid uuid
 references puppy_accounts.pup_accounts(id) on delete cascade,code_id uuid,
 redeemed_at timestamptz default now(),primary key(account_uuid,code_id));
create table puppy_web.pup_referral_rewards(invited_account_uuid uuid primary key
 references puppy_accounts.pup_accounts(id) on delete cascade,
 inviter_account_uuid uuid references puppy_accounts.pup_accounts(id) on delete cascade,
 treats numeric,claimed_at timestamptz,check(invited_account_uuid<>inviter_account_uuid));
create table puppy_web.pup_registration_sources(account_uuid uuid primary key
 references puppy_accounts.pup_accounts(id) on delete cascade,source text,details jsonb,
 created_at timestamptz default now(),registration_method text,
 inviter_account_uuid uuid references puppy_accounts.pup_accounts(id) on delete set null);
create table puppy_web.pup_web_sessions(id uuid primary key default gen_random_uuid(),
 browser_session_id text,identity_key text,account_uuid uuid
 references puppy_accounts.pup_accounts(id) on delete cascade,auth_user_id uuid);
create table puppy_web.pup_web_activity_events(id bigint generated always as identity primary key,
 browser_session_id text,account_uuid uuid,auth_user_id uuid,event_code text,
 created_at timestamptz default now());
create table puppy_exchange.pup_exchange_connections(id uuid primary key default gen_random_uuid(),
 requester uuid references puppy_accounts.pup_accounts(id) on delete cascade,
 recipient uuid references puppy_accounts.pup_accounts(id) on delete cascade,
 state text,blocked_by uuid references puppy_accounts.pup_accounts(id),
 created_at timestamptz default now(),updated_at timestamptz default now(),
 check(requester<>recipient),unique(requester,recipient));
create unique index fixture_conn_pair on puppy_exchange.pup_exchange_connections
 (least(requester,recipient),greatest(requester,recipient));
create table puppy_exchange.pup_exchange_offers(id uuid primary key default gen_random_uuid(),
 sender uuid references puppy_accounts.pup_accounts(id) on delete cascade,
 recipient uuid references puppy_accounts.pup_accounts(id) on delete cascade,
 kind text,offered jsonb,requested jsonb,state text,created_at timestamptz default now(),
 updated_at timestamptz default now(),expires_at timestamptz,completed_at timestamptz,
 check(sender<>recipient));
create table puppy_exchange.pup_gift_requests(id uuid primary key default gen_random_uuid(),
 account_uuid uuid references puppy_accounts.pup_accounts(id) on delete cascade,
 player_uuid uuid,puppy_id text,note text,status text,created_at timestamptz default now(),
 reviewed_at timestamptz,reviewed_by_player_uuid uuid
 references puppy_pupeye.pupeye_players(id),review_note text,gifted_revision bigint);
create unique index fixture_gift_pending on puppy_exchange.pup_gift_requests(account_uuid)
 where status='pending';
create table puppy_exchange.pup_exchange_privileged_gifters(account_uuid uuid primary key
 references puppy_accounts.pup_accounts(id) on delete cascade,enabled boolean,
 granted_at timestamptz default now());
create table puppy_leaderboard.participants(account_uuid uuid primary key
 references puppy_accounts.pup_accounts(id) on delete cascade,opted_in boolean,
 excluded boolean,joined_at timestamptz,updated_at timestamptz default now());
create table puppy_social.memberships(server_id uuid,account_uuid uuid
 references puppy_accounts.pup_accounts(id) on delete cascade,joined_at timestamptz default now(),
 primary key(server_id,account_uuid));
create table puppy_social.blocks(blocker_account_uuid uuid
 references puppy_accounts.pup_accounts(id) on delete cascade,blocked_account_uuid uuid
 references puppy_accounts.pup_accounts(id) on delete cascade,
 created_at timestamptz default now(),primary key(blocker_account_uuid,blocked_account_uuid),
 check(blocker_account_uuid<>blocked_account_uuid));
create table puppy_social.messages(id uuid primary key default gen_random_uuid(),server_id uuid,
 channel_id uuid,account_uuid uuid references puppy_accounts.pup_accounts(id),
 body text,state text,screening_codes text[],screening_version int,idempotency_key text,
 created_at timestamptz default now(),moderated_at timestamptz,moderated_by uuid,
 moderation_reason text,unique(account_uuid,idempotency_key));
create table puppy_social.reports(id uuid primary key default gen_random_uuid(),message_id uuid,
 reporter_account_uuid uuid references puppy_accounts.pup_accounts(id),reason text,state text,
 resolved_at timestamptz,resolved_by uuid,resolution_reason text,
 created_at timestamptz default now(),unique(message_id,reporter_account_uuid));
create table puppy_social.moderation_actions(id uuid primary key default gen_random_uuid(),
 message_id uuid,actor_account_uuid uuid references puppy_accounts.pup_accounts(id),
 action text,before_state text,after_state text,reason text,created_at timestamptz default now());
create table puppy_social.mutes(account_uuid uuid
 references puppy_accounts.pup_accounts(id) on delete cascade,server_id uuid,
 expires_at timestamptz,reason text,issued_by uuid references puppy_accounts.pup_accounts(id),
 created_at timestamptz default now(),primary key(account_uuid,server_id));
create table puppy_social.rules(account_uuid uuid primary key
 references puppy_accounts.pup_accounts(id) on delete cascade,version int,accepted_at timestamptz);
create table public.pup_creator_submissions(id uuid primary key default gen_random_uuid(),
 account_uuid uuid references puppy_accounts.pup_accounts(id) on delete cascade,username text,
 content_hash text,name text,description text,generation text,project jsonb,submitted_day date,
 created_at timestamptz default now(),status text,delivery text,discord_message_id text,
 delivery_attempted_at timestamptz,review_note text,reviewed_at timestamptz,reviewed_by uuid,
 published_puppy_id text,unique(account_uuid,content_hash),unique(account_uuid,submitted_day));
create table puppy_rarity.history(actor uuid,operation_id text,target uuid,action text,
 primary key(actor,operation_id));
create table public.pup_alt_review_case_accounts(case_id uuid,account_uuid uuid,player_uuid uuid,
 username text,created_at timestamptz default now(),primary key(case_id,account_uuid));
create table public.pup_alt_review_events(id uuid primary key default gen_random_uuid(),
 case_id uuid,actor_player_uuid uuid,action_code text,detail jsonb,created_at timestamptz default now());
create table puppy_privacy.requests(id uuid primary key default gen_random_uuid(),account_uuid uuid
 references puppy_accounts.pup_accounts(id) on delete set null,auth_user_id uuid,type text,
 state text,request_note text,submitted_at timestamptz default now(),updated_at timestamptz,
 deadline_at timestamptz,closed_at timestamptz,review_note text);
create table puppy_pupeye.pupeye_global_bans(id uuid primary key default gen_random_uuid(),
 public_ban_id text unique,kind text,status text,reason_code text,public_reason text,
 internal_reason text,issued_at timestamptz default now(),expires_at timestamptz,issued_by text,
 support_note text,revoked_at timestamptz,revoked_by text,
 created_at timestamptz default now(),updated_at timestamptz default now());
create table puppy_pupeye.pupeye_ban_targets(id uuid primary key default gen_random_uuid(),
 ban_uuid uuid references puppy_pupeye.pupeye_global_bans(id) on delete cascade,target_type text,
 player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete cascade,
 discord_user_id text,device_reputation_uuid uuid,installation_uuid uuid,web_installation_id text,
 attached_at timestamptz default now(),attached_by text,source_event_id uuid);
create unique index fixture_ban_target_player on puppy_pupeye.pupeye_ban_targets(ban_uuid,player_uuid)
 where target_type='PLAYER';
create table puppy_pupeye.pupeye_ban_events(id uuid primary key default gen_random_uuid(),
 ban_uuid uuid,event_code text,actor text,detail jsonb,created_at timestamptz default now(),
 discord_delivery_status text,discord_attempt_count int default 0,
 discord_last_attempt_at timestamptz,discord_last_error text);
create table puppy_pupeye.pupeye_ban_hits(id uuid primary key default gen_random_uuid(),ban_uuid uuid,
 player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete set null,
 installation_uuid uuid,device_reputation_uuid uuid,discord_user_id text,client_platform text,
 request_action text,created_at timestamptz default now());
create table public.pup_web_bans(id uuid primary key default gen_random_uuid(),public_ban_id text unique,
 account_uuid uuid,player_uuid uuid,discord_user_id text,kind text,status text,reason_code text,
 public_reason text,internal_reason text,issued_at timestamptz default now(),expires_at timestamptz,
 issued_by text,support_note text,revoked_at timestamptz,revoked_by text);
create table puppy_pupeye.web_fairplay_profiles(account_uuid uuid primary key
 references puppy_accounts.pup_accounts(id) on delete cascade,window_started timestamptz,
 window_taps int default 0,window_rejected int default 0,volume_stage int default 0,
 reject_stage int default 0,regularity_noted boolean default false,prior_high_windows int default 0,
 risk_score int default 0,restricted_until timestamptz,updated_at timestamptz default now());
create table puppy_pupeye.web_fairplay_cases(id uuid primary key default gen_random_uuid(),
 account_uuid uuid references puppy_accounts.pup_accounts(id) on delete cascade,signal text,
 severity text,weight int,score_after int,evidence jsonb,status text,
 created_at timestamptz default now(),reviewed_at timestamptz,reviewed_by uuid,review_note text);
create table puppy_pupeye.web_strict_evidence(account_uuid uuid
 references puppy_accounts.pup_accounts(id) on delete cascade,signal text,reference text,
 case_id uuid,created_at timestamptz default now(),primary key(account_uuid,signal,reference));
create table puppy_pupeye.web_strict_enforcement(id uuid primary key default gen_random_uuid(),
 account_uuid uuid references puppy_accounts.pup_accounts(id) on delete set null,ban_uuid uuid,
 kind text,evidence_summary text,created_at timestamptz default now(),lifted_at timestamptz,
 lifted_by uuid,lift_note text);
create table puppy_pupeye.web_rate_buckets(account_uuid uuid
 references puppy_accounts.pup_accounts(id) on delete cascade,action_code text,
 window_start timestamptz,request_count int,primary key(account_uuid,action_code,window_start));
create table puppy_pupeye.web_security_events(id uuid primary key default gen_random_uuid(),
 account_uuid uuid references puppy_accounts.pup_accounts(id) on delete set null,event_code text,
 action_code text,detail jsonb,created_at timestamptz default now());
create table puppy_pupeye.pup_web_network_checks(id uuid primary key default gen_random_uuid(),
 checked_at timestamptz default now(),auth_user_id uuid,account_uuid uuid
 references puppy_accounts.pup_accounts(id) on delete set null,ip_address text,user_agent text,
 detection_status text,vpn boolean,proxy boolean,tor boolean,hosting boolean,anonymous boolean,
 risk_score int,confidence numeric,provider text);
create table puppy_pupeye.pup_web_ip_bans(id uuid primary key default gen_random_uuid(),
 ip_address text unique,reason text,expires_at timestamptz,revoked_at timestamptz,
 actor_player_uuid uuid references puppy_pupeye.pupeye_players(id),created_at timestamptz default now(),
 updated_at timestamptz default now());
create table puppy_pupeye.pupeye_installations(id uuid primary key default gen_random_uuid(),
 player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete cascade,
 installation_id text unique,device_key_id text unique,public_key_b64 text,support_code text unique,
 device_model text,platform text,app_version text,active boolean default true,integrity_state text,
 max_save_generation bigint,registered_at timestamptz default now(),last_seen_at timestamptz,
 revoked_at timestamptz,device_reputation_uuid uuid);
create unique index fixture_one_active_install on puppy_pupeye.pupeye_installations(player_uuid)
 where active;
create table puppy_pupeye.pupeye_identity_links(id uuid primary key default gen_random_uuid(),
 link_type text,player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete cascade,
 discord_user_id text,installation_uuid uuid,device_reputation_uuid uuid,web_installation_id text,
 confidence numeric,evidence_code text,created_at timestamptz default now(),last_seen_at timestamptz);
create table puppy_pupeye.pupeye_device_migrations(id uuid primary key default gen_random_uuid(),
 player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete cascade,
 from_installation_uuid uuid,requested_installation_id text,requested_device_key_id text,
 requested_public_key_b64 text,requested_support_code text,requested_device_model text,
 requested_app_version text,status text,requested_at timestamptz default now(),reviewed_at timestamptz,
 consumed_at timestamptz,support_note text,
 unique(player_uuid,requested_installation_id,requested_device_key_id));
create table puppy_pupeye.pupeye_events(id uuid primary key default gen_random_uuid(),
 player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete cascade,
 installation_uuid uuid,event_code text,severity text,detail jsonb,created_at timestamptz default now());
create table puppy_pupeye.pupeye_transactions(transaction_id text primary key,
 player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete cascade,
 installation_uuid uuid,source text,details jsonb,generation bigint,request_nonce text unique,
 created_at timestamptz default now());
create table puppy_pupeye.pupeye_save_attestations(id uuid primary key default gen_random_uuid(),
 save_id text,player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete cascade,
 installation_uuid uuid,generation bigint,payload_hash_sha256 text,device_key_id text,
 observed_at timestamptz default now());
create table puppy_pupeye.pupeye_sessions(id uuid primary key default gen_random_uuid(),
 player_uuid uuid references puppy_pupeye.pupeye_players(id) on delete cascade,
 installation_uuid uuid,token_hash text unique,created_at timestamptz default now(),
 expires_at timestamptz,last_seen_at timestamptz,revoked_at timestamptz);
