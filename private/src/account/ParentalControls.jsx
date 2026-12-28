import React,{useEffect,useState} from "react";
import {requestPuppyAuth} from "../game/web/puppyOAuth.js";
import {normalizeParentalSettings,parentalSettingsActive,PARENTAL_EASY_PRESET} from "../game/src/engine/parentalSettings.js";

// Parental Controls live on /account (Mark: originally wanted there, not
// in-game). Same server action the game Settings form used —
// parental-settings-update in pup-web-auth — so the PIN stays a salted
// hash on the server, enforcement stays server-side and fail-closed, and
// the PIN itself is only kept in this component's state for the visit.
export function parentalSubtitle(settings,pinSet){
 const s=normalizeParentalSettings(settings);
 if(!pinSet&&!parentalSettingsActive(s))return "Not set up · Easy Mode and content locks for young players";
 const parts=[];
 if(s.easyMode)parts.push("Easy Mode on");
 else if(parentalSettingsActive(s))parts.push("Custom limits on");
 parts.push(pinSet?"PIN set":"No PIN yet");
 return parts.join(" · ");
}
function Toggle({title,detail,value,disabled,onChange}){
 return <label className="parental-toggle">
  <span><strong>{title}</strong>{detail?<small>{detail}</small>:null}</span>
  <input type="checkbox" checked={value===true} disabled={disabled}
   onChange={event=>onChange(event.target.checked)}/>
 </label>;
}
function Choices({label,value,items,disabled,onChange}){
 return <div className="parental-choices">
  <span className="parental-choices-label">{label}</span>
  <div className="parental-choice-row" role="group" aria-label={label}>
   {items.map(([id,title])=><button key={id} type="button" disabled={disabled}
    aria-pressed={value===id} className={"parental-choice"+(value===id?" selected":"")}
    onClick={()=>onChange(id)}>{title}</button>)}
  </div>
 </div>;
}
const errorText=error=>{
 const code=String(error?.message||"");
 if(code.includes("PARENTAL_PIN_INCORRECT"))return "That Parental PIN is not correct. Try again.";
 if(code.includes("PARENTAL_PIN_REQUIRED"))return "Enter the Parental PIN to change Parental Controls.";
 if(code.includes("PARENTAL_PIN_INVALID"))return "A Parental PIN is exactly 4 digits.";
 return "Unable to save Parental Controls. Reconnect and retry.";
};
export default function ParentalControls({client,settings:initialSettings,pinSet:initialPinSet,onChanged}){
 const [settings,setSettings]=useState(()=>normalizeParentalSettings(initialSettings));
 const [pinSet,setPinSet]=useState(initialPinSet===true);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [unlocked,setUnlocked]=useState(false);
 const [sessionPin,setSessionPin]=useState("");
 const [pinEntry,setPinEntry]=useState("");
 const [pinConfirm,setPinConfirm]=useState("");
 const [changePinOpen,setChangePinOpen]=useState(false);
 const [newPinEntry,setNewPinEntry]=useState("");
 const [newPinConfirm,setNewPinConfirm]=useState("");
 // The dashboard refreshes the profile after mount; adopt fresher server
 // state until a parent unlocks here (after that, this form is the truth).
 useEffect(()=>{
  if(unlocked)return;
  setSettings(normalizeParentalSettings(initialSettings));
  setPinSet(initialPinSet===true);
 },[initialSettings,initialPinSet,unlocked]);
 const call=async payload=>{
  const {data,error}=await client.auth.getSession();
  const token=data?.session?.access_token;
  if(error||!token)throw Error("PUP_ACCOUNT_SESSION_REQUIRED");
  const result=await requestPuppyAuth("parental-settings-update",payload,token);
  if(!result?.verified)throw Error("PARENTAL_SETTINGS_UPDATE_FAILED");
  const next=normalizeParentalSettings(result.parentalSettings);
  const nextPinSet=result.parentalPinSet===true;
  setSettings(next);setPinSet(nextPinSet);
  onChanged?.(next,nextPinSet);
  return next;
 };
 const run=(promise,okText)=>{
  setBusy(true);setMessage("");
  Promise.resolve(promise)
   .then(()=>setMessage(okText))
   .catch(error=>setMessage(errorText(error)))
   .finally(()=>setBusy(false));
 };
 const saveSettings=next=>run(call({settings:next,pin:sessionPin||undefined}),"Parental Controls saved.");
 const saveField=patch=>{
  const next={...settings,...patch};
  next.easyMode=next.hideDonationMessages===true&&next.earningsMultiplier===PARENTAL_EASY_PRESET.earningsMultiplier&&next.priceDiscountPercent===PARENTAL_EASY_PRESET.priceDiscountPercent&&next.noWaiting===true&&next.lockCasino===true&&next.lockGacha===false;
  saveSettings(next);
 };
 const canEdit=pinSet&&unlocked&&!busy;
 const pinField=(id,label,value,setValue,autoComplete)=> <>
  <label htmlFor={id}>{label}</label>
  <input id={id} type="password" inputMode="numeric" pattern="[0-9]*" maxLength={4}
   autoComplete={autoComplete} value={value}
   onChange={event=>setValue(event.target.value.replace(/\D/g,"").slice(0,4))}/>
 </>;
 return <div className="profile-form parental-controls">
  <p className="account-security-note">Parental Controls are saved to this Pup Account and follow it on every device. A 4-digit Parental PIN keeps them from being changed without a parent. The PIN is stored safely on the server — never write it here for anyone else to see.</p>
  {!pinSet?<>
   <strong>Create a Parental PIN</strong>
   <p className="account-security-note">First, a parent creates the PIN. It is needed for every Parental Controls change from now on.</p>
   {pinField("parental-new-pin","New Parental PIN",pinEntry,setPinEntry,"new-password")}
   {pinField("parental-confirm-pin","Confirm Parental PIN",pinConfirm,setPinConfirm,"new-password")}
   <button type="button" className="cta cta-primary stretch"
    disabled={busy||!/^\d{4}$/.test(pinEntry)||pinEntry!==pinConfirm}
    onClick={()=>run(call({newPin:pinEntry}).then(()=>{
     setSessionPin(pinEntry);setUnlocked(true);setPinEntry("");setPinConfirm("");
    }),"Parental PIN created. Parental Controls are unlocked for this visit.")}>
    {busy?"Saving…":"Create Parental PIN"}</button>
  </>:!unlocked?<>
   <strong>Enter the Parental PIN</strong>
   <p className="account-security-note">A parent enters the PIN once to change Parental Controls during this visit.</p>
   {pinField("parental-pin","Parental PIN",pinEntry,setPinEntry,"current-password")}
   <button type="button" className="cta cta-primary stretch"
    disabled={busy||!/^\d{4}$/.test(pinEntry)}
    onClick={()=>run(call({pin:pinEntry}).then(()=>{
     setSessionPin(pinEntry);setUnlocked(true);setPinEntry("");
    }),"Parental Controls unlocked for this visit.")}>
    {busy?"Checking…":"Unlock Parental Controls"}</button>
  </>:<>
   <Toggle title="Easy Mode for Kids" detail="The full easy preset: 10× Treats, 90% off prices, no waiting, donation messages hidden and the Casino locked. Gacha stays open."
    value={settings.easyMode} disabled={!canEdit}
    onChange={value=>{if(value)saveSettings({...PARENTAL_EASY_PRESET,pinPromptSeen:settings.pinPromptSeen});else saveField({easyMode:false});}}/>
   <Choices label="Treats multiplier" value={settings.earningsMultiplier} disabled={!canEdit}
    items={[[1,"1× Normal"],[2,"2×"],[5,"5×"],[10,"10×"],[20,"20×"]]}
    onChange={value=>saveField({earningsMultiplier:value})}/>
   <Choices label="Price discount" value={settings.priceDiscountPercent} disabled={!canEdit}
    items={[[0,"0% off"],[50,"50% off"],[75,"75% off"],[90,"90% off"],[95,"95% off"]]}
    onChange={value=>saveField({priceDiscountPercent:value})}/>
   <Toggle title="No waiting" detail="No tired-puppy tap blocks, no Dog Park timer, and care meters do not drop while away."
    value={settings.noWaiting} disabled={!canEdit} onChange={value=>saveField({noWaiting:value})}/>
   <Toggle title="Hide donation messages" detail="Hides the pinned Developer Message asking for Ko-fi support."
    value={settings.hideDonationMessages} disabled={!canEdit} onChange={value=>saveField({hideDonationMessages:value})}/>
   <Toggle title="Lock the Casino" detail="Slots, roulette, blackjack, plinko, scratchers and the lucky wheel are closed, including exchanging Treats for chips."
    value={settings.lockCasino} disabled={!canEdit} onChange={value=>saveField({lockCasino:value})}/>
   <Toggle title="Lock Gacha" detail="Capsule pulls are closed. Gacha always wins a puppy, so it is left open in the Easy Mode preset."
    value={settings.lockGacha} disabled={!canEdit} onChange={value=>saveField({lockGacha:value})}/>
   <button type="button" className="cta cta-secondary stretch" disabled={busy}
    onClick={()=>setChangePinOpen(!changePinOpen)}>
    {changePinOpen?"Cancel PIN change":"Change Parental PIN"}</button>
   {changePinOpen?<>
    {pinField("parental-change-pin","New Parental PIN",newPinEntry,setNewPinEntry,"new-password")}
    {pinField("parental-change-confirm","Confirm new Parental PIN",newPinConfirm,setNewPinConfirm,"new-password")}
    <button type="button" className="cta cta-primary stretch"
     disabled={busy||!/^\d{4}$/.test(newPinEntry)||newPinEntry!==newPinConfirm}
     onClick={()=>run(call({pin:sessionPin,newPin:newPinEntry}).then(()=>{
      setSessionPin(newPinEntry);setNewPinEntry("");setNewPinConfirm("");setChangePinOpen(false);
     }),"Parental PIN changed.")}>
     {busy?"Saving…":"Save New PIN"}</button>
   </>:null}
  </>}
  {message?<p className="portal-message" role="status">{message}</p>:null}
 </div>;
}
