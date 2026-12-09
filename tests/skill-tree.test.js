import { test } from "node:test";
import assert from "node:assert/strict";
import {
  freshGame,
  sanitizeGame,
  UPGRADES,
  SKILL_TREE,
  PRESTIGE_TREE_NODES,
  UPGRADE_PREREQUISITES,
  cost,
  ticketCost,
  ticketShopCost,
  purchase,
  tap,
  passive,
  claimDailyReward,
  buyUpgradeTicket,
  buyPrestigeSkill,
  buySkillNode,
  skillNodeRank,
  skillNodeCost,
  skillNodeUnlocked,
  prestigeTreePointsSpent,
  respecPrestigeTree,
  prestige,
} from "../src/native/src/engine/game.js";
import {
  upgradeOffer,
  ticketShopOffer,
  canBuySkillNode,
} from "../src/native/src/engine/shopV6.js";

const byId = (id) => UPGRADES.find((u) => u.id === id);
const rich = (g) => {
  g.treats = 10_000_000;
  g.bones = 10_000;
  for (const r of ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"])
    g.ticketInventory[r] = 100;
  return g;
};
const zeroTree = () =>
  Object.fromEntries(
    PRESTIGE_TREE_NODES.filter((n) => n.store === "tree").map((n) => [n.id, 0]),
  );

test("skill tree shape: 10 upgrade nodes + 16 prestige nodes", () => {
  assert.equal(SKILL_TREE.length, 26);
  assert.equal(SKILL_TREE.filter((n) => n.kind === "upgrade").length, 10);
  assert.equal(SKILL_TREE.filter((n) => n.kind === "prestige").length, 16);
  assert.equal(PRESTIGE_TREE_NODES.filter((n) => n.capstone).length, 4);
  assert.deepEqual(UPGRADE_PREREQUISITES, {
    golden_bowl: "better_treats",
    puppy_power: "golden_bowl",
    legendary_snacks: "puppy_power",
    playmate: "chew_toy",
    dog_park_crew: "playmate",
    treat_factory: "dog_park_crew",
  });
  // Side branch keeps no prerequisite (gated by rarity tickets instead).
  assert.equal(UPGRADE_PREREQUISITES.lucky_collar, undefined);
  assert.equal(UPGRADE_PREREQUISITES.training_whistle, undefined);
});

test("legacy save without skillTree computes identical stats", () => {
  const legacy = {
    upgrades: {
      better_treats: 10,
      golden_bowl: 4,
      chew_toy: 7,
      playmate: 2,
      lucky_collar: 3,
    },
    prestigeSkills: {
      TAP_TRAINING: 2,
      AUTO_TRAINING: 1,
      SMART_SHOPPER: 3,
      TICKET_SENSE: 4,
    },
  };
  const a = sanitizeGame(legacy);
  const b = sanitizeGame({ ...legacy, skillTree: zeroTree() });
  // Hand-computed legacy formulas:
  // clickPower = 1 + (1+2)*10 + (5+2)*4 + (3+2)*3 = 74
  // activeBonus = (1+1)*7 + (5+1)*2 = 26
  assert.equal(a.clickPower, 74);
  assert.equal(a.activeBonus, 26);
  assert.equal(a.clickPower, b.clickPower);
  assert.equal(a.activeBonus, b.activeBonus);
  assert.equal(cost(a, byId("better_treats")), cost(b, byId("better_treats")));
  assert.equal(cost(a, byId("golden_bowl")), cost(b, byId("golden_bowl")));
  // TICKET_SENSE 4: base 2 + floor(3/3) = 3, minus 2 = 1.
  assert.equal(ticketCost(a, byId("lucky_collar")), 1);
  assert.deepEqual(a.skillTree, zeroTree());
});

test("skillTree normalizer caps ranks and drops unknown nodes", () => {
  const g = sanitizeGame({
    skillTree: { CRIT: 99, GOLDEN_PAW: 7, COMBO_KEEPER: -2, BOGUS_NODE: 5 },
  });
  assert.equal(g.skillTree.CRIT, 3);
  assert.equal(g.skillTree.GOLDEN_PAW, 1);
  assert.equal(g.skillTree.COMBO_KEEPER, 0);
  assert.equal("BOGUS_NODE" in g.skillTree, false);
});

test("upgrade prerequisites gate new purchases, chain in cost order", () => {
  const g = rich(freshGame());
  assert.equal(purchase(g, byId("golden_bowl")), false);
  assert.equal(purchase(g, byId("better_treats")), true);
  assert.equal(purchase(g, byId("golden_bowl")), true);
  assert.equal(purchase(g, byId("legendary_snacks")), false); // puppy_power missing
  assert.equal(purchase(g, byId("puppy_power")), true);
  assert.equal(purchase(g, byId("legendary_snacks")), true);
  const h = rich(freshGame());
  assert.equal(purchase(h, byId("playmate")), false);
  assert.equal(purchase(h, byId("chew_toy")), true);
  assert.equal(purchase(h, byId("playmate")), true);
});

test("ticket side branch has no chain prerequisite", () => {
  const g = rich(freshGame());
  assert.equal(purchase(g, byId("lucky_collar")), true);
  assert.equal(purchase(g, byId("training_whistle")), true);
});

test("legacy ownership is grandfathered past an unmet prerequisite", () => {
  const g = rich(freshGame());
  g.upgrades.puppy_power = 2; // owned, but golden_bowl is 0
  assert.equal(purchase(g, byId("puppy_power")), true);
  assert.equal(g.upgrades.puppy_power, 3);
  // The owned puppy_power satisfies legendary_snacks' prerequisite...
  assert.equal(purchase(g, byId("legendary_snacks")), true);
  // ...but golden_bowl (unowned, prerequisite better_treats unmet) is locked.
  assert.equal(purchase(g, byId("golden_bowl")), false);
});

test("upgradeOffer reports the tree lock", () => {
  const g = rich(freshGame());
  const locked = upgradeOffer(g, "golden_bowl");
  assert.equal(locked.locked, true);
  assert.equal(locked.canBuy, false);
  purchase(g, byId("better_treats"));
  const open = upgradeOffer(g, "golden_bowl");
  assert.equal(open.locked, false);
  assert.equal(open.canBuy, true);
});

test("prestige follow-ons need root rank 3 and use the shared cost curve", () => {
  const g = freshGame();
  g.skillPoints = 30;
  assert.equal(buySkillNode(g, "COMBO_KEEPER"), false);
  assert.equal(skillNodeUnlocked(g, "COMBO_KEEPER"), false);
  buyPrestigeSkill(g, "TAP_TRAINING");
  buyPrestigeSkill(g, "TAP_TRAINING");
  buyPrestigeSkill(g, "TAP_TRAINING"); // costs 1+1+2 = 4, rank 3
  assert.equal(g.skillPoints, 26);
  assert.equal(skillNodeUnlocked(g, "COMBO_KEEPER"), true);
  assert.equal(skillNodeCost(g, "COMBO_KEEPER"), 1);
  assert.equal(buySkillNode(g, "COMBO_KEEPER"), true);
  assert.equal(buySkillNode(g, "COMBO_KEEPER"), true);
  assert.equal(skillNodeCost(g, "COMBO_KEEPER"), 2);
  assert.equal(buySkillNode(g, "COMBO_KEEPER"), true);
  assert.equal(buySkillNode(g, "COMBO_KEEPER"), false); // max rank 3
  assert.equal(g.skillPoints, 26 - 1 - 1 - 2);
});

test("capstone needs both follow-ons and costs 3 points", () => {
  const g = freshGame();
  g.skillPoints = 30;
  g.prestigeSkills.TAP_TRAINING = 3;
  assert.equal(buySkillNode(g, "GOLDEN_PAW"), false);
  buySkillNode(g, "COMBO_KEEPER");
  assert.equal(buySkillNode(g, "GOLDEN_PAW"), false); // CRIT still 0
  buySkillNode(g, "CRIT");
  assert.equal(skillNodeCost(g, "GOLDEN_PAW"), 3);
  assert.equal(buySkillNode(g, "GOLDEN_PAW"), true);
  assert.equal(g.skillTree.GOLDEN_PAW, 1);
  assert.equal(buySkillNode(g, "NOPE"), false);
  // Roots still buy through the same entry point.
  assert.equal(buySkillNode(g, "AUTO_TRAINING"), true);
  assert.equal(canBuySkillNode(g, "AUTO_TRAINING"), true);
});

test("Combo Keeper extends the combo window", () => {
  const plain = freshGame();
  tap(plain, 10_000, () => 0.5);
  tap(plain, 11_200, () => 0.5); // 1200ms gap > 900ms window
  assert.equal(plain.combo, 1);
  const g = freshGame();
  g.skillTree.COMBO_KEEPER = 3; // window 1500ms
  tap(g, 10_000, () => 0.5);
  tap(g, 11_200, () => 0.5);
  assert.equal(g.combo, 2);
});

test("Crit multiplies tap treats by 5, Golden Paw by 10", () => {
  const g = freshGame();
  g.skillTree.CRIT = 3; // 9% chance; rng 0.05 crits
  tap(g, 10_000, () => 0.05);
  assert.equal(g.treats, 10); // (1 click + 1 care) * 5
  const plain = freshGame();
  plain.skillTree.CRIT = 3;
  tap(plain, 10_000, () => 0.5);
  assert.equal(plain.treats, 2);
  const paw = freshGame();
  paw.skillTree.CRIT = 3;
  paw.skillTree.GOLDEN_PAW = 1;
  tap(paw, 10_000, () => 0.05);
  assert.equal(paw.treats, 20); // (1 + 1) * 10
});

test("Pack Leader doubles the 10-tap bonus at combo 25+", () => {
  const g = freshGame();
  g.skillTree.PACK_LEADER = 1;
  g.activeBonus = 10;
  g.legitimateTaps = 9;
  g.totalTaps = 9;
  g.combo = 24;
  g.lastTapMs = 9_900;
  tap(g, 10_000, () => 0.5);
  assert.equal(g.combo, 25);
  assert.equal(g.treats, 22); // 1 + 1 care + 10*2 bonus
  const plain = freshGame();
  plain.activeBonus = 10;
  plain.legitimateTaps = 9;
  plain.totalTaps = 9;
  plain.combo = 24;
  plain.lastTapMs = 9_900;
  tap(plain, 10_000, () => 0.5);
  assert.equal(plain.treats, 12);
});

test("Treat Machine scales the derived active bonus", () => {
  const a = sanitizeGame({ upgrades: { chew_toy: 10 } });
  assert.equal(a.activeBonus, 10);
  const b = sanitizeGame({
    upgrades: { chew_toy: 10 },
    skillTree: { TREAT_MACHINE: 3 },
  });
  assert.equal(b.activeBonus, 13); // floor(10 * 1.3)
});

test("Nap Time pays bounded offline treats only with ranks", () => {
  const g = freshGame();
  g.activeBonus = 100;
  passive(g, 3_600);
  assert.equal(g.treats, 0); // legacy behavior at rank 0
  g.skillTree.NAP_TIME = 3;
  passive(g, 3_600);
  assert.equal(g.treats, 5_400); // 3600 * 100 * 0.005 * 3
  const h = freshGame();
  h.activeBonus = 100;
  h.skillTree.NAP_TIME = 3;
  passive(h, 100_000); // elapsed capped at 8h
  assert.equal(h.treats, 43_200);
});

test("Lucky Nose raises drop rate, Rarity Sense improves the roll", () => {
  const nose = freshGame();
  nose.skillTree.LUCKY_NOSE = 3; // denominator 380
  assert.equal(tap(nose, 10_000, () => 0.002), "COMMON");
  const plain = freshGame();
  assert.equal(tap(plain, 10_000, () => 0.002), null); // floor(0.002*500)=1
  const seq = [0, 0.77];
  const rng = () => (seq.length ? seq.shift() : 0.5);
  const sense = freshGame();
  sense.skillTree.RARITY_SENSE = 3; // roll 7700 + 600 = 8300
  assert.equal(tap(sense, 10_000, rng), "UNCOMMON");
  const seq2 = [0, 0.77];
  const plain2 = freshGame();
  assert.equal(
    tap(plain2, 10_000, () => (seq2.length ? seq2.shift() : 0.5)),
    "COMMON",
  );
});

test("Bulk Buyer and Bargain Hound stack into upgrade costs", () => {
  const g = freshGame();
  assert.equal(cost(g, byId("better_treats")), 35);
  g.skillTree.BULK_BUYER = 3;
  g.skillTree.BARGAIN_HOUND = 1; // discount 100-9-10 = 81
  assert.equal(cost(g, byId("better_treats")), 28); // floor(35*81/100)
});

test("Bargain Finder discounts the Pup Coin ticket shop", () => {
  assert.equal(ticketShopCost("COMMON", 0), 250);
  assert.equal(ticketShopCost("COMMON", 0, 15), 212); // floor(250*85/100)
  const g = freshGame();
  g.pupCoins = 1_000;
  g.skillTree.BARGAIN_FINDER = 3;
  assert.equal(ticketShopOffer(g, "COMMON").price, 212);
  assert.equal(buyUpgradeTicket(g, "COMMON"), true);
  assert.equal(g.pupCoins, 788);
  assert.equal(g.ticketInventory.COMMON, 1);
});

test("Streak Saver bridges exactly one missed day", () => {
  const g = freshGame();
  g.skillTree.STREAK_SAVER = 1;
  assert.equal(claimDailyReward(g, 100), true);
  assert.equal(g.dailyStreak, 1);
  assert.equal(claimDailyReward(g, 102), true);
  assert.equal(g.dailyStreak, 2);
  const plain = freshGame();
  claimDailyReward(plain, 100);
  claimDailyReward(plain, 102);
  assert.equal(plain.dailyStreak, 1);
  const g2 = freshGame();
  g2.skillTree.STREAK_SAVER = 1;
  claimDailyReward(g2, 100);
  claimDailyReward(g2, 103); // two missed days: still resets
  assert.equal(g2.dailyStreak, 1);
});

test("prestige keeps the whole tree and resets upgrades as before", () => {
  const g = freshGame();
  g.lifetimeTreats = 50_000;
  g.upgrades.better_treats = 5;
  g.prestigeSkills.TAP_TRAINING = 2;
  g.skillTree.CRIT = 2;
  assert.equal(prestige(g), true);
  assert.equal(g.upgrades.better_treats, 0);
  assert.equal(g.prestigeSkills.TAP_TRAINING, 2);
  assert.equal(g.skillTree.CRIT, 2);
});

test("respec refunds every prestige-branch point and nothing else", () => {
  const g = freshGame();
  g.prestigeSkills.TAP_TRAINING = 3;
  g.skillTree.COMBO_KEEPER = 2;
  g.skillTree.CRIT = 1;
  g.skillTree.GOLDEN_PAW = 1;
  assert.equal(prestigeTreePointsSpent(g), 4 + 2 + 1 + 3);
  assert.equal(respecPrestigeTree(g), false); // no prestige yet
  g.prestigeCount = 1;
  g.skillPoints = 0;
  g.upgrades.better_treats = 2;
  g.clickPower = 99;
  assert.equal(respecPrestigeTree(g), true);
  assert.equal(g.skillPoints, 10);
  assert.equal(g.prestigeSkills.TAP_TRAINING, 0);
  assert.deepEqual(g.skillTree, zeroTree());
  assert.equal(g.upgrades.better_treats, 2); // upgrades untouched
  assert.equal(g.clickPower, 3); // 1 + (1+0)*2 with skills reset
  assert.equal(skillNodeRank(g, "CRIT"), 0);
});
