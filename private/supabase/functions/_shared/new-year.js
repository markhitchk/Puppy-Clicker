// New Year 2027 Paw Drop — rolling release by each player's local
// timezone (Mark, 2026-12-28). Pure/injectable so the web page, the
// Vercel API and tests share one definition of every window. The SQL
// migration mirrors these windows server-side; the client timezone is
// only ever a claim about which local midnight applies, and the reward
// is once per account, so spoofing a zone can only claim early, never
// claim more. Christmas stays UTC and is untouched by this module.

export const NEW_YEAR_TREATS = 2027;
export const GOLDEN_PAW_HUNT_COUNT = 7;
export const GOLDEN_PAW_HUNT_TREATS = 270;

export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== "string" || !timeZone || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function localTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

// Wall-clock parts of an instant in a zone, as numbers.
export function zonedParts(now, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(now));
  const out = {};
  for (const part of parts) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  return out; // {year, month, day, hour, minute, second}
}

const pad = (n) => String(n).padStart(2, "0");
export const localDateKey = (now, timeZone) => {
  const p = zonedParts(now, timeZone);
  return p.year + "-" + pad(p.month) + "-" + pad(p.day);
};

// Instant (epoch ms) of a wall-clock time in a zone. Iterates the zone
// offset twice, which converges for every real zone (January has no DST
// transitions in the zones that observe it, and the iteration is exact
// even where an offset shift lands inside the window).
export function zonedTimeToUtc({ year, month, day, hour = 0, minute = 0, second = 0 }, timeZone) {
  let guess = Date.UTC(year, month - 1, day, hour, minute, second);
  for (let i = 0; i < 3; i++) {
    const p = zonedParts(guess, timeZone);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const diff = Date.UTC(year, month - 1, day, hour, minute, second) - asUtc;
    if (!diff) break;
    guess += diff;
  }
  return guess;
}

// Every rolling window for one zone, as instants.
export function newYearWindows(timeZone) {
  const at = (year, month, day) => zonedTimeToUtc({ year, month, day }, timeZone);
  return {
    decorStart: at(2026, 12, 31),        // fireworks decor + chip + accessories open
    huntStart: at(2026, 12, 31),         // Golden Paw Hunt opens
    huntEnd: at(2027, 1, 2),             // hunt closes end of Jan 1 local
    midnight: at(2027, 1, 1),            // the player's midnight: claim opens
    claimEnd: at(2027, 1, 3),            // claim closes end of Jan 2 local
    accessoryEnd: at(2027, 1, 3),        // free accessories close end of Jan 2 local
  };
}

export function newYearPhase(now, timeZone) {
  const w = newYearWindows(timeZone);
  if (now < w.decorStart) return "upcoming";
  if (now < w.midnight) return "eve";
  if (now < w.claimEnd) return "open";
  return "ended";
}

export const claimOpen = (now, timeZone) => {
  const w = newYearWindows(timeZone);
  return now >= w.midnight && now < w.claimEnd;
};
export const huntOpen = (now, timeZone) => {
  const w = newYearWindows(timeZone);
  return now >= w.huntStart && now < w.huntEnd;
};
export const decorOn = (now, timeZone) => {
  const w = newYearWindows(timeZone);
  return now >= w.decorStart && now < w.claimEnd;
};
export const accessoriesOpen = (now, timeZone) => {
  const w = newYearWindows(timeZone);
  return now >= w.decorStart && now < w.accessoryEnd;
};
// Nav link shows from Dec 28 local so players find the countdown early.
export const navVisible = (now, timeZone) =>
  now >= zonedTimeToUtc({ year: 2026, month: 12, day: 28 }, timeZone) &&
  now < newYearWindows(timeZone).claimEnd;

export function countdownParts(now, timeZone) {
  const target = newYearWindows(timeZone).midnight;
  const left = Math.max(0, target - now);
  return {
    target,
    done: left === 0,
    days: Math.floor(left / 86400000),
    hours: Math.floor(left / 3600000) % 24,
    minutes: Math.floor(left / 60000) % 60,
    seconds: Math.floor(left / 1000) % 60,
  };
}
