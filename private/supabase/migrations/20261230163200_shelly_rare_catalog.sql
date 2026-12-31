-- Shelly (#100, v2_shelly) is a Rare standard collectible.
-- Her art/manifest landed in commit 350010c; the PupDex and collection
-- stats read puppy_rarity.catalog, so she needs a published catalog row
-- (and its transfer-policy row) to show up.
insert into puppy_exchange.pup_exchange_transfer_policy(puppy_id,giftable,tradeable,bound,source_copy)
values('v2_shelly',true,true,false,false)
on conflict(puppy_id) do update set giftable=excluded.giftable,tradeable=excluded.tradeable,
 bound=excluded.bound,source_copy=excluded.source_copy;
insert into puppy_rarity.catalog(puppy_id,rarity,acquisition,published)
values('v2_shelly','rare','standard',true)
on conflict(puppy_id) do update set rarity=excluded.rarity,acquisition=excluded.acquisition,
 published=excluded.published,version=catalog.version+1;
update puppy_rarity.config set version=version+1 where singleton=true;

-- Fix pup_rarity_manage under pg_safeupdate: its config update had no
-- WHERE clause, so rarity updates failed with
-- "UPDATE requires a WHERE clause" (21000).
create or replace function public.pup_rarity_manage(p_actor uuid,p_action text,p_body jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cfg puppy_rarity.config%rowtype; entry puppy_rarity.catalog%rowtype;
 prev puppy_rarity.history%rowtype; account record; before_entry jsonb; result jsonb;
 puppy text:=p_body->>'puppyId'; reason text:=trim(p_body->>'reason'); op uuid;
begin
 select a.id,p.guild_role into strict account from puppy_accounts.pup_accounts a join puppy_pupeye.pupeye_players p on p.id=a.player_uuid
 where a.id=p_actor and a.status='active' and p.status='active';
 select * into strict cfg from puppy_rarity.config for update;
 if p_action='read' and (p_actor=cfg.owner_id or account.guild_role in ('ADMIN','MODERATOR','MOD','DEVELOPER')) then
  return jsonb_build_object('canEdit',coalesce(p_actor=cfg.owner_id,false),'rows',(select jsonb_agg(candidate order by candidate.puppy_id) from (
    select p.puppy_id,coalesce(c.rarity,'common') as rarity,coalesce(c.acquisition,'standard') as acquisition,
     coalesce(c.published,false) as published,coalesce(c.version,0) as version
    from puppy_exchange.pup_exchange_transfer_policy p left join puppy_rarity.catalog c using(puppy_id)
   ) candidate),
   'history',coalesce((select jsonb_agg(h order by h.created_at desc) from (select log.action,log.puppy_id,log.reason,log.created_at,log.before_value,log.after_value,log.target from puppy_rarity.history log order by log.created_at desc limit 100) h),'[]'));
 end if;
 if p_actor is distinct from cfg.owner_id or cfg.owner_id is null or p_action<>'update' then raise exception 'OWNER_REQUIRED'; end if;
 op:=(p_body->>'operationId')::uuid;
 if op is null or coalesce(length(reason),0) not between 1 and 300 then raise exception 'INVALID_CHANGE'; end if;
 select * into prev from puppy_rarity.history where actor=p_actor and operation_id=op;
 if found then
  if prev.payload<>p_body or prev.action<>'update' then raise exception 'OPERATION_REUSED'; end if;
  return prev.after_value;
 end if;
 select * into entry from puppy_rarity.catalog where puppy_id=puppy for update;
 if coalesce(entry.version,0) is distinct from (p_body->>'version')::bigint then raise exception 'VERSION_CONFLICT'; end if;
 if entry.puppy_id is not null then before_entry:=to_jsonb(entry); end if;
 insert into puppy_rarity.catalog(puppy_id,rarity,acquisition,published)
 values(puppy,p_body->>'rarity',p_body->>'acquisition',(p_body->>'published')::boolean)
 on conflict(puppy_id) do update set rarity=excluded.rarity,acquisition=excluded.acquisition,
  published=excluded.published,version=catalog.version+1 returning to_jsonb(catalog.*) into result;
 update puppy_rarity.config set version=version+1 where singleton=true;
 insert into puppy_rarity.history(actor,operation_id,action,puppy_id,reason,payload,before_value,after_value,catalog_version)
 values(p_actor,op,'update',puppy,reason,p_body,before_entry,result,cfg.version+1);
 return result;
end $$;
