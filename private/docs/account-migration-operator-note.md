# Account Migration — operator note (admin-only v1)

Staff-only transfer of an old Pup Account into a surviving account.
Admin → Migrations (`/account/admin/migrations`). No player self-service.

## Run one

1. Create: old username or friend code, new username, mode, proof.
   - **Combine** adds both accounts' progress (currencies/taps/XP sum,
     puppies/accessories/achievements union, care/bond take the higher).
   - **Replace** keeps only the old account's progress; username, friend
     code, and login stay the new account's.
2. Preview. Check old/new/after totals, blocking conflicts, warnings, and
   "Caps discard" amounts (e.g. upgrade tickets cap at 9,999, XP at
   250,000 — discarded amounts are shown, never silent).
3. Approve (Developer only), then Execute by typing the old username.
4. Tell the player to refresh the game. They get an in-game notification.

Execute is one database transaction: snapshot both saves, merge, move
friends/gifts/inbox/redemptions/notifications/chat history, carry bans
and restrictions, delete the old account + its login, retire its friend
code. It either fully lands or rolls back. Re-executing a completed
migration just returns its result. A failed execute lands in **Failed —
retryable** with the error code; fix the cause, Preview again, Retry,
Execute. Migrations expire after 14 days.

## Proof checklist (required to approve)

One of: player signed in to both accounts; same Discord linked to both;
verified recovery email confirmed; staff manual ownership review.
Write how it was verified in the proof note — never a password or PIN.

**A support/contact email is not proof of ownership.** Migrations recorded
with only that (or no proof) can be drafted and previewed but can never be
approved or executed. Recovery requests never grant auth or transfer
saves automatically.

## What blocks execution

Unknown/new save key or store; active casino round; unsettled AFK; park
visit active on both; different Christmas gift choices; unparseable
save JSON; both accounts have different Discord links; both have a
Parental PIN; pending trade/gift offer on the old account; pending gift
request on both; creator submissions clashing same-day; pending device
migration; open recovery request for the old username; open privacy
erase request.

Not blocks: an active ban on the old account **carries to the new
account** (preview warns) — migration is never an unban path. Fair-play
restrictions, mutes, blocks, and leaderboard exclusion also carry.
Parental Controls merge stricter (locks OR, multiplier/discount take the
higher, PIN moves if only one side has one) and may exclude the account
from leaderboards. Contact email keeps the new account's; the surviving
login/password is the new account's unless it has none, in which case the
old credential link moves.

## Rollback

There is no Admin undo. Before writing, execute stores both saves and
revisions in `pup_account_migrations.snapshot` (service-role only, never
returned to the UI). Restoring means a manual SQL job from that snapshot:
recreate the old player/account/save/links and restore the new save
revision — the retired friend code stays retired, so treat rollback as a
last-resort support operation, not a routine reversal.
