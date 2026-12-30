import {puppyWeights} from '../../supabase/functions/_shared/puppy-rarity.ts';
import {CASINO_PUPPY_POOL} from '../../supabase/functions/_shared/beta-casino-rewards.ts';
export const rarityLabels={common:'Common',uncommon:'Uncommon',rare:'Rare',epic:'Epic',legendary:'Legendary',unobtainable:'Unobtainable'};
export const rarityOrder=Object.keys(rarityLabels);
export const unlockText=row=>{
 if(!row)return 'Ownership retained';
 if(row.rarity==='unobtainable')return 'Unavailable through gameplay';
 const sources={event:'Seasonal event',code:'Puppy Code',community:'Community reward'};
 if(sources[row.acquisition])return sources[row.acquisition];
 if(['classic','golden','spotty','poodle'].includes(row.puppy_id))return 'Starter puppy';
 if(['test_v1_crash_dummy','test_v2_crash_dummy'].includes(row.puppy_id))return 'Free test puppy';
 return CASINO_PUPPY_POOL.includes(row.puppy_id)?'Casino puppy reward':'No standard reward currently available';
};
// Species policy text, extended with per-account purchased-copy state
// when the caller knows it (copy={bound,tradeable} from the Ko-fi ledger).
export const transferText=(row,copy)=>{
 if(copy?.bound&&copy?.tradeable)
  return 'Bound copy + tradeable copy · Bought copy can\'t be traded or gifted';
 if(copy?.bound)
  return 'Account-bound · Bought on Ko-fi · Can\'t be traded or gifted';
 if(!row)return '';
 return row.bound?'Account-bound':[
  row.giftable?'Giftable':'Gifting restricted',row.tradeable?'Tradeable':'Trading restricted'
 ].join(' · ');
};
export function collectionStats(rows,owned){
 const count=items=>items.filter(p=>owned.includes(p.puppy_id)).length;
 const regular=rows.filter(p=>p.rarity!=='unobtainable');
 const special=rows.filter(p=>p.rarity==='unobtainable');
 // Headline completion covers the full published catalog the page displays
 // (including Unobtainable puppies, which some players do own); the
 // collectible/Unobtainable split stays as the breakdown so the figures
 // cannot read as contradicting the "N of N puppies" count beside them.
 if(!rows.length)return 'No puppies in the catalog yet';
 return Math.round(100*count(rows)/rows.length)+'% complete'+
  ' · '+count(rows)+' / '+rows.length+' collected'+
  ' · '+count(regular)+' / '+regular.length+' collectible'+
  ' · '+count(special)+' / '+special.length+' Unobtainable';
}
export function poolOdds(pool){
 const present=Object.entries(puppyWeights).filter(([tier])=>pool.some(p=>p.rarity===tier));
 const total=present.reduce((sum,[,w])=>sum+w,0);
 return present.map(([tier,w])=>rarityLabels[tier]+' '+Number((100*w/total).toFixed(1))+'%').join(' · ');
}
