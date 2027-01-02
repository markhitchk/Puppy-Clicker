import React,{useCallback,useEffect,useRef,useState} from 'react';
import {client} from '../lib/supabase.js';
import {useLanguage} from '../components/LanguagePicker.jsx';
import {privacyApi} from './privacyClient.js';
import ProfilePrivacySection from '../pages/ProfilePrivacySection.jsx';
import {
 COOKIE_CHOICE_CHANGED,readCookieChoice,saveCookieChoice,openCookiePreferences,
 globalPrivacyControlEnabled
} from './cookiePreferences.js';
import {loadWebPreferences,saveWebPreferences,resetVolatileWebPreferences} from '../game/web/preferences.js';
import {readWebLanguage,writeWebLanguage,resetVolatileWebLanguage} from './webLanguagePreference.js';

const CONTACT_EMAIL='harleytg.hq@gmail.com';
const RIGHTS=[
 {type:'access',icon:'fa-folder-open',
  en:'Access my data',es:'Acceder a mis datos',
  enWhat:'See the personal data we hold about your account and how it is used.',
  esWhat:'Consulta los datos personales que tenemos de tu cuenta y cómo se usan.',
  enNext:'We verify it is you, then share a summary of your data here or by email.',
  esNext:'Verificamos tu identidad y compartimos un resumen de tus datos aquí o por correo.'},
 {type:'export',icon:'fa-file-arrow-down',
  en:'Request a portable copy',es:'Solicitar una copia portable',
  enWhat:'Get a machine-readable copy of your data that you can keep or move elsewhere.',
  esWhat:'Obtén una copia legible por máquina de tus datos para guardarla o moverla.',
  enNext:'Use “Download my data” above for an instant copy, or send this request and we will prepare one for you.',
  esNext:'Usa «Descargar mis datos» arriba para una copia inmediata, o envía esta solicitud y prepararemos una.'},
 {type:'rectify',icon:'fa-pen',
  en:'Correct inaccurate data',es:'Corregir datos inexactos',
  enWhat:'Fix personal data that is wrong or incomplete, such as your display name.',
  esWhat:'Corrige datos personales incorrectos o incompletos, como tu nombre visible.',
  enNext:'Tell us what is wrong in the details box. We update it or explain why we cannot.',
  esNext:'Cuéntanos qué está mal en el cuadro de detalles. Lo actualizamos o explicamos por qué no podemos.'},
 {type:'restrict',icon:'fa-lock',
  en:'Restrict processing',es:'Limitar el tratamiento',
  enWhat:'Ask us to pause using your data while a question about it is resolved.',
  esWhat:'Pídenos pausar el uso de tus datos mientras se resuelve una duda sobre ellos.',
  enNext:'We limit use of the data you name, keeping only what safety or law requires.',
  esNext:'Limitamos el uso de los datos que indiques y conservamos solo lo que exige la seguridad o la ley.'},
 {type:'object',icon:'fa-hand',
  en:'Object to processing',es:'Oponerse al tratamiento',
  enWhat:'Object to us using your data for a particular purpose.',
  esWhat:'Opónte a que usemos tus datos para un fin concreto.',
  enNext:'We stop that use unless we have a stronger legal reason to continue, which we will explain.',
  esNext:'Detenemos ese uso salvo que exista una razón legal más fuerte, que te explicaremos.'},
 {type:'erase',icon:'fa-trash-can',
  en:'Request account and data erasure',es:'Solicitar eliminación de cuenta y datos',
  enWhat:'Ask us to delete your Paw ID and personal data. Deleting your Paw ID removes your account and its linked cloud progress for Pup Clinker and Puppy Clicker. It does not delete saves stored only on your device, or separate Kitty Tap progress.',
  esWhat:'Pídenos eliminar tu Paw ID y tus datos personales. Eliminar tu Paw ID elimina tu cuenta y tu progreso vinculado en la nube de Pup Clinker y Puppy Clicker. No elimina las partidas guardadas solo en tu dispositivo ni el progreso separado de Kitty Tap.',
  enNext:'We verify it is you, preview exactly what would be deleted or kept, then erase. Some records may be kept where the law requires.',
  esNext:'Verificamos tu identidad, revisamos qué se eliminaría o conservaría y luego borramos. Algunos registros pueden conservarse si la ley lo exige.'}
];
const CATEGORIES={
 gameSave:{en:'Game save & progress',es:'Partida y progreso'},
 chatMessages:{en:'Chat messages',es:'Mensajes de chat'},
 trades:{en:'Trades',es:'Intercambios'},
 gifts:{en:'Gifts',es:'Regalos'},
 sessions:{en:'Sign-in sessions',es:'Sesiones de inicio'},
 activity:{en:'Website activity',es:'Actividad del sitio web'},
 devices:{en:'Devices',es:'Dispositivos'},
 privacyRequests:{en:'Privacy requests',es:'Solicitudes de privacidad'},
 notifications:{en:'Notifications',es:'Notificaciones'},
 creatorSubmissions:{en:'Creator submissions',es:'Envíos de creador'}
};
const STATUSES={
 received:{en:'Received',es:'Recibida',step:0},
 identity_review:{en:'Verifying your identity',es:'Verificando tu identidad',step:1},
 awaiting_review:{en:'Waiting for review',es:'Esperando revisión',step:1},
 in_progress:{en:'In progress',es:'En curso',step:2},
 ready:{en:'Ready',es:'Lista',step:3},
 completed:{en:'Completed',es:'Completada',step:4},
 denied:{en:'Declined',es:'Rechazada',step:-1},
 cancelled:{en:'Cancelled',es:'Cancelada',step:-1},
 failed:{en:'Something went wrong',es:'Algo salió mal',step:-1}
};
const TERMINAL=['completed','denied','cancelled','failed'];
const words={
 en:{title:'Privacy Center',intro:'Your data, your choices. See what Puppy Clicker holds about you, download a copy, change your consent, or ask us to fix, limit, or delete your data — in plain language, no account needed to ask by email.',
  login:'Sign in to see your data summary, download a copy, and submit or track privacy requests.',
  signIn:'Sign in with Paw ID',requests:'Your privacy requests',newRequest:'Submit a privacy request',
  choose:'Choose your request',note:'Additional details (optional)',submit:'Send request',
  sent:'Your request was received. This does not automatically delete your account or data.',
  empty:'No privacy requests yet.',deadline:'Response target',notice:'Privacy notices & links',
  activity:'Website activity notice',policy:'Full privacy policy',terms:'Terms of Use',
  rank:'Leaderboard privacy',back:'Back to account',
  review:'Requests are reviewed by Harley’s Studios. Some data may be retained where legally required. Permanent account deletion must be separately verified.',
  error:'Unable to load requests. Try again or contact us by email.',loading:'Loading privacy information…',
  reload:'Refresh',signedOut:'You can read privacy information without signing in.',
  status:'Status',submitted:'Submitted',warning:'Do not include passwords, login tokens or private keys.',
  eraseWarning:'Deleting your Paw ID removes your account and its linked cloud progress for Pup Clinker and Puppy Clicker. It does not delete saves stored only on your device, or separate Kitty Tap progress. This form requests a staff review of that deletion — it does not immediately remove your cloud save. Paid Ko-fi items are account-bound and will be deleted with your Paw ID — erasing does not refund them. Some records may be kept where the law requires.',
  onlyNecessary:'Essential storage protects sign-in, security and gameplay syncing. Optional browser customization is controlled through cookie preferences. No analytics cookies are used, and the advertising script loads only if you open the optional Ads viewer.',
  cookies:'Manage cookie choices',
  contactTitle:'Contact us about privacy',contactIntro:'Questions or a privacy request? Email us — you do not need an account to make a request by email, and email requests work the same as requests sent here.',
  contactSignedOut:'No account? You can still exercise your rights by email. Tell us what you need and how to identify your data; we may ask questions to verify it is you before sharing or deleting anything.',
  holdTitle:'What we hold',holdIntro:'A live summary of the data linked to your account. Counts update as you play.',
  holdAccount:'Account',holdCreated:'created',holdGenerated:'Summary generated',holdLatest:'Latest',
  holdNone:'Nothing recorded yet',holdError:'Your data summary is unavailable right now. Your requests below still work, or email us.',
  download:'Download my data',downloading:'Preparing your download…',
  downloadIntro:'A JSON file with a copy of your account data. Keep it somewhere safe — it contains your personal data.',
  downloadDone:'Your download has started.',downloadError:'The download could not be prepared. Try again or email us.',
  downloadRate:'You have downloaded recently. Please wait a little before downloading again.',
  consentTitle:'Your consent choices',consentIntro:'Change these any time. Turning something off stops that use going forward.',
  leaderboard:'Leaderboard participation',leaderboardDetail:'Show your username and scores on the public leaderboard.',
  leaderboardOn:'You are participating',leaderboardOff:'You are not participating',
  leaderboardJoined:'Consent recorded',leaderboardUpdated:'Last changed',
  leaderboardBlocked:'This account cannot join public rankings.',
  leaderboardError:'Leaderboard choice could not be updated. Try again.',
  customization:'Remember browser customization',customizationDetail:'Save theme, interface, cursor, graphics and language preferences on this browser.',
  customizationOn:'Customization is saved on this browser',customizationOff:'Necessary storage only on this browser',
  customizationReview:'Our privacy choices changed since you saved this. Review them to update your receipt.',
  gpc:'Global Privacy Control is on in your browser. We honor it: new browser customization will not be saved while it stays on, so this switch is off. Your existing saved choice is kept, not deleted.',
  rightsTitle:'Your rights',rightsIntro:'Pick a right to start a request. We aim to answer within 1 month; if we need longer, we will tell you why.',
  rightsTime:'Expected time: within 1 month',rightsSelect:'Start this request',rightsSelected:'Selected below',
  daysLeft:'{days} days left',dayLeft:'1 day left',dueToday:'Due today',overdue:'Overdue by {days} days',
  overdueDay:'Overdue by 1 day',finished:'Finished',saving:'Saving…'},
 es:{title:'Centro de privacidad',intro:'Tus datos, tus decisiones. Consulta qué datos tiene Puppy Clicker sobre ti, descarga una copia, cambia tu consentimiento o pídenos corregir, limitar o eliminar tus datos, en lenguaje claro y sin necesidad de cuenta para pedirlo por correo.',
  login:'Inicia sesión para ver el resumen de tus datos, descargar una copia y enviar o seguir solicitudes.',
  signIn:'Iniciar sesión',requests:'Tus solicitudes de privacidad',newRequest:'Enviar una solicitud',
  choose:'Selecciona una solicitud',note:'Detalles adicionales (opcional)',submit:'Enviar solicitud',
  sent:'Se recibió tu solicitud. Esto no elimina automáticamente tu cuenta ni tus datos.',
  empty:'Aún no hay solicitudes.',deadline:'Fecha objetivo de respuesta',notice:'Avisos y enlaces de privacidad',
  activity:'Aviso de actividad del sitio',policy:'Política de privacidad completa',terms:'Términos de uso',
  rank:'Privacidad de clasificación',back:'Volver a la cuenta',
  review:'Harley’s Studios revisa las solicitudes. Algunos datos pueden conservarse si la ley lo exige. La eliminación permanente necesita verificación adicional.',
  error:'No se pudieron cargar las solicitudes. Vuelve a intentarlo o escríbenos por correo.',loading:'Cargando información…',
  reload:'Actualizar',signedOut:'Puedes leer la información de privacidad sin iniciar sesión.',
  status:'Estado',submitted:'Enviado',warning:'No incluyas contraseñas, tokens ni claves privadas.',
  eraseWarning:'Eliminar tu Paw ID elimina tu cuenta y tu progreso vinculado en la nube de Pup Clinker y Puppy Clicker. No elimina las partidas guardadas solo en tu dispositivo ni el progreso separado de Kitty Tap. Este formulario solicita una revisión de esa eliminación; no borra inmediatamente tu partida en la nube. Los artículos pagados de Ko-fi están vinculados a la cuenta y se eliminarán con tu Paw ID, sin reembolso.',
  onlyNecessary:'El almacenamiento esencial protege la sesión, la seguridad y la sincronización. La personalización opcional se controla en las preferencias de cookies. No se usan cookies analíticas, y el script publicitario solo se carga si abres el visor de anuncios opcional.',
  cookies:'Administrar cookies',
  contactTitle:'Contacto de privacidad',contactIntro:'¿Dudas o una solicitud de privacidad? Escríbenos por correo: no necesitas una cuenta para hacer una solicitud por correo, y funciona igual que las enviadas aquí.',
  contactSignedOut:'¿Sin cuenta? Aun así puedes ejercer tus derechos por correo. Cuéntanos qué necesitas y cómo identificar tus datos; puede que te hagamos preguntas para verificar tu identidad antes de compartir o eliminar algo.',
  holdTitle:'Qué datos tenemos',holdIntro:'Un resumen en vivo de los datos vinculados a tu cuenta. Los conteos se actualizan mientras juegas.',
  holdAccount:'Cuenta',holdCreated:'creada el',holdGenerated:'Resumen generado',holdLatest:'Más reciente',
  holdNone:'Aún no hay registros',holdError:'El resumen de tus datos no está disponible ahora. Tus solicitudes siguen funcionando, o escríbenos por correo.',
  download:'Descargar mis datos',downloading:'Preparando tu descarga…',
  downloadIntro:'Un archivo JSON con una copia de los datos de tu cuenta. Guárdalo en un lugar seguro: contiene tus datos personales.',
  downloadDone:'Tu descarga ha comenzado.',downloadError:'No se pudo preparar la descarga. Inténtalo de nuevo o escríbenos por correo.',
  downloadRate:'Ya descargaste hace poco. Espera un poco antes de volver a descargar.',
  consentTitle:'Tus opciones de consentimiento',consentIntro:'Cámbialas cuando quieras. Desactivar algo detiene ese uso en adelante.',
  leaderboard:'Participación en la clasificación',leaderboardDetail:'Muestra tu nombre de usuario y puntuaciones en la clasificación pública.',
  leaderboardOn:'Estás participando',leaderboardOff:'No estás participando',
  leaderboardJoined:'Consentimiento registrado',leaderboardUpdated:'Último cambio',
  leaderboardBlocked:'Esta cuenta no puede participar en clasificaciones públicas.',
  leaderboardError:'No se pudo actualizar la opción de clasificación. Inténtalo de nuevo.',
  customization:'Recordar mis ajustes del navegador',customizationDetail:'Guarda tema, interfaz, cursor, gráficos e idioma en este navegador.',
  customizationOn:'La personalización se guarda en este navegador',customizationOff:'Solo almacenamiento necesario en este navegador',
  customizationReview:'Nuestras opciones de privacidad cambiaron desde que guardaste esto. Revísalas para actualizar tu registro.',
  gpc:'Global Privacy Control está activo en tu navegador. Lo respetamos: no se guardará nueva personalización mientras siga activo, así que este interruptor está apagado. Tu elección guardada se conserva, no se borra.',
  rightsTitle:'Tus derechos',rightsIntro:'Elige un derecho para iniciar una solicitud. Respondemos en un plazo de 1 mes; si necesitamos más tiempo, te explicaremos por qué.',
  rightsTime:'Tiempo estimado: en 1 mes',rightsSelect:'Iniciar esta solicitud',rightsSelected:'Seleccionado abajo',
  daysLeft:'Quedan {days} días',dayLeft:'Queda 1 día',dueToday:'Vence hoy',overdue:'Vencida hace {days} días',
  overdueDay:'Vencida hace 1 día',finished:'Finalizada',saving:'Guardando…'}
};
const fmtDate=(value,lang)=>{
 const date=value?new Date(value):null;
 return date&&!Number.isNaN(date.getTime())?date.toLocaleDateString(lang==='es'?'es-ES':'en-US'):null;
};
export default function PrivacyCenter(){
 const {language}=useLanguage();
 const lang=language==='es'?'es':'en';
 const tr=words[lang];
 const gpc=globalPrivacyControlEnabled();
 const [signedIn,setSignedIn]=useState(false),[loading,setLoading]=useState(true),
  [requests,setRequests]=useState([]),[busy,setBusy]=useState(false),
  [type,setType]=useState('access'),[note,setNote]=useState(''),
  [message,setMessage]=useState(''),[error,setError]=useState(''),
  [summary,setSummary]=useState(null),[summaryError,setSummaryError]=useState(false),
  [board,setBoard]=useState(null),[boardBusy,setBoardBusy]=useState(false),
  [boardError,setBoardError]=useState(''),
  [exportBusy,setExportBusy]=useState(false),[exportMessage,setExportMessage]=useState(''),
  [exportError,setExportError]=useState(''),
  [cookieChoice,setCookieChoice]=useState(()=>readCookieChoice());
 const formRef=useRef(null),signInRef=useRef(null);

 const loadBoard=useCallback(async()=>{
  try{
   const {data}=await client.auth.getSession();
   const token=data?.session?.access_token;
   if(!token)return;
   const res=await fetch('/api/leaderboard?view=unified&metric=treats',{
    headers:{Authorization:'Bearer '+token},credentials:'same-origin',cache:'no-store'});
   const json=await res.json().catch(()=>null);
   if(res.ok&&json?.ok===true)setBoard(json);
  }catch{/* summary still carries the consent receipt */}
 },[]);
 const loadSummary=useCallback(async()=>{
  try{
   const json=await privacyApi(client,'summary');
   setSummary(json?.summary||null);setSummaryError(!json?.summary);
  }catch{setSummary(null);setSummaryError(true);}
 },[]);
 const refresh=useCallback(async()=>{
  if(!client){setSignedIn(false);setLoading(false);return;}
  try{
   const {data}=await client.auth.getSession();
   if(!data?.session){setSignedIn(false);setRequests([]);setSummary(null);setBoard(null);setError('');return;}
   setSignedIn(true);setRequests(await privacyApi(client,'list'));setError('');
   void loadSummary();void loadBoard();
  }catch{setError(tr.error);}finally{setLoading(false);}
 },[tr.error,loadSummary,loadBoard]);
 useEffect(()=>{void refresh();const sub=client?.auth.onAuthStateChange(()=>void refresh());return()=>sub?.data?.subscription?.unsubscribe();},[refresh]);
 useEffect(()=>{
  const sync=()=>setCookieChoice(readCookieChoice());
  window.addEventListener(COOKIE_CHOICE_CHANGED,sync);
  window.addEventListener('storage',sync);
  return()=>{window.removeEventListener(COOKIE_CHOICE_CHANGED,sync);window.removeEventListener('storage',sync);};
 },[]);

 async function submit(event){
  event.preventDefault();if(busy||!signedIn)return;
  setBusy(true);setError('');setMessage('');
  try{await privacyApi(client,'create',{type,note:note.trim()});setNote('');setMessage(tr.sent);await refresh();}
  catch{setError(tr.error);}finally{setBusy(false);}
 }
 function pickRight(rightType){
  setType(rightType);
  const target=signedIn?formRef.current:signInRef.current;
  target?.scrollIntoView({behavior:'smooth',block:'start'});
 }
 async function downloadData(){
  if(exportBusy)return;
  setExportBusy(true);setExportError('');setExportMessage('');
  try{
   const json=await privacyApi(client,'export');
   const filename=String(json?.filename||'puppy-clicker-data-export.json').replace(/[^\w.\- ]+/g,'_');
   const blob=new Blob([JSON.stringify(json?.export??json,null,2)],{type:'application/json'});
   const url=URL.createObjectURL(blob);
   const link=document.createElement('a');
   link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),4000);
   setExportMessage(tr.downloadDone);
  }catch(e){setExportError(e?.status===429?tr.downloadRate:tr.downloadError);}
  finally{setExportBusy(false);}
 }
 async function toggleLeaderboard(join){
  if(boardBusy)return;
  setBoardBusy(true);setBoardError('');
  try{
   const {data}=await client.auth.getSession();
   const token=data?.session?.access_token;
   if(!token)throw Error('PRIVACY_AUTH_REQUIRED');
   const res=await fetch('/api/leaderboard',{method:'POST',cache:'no-store',credentials:'same-origin',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify({action:join?'join':'leave'})});
   const json=await res.json().catch(()=>null);
   if(!res.ok||json?.ok!==true)throw Error(json?.error||'LEADERBOARD_UNAVAILABLE');
   await Promise.all([loadBoard(),loadSummary()]);
  }catch{setBoardError(tr.leaderboardError);}
  finally{setBoardBusy(false);}
 }
 function toggleCustomization(enabled){
  if(gpc)return;
  const priorPrefs=loadWebPreferences();
  const priorLanguage=readWebLanguage();
  if(!enabled){resetVolatileWebPreferences();resetVolatileLanguage();}
  const saved=saveCookieChoice(enabled);
  if(saved&&enabled){saveWebPreferences(priorPrefs);writeWebLanguage(priorLanguage);}
  setCookieChoice(readCookieChoice());
 }

 const boardConsent=summary?.leaderboard||null;
 const participating=board?board.participating===true:boardConsent?.optedIn===true;
 const canParticipate=board?board.canParticipate!==false:true;
 const account=summary?.account||null;
 const categories=Array.isArray(summary?.categories)?summary.categories:[];

 return <article className="privacy-center">
  <header className="privacy-hero">
   <p className="privacy-eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · GDPR</p>
   <h1><i className="fas fa-lock" aria-hidden="true"/> {tr.title}</h1>
   <p>{tr.intro}</p>
  </header>

  <section className="portal-card privacy-card privacy-contact" aria-labelledby="privacy-contact-title">
   <h2 id="privacy-contact-title"><i className="fas fa-envelope" aria-hidden="true"/> {tr.contactTitle}</h2>
   <p>{tr.contactIntro}</p>
   {!signedIn&&!loading?<p>{tr.contactSignedOut}</p>:null}
   <p><a className="cta cta-primary privacy-contact-mail" href={'mailto:'+CONTACT_EMAIL}>
    <i className="fas fa-envelope" aria-hidden="true"/> {CONTACT_EMAIL}</a></p>
  </section>

  {loading?<section className="portal-card privacy-card"><p role="status">{tr.loading}</p></section>
  :!signedIn?<section className="portal-card privacy-card" ref={signInRef}>
    <p>{tr.signedOut} {tr.login}</p>
    <a className="cta cta-primary" href="/account"><i className="fas fa-user" aria-hidden="true"/> {tr.signIn}</a>
   </section>
  :<>
   <section className="portal-card privacy-card" aria-labelledby="privacy-hold-title">
    <h2 id="privacy-hold-title"><i className="fas fa-database" aria-hidden="true"/> {tr.holdTitle}</h2>
    <p>{tr.holdIntro}</p>
    {summaryError?<p role="alert" className="privacy-alert">{tr.holdError}</p>:!summary?<p role="status">{tr.loading}</p>:<>
     {account?<p className="privacy-account-line"><strong>{tr.holdAccount}:</strong>{' '}
      {account.displayName?account.displayName+' ':''}@{account.username}
      {fmtDate(account.createdAt,lang)?' · '+tr.holdCreated+' '+fmtDate(account.createdAt,lang):''}
      {account.status?' · '+account.status:''}</p>:null}
     <ul className="privacy-hold-list">
      {categories.map(category=>{
       const label=CATEGORIES[category.key]?.[lang]||category.key;
       const latest=fmtDate(category.latestAt,lang);
       return <li key={category.key}>
        <span className="privacy-hold-label">{label}</span>
        <span className="privacy-hold-count">{Number(category.count||0).toLocaleString(lang==='es'?'es-ES':'en-US')}</span>
        <small>{latest?tr.holdLatest+': '+latest:tr.holdNone}</small>
       </li>;
      })}
     </ul>
     {fmtDate(summary.generatedAt,lang)?<p className="privacy-small">{tr.holdGenerated}: {fmtDate(summary.generatedAt,lang)}</p>:null}
    </>}
    <div className="privacy-download">
     <p>{tr.downloadIntro}</p>
     <button type="button" className="cta cta-primary" disabled={exportBusy} onClick={()=>void downloadData()}>
      <i className="fas fa-file-arrow-down" aria-hidden="true"/> {exportBusy?tr.downloading:tr.download}</button>
     {exportMessage?<p role="status" className="privacy-success">{exportMessage}</p>:null}
     {exportError?<p role="alert" className="privacy-alert">{exportError}</p>:null}
    </div>
   </section>

   <section className="portal-card privacy-card" aria-labelledby="privacy-consent-title">
    <h2 id="privacy-consent-title"><i className="fas fa-toggle-on" aria-hidden="true"/> {tr.consentTitle}</h2>
    <p>{tr.consentIntro}</p>
    <div className="privacy-consent-row">
     <div>
      <strong><i className="fas fa-trophy" aria-hidden="true"/> {tr.leaderboard}</strong>
      <p>{tr.leaderboardDetail}</p>
      <p className="privacy-consent-state">{participating?tr.leaderboardOn:tr.leaderboardOff}
       {boardConsent?.joinedAt&&fmtDate(boardConsent.joinedAt,lang)
        ?' · '+tr.leaderboardJoined+': '+fmtDate(boardConsent.joinedAt,lang):''}
       {boardConsent?.updatedAt&&fmtDate(boardConsent.updatedAt,lang)
        ?' · '+tr.leaderboardUpdated+': '+fmtDate(boardConsent.updatedAt,lang):''}</p>
      {!canParticipate?<p className="privacy-alert">{tr.leaderboardBlocked}</p>:null}
      {boardError?<p role="alert" className="privacy-alert">{boardError}</p>:null}
     </div>
     <label className="privacy-switch">
      <input type="checkbox" role="switch" aria-label={tr.leaderboard}
       checked={participating} disabled={boardBusy||!canParticipate}
       onChange={event=>void toggleLeaderboard(event.target.checked)}/>
      <span aria-hidden="true"/>
     </label>
    </div>
    <div className="privacy-consent-row">
     <div>
      <strong><i className="fas fa-gear" aria-hidden="true"/> {tr.customization}</strong>
      <p>{tr.customizationDetail}</p>
      <p className="privacy-consent-state">{!gpc&&cookieChoice?.functional?tr.customizationOn:tr.customizationOff}</p>
      {cookieChoice?.needsReview?<p className="privacy-alert">{tr.customizationReview}{' '}
       <button type="button" className="pup-link-button" onClick={openCookiePreferences}>{tr.cookies}</button></p>:null}
      {gpc?<p className="privacy-gpc"><i className="fas fa-shield-halved" aria-hidden="true"/> {tr.gpc}</p>:null}
     </div>
     <label className="privacy-switch">
      <input type="checkbox" role="switch" aria-label={tr.customization}
       checked={!gpc&&cookieChoice?.functional===true} disabled={gpc}
       onChange={event=>toggleCustomization(event.target.checked)}/>
      <span aria-hidden="true"/>
     </label>
    </div>
    {boardBusy?<p role="status" className="privacy-small">{tr.saving}</p>:null}
   </section>

   <ProfilePrivacySection/>
  </>}

  <section className="portal-card privacy-card" aria-labelledby="privacy-rights-title">
   <h2 id="privacy-rights-title"><i className="fas fa-scale-balanced" aria-hidden="true"/> {tr.rightsTitle}</h2>
   <p>{tr.rightsIntro}</p>
   <div className="privacy-rights-grid">
    {RIGHTS.map(right=><article key={right.type}
      className={'privacy-right-card'+(type===right.type?' is-selected':'')}>
     <h3><i className={'fas '+right.icon} aria-hidden="true"/> {right[lang]}</h3>
     <p>{lang==='es'?right.esWhat:right.enWhat}</p>
     <p>{lang==='es'?right.esNext:right.enNext}</p>
     <p className="privacy-right-time"><i className="fas fa-clock" aria-hidden="true"/> {tr.rightsTime}</p>
     <button type="button" className={'cta '+(type===right.type?'cta-primary':'cta-secondary')}
      aria-pressed={type===right.type} onClick={()=>pickRight(right.type)}>
      {type===right.type?tr.rightsSelected:tr.rightsSelect}</button>
    </article>)}
   </div>
  </section>

  {signedIn?<section className="portal-card privacy-card" ref={formRef} aria-labelledby="privacy-request-title">
   <h2 id="privacy-request-title">{tr.newRequest}</h2><p>{tr.review}</p>
   <form onSubmit={submit}>
    <label htmlFor="privacy-right">{tr.choose}</label>
    <select id="privacy-right" value={type} onChange={e=>setType(e.target.value)}>
     {RIGHTS.map(r=><option key={r.type} value={r.type}>{r[lang]}</option>)}
    </select>
    {type==='erase'?<p className="privacy-alert">{tr.eraseWarning}</p>:null}
    <label htmlFor="privacy-note">{tr.note}</label>
    <textarea id="privacy-note" rows={3} maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/>
    <p className="privacy-small">{tr.warning}</p>
    <button type="submit" className="cta cta-primary" disabled={busy}>{busy?tr.loading:tr.submit}</button>
   </form>
   {message?<p role="status" className="privacy-success">{message}</p>:null}
   {error?<p role="alert" className="privacy-alert">{error}</p>:null}
   <div className="privacy-list-head"><h2>{tr.requests}</h2>
    <button onClick={()=>void refresh()} type="button" className="cta cta-secondary">{tr.reload}</button></div>
   {!requests.length?<p>{tr.empty}</p>:<ul className="privacy-requests">{requests.map(r=>{
    const status=STATUSES[r.state]||{en:r.state,es:r.state,step:0};
    const terminal=TERMINAL.includes(r.state);
    const deadline=r.deadlineAt?new Date(r.deadlineAt):null;
    const days=deadline&&!Number.isNaN(deadline.getTime())
     ?Math.ceil((deadline.getTime()-Date.now())/86400000):null;
    const timing=terminal?tr.finished:days===null?'':days>1?tr.daysLeft.replace('{days}',days)
     :days===1?tr.dayLeft:days===0?tr.dueToday:days===-1?tr.overdueDay
     :tr.overdue.replace('{days}',Math.abs(days));
    return <li key={r.requestId}>
     <strong>{RIGHTS.find(x=>x.type===r.type)?.[lang]||r.type}</strong>
     <span className={'privacy-status-chip'+(terminal&&r.state!=='completed'?' is-terminal':'')}>
      {tr.status}: {status[lang]}</span>
     <span className="privacy-timeline" role="img" aria-label={status[lang]}>
      {[0,1,2,3,4].map(step=><span key={step}
       className={'privacy-dot'+(status.step>=step?' is-done':'')+(status.step===step?' is-current':'')}/>)}
     </span>
     <small>{tr.submitted}: {fmtDate(r.submittedAt,lang)||'—'}</small>
     <small>{tr.deadline}: {fmtDate(r.deadlineAt,lang)||'—'}{timing?' · '+timing:''}</small>
    </li>;
   })}</ul>}
  </section>:null}

  <section className="portal-card privacy-card" aria-labelledby="privacy-links-title">
   <h2 id="privacy-links-title">{tr.notice}</h2>
   <p>{tr.onlyNecessary}</p>
   <nav className="privacy-links" aria-label="Privacy navigation">
    <button type="button" className="privacy-cookie-action" onClick={openCookiePreferences}>
     <i className="fas fa-cookie" aria-hidden="true"/> {tr.cookies}</button>
    <a className="pup-link-button" href="/legal/privacy">{tr.policy}</a>
    <a className="pup-link-button" href="/privacy">{tr.activity}</a>
    <a className="pup-link-button" href="/legal/terms">{tr.terms}</a>
    <a className="pup-link-button" href="/leaderboard">{tr.rank}</a>
    <a className="pup-link-button" href="/account">{tr.back}</a>
   </nav>
  </section>
 </article>;
}
