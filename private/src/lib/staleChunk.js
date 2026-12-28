// Stale-chunk recovery (Mark, 2026-12-28: /account/admin crash screen +
// blank /legal after a day of deploys). A long-lived tab holds the
// previous build's index; its lazy chunks (admin, legal, chat, ...) no
// longer exist on the server, so the dynamic import fails — or resolves
// to a module with no default export, which React.lazy surfaces as
// "Cannot read properties of undefined (reading 'default')". One fresh
// reload picks up the new index instead of leaving the player stuck.
//
// The reload guard is a 60s cooldown, NOT once-per-session: on a day
// with many deploys the old once-ever flag was consumed by the first
// stale chunk, and every later deploy crashed the same tab for real.
export const CHUNK_ERROR=/dynamically imported module|Loading chunk|Importing a module script failed|Failed to load module script|error loading dynamically imported module|reading 'default'/i;

export function isStaleChunkError(message){
 return CHUNK_ERROR.test(String(message||""));
}

const RELOAD_KEY="puppy-chunk-reload";
export const STALE_CHUNK_RELOAD_COOLDOWN_MS=60000;

// Returns true (and records the attempt) when a reload may proceed.
// The legacy flag value "1" parses as an ancient timestamp, so tabs
// that already consumed the old once-ever reload recover immediately.
export function claimStaleChunkReload(now=Date.now(),storage=globalThis.sessionStorage){
 try{
  const last=Number(storage?.getItem(RELOAD_KEY))||0;
  if(last&&now-last<STALE_CHUNK_RELOAD_COOLDOWN_MS)return false;
  storage?.setItem(RELOAD_KEY,String(now));
  return true;
 }catch{
  return true;
 }
}
