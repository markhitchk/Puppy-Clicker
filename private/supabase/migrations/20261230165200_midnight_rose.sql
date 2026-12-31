-- Midnight Rose (#101, v2_midnight_rose) is a separate Unobtainable,
-- account-bound puppy (pink counterpart to Dev Pup, made for Mark's gf).
-- Dev Pup (v2_dev_pup) is boy-only in game: his girl variant was removed
-- from assets/girl/manifest.json in the same change.
insert into puppy_exchange.pup_exchange_transfer_policy(puppy_id,giftable,tradeable,bound,source_copy)
values('v2_midnight_rose',false,false,true,false)
on conflict(puppy_id) do update set giftable=excluded.giftable,tradeable=excluded.tradeable,
 bound=excluded.bound,source_copy=excluded.source_copy;
insert into puppy_rarity.catalog(puppy_id,rarity,acquisition,published)
values('v2_midnight_rose','unobtainable','developer',true)
on conflict(puppy_id) do update set rarity=excluded.rarity,acquisition=excluded.acquisition,
 published=excluded.published,version=catalog.version+1;
update puppy_rarity.config set version=version+1 where singleton=true;
