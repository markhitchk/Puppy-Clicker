-- Paw ID public player profiles, per site (2027-01-02).
-- Additive only: one new schema/table/view. Paw ID stays the shared
-- identity; customization and privacy are separate per site ('puppy' /
-- 'kitty'). The same account id is puppy_accounts.pup_accounts.id and
-- paw_id.paw_ids.id, so one FK covers both games. Stats, collections and
-- achievements are never stored here; the profile APIs derive them from
-- each site's authoritative save.
-- Rollback (only with Mark's approval): drop view public.paw_id_site_profiles;
-- drop table paw_id_profile.site_profiles; drop schema paw_id_profile;
create schema if not exists paw_id_profile;
revoke all on schema paw_id_profile from public,anon,authenticated;
grant usage on schema paw_id_profile to service_role;
create table if not exists paw_id_profile.site_profiles (
 account_uuid uuid not null references puppy_accounts.pup_accounts(id) on delete cascade,
 site text not null check(site in ('puppy','kitty')),
 bio text not null default '' check(length(bio)<=280),
 banner text not null default 'classic' check(banner in ('classic','dex','stars','treats')),
 theme text not null default 'cyan' check(theme in ('cyan','pink','gold','purple')),
 featured_pet_id text,
 featured_achievements text[] not null default '{}' check(cardinality(featured_achievements)<=3),
 privacy_profile boolean not null default true,
 privacy_stats boolean not null default true,
 privacy_collection boolean not null default true,
 privacy_achievements boolean not null default true,
 privacy_activity boolean not null default false,
 privacy_online boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(account_uuid,site)
);
create index if not exists paw_id_site_profiles_site_account_idx
 on paw_id_profile.site_profiles(site,account_uuid);
alter table paw_id_profile.site_profiles enable row level security;
revoke all on paw_id_profile.site_profiles from public,anon,authenticated;
grant select,insert,update on paw_id_profile.site_profiles to service_role;
create or replace view public.paw_id_site_profiles
 with (security_invoker=true) as select * from paw_id_profile.site_profiles;
revoke all on public.paw_id_site_profiles from public,anon,authenticated;
grant select,insert,update on public.paw_id_site_profiles to service_role;
comment on table paw_id_profile.site_profiles is
 'Per-site Paw ID public profile customization and privacy. Service-role only; public reads go through each site''s /api/profile projection.';
notify pgrst,'reload schema';
