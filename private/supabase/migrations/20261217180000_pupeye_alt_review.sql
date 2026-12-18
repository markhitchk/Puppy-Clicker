-- PupEye alt-account review queue (approval before sending).
--
-- Detection only creates review cases for staff. Nothing here bans,
-- deletes, or messages a player automatically: staff approve a case in
-- the admin portal, which queues in-game notifications and prepares an
-- email notice for manual sending. Shared school/household networks are
-- recorded as weak evidence, never as proof of alt accounts.
-- Evidence stores signal types/counts only — no raw IPs, emails, Discord
-- ids, browser session ids, or installation ids.

create table if not exists public.pup_alt_review_cases(
 id uuid primary key default gen_random_uuid(),
 dedupe_key text not null unique,
 status text not null default 'pending_approval'
  check (status in ('pending_approval','approved','closed_separate_users','closed_alt_removed','dismissed')),
 severity text not null default 'low' check (severity in ('low','medium','high')),
 score integer not null default 0 check (score>=0),
 evidence jsonb not null default '{}'::jsonb,
 last_scanned_at timestamptz not null default now(),
 last_notified_at timestamptz,
 approved_at timestamptz,
 approved_by_player_uuid uuid,
 closed_at timestamptz,
 closed_by_player_uuid uuid,
 close_note text check (close_note is null or char_length(close_note)<=500),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists pup_alt_review_cases_status_idx
 on public.pup_alt_review_cases(status,created_at desc);

create table if not exists public.pup_alt_review_case_accounts(
 case_id uuid not null references public.pup_alt_review_cases(id) on delete cascade,
 account_uuid uuid not null,
 player_uuid uuid,
 username text not null,
 created_at timestamptz not null default now(),
 primary key(case_id,account_uuid)
);
create index if not exists pup_alt_review_case_accounts_account_idx
 on public.pup_alt_review_case_accounts(account_uuid);

create table if not exists public.pup_alt_review_events(
 id bigint generated always as identity primary key,
 case_id uuid references public.pup_alt_review_cases(id) on delete cascade,
 actor_player_uuid uuid,
 action_code text not null,
 detail jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index if not exists pup_alt_review_events_case_idx
 on public.pup_alt_review_events(case_id,created_at desc);

alter table public.pup_alt_review_cases enable row level security;
alter table public.pup_alt_review_case_accounts enable row level security;
alter table public.pup_alt_review_events enable row level security;
revoke all on table public.pup_alt_review_cases from public,anon,authenticated;
revoke all on table public.pup_alt_review_case_accounts from public,anon,authenticated;
revoke all on table public.pup_alt_review_events from public,anon,authenticated;
grant all on table public.pup_alt_review_cases to service_role;
grant all on table public.pup_alt_review_case_accounts to service_role;
grant all on table public.pup_alt_review_events to service_role;
grant usage,select on sequence public.pup_alt_review_events_id_seq to service_role;
