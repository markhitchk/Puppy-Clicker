import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parkPreview } from "../src/native/src/engine/careV6.js";
import { initialState, transition } from "../src/native/src/state/reducer.js";

const app = readFileSync(new URL("../src/native/App.jsx", import.meta.url), "utf8");
const inbox = readFileSync(
  new URL("../src/native/src/components/NotificationInbox.jsx", import.meta.url),
  "utf8",
);
const inboxEngine = readFileSync(
  new URL("../src/native/src/engine/inbox.js", import.meta.url),
  "utf8",
);
const gameIcon = readFileSync(
  new URL("../src/native/src/components/GameIcon.jsx", import.meta.url),
  "utf8",
);

test("Rewards screen no longer carries the Adventures & games group", () => {
  const start = app.indexOf("function RewardsScreen");
  const end = app.indexOf("const CASINO_ART", start);
  assert.ok(start >= 0 && end > start);
  const rewards = app.slice(start, end);
  assert.doesNotMatch(rewards, /adventures/);
  assert.doesNotMatch(rewards, /Dog Park Adventure/);
  assert.doesNotMatch(rewards, /parkPreview|parkStart|parkClaim/);
  // The group title is gone from the whole game tree entry, not just moved
  // within the screen.
  assert.doesNotMatch(app, /tr\("adventures"\)/);
  // Rewards keeps its other groups.
  for (const kept of ["overview", "dailyRewards", "claimedToday", "progression", "achievements"])
    assert.match(rewards, new RegExp(`tr\\("${kept}"\\)`));
});

test("More menu lists Dog Park Adventure between Pup Care and Puppy Gacha", () => {
  assert.match(app, /\['park','fa-tree','Dog Park Adventure',''\]/);
  const care = app.indexOf("'care','fa-heart','Pup Care'");
  const park = app.indexOf("'park','fa-tree','Dog Park Adventure'");
  const gacha = app.indexOf("'gacha','fa-gem','Puppy Gacha'");
  assert.ok(care >= 0 && park > care && gacha > park);
  // The park entry is exempt from the parental-lock filter that gates the
  // gacha/casino entries (the filter only names those two ids).
  assert.match(
    app,
    /\.filter\(\(\[id\]\)=>!\(casinoLocked&&id==='casino'\)&&!\(gachaLocked&&id==='gacha'\)\)/,
  );
});

test("More menu park row reuses the live park preview and actions", () => {
  // The derivation moved to the root component (it used to live inside
  // RewardsScreen) so the menu reads the same live state.
  assert.match(app, /const park=parkPreview\(g,clock\);/);
  assert.equal(app.match(/parkPreview\(g,clock\)/g).length, 1);
  // Live status text, same Go/Away/Claim label, same dispatched actions and
  // the same read-only gating the Rewards card had.
  assert.match(app, /\{park\.detail\}/);
  assert.match(
    app,
    /disabled=\{gameplayReadOnly\|\|park\.disabled\} onPress=\{\(\)=>act\(\{type:park\.ready\?'parkClaim':'parkStart',now:Date\.now\(\)\}\)\}/,
  );
  assert.match(app, /\{gameplayReadOnly\?'View only':park\.label\}/);
});

test("park-complete notification now routes to the More menu", () => {
  assert.match(inbox, /n\.action==='parkClaim'\)\{\s*onClose\(\);onNavigate\?\.\('park'\)/);
  assert.match(app, /id==='park'\)\{setSecondary\(null\);if\(tabGroupOf\(tab\)\?\.id!=='more'\)setTab\('care'\);setMoreMenuOpen\(true\);\}/);
  assert.match(inboxEngine, /Open the More menu to collect\./);
  assert.doesNotMatch(inboxEngine, /Open Rewards/);
});

test("fa-tree is registered for the Dog Park menu icon", () => {
  assert.match(gameIcon, /import \{faTree\} from "@fortawesome\/free-solid-svg-icons\/faTree";/);
  assert.match(gameIcon, /"fa-tree":faTree/);
});

test("park start/claim flow is unchanged through the reducer", () => {
  const readyState = () => {
    const s = initialState();
    s.ready = true;
    return s;
  };
  const started = transition(readyState(), { type: "parkStart", now: 1000 });
  assert.equal(started.game.parkActive, true);
  assert.equal(started.game.energy, 80);
  assert.equal(started.game.parkReadyAtMs, 61000);

  const away = parkPreview(started.game, 1000);
  assert.equal(away.label, "Away");
  assert.equal(away.detail, "Back in 60s");
  assert.equal(away.disabled, true);

  const early = transition(started, { type: "parkClaim", now: 30000 });
  assert.equal(early.game.parkActive, true);
  assert.equal(early.notice, "Walk is not finished");

  const ready = parkPreview(started.game, 61000);
  assert.equal(ready.ready, true);
  assert.equal(ready.label, "Claim");
  assert.equal(ready.detail, "Adventure reward ready.");

  const claimed = transition(started, { type: "parkClaim", now: 61000 });
  assert.equal(claimed.game.parkActive, false);
  assert.equal(claimed.game.bond, started.game.bond + 3);

  const tired = readyState();
  tired.game.energy = 10;
  const blocked = transition(tired, { type: "parkStart", now: 1000 });
  assert.equal(blocked.game.parkActive, false);
  assert.equal(blocked.notice, "Need 20 energy, or a walk is already active");
});
