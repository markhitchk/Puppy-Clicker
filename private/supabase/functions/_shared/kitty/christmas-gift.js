// Kitty Tap variant, namespaced under _shared/kitty/ for paw-id-auth
// (ported from Kitty Tap repo _shared; Puppy's _shared twin differs).
import {availableAdventDoors} from '../advent-calendar.js';
// Christmas Day choice gift, shared by the website and cat-web-auth.
// Server callers must supply server time; the browser only displays state.
//
// The choice opens at midnight UTC on Christmas Day and stays open
// through December 31 UTC, so players who are away for the holiday
// still get to pick. The queued gift itself lands in the reward inbox and
// does not expire. One choice per Paw ID, enforced in Postgres by the
// unique (account_uuid, source, source_key) inbox row.
export const CHRISTMAS_GIFT_START=Date.UTC(2026,11,25); // Dec 25, 00:00 UTC
export const CHRISTMAS_GIFT_END=Date.UTC(2027,0,1); // Jan 1, 00:00 UTC
export const CHRISTMAS_GIFT_KEY='web_christmas_2026_gift_v1';
export const CHRISTMAS_GIFT_KITTIES=Object.freeze([
 Object.freeze({id:'v2_elf',name:'Elf Kitty',asset:'v2_elf',
  description:'A festive elf kitty who helps wrap every present twice.'}),
 Object.freeze({id:'v2_reindeer',name:'Reindeer Kitty',asset:'v2_reindeer',
  description:'A reindeer kitty with jingle bells and a very important sleigh job.'})
]);
export function christmasGiftKitty(id){
 return CHRISTMAS_GIFT_KITTIES.find(p=>p.id===id)||null;
}
export function christmasGiftPhase(now){
 return now<CHRISTMAS_GIFT_START?'upcoming':now>=CHRISTMAS_GIFT_END?'ended':'active';
}

// What the in-game Play banner should say right now, or null for no
// banner. The Christmas gift choice outranks unopened Advent doors once
// it opens; owning both kitties (or having already chosen) falls back
// to the doors. Guests pass empty claims/owned and see the full count,
// which is the point: the banner is how players find the event.
export function christmasBannerState({now,adventClaims:claims,christmasGiftChoice,unlockedKitties,enabled}){
 if(!enabled||!Number.isFinite(now))return null;
 const owned=Array.isArray(unlockedKitties)?unlockedKitties:[];
 if(christmasGiftPhase(now)==='active'&&!christmasGiftKitty(christmasGiftChoice)
  &&!CHRISTMAS_GIFT_KITTIES.every(p=>owned.includes(p.id)))
  return {kind:'gift'};
 const doors=availableAdventDoors(claims,now).length;
 return doors>0?{kind:'advent',count:doors}:null;
}
