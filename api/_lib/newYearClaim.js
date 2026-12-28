// Claim-time timezone sanity flag for the rolling New Year release.
// Recorded only, never a block: IP country is coarse (region/country,
// no city/GPS) and travel/VPN-free roaming is legit. The sitewide VPN
// gate is the hard check; this flag just lets staff spot zone spoofing.
const CONTINENTS_BY_COUNTRY = {
  "United States": ["America", "Pacific"],
  Canada: ["America"],
  Mexico: ["America"],
  Brazil: ["America"],
  "United Kingdom": ["Europe"],
  Ireland: ["Europe"],
  Germany: ["Europe"],
  France: ["Europe"],
  Spain: ["Europe"],
  Italy: ["Europe"],
  Netherlands: ["Europe"],
  Poland: ["Europe"],
  Sweden: ["Europe"],
  Norway: ["Europe"],
  Finland: ["Europe"],
  Denmark: ["Europe"],
  Portugal: ["Europe"],
  Greece: ["Europe"],
  Turkey: ["Europe", "Asia"],
  Russia: ["Europe", "Asia"],
  India: ["Asia"],
  Japan: ["Asia"],
  "South Korea": ["Asia"],
  China: ["Asia"],
  Singapore: ["Asia"],
  Philippines: ["Asia"],
  Indonesia: ["Asia"],
  Thailand: ["Asia"],
  Vietnam: ["Asia"],
  Australia: ["Australia", "Pacific"],
  "New Zealand": ["Pacific"],
  "South Africa": ["Africa"],
  Nigeria: ["Africa"],
  Egypt: ["Africa"],
  Argentina: ["America"],
  Chile: ["America"],
  Colombia: ["America"],
  Peru: ["America"],
};

export function timezoneCountryMismatch(timeZone, country) {
  if (!timeZone || !country) return false;
  const continents = CONTINENTS_BY_COUNTRY[country];
  if (!continents) return false;
  const continent = String(timeZone).split("/")[0];
  return !continents.includes(continent);
}
