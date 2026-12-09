import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { freshGame } from "../src/native/src/engine/game.js";
import {
  upgradeBranchesForShopTab,
  prestigeBranches,
  skillNodeNeeds,
} from "../src/native/src/engine/shopV6.js";
import { initialState, transition } from "../src/native/src/state/reducer.js";

const ids = (list) => list.map((x) => x.id);

test("shop upgrades tab groups the chains without rarity nodes", () => {
  const groups = upgradeBranchesForShopTab("upgrades");
  assert.deepEqual(
    groups.map((g) => g.branch),
    ["click", "auto"],
  );
  assert.deepEqual(ids(groups[0].upgrades), ["better_treats", "golden_bowl"]);
  assert.deepEqual(ids(groups[1].upgrades), ["chew_toy", "playmate"]);
});

test("shop tickets tab continues the chains and adds the side branch", () => {
  const groups = upgradeBranchesForShopTab("tickets");
  assert.deepEqual(
    groups.map((g) => g.branch),
    ["click", "auto", "tickets"],
  );
  assert.deepEqual(ids(groups[0].upgrades), [
    "puppy_power",
    "legendary_snacks",
  ]);
  assert.deepEqual(ids(groups[1].upgrades), [
    "dog_park_crew",
    "treat_factory",
  ]);
  assert.deepEqual(ids(groups[2].upgrades), [
    "lucky_collar",
    "training_whistle",
  ]);
  assert.deepEqual(upgradeBranchesForShopTab("coins"), []);
});

test("prestige branches render root, follow-ons, capstone in order", () => {
  const branches = prestigeBranches();
  assert.deepEqual(
    branches.map((b) => b.branch),
    ["tap", "auto", "shop", "ticket"],
  );
  for (const branch of branches) assert.equal(branch.nodes.length, 4);
  const tap = ids(branches[0].nodes);
  assert.equal(tap[0], "TAP_TRAINING");
  assert.deepEqual(new Set(tap.slice(1, 3)), new Set(["COMBO_KEEPER", "CRIT"]));
  assert.equal(tap[3], "GOLDEN_PAW");
  assert.equal(branches[0].nodes[3].capstone, true);
});

test("skillNodeNeeds names the unmet prerequisites for the lock label", () => {
  const g = freshGame();
  assert.deepEqual(skillNodeNeeds(g, "TAP_TRAINING"), []);
  const keeper = skillNodeNeeds(g, "COMBO_KEEPER");
  assert.equal(keeper.length, 1);
  assert.equal(keeper[0].id, "TAP_TRAINING");
  assert.equal(keeper[0].rank, 3);
  assert.equal(keeper[0].title, "Tap Training");
  g.prestigeSkills.TAP_TRAINING = 3;
  assert.deepEqual(skillNodeNeeds(g, "COMBO_KEEPER"), []);
  const paw = skillNodeNeeds(g, "GOLDEN_PAW");
  assert.deepEqual(
    paw.map((n) => n.id).sort(),
    ["COMBO_KEEPER", "CRIT"],
  );
});

test("reducer skill action buys tree nodes and roots through one path", () => {
  const s = initialState();
  s.ready = true;
  s.game.skillPoints = 10;
  s.game.prestigeSkills.TAP_TRAINING = 3;
  const bought = transition(s, { type: "skill", skill: "COMBO_KEEPER" });
  assert.equal(bought.game.skillTree.COMBO_KEEPER, 1);
  assert.equal(bought.game.skillPoints, 9);
  const fresh = initialState();
  fresh.ready = true;
  const root = transition(fresh, {
    type: "skill",
    skill: "AUTO_TRAINING",
  });
  assert.equal(root.game.prestigeSkills.AUTO_TRAINING, 0); // no points yet
  const s2 = initialState();
  s2.ready = true;
  s2.game.skillPoints = 5;
  const root2 = transition(s2, { type: "skill", skill: "AUTO_TRAINING" });
  assert.equal(root2.game.prestigeSkills.AUTO_TRAINING, 1);
  assert.equal(root2.game.skillPoints, 4);
});

test("reducer skill action refuses a locked tree node", () => {
  const s = initialState();
  s.ready = true;
  s.game.skillPoints = 10;
  const out = transition(s, { type: "skill", skill: "CRIT" });
  assert.equal(out.game.skillTree.CRIT, 0);
  assert.equal(out.game.skillPoints, 10);
  assert.match(out.notice, /locked/i);
});

test("reducer skillRespec refunds the tree and respects the prestige gate", () => {
  const s = initialState();
  s.ready = true;
  s.game.prestigeSkills.TAP_TRAINING = 3;
  s.game.skillTree.COMBO_KEEPER = 1;
  const blocked = transition(s, { type: "skillRespec" });
  assert.equal(blocked.game.skillTree.COMBO_KEEPER, 1); // prestigeCount 0
  s.game.prestigeCount = 1;
  s.game.skillPoints = 0;
  const done = transition(s, { type: "skillRespec" });
  assert.equal(done.game.skillTree.COMBO_KEEPER, 0);
  assert.equal(done.game.prestigeSkills.TAP_TRAINING, 0);
  assert.equal(done.game.skillPoints, 5); // 4 for root ranks + 1 follow-on
});

test("screens render the tree and wire the respec action", () => {
  const app = readFileSync(
    new URL("../src/native/App.jsx", import.meta.url),
    "utf8",
  );
  assert.match(app, /upgradeBranchesForShopTab\(shopTab\)/);
  assert.match(app, /prestigeBranches\(\)/);
  assert.match(app, /Needs \{prereqName\} rank 1/);
  assert.match(app, /canBuySkillNode\(g,node\.id\)/);
  assert.match(app, /type:'skillRespec'/);
  assert.doesNotMatch(app, /PRESTIGE_SKILLS\.map/);
  const useGame = readFileSync(
    new URL("../src/native/src/state/useGame.js", import.meta.url),
    "utf8",
  );
  assert.match(useGame, /"skill","skillRespec"/);
  const crossPlay = readFileSync(
    new URL(
      "../supabase/functions/pup-web-auth/crossPlay.ts",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(crossPlay, /"skill","skillRespec"/);
});
