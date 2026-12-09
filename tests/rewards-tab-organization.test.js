import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  fallbackSchedule,
  goalsForDay,
  webServerEpochDay,
  webServerRewardsDate,
} from "../src/native/src/engine/monthlyRewards.js";
import { level } from "../src/native/src/engine/game.js";
import { webGoalState } from "../src/native/web/webGoalState.js";
import { initialState, transition } from "../src/native/src/state/reducer.js";

const app = readFileSync(new URL("../src/native/App.jsx", import.meta.url), "utf8");
const rewards = app.slice(
  app.indexOf("function RewardsScreen"),
  app.indexOf("const CASINO_ART"),
);

test("summary strip derives streak, today's progress and ready count from live state", () => {
  assert.ok(rewards.includes("styles.summaryStrip"));
  // Ready goals use the exact webGoalState check DailyGoalCard renders from.
  assert.match(
    rewards,
    /webGoalState\(g,goal,date\)\.complete\?readyGoals:pendingGoals/,
  );
  assert.match(rewards, /const readyCount=\(giftClaimed\?0:1\)\+readyGoals\.length;/);
  assert.match(
    rewards,
    /const todayDone=completed\.length\+\(giftClaimed\?1:0\),todayTotal=goals\.length\+1;/,
  );
  // The three strip stats: streak, claimed today, ready to claim.
  assert.match(rewards, /\{g\.dailyStreak\}/);
  assert.match(rewards, /\{todayDone\+' \/ '\+todayTotal\}/);
  assert.match(rewards, />Ready to claim</);
  assert.match(rewards, />Claimed today</);
  assert.match(rewards, />Day streak</);
});

test("daily rewards group leads when anything is claimable, overview otherwise", () => {
  assert.match(
    rewards,
    /\{readyCount>0\?<>\{dailyGroup\}\{overviewGroup\}<\/>:<>\{overviewGroup\}\{dailyGroup\}<\/>\}/,
  );
  // Keyed groups keep their own open/collapsed state when the order flips.
  assert.match(rewards, /<RewardsGroup key="daily"/);
  assert.match(rewards, /<RewardsGroup key="overview"/);
});

