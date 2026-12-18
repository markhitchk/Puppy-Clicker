import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

// Regression: a player at the 9,999 Rare Upgrade Ticket cap had every
// Claim All roll back on REWARD_BALANCE_LIMIT, masked as a retryable
// 503, so the client outbox retried forever and sync stayed queued.
test('both Claim All functions skip balance-capped rewards and count them',()=>{
 const migration=read('supabase/migrations/20261217183000_reward_claim_all_balance_skip.sql');
 const skips=migration.match(/in \('REWARD_GIFT_INELIGIBLE','REWARD_BALANCE_LIMIT'\)/g)||[];
 assert.equal(skips.length,2,'advent + inbox Claim All both skip REWARD_BALANCE_LIMIT');
 assert.match(migration,/skipped:=skipped\+1;/);
 assert.match(migration,/'skipped',skipped/);
 // Other failures still raise and roll the batch back.
 assert.match(migration,/raise exception 'ADVENT_CLAIM_ALL_FAILED %'/);
 assert.match(migration,/raise exception 'REWARD_CLAIM_ALL_FAILED %'/);
});

test('edge function surfaces Claim All failure status as 409, not a retryable 503',()=>{
 const crossPlay=read('supabase/functions/pup-web-auth/crossPlay.ts');
 assert.match(crossPlay,/claimAllReject/);
 assert.match(crossPlay,/\(\?:ADVENT\|REWARD\)_CLAIM_ALL_FAILED/);
 assert.match(crossPlay,/if\(m\)reject\(409,m\[1\]\)/);
 assert.equal((crossPlay.match(/if\(qe\)claimAllReject\(qe\);/g)||[]).length,2);
 // Advent Claim All passes the skipped count through like inbox Claim All.
 assert.match(crossPlay,/adventLabels:[\s\S]*?rewardSkipped:Number\.isSafeInteger\(claimed\.skipped\)/);
});

test('client tells the player when Claim All skipped rewards',()=>{
 const useGame=read('src/game/src/state/useGame.js');
 assert.match(useGame,/Some rewards skipped — ticket storage full or sender no longer eligible\. Spend tickets, then claim again\./);
 assert.match(useGame,/Some rewards skipped — ticket storage full\. Spend tickets, then claim them in Notifications\./);
});
