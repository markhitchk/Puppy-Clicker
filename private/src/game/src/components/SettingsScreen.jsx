import {readGirlMapSync,readGirlMapNative} from '../../../storage/girlVersion.js';
import React,{useEffect,useState} from 'react';
import DangerHoldDialog from './DangerHoldDialog.jsx';
import GameIcon from './GameIcon.jsx';
import {Alert,BackHandler,Image,Linking,Platform,Pressable,ScrollView,Share,Switch,Text,TextInput,Vibration,View} from 'react-native';
import {colors as C,themedStyles} from '../theme.js';
import {ACCENT_PRESETS} from '../engine/settings.js';
import {guestLevel} from '../engine/progression.js';
import {validBirthday} from '../engine/onboarding.js';
import PuppyArtwork from '../../web/PuppyArtwork.jsx';
import {saveStatusPresentation,formatLastSaved} from '../../web/saveStatus.js';
import {playWebSound} from '../../web/soundEffects.js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ConfirmSignOut from '../../../account/ConfirmSignOut.jsx';
import LanguagePicker from '../../../components/LanguagePicker.jsx';
import {suggestDisplayName} from '../../../lib/nameSuggestions.js';
import {PARENTAL_EASY_PRESET} from '../engine/parentalSettings.js';
import {useBoundState,nativeBoundEnabled} from '../../../hooks/useBoundState.js';
import {transferText} from '../../../lib/puppyRarity.js';

// The one in-game settings screen for both platforms. It replaces the former
// split between the DOM WebSettings (web) and this React Native screen
// (Android): every section below renders from RN primitives, and the few
// capabilities that only make sense on one platform (browser fullscreen and
// the sign-out dialog on web, haptics and the release hub on Android) are
// gated inside this component instead of living in separate screens. Both
// platforms write through the same settings model (engine/settings.js) via
// the same act()/preference plumbing, so no stored preference changes.

