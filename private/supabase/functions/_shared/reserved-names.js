// Reserved official names (Tier C system-account protection, 2026-12-29).
// One pure module shared by Edge Functions (Deno), the Vercel api/ layer,
// and node tests — same pattern as _shared/new-year.js.
//
// Normalization is case- and separator-insensitive: "Puppy_Clicker",
// "puppy-clicker", "PUPPY CLICKER" and "puppyclicker" all collapse to the
// same key, so lookalikes cannot slip through punctuation. Equality after
// normalization is the rule; longer names that merely contain a reserved
// word (e.g. "systemfan") stay allowed.
//
// Existing owners are exempt BY IDENTITY at each call site (the account
// that already holds the name keeps it); never exempt by name match, or
// anyone could rename into a reserved name.

export const RESERVED_NAMES = new Set([
  "system",
  "official",
  "support",
  "admin",
  "moderator",
  "staff",
  "developer",
  "pupeye",
  "puppyclicker",
  "harleytg",
]);

export function normalizeName(value) {
  if (typeof value !== "string") return "";
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function isReservedName(value) {
  const normalized = normalizeName(value);
  return normalized !== "" && RESERVED_NAMES.has(normalized);
}

// True when `next` is reserved and is not simply the name the account
// already holds (`current`). Call sites pass the loaded account's current
// username/display name so @system and harleytg keep their own names while
// every other account is blocked from taking or renaming into them.
export function isReservedNameChange(next, current) {
  if (!isReservedName(next)) return false;
  return normalizeName(next) !== normalizeName(current);
}
