import {freshGame,sanitizeGame} from '../engine/game.js';
import {validBlackjackState} from '../engine/blackjack.js';
import {checksum} from '../../../storage/playerCache.js';

export const GUEST_SAVE_KEY='puppy-clicker:react-native:guest:v1';
const cleanGame=game=>{
  const clean=sanitizeGame(game);
  if(clean.casinoRound&&!validBlackjackState(clean.casinoRound))clean.casinoRound=null;
  return clean;
};
export const serializeGuestSave=game=>
  JSON.stringify({kind:'guest-only',schema:1,game:cleanGame(game),savedAt:Date.now()});
export function parseGuestSave(raw){
  if(typeof raw!=='string'||raw.length>1000000)return freshGame();
  try{
    const envelope=JSON.parse(raw);
    if(envelope?.kind!=='guest-only'||envelope?.schema!==1||!envelope?.game||typeof envelope.game!=='object')return freshGame();
    return cleanGame(envelope.game);
  }catch{return freshGame();}
}
// --- Guest save v2: dual-slot A/B with checksum -------------------------
// Each save writes the inactive slot and flips `active`; a corrupt or
// torn newest slot falls back to the last good slot instead of wiping
// guest progress. The v1 key is kept as a rollback mirror (see
// saveGuestSaveV2) so rolling back to a v1 build loses nothing.
const slotFor=(game,now)=>{
  const clean=cleanGame(game);
  return {game:clean,savedAt:now,checksum:checksum(JSON.stringify(clean))};
};
const validSlot=slot=>Boolean(slot&&typeof slot==='object'&&slot.game&&
  typeof slot.game==='object'&&Number.isFinite(slot.savedAt)&&
  slot.checksum===checksum(JSON.stringify(slot.game)));
export function guestSaveV2Value(game,previous=null,now=Date.now()){
  const slots={a:validSlot(previous?.slots?.a)?previous.slots.a:null,
    b:validSlot(previous?.slots?.b)?previous.slots.b:null};
  const active=previous?.active==='a'?'b':'a';
  slots[active]=slotFor(game,now);
  return {kind:'guest-only',schema:2,active,slots};
}
export function parseGuestSaveValue(value){
  if(!value||typeof value!=='object')return null;
  if(value.schema===1&&value.game)return cleanGame(value.game); // migrated v1
  if(value.schema!==2)return null;
  const order=value.active==='b'?['b','a']:['a','b'];
  for(const name of order){
    const slot=value.slots?.[name];
    if(validSlot(slot))return cleanGame(slot.game);
  }
  return null;
}
export async function loadGuestSaveV2(cache){
  const value=await cache.get('guestSave',{fallback:null});
  return parseGuestSaveValue(value);
}
export async function saveGuestSaveV2(cache,game,{legacyStorage=null,now=Date.now()}={}){
  const previous=await cache.get('guestSave',{fallback:null});
  const value=guestSaveV2Value(game,previous,now);
  await cache.set('guestSave',value);
  // Rollback mirror: a v1 build reads only the legacy key.
  if(legacyStorage){
    try{await legacyStorage.set(GUEST_SAVE_KEY,serializeGuestSave(game));}catch{}
  }
  return value;
}
