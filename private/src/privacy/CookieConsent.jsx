import React,{useEffect,useRef,useState} from "react";
import {useLanguage} from "../components/LanguagePicker.jsx";
import {client} from "../lib/supabase.js";
import {
 COOKIE_CHOICE_CHANGED,COOKIE_PREFERENCES_OPEN,readCookieChoice,
 saveCookieChoice,openCookiePreferences,globalPrivacyControlEnabled
} from "./cookiePreferences.js";
import {loadWebPreferences,saveWebPreferences,resetVolatileWebPreferences} from "../game/web/preferences.js";
import {readWebLanguage as readLanguage,writeWebLanguage as writeLanguage,resetVolatileWebLanguage as resetVolatileLanguage} from "./webLanguagePreference.js";
import {clearSelectedWebsiteData} from "./clearWebsiteData.js";

const copy={
 en:{
  title:"Cookies & website storage",intro:"Puppy Clicker uses essential browser storage for your Pup Account, PupEye protection, and safe gameplay syncing. We do not run analytics cookies, and advertising loads only if you open the optional Ads viewer.",
  bannerTitle:"Your privacy, your choice",banner:"Essential storage keeps your account and unsynced game actions safe. Optional customization remembers your display settings on this browser. No analytics trackers run, and ads load only in the optional Ads viewer.",
  essential:"Essential storage",essentialDetail:"Always on · encrypted browser sign-in session, safety checks, and pending gameplay actions",
  customization:"Remember browser customization",customizationDetail:"Optional · theme, interface, cursor, graphics and language preferences. Turn off to use defaults after reloading; changes can still work in this tab.",
  analytics:"Analytics cookies",advertising:"Advertising cookies",inactive:"Not in use · cannot be enabled",
  only:"Necessary only",allow:"Allow customization",manage:"Manage choices",save:"Save choices",
  last:"Saved on this browser",change:"Change cookie choices",stored:"No preference has been saved yet",
  security:"Saved Pup Account sessions are encrypted with AES-GCM where supported. This is browser storage encryption, not an HttpOnly cookie. Site providers may set their own security cookies.",
  policy:"Read Privacy Policy",close:"Close cookie preferences",failure:"Your browser blocked saving this choice. Check website storage permissions.",
  dataTitle:"Clear selected website data",dataIntro:"Choose exactly what to remove. This never deletes your Pup Account, cloud progress, purchases, or pending IndexedDB gameplay actions.",
  customizationClear:"Saved appearance & language settings",notifications:"Notification read / hidden display state",
  reminder:"Web App install reminder dismissal",decision:"Saved cookie choice",login:"This browser's Pup Account login",
  clear:"Clear selected data",confirm:"Confirm and clear",cancel:"Cancel",nothing:"Select at least one category.",
  warning:"Sign-out may pause pending gameplay syncing until you sign in again. Do not sign out before the game finishes syncing.",
  done:"Selected local data cleared. Reload pages if any view does not update immediately.",clearError:"Couldn't clear selected data. Check sign-in and storage permissions.",
  reviewTitle:"Privacy choices updated",reviewBanner:"Our privacy choices changed. Your current choice stays in effect until you review it — nothing was reset.",
  review:"Review choices",keep:"Keep my current choice",
  receipt:"Your saved choice",receiptOn:"Customization on",receiptOff:"Necessary only",
  receiptMeta:"Saved {date} · consent version {consent} · policy version {policy}",
  receiptUnknown:"an earlier version",
  gpc:"Global Privacy Control is on in your browser. We honor it: new browser customization will not be saved while it stays on. Your existing saved choice is kept, not deleted.",
  gpcShort:"Global Privacy Control: on — customization saving is paused.",
  keepSaved:"Keep saved choice"
 },
 es:{
  title:"Cookies y almacenamiento web",intro:"Puppy Clicker usa almacenamiento esencial para tu cuenta, protección PupEye y sincronización del juego. No utiliza cookies de análisis, y la publicidad solo se carga si abres el visor de anuncios opcional.",
  bannerTitle:"Tu privacidad, tu elección",banner:"El almacenamiento esencial mantiene tu cuenta y las acciones pendientes. La personalización opcional recuerda tus ajustes. No hay rastreadores de análisis, y los anuncios solo se cargan en el visor opcional.",
  essential:"Almacenamiento esencial",essentialDetail:"Siempre activo · sesión cifrada, seguridad y acciones pendientes del juego",
  customization:"Recordar mis ajustes",customizationDetail:"Opcional · tema, interfaz, cursor, gráficos e idioma. Si lo desactivas, tus cambios solo durarán esta pestaña.",
  analytics:"Cookies analíticas",advertising:"Cookies publicitarias",inactive:"No se usan · no se pueden activar",
  only:"Solo lo necesario",allow:"Permitir personalización",manage:"Administrar opciones",save:"Guardar opciones",
  last:"Guardado en este navegador",change:"Cambiar opciones",stored:"Todavía no has guardado preferencias",
  security:"Las sesiones guardadas usan cifrado AES-GCM cuando está disponible. No son cookies HttpOnly. Los proveedores pueden usar cookies de seguridad.",
  policy:"Leer la política de privacidad",close:"Cerrar preferencias",failure:"El navegador no pudo guardar esta decisión. Revisa los permisos de almacenamiento.",
  dataTitle:"Borrar datos seleccionados",dataIntro:"Elige exactamente qué borrar. No se borran tu cuenta, progreso en la nube ni acciones pendientes del juego.",
  customizationClear:"Apariencia e idioma guardados",notifications:"Estado de notificaciones leído/oculto",
  reminder:"Preferencias del aviso de Android",decision:"Decisión sobre cookies",login:"Sesión de Pup Account de este navegador",
  clear:"Borrar datos seleccionados",confirm:"Confirmar y borrar",cancel:"Cancelar",nothing:"Selecciona al menos una categoría.",
  warning:"Cerrar sesión puede pausar la sincronización hasta volver a iniciarla. Comprueba que el juego haya terminado de sincronizar.",
  done:"Datos seleccionados eliminados. Recarga las páginas si alguna vista no se actualiza.",clearError:"No se pudieron borrar los datos. Comprueba el inicio de sesión y los permisos.",
  reviewTitle:"Opciones de privacidad actualizadas",reviewBanner:"Nuestras opciones de privacidad cambiaron. Tu elección actual sigue vigente hasta que la revises; no se restableció nada.",
  review:"Revisar opciones",keep:"Mantener mi elección actual",
  receipt:"Tu elección guardada",receiptOn:"Personalización activada",receiptOff:"Solo lo necesario",
  receiptMeta:"Guardado el {date} · versión de consentimiento {consent} · versión de política {policy}",
  receiptUnknown:"una versión anterior",
  gpc:"Global Privacy Control está activo en tu navegador. Lo respetamos: no se guardará nueva personalización mientras siga activo. Tu elección guardada se conserva, no se borra.",
  gpcShort:"Global Privacy Control: activo — el guardado de personalización está en pausa.",
  keepSaved:"Mantener elección guardada"
 }
};
function receiptText(tr,choice,language){
 if(!choice)return tr.stored;
 const date=choice.savedAt?new Date(choice.savedAt).toLocaleDateString(language==="es"?"es-ES":"en-US"):tr.receiptUnknown;
 return tr.receipt+": "+(choice.functional?tr.receiptOn:tr.receiptOff)+" · "
  +tr.receiptMeta.replace("{date}",date)
   .replace("{consent}",choice.consentVersion??tr.receiptUnknown)
   .replace("{policy}",choice.policyVersion??tr.receiptUnknown);
}
function useCookieChoice(){
 const [choice,setChoice]=useState(()=>readCookieChoice());
 useEffect(()=>{
  const refresh=()=>setChoice(readCookieChoice());
  window.addEventListener(COOKIE_CHOICE_CHANGED,refresh);
  window.addEventListener("storage",refresh);
  return()=>{window.removeEventListener(COOKIE_CHOICE_CHANGED,refresh);window.removeEventListener("storage",refresh);};
 },[]);
 return choice;
}
export default function CookieConsent(){
 const {language}=useLanguage(),tr=copy[language==="es"?"es":"en"];
 const choice=useCookieChoice();
 const gpc=globalPrivacyControlEnabled();
 const [open,setOpen]=useState(false);
 const [functional,setFunctional]=useState(()=>readCookieChoice()?.functional??false);
 const [error,setError]=useState("");
 const dialogRef=useRef(null);
 useEffect(()=>{
  const show=()=>{setFunctional(readCookieChoice()?.functional??false);setError("");setOpen(true);};
  window.addEventListener(COOKIE_PREFERENCES_OPEN,show);
  return()=>window.removeEventListener(COOKIE_PREFERENCES_OPEN,show);
 },[]);
 useEffect(()=>{
  if(!open)return;
  dialogRef.current?.focus();
  const escape=event=>{if(event.key==="Escape")setOpen(false);};
  window.addEventListener("keydown",escape);
  return()=>window.removeEventListener("keydown",escape);
 },[open]);
 const choose=enabled=>{
  // Preserve any existing or temporary personalization when explicitly allowed.
  const priorPrefs=loadWebPreferences();
  const priorLanguage=readLanguage();
  if(!enabled){resetVolatileWebPreferences();resetVolatileLanguage();}
  const saved=saveCookieChoice(enabled);
  if(!saved){setError(tr.failure);return;}
  if(enabled){saveWebPreferences(priorPrefs);writeLanguage(priorLanguage);}
  setError("");setOpen(false);
 };
 // Re-confirming an older receipt writes a fresh v2 receipt with the same
 // functional value: nothing is reset and no preference is wiped. Under
 // Global Privacy Control this also preserves the saved choice as-is —
 // GPC pauses new persistence, it never deletes what is already saved.
 const keepCurrent=()=>{
  const saved=saveCookieChoice(choice?.functional===true);
  if(!saved){setError(tr.failure);return;}
  setError("");setOpen(false);
 };
 // Never obscure Puppy Clicker's compact, full-screen gameplay controls.
 // Consent choices remain available from Browser Settings and the Privacy Center.
 if(globalThis.location?.pathname==="/auth/discord/callback"||globalThis.location?.pathname==="/play")return null;
 return <>
  {!choice&&!open?<aside className="puppy-cookie-banner" aria-label={tr.bannerTitle}>
   <div><strong><i className="fas fa-cookie" aria-hidden="true"/> {tr.bannerTitle}</strong><p>{tr.banner}</p>
   {gpc?<p className="puppy-cookie-gpc"><i className="fas fa-shield-halved" aria-hidden="true"/> {tr.gpc}</p>:null}</div>
   <div className="puppy-cookie-actions">
    <button type="button" className="puppy-cookie-btn secondary" onClick={()=>choose(false)}>{tr.only}</button>
    <button type="button" className="puppy-cookie-btn" disabled={gpc} onClick={()=>choose(true)}>{tr.allow}</button>
    <button type="button" className="puppy-cookie-btn secondary" onClick={()=>setOpen(true)}>{tr.manage}</button>
   </div>
   {error?<p className="puppy-cookie-error" role="alert">{error}</p>:null}
  </aside>:null}
  {choice?.needsReview&&!open?<aside className="puppy-cookie-banner puppy-cookie-review" aria-label={tr.reviewTitle}>
   <div><strong><i className="fas fa-cookie" aria-hidden="true"/> {tr.reviewTitle}</strong><p>{tr.reviewBanner}</p>
   <p className="puppy-cookie-receipt">{receiptText(tr,choice,language)}</p>
   {gpc?<p className="puppy-cookie-gpc"><i className="fas fa-shield-halved" aria-hidden="true"/> {tr.gpcShort}</p>:null}</div>
   <div className="puppy-cookie-actions">
    <button type="button" className="puppy-cookie-btn" onClick={()=>setOpen(true)}>{tr.review}</button>
    <button type="button" className="puppy-cookie-btn secondary" onClick={keepCurrent}>{tr.keep}</button>
   </div>
   {error?<p className="puppy-cookie-error" role="alert">{error}</p>:null}
  </aside>:null}
  {open?<div className="puppy-cookie-backdrop">
   <section className="puppy-cookie-dialog" role="dialog" aria-modal="true" aria-labelledby="puppy-cookie-title" tabIndex={-1} ref={dialogRef}>
    <div className="puppy-cookie-dialog-head"><h2 id="puppy-cookie-title"><i className="fas fa-cookie" aria-hidden="true"/> {tr.title}</h2>
     <button type="button" aria-label={tr.close} className="puppy-cookie-close" onClick={()=>setOpen(false)}><i className="fas fa-xmark" aria-hidden="true"/></button></div>
    <p>{tr.intro}</p>
    <p className="puppy-cookie-receipt"><i className="fas fa-receipt" aria-hidden="true"/> {receiptText(tr,choice,language)}</p>
    {choice?.needsReview?<p className="puppy-cookie-note">{tr.reviewBanner}</p>:null}
    {gpc?<p className="puppy-cookie-gpc"><i className="fas fa-shield-halved" aria-hidden="true"/> {tr.gpc}</p>:null}
    <div className="puppy-cookie-category"><span><strong><i className="fas fa-lock" aria-hidden="true"/> {tr.essential}</strong><small>{tr.essentialDetail}</small></span><strong><i className="fas fa-check" aria-hidden="true"/></strong></div>
    <label className="puppy-cookie-category"><span><strong><i className="fas fa-gear" aria-hidden="true"/> {tr.customization}</strong><small>{tr.customizationDetail}</small></span>
     <input type="checkbox" role="switch" aria-label={tr.customization} checked={gpc?false:functional} disabled={gpc} onChange={event=>setFunctional(event.target.checked)}/></label>
    <div className="puppy-cookie-category"><span><strong><i className="fas fa-chart-column" aria-hidden="true"/> {tr.analytics}</strong><small>{tr.inactive}</small></span><span>—</span></div>
    <div className="puppy-cookie-category"><span><strong><i className="fas fa-bullhorn" aria-hidden="true"/> {tr.advertising}</strong><small>{tr.inactive}</small></span><span>—</span></div>
    <p className="puppy-cookie-note">{tr.security}</p>
    <a className="pup-link-button" href="/legal/privacy">{tr.policy}</a>
    {error?<p className="puppy-cookie-error" role="alert">{error}</p>:null}
    <div className="puppy-cookie-actions">
     <button type="button" className="puppy-cookie-btn secondary" onClick={()=>choose(false)}>{tr.only}</button>
     {gpc?<button type="button" className="puppy-cookie-btn" onClick={keepCurrent}>{tr.keepSaved}</button>
      :<button type="button" className="puppy-cookie-btn" onClick={()=>choose(functional)}>{tr.save}</button>}
    </div>
   </section>
  </div>:null}
 </>;
}
export function CookiePrivacySettings(){
 const {language}=useLanguage(),tr=copy[language==="es"?"es":"en"];
 const choice=useCookieChoice();
 const gpc=globalPrivacyControlEnabled();
 const [selected,setSelected]=useState({});
 const [confirm,setConfirm]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [error,setError]=useState("");
 const categories=[
  ["customization",tr.customizationClear],["notificationDisplay",tr.notifications],
  ["appReminder",tr.reminder],["cookieDecision",tr.decision],["login",tr.login]
 ];
 const wanted=categories.filter(([id])=>selected[id]).map(([id])=>id);
 const clear=async()=>{
  setError("");setMessage("");setBusy(true);
  try{
   await clearSelectedWebsiteData(wanted,{auth:client?.auth});
   setMessage(tr.done);setSelected({});setConfirm(false);
  }catch{setError(tr.clearError);}finally{setBusy(false);}
 };
 return <div className="puppy-cookie-settings" data-testid="cookie-privacy-settings">
  <h3><i className="fas fa-cookie" aria-hidden="true"/> {tr.title}</h3>
  <p className="browser-settings-detail">{tr.intro}</p>
  <p className="browser-settings-detail">{receiptText(tr,choice,language)}</p>
  {choice?.needsReview?<p className="browser-settings-detail">{tr.reviewBanner}</p>:null}
  {gpc?<p className="browser-settings-detail"><i className="fas fa-shield-halved" aria-hidden="true"/> {tr.gpc}</p>:null}
  <p className="browser-settings-detail"><strong>{tr.essential}:</strong> {tr.essentialDetail}</p>
  <p className="browser-settings-detail"><strong>{tr.customization}:</strong> {choice?.functional?tr.allow:tr.only}</p>
  <p className="browser-settings-detail">{tr.analytics} / {tr.advertising}: {tr.inactive}</p>
  <button type="button" className="browser-settings-action" onClick={openCookiePreferences}>{tr.change}</button>
  <h3><i className="fas fa-trash-can" aria-hidden="true"/> {tr.dataTitle}</h3>
  <p className="browser-settings-detail">{tr.dataIntro}</p>
  <div className="puppy-cookie-clear-categories">
   {categories.map(([id,label])=><label key={id}><input type="checkbox" checked={Boolean(selected[id])}
    disabled={busy} onChange={event=>{setSelected(current=>({...current,[id]:event.target.checked}));setConfirm(false);}}/>{label}</label>)}
  </div>
  {selected.login?<p className="puppy-cookie-error">{tr.warning}</p>:null}
  {!confirm?<button className="browser-settings-action secondary" type="button" disabled={!wanted.length||busy} onClick={()=>setConfirm(true)}>{tr.clear}</button>:
   <div className="puppy-cookie-clear-confirm">
    <p>{tr.dataIntro}</p>
    <button className="browser-settings-action" type="button" disabled={busy||!wanted.length} onClick={()=>void clear()}>{busy?"…":tr.confirm}</button>
    <button className="browser-settings-action secondary" type="button" disabled={busy} onClick={()=>setConfirm(false)}>{tr.cancel}</button>
   </div>}
  {error?<p role="alert" className="puppy-cookie-error">{error}</p>:null}
  {message?<p role="status" className="browser-settings-feedback">{message}</p>:null}
 </div>;
}