test("only overview and daily rewards start open; the rest start collapsed", () => {
  assert.equal((rewards.match(/initiallyOpen/g) || []).length, 2);
  // Progression header carries real counts.
  assert.match(
    rewards,
    /description=\{tr\("progressDetail"\)\+' · '\+g\.prestigeCount\+' prestiges · '\+g\.skillPoints\+' skill points'\}/,
  );
  // Achievements header carries the awarded count.
  assert.match(
    rewards,
    /tr\("completedAwards",\{done:achievementsDone,total:ACHIEVEMENTS\.length\}\)/,
  );
  // Claimed today only renders once something is claimed, collapsed.
  assert.match(rewards, /\{todayDone>0\?<RewardsGroup title=\{"✓ "\+tr\("claimedToday"\)\}/);
});

test("overview is slimmed to the level card; the streak lives in the summary strip", () => {
  assert.doesNotMatch(rewards, /styles\.streakCard/);
  assert.doesNotMatch(rewards, /streakDot/);
  assert.match(rewards, /tr\("levelLabel"\)/);
});

test("ready goals render above pending goals inside daily rewards", () => {
  assert.match(rewards, /\[\.\.\.readyGoals,\.\.\.pendingGoals\]\.map\(goal=><DailyGoalCard/);
});

test("claim all replays the individual claim actions in display order", () => {
  assert.match(rewards, /\{readyCount>1\?<Button disabled=\{readOnly\} onPress=\{claimAll\}>/);
  assert.match(rewards, /const claimAll=\(\)=>\{if\(readOnly\)return;/);
  assert.match(rewards, /if\(!giftClaimed\)act\(\{type:'daily',epochDay:today,now:clock\}\);/);
  assert.match(
    rewards,
    /for\(const goal of readyGoals\)act\(\{type:'claimDailyGoal',goalId:goal\.id,now:clock\}\);/,
  );
});

test("awarded achievements are muted and sunk below unawarded ones", () => {
  assert.match(rewards, /style=\{\[styles\.shopItem,\{opacity:\.6\}\]\}/);
  const unawarded = rewards.indexOf("statuses.filter(item=>!item.xpRewarded)");
  const awarded = rewards.indexOf("statuses.filter(item=>item.xpRewarded).map");
  assert.ok(unawarded >= 0 && awarded > unawarded);
});

// State-level: build a day where the gift plus two goals are claimable and
// two goals are not, then replay the exact dispatch sequence the Claim All
// button performs (gift first, then ready goals in schedule order) through
// the real reducer and check every reward lands exactly once.
const NOW = Date.parse("2026-11-03T12:00:00Z");
function claimableDayState() {
  const date = webServerRewardsDate(NOW);
  const today = webServerEpochDay(NOW);
  const state = initialState();
  state.ready = true;
  state.monthlySchedule = fallbackSchedule(date);
  const g = state.game;
  g.dailyDay = today;
  g.dailyTapStart = 0;
  g.dailyCareStart = 0;
  g.dailyShopStart = 0;
  g.totalTaps = 90; // Tap Time target for day 3 is 90.
  g.careActions = 5; // Good Care target for day 3 is 5.
  g.totalShopPurchases = 0; // Shop Visit stays pending.
  g.happiness = 50;
  g.fullness = 50;
  g.energy = 50;
  g.cleanliness = 50; // Wellness (85) stays pending.
  g.lastDailyClaimDay = today - 5;
  g.dailyStreak = 0;
  g.claimedDailyTasks = [];
  return { state, date, today };
}

test("ready/pending split matches what the cards would show", () => {
  const { state, date, today } = claimableDayState();
  const g = state.game;
  const goals = goalsForDay(state.monthlySchedule, date);
  const active = goals.filter(
    (goal) => !(g.dailyDay === today && g.claimedDailyTasks.includes(goal.id)),
  );
  const ready = active.filter((goal) => webGoalState(g, goal, date).complete);
  const pending = active.filter((goal) => !webGoalState(g, goal, date).complete);
  assert.deepEqual(ready.map((goal) => goal.id), ["tap_time", "good_care"]);
  assert.deepEqual(pending.map((goal) => goal.id), ["shop_visit", "wellness"]);
});

test("claim-all dispatch sequence credits gift and ready goals exactly once", () => {
  const { state, date, today } = claimableDayState();
  const goals = goalsForDay(state.monthlySchedule, date);
  const ready = goals.filter((goal) => webGoalState(state.game, goal, date).complete);
  const giftTreats = 150 + 25 + level(state.game) * 10; // streak restarts at 1.
  const goalTreats = ready.reduce((sum, goal) => sum + goal.rewardTreats, 0);

  let s = transition(state, { type: "daily", epochDay: today, now: NOW });
  assert.match(s.notice, /^🎁 Daily reward collected/);
  for (const goal of ready)
    s = transition(s, { type: "claimDailyGoal", goalId: goal.id, now: NOW });

  assert.deepEqual(s.game.claimedDailyTasks, ["tap_time", "good_care"]);
  assert.equal(s.game.dailyStreak, 1);
  assert.equal(s.game.treats, giftTreats + goalTreats);
  assert.equal(s.game.bones, 2 + ready.length); // gift 2, each goal 1.
  assert.equal(s.game.pupCoins, 3 + ready.length); // gift 3, each goal 1.

  // Replaying the same sequence (e.g. a second tap before re-render) is a
  // no-op: every claim rejects as already claimed and nothing double-credits.
  const before = { ...s.game };
  let again = transition(s, { type: "daily", epochDay: today, now: NOW });
  for (const goal of ready)
    again = transition(again, { type: "claimDailyGoal", goalId: goal.id, now: NOW });
  assert.equal(again.game.treats, before.treats);
  assert.equal(again.game.bones, before.bones);
  assert.equal(again.game.pupCoins, before.pupCoins);
  assert.deepEqual(again.game.claimedDailyTasks, before.claimedDailyTasks);
});
