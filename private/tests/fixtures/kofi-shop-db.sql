-- Minimal disposable schema for the Ko-fi migration PGlite test.
-- Only the production objects the migration references; no prod connection.
create role anon; create role authenticated; create role service_role;
create schema puppy_accounts; create schema puppy_admin;
create schema puppy_exchange; create schema puppy_game;
create schema puppy_pupeye; create schema puppy_rarity;
create schema puppy_web; create schema vault; create schema extensions;

create table vault.decrypted_secrets(name text,decrypted_secret text);
insert into vault.decrypted_secrets values
 ('KOFI_VERIFICATION_TOKEN','test-token-1234567890');
create function extensions.digest(text,text) returns bytea
 language sql immutable as $$ select decode(md5($1)||md5($1||$2),'hex') $$;
create function public.pup_exchange_canonical(jsonb) returns text
 language sql immutable as $$ select $1::text $$;

create table puppy_pupeye.pupeye_players(
 id uuid primary key,username text,friend_code text,
 guild_role text,status text not null default 'active');
create table puppy_accounts.pup_accounts(
 id uuid primary key,player_uuid uuid references puppy_pupeye.pupeye_players(id),
 username text,status text not null default 'active',
 is_protected boolean not null default false,
 created_at timestamptz not null default now()-interval '30 days');
create table puppy_game.pup_account_saves(
 player_uuid uuid,account_uuid uuid,revision bigint not null default 1,
 generation bigint not null default 1,save_data jsonb not null,
 payload_hash_sha256 text,updated_at timestamptz not null default now());
create table puppy_game.pup_system_notifications(
 id uuid primary key default gen_random_uuid(),player_uuid uuid,kind text,
 title text,body text,detail jsonb,created_by_player_uuid uuid);
create table puppy_admin.pup_admin_actions(
 id uuid primary key default gen_random_uuid(),actor_player_uuid uuid,
 target_player_uuid uuid,action_code text,detail jsonb);
create table puppy_exchange.pup_exchange_transfer_policy(
 puppy_id text primary key,bound boolean not null default false,
 source_copy boolean not null default false,
 giftable boolean not null default true,tradeable boolean not null default true);
create table puppy_exchange.pup_exchange_offers(
 id uuid primary key default gen_random_uuid(),kind text,state text,
 sender uuid,recipient uuid,offered text[] not null default '{}',
 requested text[] not null default '{}');
create table puppy_exchange.pup_exchange_privileged_gifters(
 account_uuid uuid,enabled boolean not null default true);
create table puppy_exchange.pup_gift_requests(
 id uuid primary key default gen_random_uuid(),account_uuid uuid,
 player_uuid uuid,puppy_id text,status text,gifted_revision bigint);
create table puppy_web.pup_reward_inbox(
 id uuid primary key default gen_random_uuid(),account_uuid uuid,source text,
 source_key text,reward_key text,amount bigint,puppy_id text,label text,
 claimed_at timestamptz,read_at timestamptz,claimed_label text);
create table puppy_rarity.history(
 actor uuid,operation_id uuid,action text,payload jsonb,after_value jsonb);
create table puppy_pupeye.pupeye_global_bans(
 id uuid primary key default gen_random_uuid(),status text,
 revoked_at timestamptz,expires_at timestamptz);
create table puppy_pupeye.pupeye_ban_targets(
 ban_uuid uuid,player_uuid uuid);
create table public.pup_account_migrations(
 id uuid primary key default gen_random_uuid(),state text,
 source_account_uuid uuid,target_account_uuid uuid,
 source_player_uuid uuid,target_player_uuid uuid);

-- Inner functions the migration wraps. The exchange inner mimics the real
-- completion: offered puppies move sender->recipient in the saves.
create function puppy_rarity.pup_exchange_confirm_from_inbox(p_offer uuid,p_actor uuid)
returns jsonb language plpgsql as $$
declare o puppy_exchange.pup_exchange_offers%rowtype; pid text;
 s puppy_game.pup_account_saves%rowtype; owned jsonb;
begin
 select * into o from puppy_exchange.pup_exchange_offers where id=p_offer for update;
 update puppy_exchange.pup_exchange_offers set state='completed' where id=p_offer;
 foreach pid in array coalesce(o.offered,'{}') loop
  select * into s from puppy_game.pup_account_saves where account_uuid=o.sender;
  select coalesce(jsonb_agg(x),'[]'::jsonb) into owned
   from jsonb_array_elements_text(
    s.save_data#>'{stores,puppy_clicker_save,values,unlocked_puppies}') x
   where x<>pid;
  update puppy_game.pup_account_saves set save_data=jsonb_set(save_data,
   '{stores,puppy_clicker_save,values,unlocked_puppies}',owned)
   where account_uuid=o.sender;
  select * into s from puppy_game.pup_account_saves where account_uuid=o.recipient;
  owned:=coalesce(s.save_data#>'{stores,puppy_clicker_save,values,unlocked_puppies}','[]'::jsonb);
  if not (owned ? pid) then owned:=owned||to_jsonb(pid); end if;
  update puppy_game.pup_account_saves set save_data=jsonb_set(save_data,
   '{stores,puppy_clicker_save,values,unlocked_puppies}',owned)
   where account_uuid=o.recipient;
 end loop;
 return jsonb_build_object('status','completed');
end $$;
create function puppy_web.pup_reward_redeem_checked(p_account uuid,p_id uuid,p_revision bigint)
returns jsonb language sql as $$
 select jsonb_build_object('status','inner') $$;
create function public.pup_rarity_gift(p_actor uuid,p_target uuid,p_puppy text,
 p_operation uuid,p_reason text,p_request uuid default null)
returns jsonb language plpgsql as $$
declare saved puppy_game.pup_account_saves%rowtype; gift_id uuid;
begin
 select * into saved from puppy_game.pup_account_saves where player_uuid=p_target;
 if (saved.save_data#>'{stores,puppy_clicker_save,values,unlocked_puppies}') ? p_puppy
  then raise exception 'PUPPY_ALREADY_OWNED'; end if;
 insert into puppy_web.pup_reward_inbox(account_uuid,source,source_key,reward_key,amount,puppy_id,label)
 values(saved.account_uuid,'admin',p_actor::text||':'||p_operation::text,'puppy',1,p_puppy,'Puppy: '||p_puppy)
 returning id into gift_id;
 insert into puppy_rarity.history(actor,operation_id,action,payload,after_value)
 values(p_actor,p_operation,'gift','{}'::jsonb,
  jsonb_build_object('queued',true,'notificationId',gift_id));
 return jsonb_build_object('queued',true,'notificationId',gift_id);
end $$;
