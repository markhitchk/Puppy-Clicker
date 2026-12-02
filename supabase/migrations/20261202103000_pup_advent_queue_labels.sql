CREATE OR REPLACE FUNCTION public.pup_advent_queue(p_account uuid, p_day text, p_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s puppy_game.pup_account_saves%rowtype; claims jsonb; updated jsonb; day_num integer; settings jsonb; lbl text; rewards jsonb;
begin
 if p_day !~ '^2026-12-(0[1-9]|1[0-9]|2[0-5])$' then return jsonb_build_object('status','ADVENT_DAY_INVALID'); end if;
 perform 1 from puppy_rarity.config for share;
 select * into s from puppy_game.pup_account_saves where account_uuid=p_account for update;
 if not found then return jsonb_build_object('status','CLOUD_SAVE_REQUIRED'); end if;
 claims:=coalesce(s.save_data#>'{stores,puppy_clicker_save,values,web_advent_2026_claimed_v1}','[]');
 if jsonb_typeof(claims)<>'array' then raise exception 'INVALID_ADVENT_SAVE'; end if;
 if claims ? p_day or exists(select 1 from puppy_web.pup_reward_inbox where account_uuid=p_account and source='advent' and source_key=p_day) then
  select label into lbl from puppy_web.pup_reward_inbox where account_uuid=p_account and source='advent' and source_key=p_day;
  return jsonb_build_object('status','duplicate','label',lbl);
 end if;
 if s.revision<>p_revision then return jsonb_build_object('status','CLOUD_SAVE_CONFLICT'); end if;
 settings:=public.pup_event_settings_public();
 if not coalesce((settings->>'all_events')::boolean,false) or not coalesce((settings->>'christmas_2026')::boolean,false) then return jsonb_build_object('status','ADVENT_DISABLED'); end if;
 if now()<'2026-12-01 00:00:00+00'::timestamptz or now()>='2026-12-26 00:00:00+00'::timestamptz then return jsonb_build_object('status','ADVENT_CLOSED'); end if;
 if now()<(p_day||' 00:00:00+00')::timestamptz then return jsonb_build_object('status','ADVENT_DAY_LOCKED'); end if;
 day_num:=right(p_day,2)::integer;
 perform puppy_web.queue_one_reward(p_account,'advent',p_day,day_num,s.save_data);
 select label into lbl from puppy_web.pup_reward_inbox where account_uuid=p_account and source='advent' and source_key=p_day;
 rewards:=coalesce((s.save_data#>>'{stores,puppy_clicker_save,values,web_advent_2026_rewards_v1}')::jsonb,'{}'::jsonb);
 if jsonb_typeof(rewards)<>'object' then rewards:='{}'::jsonb; end if;
 rewards:=rewards||jsonb_build_object(p_day,lbl);
 updated:=jsonb_set(s.save_data,'{stores,puppy_clicker_save,values,web_advent_2026_claimed_v1}',claims||to_jsonb(p_day));
 updated:=jsonb_set(updated,'{stores,puppy_clicker_save,types,web_advent_2026_claimed_v1}',to_jsonb('string_set'::text));
 updated:=jsonb_set(updated,'{stores,puppy_clicker_save,values,web_advent_2026_rewards_v1}',to_jsonb(rewards::text));
 updated:=jsonb_set(updated,'{stores,puppy_clicker_save,types,web_advent_2026_rewards_v1}',to_jsonb('string'::text));
 updated:=jsonb_set(updated,'{savedAtEpochMs}',to_jsonb(floor(extract(epoch from now())*1000)::bigint));
 update puppy_game.pup_account_saves set save_data=updated,revision=revision+1,updated_at=now(),payload_hash_sha256=encode(extensions.digest(public.pup_exchange_canonical(updated),'sha256'),'hex') where player_uuid=s.player_uuid and account_uuid=p_account;
 return jsonb_build_object('status','saved','label',lbl);
end $function$;
