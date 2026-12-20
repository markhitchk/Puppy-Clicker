-- Support Panel v1: allow the new SUPPORT guild role.
--
-- The live database has a CHECK constraint on the base table
-- puppy_pupeye.pupeye_players (public.pupeye_players is a view) that
-- only allows DEVELOPER / ADMIN / PUP_MEMBER / GUEST. It was never in
-- the repo migrations. Without widening it, assigning SUPPORT in the
-- Admin Users role dropdown would be rejected and the support panel
-- would ship dead.
--
-- Additive only: existing role values are untouched, no data change.
-- SUPPORT is a limited staff role for the dedicated /api/support API;
-- it is never in STAFF_ROLES and gains no admin powers.

alter table puppy_pupeye.pupeye_players
  drop constraint pupeye_players_guild_role_check;

alter table puppy_pupeye.pupeye_players
  add constraint pupeye_players_guild_role_check
  check (guild_role is null or guild_role = any
    (array['DEVELOPER', 'ADMIN', 'SUPPORT', 'PUP_MEMBER', 'GUEST']));