const T=({children,muted=false,style,...props})=><Text {...props} style={[s.text,muted&&s.muted,style]}>{children}</Text>;
function Action({children,onPress,disabled=false,danger=false}){return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({pressed})=>[s.action,disabled&&{opacity:.45},pressed&&{opacity:.7},danger&&{borderColor:C.danger}]}><T style={{fontWeight:'700',color:danger?C.danger:C.accentInk,textAlign:'center'}}>{children}</T></Pressable>;}
function Toggle({title,detail,value,onChange,disabled=false}){return <View style={s.toggle}><View style={{flex:1,gap:3}}><T style={s.bold}>{title}</T>{detail?<T muted style={s.small}>{detail}</T>:null}</View><Switch accessibilityLabel={title} disabled={disabled} value={value===true} onValueChange={onChange} trackColor={{false:C.line,true:C.accent}} thumbColor={C.surface}/></View>;}
function Choices({label,value,items,onChange}){return <View style={{gap:6}}><T style={s.bold}>{label}</T><View style={s.choices}>{items.map(([id,title])=><Pressable key={id} accessibilityRole="radio" accessibilityState={{checked:value===id}} onPress={()=>onChange(id)} style={[s.choice,value===id&&s.selected]}><T style={{color:value===id?C.accentInk:C.text}}>{title}</T></Pressable>)}</View></View>;}
// Legal pages live on the website. On web these stay plain anchors to the
// bundled legal pages; on Android they open the same pages in the browser.
function LegalLink({path,children}){
 if(Platform.OS==='web')return <a className="cyber-button secondary" href={path}>{children}</a>;
 return <Action onPress={()=>Linking.openURL('https://puppy-clicker.vercel.app'+path)}>{children}</Action>;
}
export default function SettingsScreen({g,act,onOpen,registry,notifications,diagnostics,betaMode=false,account,onConnectAccount,onUpdateAccountName,onUpdateBirthday,cloudState,syncStatus,lastSavedAt=null,pendingActions=0,gameplayBusy=false,queuedTaps=0,onRefreshAccount,webMode=false,parentalSettings=null,parentalPinSet=false,onUpdateParentalSettings,focusSection=null,onReplayGuide=null,onStartHunt=null}){
 const web=Platform.OS==='web';
 // Identity card below shows the current puppy's artwork, so a Ko-fi
 // bound copy of that puppy is labelled there with the shared wording.
 // Settings shows no accessory anywhere, so there is no accessory
 // label to add on this screen.
 const boundState=useBoundState(nativeBoundEnabled(account));
 const puppyCopy=boundState.puppies[g.puppyStyle];
 const [expanded,setExpanded]=useState(null),[danger,setDanger]=useState(false),[dangerAction,setDangerAction]=useState(null);
 const [name,setName]=useState(g.guestName),[puppy,setPuppy]=useState(g.puppyName);
 const [profileBusy,setProfileBusy]=useState(false),[profileMessage,setProfileMessage]=useState('');
 const [month,setMonth]=useState(String(g.birthdayMonth||'')),[day,setDay]=useState(String(g.birthdayDay||''));
 const [hex,setHex]=useState(g.accentHex),[custom,setCustom]=useState(false),[report,setReport]=useState(''),[category,setCategory]=useState('Bug');
 const [searchTerm,setSearchTerm]=useState(''),[message,setMessage]=useState(''),[refreshing,setRefreshing]=useState(false);
 const [fullscreen,setFullscreen]=useState(()=>web&&typeof document!=='undefined'?Boolean(document.fullscreenElement):false);
 const [confirmSignOut,setConfirmSignOut]=useState(false),[signOutError,setSignOutError]=useState(''),[signOutBusy,setSignOutBusy]=useState(false);
 // Parental Settings + Parental PIN (server-verified). The PIN itself is
 // kept only in this screen's state for the current settings session;
 // the server stores a salted hash and checks it on every save.
 const [parentalBusy,setParentalBusy]=useState(false),[parentalMessage,setParentalMessage]=useState('');
 const [pinUnlocked,setPinUnlocked]=useState(false),[sessionPin,setSessionPin]=useState('');
 const [pinCreatedHere,setPinCreatedHere]=useState(false);
 const [pinEntry,setPinEntry]=useState(''),[pinConfirm,setPinConfirm]=useState('');
 const [changePinOpen,setChangePinOpen]=useState(false),[newPinEntry,setNewPinEntry]=useState(''),[newPinConfirm,setNewPinConfirm]=useState('');
 const pinIsSet=parentalPinSet||pinCreatedHere;
 const parentalCanEdit=!!parentalSettings&&!!onUpdateParentalSettings&&pinIsSet&&pinUnlocked;
 const parentalErrorText=e=>{const code=String(e?.message||'');
  if(code.includes('PARENTAL_PIN_INCORRECT'))return 'That Parental PIN is not correct. Try again.';
  if(code.includes('PARENTAL_PIN_REQUIRED'))return 'Enter the Parental PIN to change Parental Settings.';
  if(code.includes('PARENTAL_PIN_INVALID'))return 'A Parental PIN is exactly 4 digits.';
  return 'Unable to save Parental Settings. Reconnect and retry.';};
 const runParental=(promise,okText)=>{setParentalBusy(true);setParentalMessage('');
  Promise.resolve(promise).then(()=>setParentalMessage(okText)).catch(e=>setParentalMessage(parentalErrorText(e))).finally(()=>setParentalBusy(false));};
 const saveParentalSettings=next=>runParental(onUpdateParentalSettings(next,{pin:sessionPin||undefined}),'Parental Settings saved.');
 const saveParentalField=patch=>{if(!parentalSettings)return;const next={...parentalSettings,...patch};
  next.easyMode=next.hideDonationMessages===true&&next.earningsMultiplier===PARENTAL_EASY_PRESET.earningsMultiplier&&next.priceDiscountPercent===PARENTAL_EASY_PRESET.priceDiscountPercent&&next.noWaiting===true&&next.lockCasino===true&&next.lockGacha===false;
  saveParentalSettings(next);};
 useEffect(()=>{if(focusSection)setExpanded(focusSection);},[focusSection]);
 useEffect(()=>setHex(g.accentHex),[g.accentHex]);
 // Identity artwork honors the same device-local Boy/Girl choice as the
 // puppy details dialogs ('pup-girl-version' map by puppy id, default Boy).
 const stylePup=registry?.items?.find(p=>p.id===g.puppyStyle);
 const [girlIdentity,setGirlIdentity]=useState(false);
 useEffect(()=>{if(!stylePup?.girlImage){setGirlIdentity(false);return;}
  try{if(web&&typeof localStorage!=='undefined'){setGirlIdentity(readGirlMapSync()[g.puppyStyle]==='girl');return;}}catch{}
  let alive=true;readGirlMapNative(AsyncStorage).then(m=>{if(alive)setGirlIdentity(m[g.puppyStyle]==='girl');}).catch(()=>{});
  return()=>{alive=false;};},[web,g.puppyStyle,stylePup?.girlImage]);
 useEffect(()=>{if(!profileBusy)setName(g.guestName);},[g.guestName,profileBusy]);
 useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',()=>{if(!expanded)return false;setExpanded(null);return true;});return ()=>sub.remove();},[expanded]);
 useEffect(()=>{if(!web)return;const change=()=>setFullscreen(Boolean(document.fullscreenElement));document.addEventListener('fullscreenchange',change);return()=>document.removeEventListener('fullscreenchange',change);},[web]);
 const pref=(name,value)=>act({type:'setPreference',name,value});
 const toggle=(name,title,detail)=><Toggle title={title} detail={detail} value={g[name]} onChange={v=>pref(name,v)}/>;
 const connected=cloudState==='LIVE_SYNCED'&&!['BLOCKED','RECONNECTING','SAVED_DISPLAY_ERROR'].includes(syncStatus?.state);
 const pending=<T muted>{webMode?'This feature requires server-verified PupEye ownership before browser transactions are enabled.':betaMode?'Live gameplay is signed and saved to Pup Account. This specific feature is not yet available until its server-side implementation is verified.':'Available after verified account migration.'}</T>;
 const refreshCloud=async()=>{setRefreshing(true);try{const ok=await onRefreshAccount();setMessage(ok?'Cloud progress refreshed.':'Unable to refresh right now. Please try again.');}catch{setMessage('Unable to refresh right now. Please try again.');}finally{setRefreshing(false);}};
 const sections=[
  {group:'ACCOUNT',id:'profile',icon:'fa-user',title:'Profile',subtitle:g.guestName+' · Level '+guestLevel(g),keywords:'profile display name nickname puppy name birthday roster collection achievements xp suggest',body:<>
   <T muted>{webMode?'Website Account · Your browser game is saved to your signed-in Supabase account, separate from native PupEye progress.':betaMode?'Pup Account · Signed gameplay saves directly to Supabase and syncs between verified installations.':'Guest · Level '+guestLevel(g)+' · Saved on this device'}</T><T style={s.bold}>Display name</T><TextInput accessibilityLabel="Display name" value={name} onChangeText={setName} maxLength={24} style={s.input}/><Action disabled={profileBusy} onPress={()=>{try{setName(suggestDisplayName(name));setProfileMessage('');}catch{setProfileMessage('Secure name suggestions are unavailable on this device.');}}}><GameIcon name="fa-dice" size={14}/> Suggest Display Name</Action><Action disabled={profileBusy||!name.trim()||name.trim().length<2||name.trim().length>24} onPress={()=>{
    if(!betaMode&&!webMode){act({type:'onboardPlayer',name});return;}
    setProfileBusy(true);setProfileMessage('');
    Promise.resolve(onUpdateAccountName?.(name.trim()))
     .then(()=>setProfileMessage('Display name saved to your Pup Account.'))
     .catch(error=>setProfileMessage(error?.message||'Unable to save. Reconnect and retry.'))
     .finally(()=>setProfileBusy(false));
   }}>{profileBusy?'Saving…':'Save Display Name'}</Action>
    {profileMessage?<T accessibilityRole="alert" muted>{profileMessage}</T>:null}
   <T style={s.bold}>Puppy name</T><TextInput accessibilityLabel="Puppy name" value={puppy} onChangeText={setPuppy} maxLength={18} style={s.input}/><Action disabled={!puppy.trim()} onPress={()=>act({type:'rename',name:puppy})}>Save Puppy Name</Action>
   <T style={s.bold}>Birthday</T><T muted>No birth year is stored. Leave both fields empty to skip.</T><View style={s.choices}><TextInput accessibilityLabel="Birthday month" placeholder="Month (1–12)" placeholderTextColor={C.muted} keyboardType="number-pad" maxLength={2} value={month} onChangeText={setMonth} style={[s.input,{flex:1}]}/><TextInput accessibilityLabel="Birthday day" placeholder="Day (1–31)" placeholderTextColor={C.muted} keyboardType="number-pad" maxLength={2} value={day} onChangeText={setDay} style={[s.input,{flex:1}]}/></View><Action disabled={!validBirthday(Number(month),Number(day))} onPress={()=>{
     if(webMode){act({type:'webBirthday',month:Number(month),day:Number(day)});setProfileMessage('Website birthday preference saved.');}
     else if(betaMode){void onUpdateBirthday?.({birthdayMonth:Number(month),birthdayDay:Number(day)}).then(ok=>setProfileMessage(ok?'Birthday saved securely on this device.':'Unable to save birthday.')).catch(()=>setProfileMessage('Unable to save birthday.'));}
     else act({type:'onboardBirthday',month:Number(month),day:Number(day)});
    }}>Save Birthday</Action><Action onPress={()=>onOpen('roster')}>Manage Puppies & Nicknames</Action><Action onPress={()=>onOpen('achievements')}>Achievements & XP</Action>
  </>},
  ...((betaMode||webMode)?[{group:'ACCOUNT',id:'account',icon:'fa-lock',title:webMode?'Web Account':'Pup Account',subtitle:'Manage your sign-in, cloud save and contact details',keywords:'account cloud sync progress refresh sign out login pup account save connection',body:<>
    <T muted>{webMode?'Your website session is authenticated; native Android PupEye saves and device authority remain separate.':'Sign-in and cloud progress load automatically during startup.'}</T>
    <T>Signed in as {account?.displayName||account?.username||g.guestName}.</T>
    {webMode?<T accessibilityRole="status">{gameplayBusy?'Saving your progress…':connected?'Cloud progress is connected.':'Cloud progress needs attention. Refresh to check your connection.'}</T>:null}
    {webMode?<T muted>Your confirmed gameplay actions are saved to your Pup Account. {web?'Browser preferences are stored separately on this device.':'Preferences are stored separately on this device.'}</T>:null}
    <Action disabled={refreshing||gameplayBusy} onPress={refreshCloud}>{refreshing?'Refreshing…':'Refresh Cloud Progress'}</Action>
    {web?<a className="cyber-button secondary" href="/account" aria-disabled={gameplayBusy} onClick={event=>{if(gameplayBusy)event.preventDefault();}}>Manage Pup Account</a>:null}
    {!web&&betaMode?<><Action onPress={()=>onOpen('account-details')}>View Account Details</Action><Action onPress={onConnectAccount}>Manage Pup Account Sign-in</Action></>:null}
    {web?<Action disabled={signOutBusy||gameplayBusy} onPress={()=>{setSignOutError('');setConfirmSignOut(true);}}>Sign Out / Switch Account</Action>:webMode?<Action onPress={onConnectAccount}>Sign Out / Switch Account</Action>:null}
   </>}]:[]),
  // Parental Controls live on /account (Mark's original ask). Web shows
  // one link row there; Android has no account page, so the native app
  // keeps the full PIN form below — preset parents on the app must not
  // lose access. Enforcement is server-side either way.
  ...(web&&parentalSettings?[{group:'ACCOUNT',id:'parental',icon:'fa-child-reaching',title:'Parental Controls',subtitle:'Manage in your Pup Account',keywords:'parental kids easy mode family child casino gacha donations pin multiplier discount account',body:<>
   <T muted>Easy Mode, Treats multiplier, price discount, no waiting, donation-message hiding and the Casino/Gacha locks are managed by a parent in the Pup Account, protected by the Parental PIN.</T>
   <a className="cyber-button secondary" href="/account#parental">Open Parental Controls in your Pup Account</a>
  </>}]:!web&&parentalSettings&&onUpdateParentalSettings?[{group:'ACCOUNT',id:'parental',icon:'fa-child-reaching',title:'Parental Settings',subtitle:'Easy mode and content locks for young players',keywords:'parental kids easy mode family child casino gacha donations pin multiplier discount',body:<>
   <T muted>Parental Settings are saved to this Pup Account and follow it on every device. A 4-digit Parental PIN keeps them from being changed without a parent. The PIN is stored safely on the server — never write it here for anyone else to see.</T>
   {!pinIsSet?<>
    <T style={s.bold}>Create a Parental PIN</T>
    <T muted>First, a parent creates the PIN. It is needed for every Parental Settings change from now on.</T>
    <TextInput accessibilityLabel="New Parental PIN" placeholder="4-digit PIN" placeholderTextColor={C.muted} keyboardType="number-pad" secureTextEntry maxLength={4} value={pinEntry} onChangeText={setPinEntry} style={s.input}/>
    <TextInput accessibilityLabel="Confirm Parental PIN" placeholder="Enter the PIN again" placeholderTextColor={C.muted} keyboardType="number-pad" secureTextEntry maxLength={4} value={pinConfirm} onChangeText={setPinConfirm} style={s.input}/>
    <Action disabled={parentalBusy||!/^\d{4}$/.test(pinEntry)||pinEntry!==pinConfirm} onPress={()=>{
     runParental(onUpdateParentalSettings(undefined,{newPin:pinEntry}).then(()=>{setSessionPin(pinEntry);setPinCreatedHere(true);setPinUnlocked(true);setPinEntry('');setPinConfirm('');}),'Parental PIN created. Parental Settings are unlocked for this visit.');
    }}>{parentalBusy?'Saving…':'Create Parental PIN'}</Action>
   </>:!pinUnlocked?<>
    <T style={s.bold}>Enter the Parental PIN</T>
    <T muted>A parent enters the PIN once to change Parental Settings during this visit.</T>
    <TextInput accessibilityLabel="Parental PIN" placeholder="4-digit PIN" placeholderTextColor={C.muted} keyboardType="number-pad" secureTextEntry maxLength={4} value={pinEntry} onChangeText={setPinEntry} style={s.input}/>
    <Action disabled={parentalBusy||!/^\d{4}$/.test(pinEntry)} onPress={()=>{
     runParental(onUpdateParentalSettings(undefined,{pin:pinEntry}).then(()=>{setSessionPin(pinEntry);setPinUnlocked(true);setPinEntry('');}),'Parental Settings unlocked for this visit.');
    }}>{parentalBusy?'Checking…':'Unlock Parental Settings'}</Action>
   </>:<>
    <Toggle title="Easy Mode for Kids" detail="The full easy preset: 10× Treats, 90% off prices, no waiting, donation messages hidden and the Casino locked. Gacha stays open." value={parentalSettings.easyMode} disabled={parentalBusy||!parentalCanEdit} onChange={v=>{if(v)saveParentalSettings({...PARENTAL_EASY_PRESET,pinPromptSeen:parentalSettings.pinPromptSeen});else saveParentalField({easyMode:false});}}/>
    <Choices label="TREATS MULTIPLIER" value={parentalSettings.earningsMultiplier} items={[[1,'1× Normal'],[2,'2×'],[5,'5×'],[10,'10×'],[20,'20×']]} onChange={v=>{if(!parentalBusy&&parentalCanEdit)saveParentalField({earningsMultiplier:v});}}/>
    <Choices label="PRICE DISCOUNT" value={parentalSettings.priceDiscountPercent} items={[[0,'0% off'],[50,'50% off'],[75,'75% off'],[90,'90% off'],[95,'95% off']]} onChange={v=>{if(!parentalBusy&&parentalCanEdit)saveParentalField({priceDiscountPercent:v});}}/>
    <Toggle title="No waiting" detail="No tired-puppy tap blocks, no Dog Park timer, and care meters do not drop while away." value={parentalSettings.noWaiting} disabled={parentalBusy||!parentalCanEdit} onChange={v=>saveParentalField({noWaiting:v})}/>
    <Toggle title="Hide donation messages" detail="Hides the pinned Developer Message asking for Ko-fi support." value={parentalSettings.hideDonationMessages} disabled={parentalBusy||!parentalCanEdit} onChange={v=>saveParentalField({hideDonationMessages:v})}/>
    <Toggle title="Lock the Casino" detail="Slots, roulette, blackjack, plinko, scratchers and the lucky wheel are closed, including exchanging Treats for chips." value={parentalSettings.lockCasino} disabled={parentalBusy||!parentalCanEdit} onChange={v=>saveParentalField({lockCasino:v})}/>
    <Toggle title="Lock Gacha" detail="Capsule pulls are closed. Gacha always wins a puppy, so it is left open in the Easy Mode preset." value={parentalSettings.lockGacha} disabled={parentalBusy||!parentalCanEdit} onChange={v=>saveParentalField({lockGacha:v})}/>
    <Action disabled={parentalBusy} onPress={()=>setChangePinOpen(!changePinOpen)}>{changePinOpen?'Cancel PIN change':'Change Parental PIN'}</Action>
    {changePinOpen?<>
     <TextInput accessibilityLabel="New Parental PIN" placeholder="New 4-digit PIN" placeholderTextColor={C.muted} keyboardType="number-pad" secureTextEntry maxLength={4} value={newPinEntry} onChangeText={setNewPinEntry} style={s.input}/>
     <TextInput accessibilityLabel="Confirm new Parental PIN" placeholder="Enter the new PIN again" placeholderTextColor={C.muted} keyboardType="number-pad" secureTextEntry maxLength={4} value={newPinConfirm} onChangeText={setNewPinConfirm} style={s.input}/>
     <Action disabled={parentalBusy||!/^\d{4}$/.test(newPinEntry)||newPinEntry!==newPinConfirm} onPress={()=>{
      runParental(onUpdateParentalSettings(undefined,{pin:sessionPin,newPin:newPinEntry}).then(()=>{setSessionPin(newPinEntry);setNewPinEntry('');setNewPinConfirm('');setChangePinOpen(false);}),'Parental PIN changed.');
     }}>{parentalBusy?'Saving…':'Save New PIN'}</Action>
    </>:null}
   </>}
   {parentalMessage?<T accessibilityRole="alert" muted>{parentalMessage}</T>:null}
  </>}]:[]),
  {group:'ACCOUNT',id:'discord',icon:'fa-comments',title:'Discord',subtitle:'Connect or manage your Discord account',keywords:'discord connect account link',body:betaMode?<><Action onPress={onConnectAccount}>Connect Pup Account with Discord</Action><T muted>Discord sign-in and account management remain available in Settings.</T></>:pending},
  {group:'APP & EXPERIENCE',id:'appearance',icon:'fa-palette',title:'Appearance',subtitle:'Theme, accent color, scale, contrast and motion',keywords:'appearance accessibility theme dark light system color accent hex size compact contrast reduced motion',body:<>
   <Choices label="THEME" value={g.themeMode} items={[["light","Light"],["dark","Dark"],["system","Follow System"]]} onChange={v=>pref('themeMode',v)}/>
   <T style={s.bold}>ACCENT COLOR</T><T muted>Current: {ACCENT_PRESETS.find(p=>p[1]===g.accentHex)?.[0]||g.accentHex}</T>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:10}}>{ACCENT_PRESETS.map(([title,color])=><Pressable key={color} accessibilityRole="radio" accessibilityLabel={title} accessibilityState={{checked:g.accentHex===color}} onPress={()=>pref('accentHex',color)} style={{alignItems:'center',gap:4}}><View style={[s.swatch,{backgroundColor:color,borderColor:g.accentHex===color?C.text:C.line}]}>{g.accentHex===color?<GameIcon name="fa-check" size={14} color="#071014"/>:null}</View><T style={s.small}>{title.split(' ')[0]}</T></Pressable>)}</ScrollView>
   <Action onPress={()=>setCustom(!custom)}>Custom Color</Action>{custom?<><TextInput accessibilityLabel="Custom accent HEX" value={hex} onChangeText={setHex} autoCapitalize="characters" maxLength={7} style={s.input}/><Action disabled={!/^#[0-9a-f]{6}$/i.test(hex)} onPress={()=>{pref('accentHex',hex);setCustom(false);}}>Apply Custom Color</Action></>:null}
   <View style={s.preview}><T style={s.bold}>THEME EXAMPLE</T><T>Puppy Clicker</T><T muted>Current theme</T><View style={[s.action,{backgroundColor:C.accent}]}><T style={{color:C.onAccent}}>Accent example</T></View><T muted>{g.themeMode} · {g.accentHex}</T></View>
   <Choices label="Performance preset" value={g.performancePreset} items={[["automatic","Automatic"],["quality","Quality"],["battery_saver","Battery Saver"]]} onChange={v=>pref('performancePreset',v)}/>
   {toggle('animatedUi','Animated UI','Optional interface transitions and decorative movement.')}
   {toggle('buttonAnimations','Button animations','Small press and interaction motion.')}
   {toggle('reducedMotion','Reduced motion','Minimizes non-essential movement.')}
   {toggle('highContrast','High contrast','Strengthens separation between text, cards and controls.')}
   <Choices label="UI scale" value={g.uiScale} items={[["compact","Compact"],["default","Default"],["large","Large"]]} onChange={v=>pref('uiScale',v)}/>
  </>},
  {group:'APP & EXPERIENCE',id:'play',icon:'fa-gamepad',title:'Play & Performance',subtitle:'Interaction, feedback, input and display',keywords:'play performance graphics mouse pointer cursor tap animations quality battery fullscreen compact numbers haptics vibration effects sound volume mute audio',body:<>
   {!web?toggle('hapticsEnabled','Haptic feedback','Android vibration feedback for supported interactions.'):null}
   {!web&&g.hapticsEnabled?<Action onPress={()=>Vibration.vibrate(30)}>Test Haptic</Action>:null}
   {web?<>
    {toggle('soundEffectsEnabled','Sound effects','Web only. Gentle tap, button, reward and casino sounds in this browser.')}
    <Choices label="SOUND VOLUME" value={g.soundEffectsVolume??50} items={[[25,'Quiet'],[50,'Normal'],[75,'Loud'],[100,'Max']]} onChange={v=>pref('soundEffectsVolume',v)}/>
    <Action disabled={g.soundEffectsEnabled===false} onPress={()=>playWebSound('success',{fromGesture:true})}>Test Sound</Action>
   </>:null}
   {toggle('animationsEnabled','Tap animations','Puppy idle and tap motion.')}
   {toggle('compactNumbers','Compact numbers','Use K, M and B for large balances.')}
   {toggle('reducedMotion','Reduced visual effects','Uses the same reduced-motion preference as Appearance.')}
   {toggle('puppyPointerEnabled','Puppy mouse pointer','For a mouse or trackpad; touch controls keep working.')}
   {web?<a className="cyber-button secondary" href="/settings#puppy-pointer-settings"><i className="fas fa-computer-mouse" aria-hidden="true"/> System or Puppy pointer · custom size & click highlights</a>:null}
   {web?(typeof document!=='undefined'&&document.fullscreenEnabled?<Action onPress={async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();onOpen('play');}catch{setMessage('Fullscreen is unavailable in this browser window.');}}}>{fullscreen?'Exit Fullscreen':'Play in Fullscreen'}</Action>:<T muted>Fullscreen availability depends on your browser.</T>):null}
   <T muted>{webMode?'Your confirmed gameplay actions are saved to your Pup Account.':betaMode?'Automatic cloud backup: Enabled':'Auto-save: Active · local guest save'}</T>
  </>},
  {group:'APP & EXPERIENCE',id:'notifications',icon:'fa-bell',title:'Notifications',subtitle:'Permissions, reminders and the in-game inbox',keywords:'notifications browser permissions reminders daily reward inbox test android',body:<>
   {web?<><T style={s.bold}>Browser Permission</T><T>{notifications.permission==='granted'?'Allowed':notifications.permission==='denied'?'Blocked':notifications.permission==='unsupported'?'Not supported':'Not requested'}</T>
   {notifications.permission==='default'?<Action onPress={()=>void notifications.request()}>Enable Browser Notifications</Action>:null}
   {notifications.permission==='denied'?<T muted>To enable notifications, change this website’s permission in your browser’s site settings.</T>:null}
   {notifications.permission==='unsupported'?<T muted>This browser does not support desktop notifications. Your in-game inbox is still available.</T>:null}</>:<>
   <T style={s.bold}>Notification Permission</T><T muted>{notifications.permission==='granted'?'Android notifications are allowed.':notifications.permission==='unsupported'?'Android notification delivery is available in the Android app.':'Android notification permission is required for alerts outside the app.'}</T>
   {notifications.permission!=='granted'?<Action disabled={notifications.permission==='unsupported'} onPress={notifications.permission==='denied'?notifications.openSystemSettings:notifications.request}>{notifications.permission==='denied'?'Open Android Settings':'Allow Notifications'}</Action>:null}</>}
   {toggle('dailyRewardNotifications','Daily reward reminders','Daily gifts and claimable reward reminders.')}
   {toggle('gameEventNotifications','Game event reminders','Dog Park Adventure completion alerts.')}
   {toggle('updateNotifications','App Updates','Keep update notices in the notification inbox when available.')}
   {toggle('puppyAttentionNotifications','Puppy Attention',"Every two hours while away, using your puppy's care status when scheduled.")}
   {toggle('helpPopupsEnabled','Help pop-ups','Need help? dialogs when a puppy need or reward is left too long. Snoozing a tip pauses it; turning this off stops them all.')}
   {onReplayGuide?<Action onPress={onReplayGuide}>Replay guide</Action>:null}
   {onStartHunt?<Action onPress={onStartHunt}>Today's Paw Hunt</Action>:null}
   {toggle('quietHoursEnabled','Quiet hours','Hold reminder alerts overnight. The in-game inbox still records everything.')}
   {g.quietHoursEnabled?<>
    <Choices label="Quiet from" value={g.quietHoursStart} items={[[21,'9 PM'],[22,'10 PM'],[23,'11 PM'],[0,'12 AM']]} onChange={v=>pref('quietHoursStart',v)}/>
    <Choices label="Quiet until" value={g.quietHoursEnd} items={[[6,'6 AM'],[7,'7 AM'],[8,'8 AM'],[9,'9 AM']]} onChange={v=>pref('quietHoursEnd',v)}/>
   </>:null}
   <T muted>{web?'Reminders run while this website is open.':betaMode?'PupEye notification delivery and original Kotlin history are not yet ported to this beta.':'Local reminders are enabled for this preview. Remote update notices and the original Kotlin notification history still need account integration.'}</T>
   {notifications.error?<T accessibilityRole="alert" style={{color:C.danger}}>{notifications.error}</T>:null}
   <Action onPress={()=>{notifications.check();onOpen('notifications');}}>Open Notification Inbox</Action><Action onPress={()=>{notifications.sendTest();setMessage('Test message added to your notification inbox.');}}>Send Test Notification</Action>
  </>},
  {group:'APP & EXPERIENCE',id:'privacy',icon:'fa-shield-halved',title:'Privacy & Data',subtitle:'Diagnostics, crash reporting, network use and PupEye privacy',keywords:'privacy diagnostics crash reports data support identity telemetry',body:<>
   {toggle('anonymousDiagnosticsEnabled','Optional anonymous diagnostics','Record recent screen visits locally for troubleshooting. No telemetry is uploaded.')}
   {toggle('crashReportsEnabled','Optional crash reports','Save a local error summary when the app can finish writing it. No remote crash destination is configured.')}
   {toggle('supportIdentityEnabled','Include account identity in support reports','Include your local display name only when you choose to share a support report.')}
   <T muted>{webMode?'Website gameplay uses your authenticated Pup Account, not guest progression. Confirmed actions use signed cloud writes; unsupported actions remain blocked.':betaMode?'Beta gameplay uses your authenticated Pup Account, not guest progression. Taps, care, shop, Gacha, daily rewards, XP and casino settlements use signed cloud writes; unsupported actions remain blocked.':'Guest data stays on this device. Network access loads roster assets and monthly goals. PupEye and authoritative cloud saves still require migration.'}</T><T muted>{diagnostics?.summary||'No local diagnostics recorded.'}</T><Action onPress={diagnostics?.clear}>Clear Local Diagnostics</Action>
  </>},
  {group:'GAME',id:'data',icon:'fa-floppy-disk',title:'Data Management',subtitle:'Cloud backup, roster data and local preferences',keywords:'browser data storage cache reset preferences roster metadata backup cloud danger delete',body:<>
   <T style={s.bold}>CURRENT SAVE</T><T muted>{(betaMode||webMode)?'Your game progress is stored securely in Pup Account after confirmed actions.':'Local guest save. Your original Kotlin app and cloud progress are separate.'}</T>
   {(betaMode||webMode)?<View style={{gap:7}}>
    <T style={s.bold}>CLOUD BACKUP</T>
    {(()=>{const save=saveStatusPresentation(syncStatus,{pendingActions,queuedTaps});const lastSaved=formatLastSaved(lastSavedAt);return <>
    <T accessibilityRole="alert" style={[s.small,{color:save.tone==='danger'?C.danger:C.text}]}>
     {save.kind==='saved'?'Cloud backup working. '+save.label+'.':save.label}{save.detail?' ('+save.detail+')':''}
    </T>
    {lastSaved?<T muted style={s.small}>{lastSaved}</T>:null}
    </>;})()}
    {syncStatus?.notice?<T muted style={s.small}>{syncStatus.notice}</T>:null}
    {betaMode?<><T muted style={s.small}>Check Cloud Backup verifies your save connection without spending Treats or changing XP.</T>
    <Action disabled={syncStatus?.state==='SAVING'} onPress={()=>act({type:'syncProbe'})}>{syncStatus?.state==='SAVING'?'Checking…':'Check Cloud Backup'}</Action></>:null}
    <Action onPress={()=>{void onRefreshAccount?.();}}>Refresh Game Progress</Action>
   </View>:null}
   <T style={s.bold}>PUPPY ROSTER DATA</T>
   <T muted>{registry.items.length} puppies available{registry.source?' · Roster source: '+registry.source:''} · {registry.refreshing?'Refreshing roster…':registry.status}</T>
   <T muted>{web?'Appearance and notification preferences are saved only in this browser. Clearing browser storage resets these preferences; your Pup Account cloud progress is separate.':'Appearance and notification preferences are saved on this device; your Pup Account cloud progress is separate.'}</T>
   <Action disabled={registry.refreshing} onPress={registry.refresh}>{registry.refreshing?'Refreshing…':'Refresh Puppy Roster'}</Action><Action disabled={registry.refreshing} onPress={registry.clearCache}>Clear Roster Metadata Cache</Action>
   <T muted>Clearing roster metadata keeps your puppy collection and cloud save intact.</T>
   <Action onPress={()=>setDanger(!danger)}>Danger Zone <GameIcon name={danger?'fa-chevron-up':'fa-chevron-down'} size={13}/></Action>{danger?<>
    <Action danger onPress={()=>setDangerAction('settings')}>Reset Settings</Action>
    {!web&&!betaMode?<><Action danger onPress={()=>setDangerAction('progress')}>Reset Game Progress</Action><Action danger onPress={()=>setDangerAction('delete')}>Delete Local Save Data</Action></>:web||betaMode?<T muted>Destructive progress actions are not available for signed-in accounts.</T>:null}
   </>:null}
  </>},
  {group:'SUPPORT',id:'support',icon:'fa-paw',title:'Support & Reports',subtitle:'Report bugs, account problems, users, Casino issues and more',keywords:'support report bug share help account casino',body:<>
   <Choices label="Report type" value={category} items={['Bug','Account','Casino','Other'].map(x=>[x,x])} onChange={setCategory}/><TextInput accessibilityLabel="Support report" multiline placeholder="What happened? Include the steps to reproduce." placeholderTextColor={C.muted} value={report} onChangeText={setReport} maxLength={2000} style={[s.input,{minHeight:110,textAlignVertical:'top'}]}/>
   <Action disabled={!report.trim()} onPress={async()=>{const text=`Puppy Clicker React Beta 1.8.0\n${category} report\n${g.supportIdentityEnabled?'Player: '+g.guestName+'\n':''}${report.trim()}`;
     try{
      if(web){if(globalThis.navigator?.share)await globalThis.navigator.share({text});else if(globalThis.navigator?.clipboard?.writeText){await globalThis.navigator.clipboard.writeText(text);setMessage('Support report copied to your clipboard.');}else setMessage('Sharing is unavailable in this browser.');}
      else await Share.share({message:text});
     }catch(e){if(web)setMessage('Unable to share your report.');else Alert.alert('Unable to share',e.message);}
    }}>Share Support Report</Action><T muted>{web?'Choose where to send your report, or copy it to your clipboard.':'Choose where to send your report in Android’s share menu.'}</T>
  </>},
  {group:'ADVANCED',id:'pupeye',icon:'fa-eye',title:'PupEye Protection',subtitle:'Fair-play and save integrity',keywords:'pupeye protection fair play integrity',body:pending},
  ...(!web?[{group:'ADVANCED',id:'release-hub',icon:'fa-rotate-right',title:'Release Hub',subtitle:"What's New, installed build and app updates",keywords:'release hub updates version builds whats new',body:<><T style={s.bold}>{betaMode?'React Native [Beta] 1.8.0':'React Native preview 1.8.0'}</T><T muted>Settings controls, local notification inbox and original hardware pointer artwork.</T><Action onPress={()=>Linking.openURL('https://github.com/markhitchk/pup-clinker/actions/workflows/react-native-preview-apk.yml')}>View Preview Builds</Action></>}]:[]),
  {group:'ADVANCED',id:'about',icon:'fa-circle-info',title:'About Puppy Clicker',subtitle:'Version, links, development and legal information',keywords:'about website update reload privacy policy terms legal version',body:<>
   <Image source={({uri:"/assets/logos/puppy_clicker.png"})} resizeMode="contain" style={s.aboutLogo}/>
   {web?<><T style={s.bold}>Puppy Clicker · Web Edition</T><T>Built by Harley’s Studios</T><T muted>Reload the page to load the latest website update.</T><Action disabled={gameplayBusy||queuedTaps>0} onPress={()=>window.location.reload()}>Reload Website</Action></>:<><T style={s.bold}>Puppy Clicker · 1.8.0 {betaMode?'Beta':'Preview'}</T><T>Built by Harley’s Studios</T><T muted>React Native Android · {betaMode?'com.harleytg.puppyclicker.beta':'com.harleytg.puppyclicker.preview'}</T><T muted>Production account migration and Google Play release validation are still required.</T></>}
   <LegalLink path="/legal/privacy">Privacy Policy</LegalLink><LegalLink path="/legal/terms">Terms of Use</LegalLink>
  </>}
 ];
 const search=searchTerm.trim().toLocaleLowerCase();
 const termMatches=(section,term)=>!term||term.split(/\s+/).every(word=>(section.title+' '+section.subtitle+' '+section.keywords).toLocaleLowerCase().includes(word));
 const matches=section=>termMatches(section,search);
 const updateSearch=value=>{const term=value.trim().toLocaleLowerCase();setSearchTerm(value);setMessage('');setExpanded(term?sections.find(section=>termMatches(section,term))?.id??null:null);};
 const groups=[...new Set(sections.map(section=>section.group))];
 const renderSection=section=><View key={section.id} style={s.section}>
  <Pressable accessibilityRole="button" accessibilityLabel={section.title} accessibilityState={{expanded:expanded===section.id}} onPress={()=>{setExpanded(expanded===section.id?null:section.id);setDanger(false);setMessage('');}} style={s.sectionHead}>
   <View style={s.iconBox}><GameIcon name={section.icon} size={20}/></View><View style={{flex:1,gap:3}}><T style={s.sectionTitle}>{section.title}</T><T muted style={s.subtitle}>{section.subtitle}</T></View><GameIcon name={expanded===section.id?"fa-chevron-up":"fa-chevron-right"} size={16} color={C.accentInk}/>
  </Pressable>{expanded===section.id?<View style={s.body}>{section.body}{message?<T accessibilityRole="status" muted>{message}</T>:null}</View>:null}
 </View>;
 return <View style={s.page}>
  <View><T muted style={s.description}>Everything in one place. Tap a card to expand its settings.</T></View>
  {web?<View style={s.webTools}><LanguagePicker/><a className="cyber-button secondary" href="/settings"><i className="fas fa-gear" aria-hidden="true"/> Browser & graphics settings</a></View>:null}
  <View style={s.identity}>
   <PuppyArtwork id={g.puppyStyle} name={g.puppyName} size={76} uri={girlIdentity&&stylePup?.girlImage?stylePup.girlImage:undefined}/>
   <View style={{flex:1,gap:8,minWidth:0}}><T numberOfLines={1} style={s.identityName}>{g.guestName}</T><View style={s.choices}><T style={s.badge}>Lv {guestLevel(g)}</T><T style={s.badge}>{g.xp} XP</T></View>{puppyCopy?.bound?<View style={{alignSelf:'flex-start',maxWidth:'100%',borderWidth:1,borderColor:C.gold,borderRadius:999,backgroundColor:C.dark?'rgba(10,12,18,0.94)':'#FFFFFF',paddingHorizontal:10,paddingVertical:5}}><T style={{fontSize:12,lineHeight:16,fontWeight:'700',color:C.text}}><GameIcon name="fa-lock" size={11}/> {transferText(null,puppyCopy)}</T></View>:null}{(betaMode||webMode)?<T style={s.identityStatus}>{connected?'Connected to Pup Account':'Check your cloud connection'}</T>:null}</View>
  </View>
  <View style={s.searchBox}><TextInput accessibilityLabel="Find a setting" placeholder="Search settings" placeholderTextColor={C.muted} value={searchTerm} onChangeText={updateSearch} style={s.input}/>{searchTerm?<Action onPress={()=>updateSearch('')}>Clear Search</Action>:null}</View>
  {search&&!sections.some(matches)?<T accessibilityRole="status" muted>No settings match your search.</T>:null}
  {groups.map(group=>{const visible=sections.filter(section=>section.group===group&&matches(section));if(!visible.length)return null;return <View key={group}><T style={s.group}>{group}</T>{visible.map(renderSection)}</View>;})}
  {dangerAction?<DangerHoldDialog action={dangerAction} g={g} onDismiss={()=>setDangerAction(null)} onConfirmed={()=>{const type={settings:'resetSettings',progress:'resetGuestProgress',delete:'clearGuest'}[dangerAction];setDangerAction(null);act({type});}}/>:null}
  {web?<ConfirmSignOut open={confirmSignOut} busy={signOutBusy} error={signOutError}
   onCancel={()=>{setConfirmSignOut(false);setSignOutError('');}}
   onConfirm={async()=>{
    if(signOutBusy||gameplayBusy)return;
    setSignOutBusy(true);setSignOutError('');
    try{
     const result=await onConnectAccount();
     if(result?.error)throw result.error;
     window.location.assign('/account');
    }catch{
     setSignOutError('Unable to sign out. Please try again.');
     setSignOutBusy(false);
    }
   }}/>:null}
 </View>;
}
const s=themedStyles(()=>({
 page:{gap:0},text:{color:C.text,fontSize:14},muted:{color:C.muted},small:{fontSize:12},bold:{fontWeight:'700'},
 title:{fontSize:28,fontWeight:'900',color:C.text},description:{fontSize:14,lineHeight:21},
 identity:{marginTop:14,marginBottom:16,backgroundColor:'#5B4FE0',borderRadius:24,padding:16,flexDirection:'row',alignItems:'center',gap:14,minHeight:108},avatar:{width:76,height:76},identityName:{fontSize:22,fontWeight:'900',color:'#FFFFFF'},identityStatus:{fontSize:12,fontWeight:'700',color:'#D9D2FF'},badge:{fontSize:14,fontWeight:'800',color:'#FFFFFF',backgroundColor:'#7568E4',borderRadius:22,paddingHorizontal:10,paddingVertical:4,overflow:'hidden'},
 webTools:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:10,marginTop:12},searchBox:{gap:8,marginBottom:6},
 group:{fontSize:12,fontWeight:'900',color:C.accentInk,marginTop:7,marginBottom:7},section:{marginBottom:9,backgroundColor:C.glass,borderColor:C.glassLine,borderWidth:1,borderRadius:20,overflow:'hidden',boxShadow:C.glow},sectionHead:{flexDirection:'row',alignItems:'center',paddingHorizontal:14,paddingVertical:12,gap:11,minHeight:68},sectionTitle:{fontSize:16,fontWeight:'800'},subtitle:{fontSize:12,lineHeight:17},iconBox:{width:42,height:42,borderRadius:12,backgroundColor:C.dark?'#494457':'#E7E1EF',alignItems:'center',justifyContent:'center'},icon:{fontSize:21},chevron:{fontSize:26,fontWeight:'800',color:C.accentInk},body:{padding:14,paddingTop:5,gap:12},
 action:{padding:12,borderRadius:20,borderWidth:1,borderColor:C.glassLine,minHeight:44,justifyContent:'center'},toggle:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:5},choices:{flexDirection:'row',flexWrap:'wrap',gap:7},choice:{borderRadius:16,padding:9,borderWidth:1,borderColor:C.glassLine},selected:{borderColor:C.accentInk,backgroundColor:C.accentSoft},input:{color:C.text,fontSize:15,borderRadius:12,padding:11,borderColor:C.glassLine,borderWidth:1,backgroundColor:C.card},swatch:{width:42,height:42,borderRadius:21,borderWidth:2,alignItems:'center',justifyContent:'center'},preview:{backgroundColor:C.card,padding:14,borderRadius:18,gap:9},aboutLogo:{width:96,height:96,alignSelf:'center'}
}));
