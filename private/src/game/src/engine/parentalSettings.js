// Parental Settings — client mirror of supabase/functions/_shared/
// parental-settings.ts. Same allowlist and clamps. The server is
// authoritative: these values only drive display, optimistic game math and
// navigation. They are runtime-only state loaded from the signed-in
// account (status / cloud-save-read) at boot — never persisted into the
// game save, and sanitizeGame never accepts them from save data.
export const DEFAULT_PARENTAL_SETTINGS=Object.freeze({
 easyMode:false,
 hideDonationMessages:false,
 earningsMultiplier:1,
 priceDiscountPercent:0,
 noWaiting:false,
 lockCasino:false,
 lockGacha:false,
 pinPromptSeen:false
});
/** The "Easy Mode for Kids" preset: Casino locked, Gacha left open. */
export const PARENTAL_EASY_PRESET=Object.freeze({
 easyMode:true,
 hideDonationMessages:true,
 earningsMultiplier:10,
 priceDiscountPercent:90,
 noWaiting:true,
 lockCasino:true,
 lockGacha:false,
 pinPromptSeen:false
});
const clampInt=(value,min,max,fallback)=>Number.isSafeInteger(value)?Math.min(max,Math.max(min,value)):fallback;
export function normalizeParentalSettings(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return {...DEFAULT_PARENTAL_SETTINGS};
 return {
  easyMode:value.easyMode===true,
  hideDonationMessages:value.hideDonationMessages===true,
  earningsMultiplier:clampInt(value.earningsMultiplier,1,20,1),
  priceDiscountPercent:clampInt(value.priceDiscountPercent,0,95,0),
  noWaiting:value.noWaiting===true,
  lockCasino:value.lockCasino===true,
  lockGacha:value.lockGacha===true,
  pinPromptSeen:value.pinPromptSeen===true
 };
}
/** True when the settings carry any non-default parental setting. */
export function parentalSettingsActive(settings){
 return settings.easyMode||settings.hideDonationMessages||
  settings.earningsMultiplier!==1||settings.priceDiscountPercent!==0||
  settings.noWaiting||settings.lockCasino||settings.lockGacha;
}
let runtime={...DEFAULT_PARENTAL_SETTINGS};
export function setParentalSettings(value){
 runtime=normalizeParentalSettings(value);
 return runtime;
}
export function getParentalSettings(){return runtime;}
/** Whole-treat price after the parental discount, floored at 1 treat. */
export function parentalDiscountedPrice(base,settings=runtime){
 if(!Number.isSafeInteger(base)||base<=0)return base;
 if(settings.priceDiscountPercent<=0)return base;
 return Math.max(1,Math.floor(base*(100-settings.priceDiscountPercent)/100));
}
