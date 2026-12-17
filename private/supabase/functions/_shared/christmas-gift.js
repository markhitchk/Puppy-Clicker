import {availableAdventDoors} from './advent-calendar.js';
// Christmas Day choice gift, shared by the website and pup-web-auth.
// Server callers must supply server time; the browser only displays state.
//
// The choice opens at midnight Pacific on Christmas Day and stays open
// through December 31 Pacific, so players who are away for the holiday
// still get to pick. The queued gift itself lands in the reward inbox and
// does not expire. One choice per Pup Account, enforced in Postgres by the
// unique (account_uuid, source, source_key) inbox row.
export const CHRISTMAS_GIFT_START=Date.UTC(2026,11,25,8); // Dec 25, 00:00 PST
export const CHRISTMAS_GIFT_END=Date.UTC(2027,0,1,8); // Jan 1, 00:00 PST
export const CHRISTMAS_GIFT_KEY='web_christmas_2026_gift_v1';
export const CHRISTMAS_GIFT_PUPPIES=Object.freeze([
 Object.freeze({id:'v2_elf',name:'Elf',asset:'v2_elf',
  description:'Tiny helper with big Christmas energy.'}),
 Object.freeze({id:'v2_reindeer',name:'Reindeer',asset:'v2_reindeer',
  description:'Antlers up and sleigh-team ready.'})
]);
export function christmasGiftPuppy(id){
 return CHRISTMAS_GIFT_PUPPIES.find(p=>p.id===id)||null;
}
export function christmasGiftPhase(now){
 return now<CHRISTMAS_GIFT_START?'upcoming':now>=CHRISTMAS_GIFT_END?'ended':'active';
}

// What the in-game Play banner should say right now, or null for no
// banner. The Elf/Reindeer choice outranks unopened Advent doors once
// it opens; owning both puppies (or having already chosen) falls back
// to the doors. Guests pass empty claims/owned and see the full count,
// which is the point: the banner is how players find the event.
export function christmasBannerState({now,adventClaims:claims,christmasGiftChoice,unlockedPuppies,enabled}){
 if(!enabled||!Number.isFinite(now))return null;
 const owned=Array.isArray(unlockedPuppies)?unlockedPuppies:[];
 if(christmasGiftPhase(now)==='active'&&!christmasGiftPuppy(christmasGiftChoice)
  &&!CHRISTMAS_GIFT_PUPPIES.every(p=>owned.includes(p.id)))
  return {kind:'gift'};
 const doors=availableAdventDoors(claims,now).length;
 return doors>0?{kind:'advent',count:doors}:null;
}
