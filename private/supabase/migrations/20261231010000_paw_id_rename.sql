-- Paw ID rename (formerly Pup Account): display-name change only.
-- No table, column, function name, route or identifier changes, so
-- existing sign-ins and saves are untouched. This migration only
-- refreshes database comments that named the old account label and
-- teaches the Ko-fi delivery parser the new "Paw ID: name" message
-- label while still accepting the legacy "Pup Account: name" label.
-- Applied migrations are left as the historical record.

do $$
begin
 -- Physical table lives in puppy_accounts after the schema cutover;
 -- public.pup_web_auth_links is an updatable view over it.
 if to_regclass('puppy_accounts.pup_web_auth_links') is not null then
  comment on table puppy_accounts.pup_web_auth_links is
   'Server-verified Puppy Clicker website identity bound to a Paw ID. Browser sessions cannot register or rebind themselves. Not a PupEye installation.';
 elsif to_regclass('public.pup_web_auth_links') is not null then
  comment on view public.pup_web_auth_links is
   'Server-verified Puppy Clicker website identity bound to a Paw ID. Browser sessions cannot register or rebind themselves. Not a PupEye installation.';
 end if;
 if to_regprocedure('public.pupeye_web_gate(uuid,text)') is not null then
  comment on function public.pupeye_web_gate(uuid,text) is
   'Authorizes web action rate buckets on verified Paw ID. Service-role only; false means account invalid or rate limited.';
 end if;
 if to_regclass('puppy_privacy.requests') is not null then
  comment on table puppy_privacy.requests is
   'Paw ID GDPR request intake, reviewed by staff. Not automatic erasure.';
 end if;
end $$;

create or replace function puppy_web.kofi_resolve_and_grant(
 p_order uuid,p_username_override text default null,p_puppy_override text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 o puppy_web.pup_kofi_orders%rowtype;
 item jsonb; product puppy_web.pup_kofi_products%rowtype;
 expected numeric:=0; keys text[]:='{}'; tiers text[]:='{}';
 username_text text; puppy_text text; sellable puppy_web.pup_kofi_sellable%rowtype;
 acct record; reason text;
begin
 select * into strict o from puppy_web.pup_kofi_orders where id=p_order for update;
 if o.status='granted' then return jsonb_build_object('status','duplicate','orderId',o.id); end if;
 if o.status in ('revoked','refunded','rejected') then
  return jsonb_build_object('status',o.status,'orderId',o.id);
 end if;
 if o.type<>'Shop Order' then
  update puppy_web.pup_kofi_orders set status='recorded',pending_reason=null where id=o.id;
  return jsonb_build_object('status','recorded','orderId',o.id);
 end if;
 -- Product mapping + amount/currency check before any grant.
 if jsonb_typeof(o.shop_items)<>'array' or jsonb_array_length(o.shop_items)=0 then
  reason:='missing_shop_items';
 else
  for item in select * from jsonb_array_elements(o.shop_items) loop
   select * into product from puppy_web.pup_kofi_products
    where direct_link_code=item->>'direct_link_code' and active;
   if not found then reason:='unknown_product'; exit; end if;
   keys:=keys||product.product_key;
   if product.rarity is not null then tiers:=tiers||product.rarity; end if;
   expected:=expected+product.price_usd*greatest(1,least(10,coalesce((item->>'quantity')::integer,1)));
  end loop;
  if reason is null and (upper(coalesce(o.currency,''))<>'USD'
   or o.amount is null or abs(o.amount-expected)>0.01) then
   reason:='amount_mismatch';
  end if;
 end if;
 -- Delivery address: "Paw ID: name" (+ "Puppy: name" for tiers).
 -- The legacy "Pup Account: name" label is still accepted so orders
 -- placed with the old wording keep delivering.
 username_text:=coalesce(nullif(trim(p_username_override),''),
  (regexp_match(coalesce(o.message,''),'(?:paw\s*id|pup\s*account)\s*:\s*([A-Za-z0-9_.-]{1,64})','i'))[1]);
 puppy_text:=coalesce(nullif(trim(p_puppy_override),''),
  (regexp_match(coalesce(o.message,''),'puppy\s*:\s*([A-Za-z0-9_ -]{1,64})','i'))[1]);
 if reason is null and array_length(tiers,1) is not null then
  if puppy_text is null then
   reason:='missing_puppy_name';
  else
   select * into sellable from puppy_web.pup_kofi_sellable
    where puppy_id=lower(trim(puppy_text))
     or lower(regexp_replace(puppy_name,'[^a-zA-Z0-9]+',' ','g'))
        =lower(regexp_replace(trim(puppy_text),'[^a-zA-Z0-9]+',' ','g'))
    limit 1;
   if not found then reason:='puppy_not_sellable';
   elsif not (sellable.rarity=any(tiers)) then reason:='rarity_mismatch';
   end if;
  end if;
 end if;
 if reason is null and username_text is null then reason:='missing_username'; end if;
 if reason is null then
  select a.id,a.player_uuid,a.username,a.status,a.is_protected,a.created_at,p.status as player_status
   into acct
  from puppy_accounts.pup_accounts a
  join puppy_pupeye.pupeye_players p on p.id=a.player_uuid
  where lower(a.username)=lower(username_text)
     or upper(p.friend_code)=upper(username_text)
  limit 1;
  if not found then reason:='username_not_found';
  elsif acct.is_protected then reason:='protected_account';
  elsif acct.status<>'active' or acct.player_status<>'active' then reason:='account_not_active';
  elsif o.kofi_timestamp is not null and acct.created_at>o.kofi_timestamp then
   reason:='account_created_after_order';
  elsif exists(select 1 from puppy_pupeye.pupeye_ban_targets t
        join puppy_pupeye.pupeye_global_bans b on b.id=t.ban_uuid
        where t.player_uuid=acct.player_uuid and b.status='active'
         and b.revoked_at is null
         and (b.expires_at is null or b.expires_at>now())) then
   reason:='account_banned';
  elsif exists(select 1 from puppy_web.pup_kofi_shop_blocks bl
        where bl.account_uuid=acct.id
         or (o.buyer_email_hash is not null and bl.buyer_email_hash=o.buyer_email_hash)) then
   reason:='shop_blocked';
  elsif not exists(select 1 from puppy_game.pup_account_saves s
        where s.account_uuid=acct.id) then
   reason:='no_cloud_save';
  end if;
 end if;
 if reason is not null then
  update puppy_web.pup_kofi_orders
   set status='pending',pending_reason=reason,product_keys=keys,
    recipient_username=username_text,
    puppy_id=case when sellable.puppy_id is not null then sellable.puppy_id else puppy_id end
   where id=o.id;
  return jsonb_build_object('status','pending','orderId',o.id,'reason',reason);
 end if;
 update puppy_web.pup_kofi_orders
  set product_keys=keys,recipient_account_uuid=acct.id,
   recipient_player_uuid=acct.player_uuid,recipient_username=acct.username,
   puppy_id=sellable.puppy_id
  where id=o.id;
 return puppy_web.kofi_grant_order(o.id);
end $$;
revoke all on function puppy_web.kofi_resolve_and_grant(uuid,text,text)
 from public,anon,authenticated,service_role;

-- Webhook entry point. Payload is the parsed Ko-fi `data` JSON; the
-- verification token inside it is checked against Vault and never stored.

notify pgrst,'reload schema';
