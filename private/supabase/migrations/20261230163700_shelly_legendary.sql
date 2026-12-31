-- Mark wanted Shelly Legendary, not Rare (changed live 2026-12-30 via
-- pup_rarity_manage after 20261230163200_shelly_rare_catalog.sql).
update puppy_rarity.catalog
 set rarity='legendary',version=version+1
 where puppy_id='v2_shelly' and rarity is distinct from 'legendary';
update puppy_rarity.config set version=version+1 where singleton=true;
