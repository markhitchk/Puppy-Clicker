import {getPlayerCacheSync,setPlayerCacheSync} from '../../../storage/playerCacheWeb.js';
import {packEnvelope,unpackEnvelope} from '../../../storage/playerCache.js';
import React,{useEffect,useState} from 'react';
import {Alert,Image,Linking,Modal,Platform,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {colors as C,themedStyles} from '../theme.js';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import PuppyPointer from './PuppyPointer.jsx';
import GameIcon from './GameIcon.jsx';
import {DEVELOPER_SUPPORT_MESSAGE,visibleInboxItems} from '../engine/inbox.js';
const tabs=[['all',null,'All'],['reward','fa-gift','Reward'],['pup','fa-paw','Pup'],['system','fa-gear','System']];
const tabsV2=[['all','All'],['reward','Reward'],['pup','Pup'],['system','System']];
// Notifications panel style: 'v1' is the classic panel and stays the default
// until the user picks 'v2' (compact) with the gear picker in the header.
// The choice is saved on this device only; it is not part of the game save
// and never syncs. Storage follows the tree's device-local pattern: web
// reads/writes localStorage synchronously under the same key and raw value
// ('pup-notifications-panel' = 'v1'/'v2'), while native uses AsyncStorage
// (the package the rest of the tree persists with; the web build aliases it
// to the localStorage adapter in src/game/webStorage.js) under the
// identical key and value, hydrated after mount because it is async.
const PANEL_KEY='pup-notifications-panel';
const readPanelVersion=()=>{try{if(Platform.OS==='web'){
 const cached=getPlayerCacheSync('notificationPanel',{fallback:null});
 if(cached==='v1'||cached==='v2')return cached;
 if(typeof localStorage!=='undefined')return localStorage.getItem(PANEL_KEY)==='v2'?'v2':'v1';
}}catch{}return 'v1';};
const savePanelVersion=v=>{try{
 if(Platform.OS==='web')setPlayerCacheSync('notificationPanel',v);
 else void AsyncStorage.setItem('pc:v2:notificationPanel',packEnvelope(v))
  .then(()=>AsyncStorage.removeItem(PANEL_KEY)).catch(()=>{});
}catch{}};
const dayStart=value=>{const d=new Date(value);d.setHours(0,0,0,0);return d.getTime();};
const faIcon=(name,size,color)=><GameIcon name={name} size={size} color={color}/>;
function CatIcon({category,variant}){
 return faIcon(category==='reward'?'fa-gift':category==='pup'?'fa-dog':'fa-gear',variant==='v2'?16:22,variant==='v2'?C.accentInk:'#8A6D1F');
}
export default function NotificationInbox({visible,g,act,onClose,onNavigate,serverBacked=false,syncStatus,claimNotice,onRetrySync,hideDeveloperMessages=false}){
 const [filter,setFilter]=useState('all');
 const [panelVersion,setPanelVersion]=useState(readPanelVersion);
 // Native only: AsyncStorage reads are async, so the stored choice is
 // hydrated after mount (initial render uses the 'v1' default). Web read
 // its choice synchronously in the initializer above.
 useEffect(()=>{if(Platform.OS==='web')return;let alive=true;
  AsyncStorage.getItem('pc:v2:notificationPanel').then(raw=>{
   const env=unpackEnvelope(raw);const v=env&&!env.expired?env.value:null;
   if(alive&&(v==='v1'||v==='v2')){setPanelVersion(v);return;}
   return AsyncStorage.getItem(PANEL_KEY).then(legacy=>{
    if(alive&&(legacy==='v1'||legacy==='v2'))setPanelVersion(legacy);});
  }).catch(()=>{});
  return()=>{alive=false;};},[]);
 const [pickerOpen,setPickerOpen]=useState(false);
 const v2=panelVersion==='v2';
 const pickPanel=v=>{setPanelVersion(v);savePanelVersion(v);};
 const insets=useSafeAreaInsets(),{height}=useWindowDimensions();
 const short=height-insets.top-insets.bottom<700;
 const items=visibleInboxItems(g.notificationInbox,filter,{hideDeveloperMessages});
 const today=dayStart(Date.now()),yesterday=new Date(today);yesterday.setDate(yesterday.getDate()-1);
 const groups=[['pinned',<><GameIcon name="fa-thumbtack" size={13}/> Permanent message</>,'Permanent',items.filter(n=>n.pinned)],['today','Today','Today',items.filter(n=>!n.pinned&&n.createdAt>=today)],['yesterday','Yesterday','Yesterday',items.filter(n=>!n.pinned&&n.createdAt>=yesterday.getTime()&&n.createdAt<today)],['earlier','Earlier','Earlier',items.filter(n=>!n.pinned&&n.createdAt<yesterday.getTime())]];
 const unread=g.notificationInbox.filter(n=>n.id!==DEVELOPER_SUPPORT_MESSAGE.id&&!n.read).length;
 const hasRead=g.notificationInbox.some(n=>n.id!==DEVELOPER_SUPPORT_MESSAGE.id&&n.read);
 const openItem=n=>{
  if(n.pinned)return;
  act({type:'openNotification',id:n.id});
  if(serverBacked&&n.id.startsWith('afk:'))act({type:'afkOpen',id:n.id});
  if(n.action==='daily'){
   onClose();onNavigate?.('rewards');
  }
  if(n.action==='parkClaim'){
   onClose();onNavigate?.('park');
  }
 };
 const dateLabel=ms=>new Date(ms).toLocaleDateString('en-US',{month:'numeric',day:'numeric',year:'2-digit'});
 const claimRows=n=>(<>
  {n.id===DEVELOPER_SUPPORT_MESSAGE.id?<View style={v2?s.claimRow2:s.claimRow}><Pressable accessibilityRole="link" accessibilityLabel="Join or donate to support Puppy Clicker on Ko-fi" style={[s.claim,s.supportButton]} onPress={()=>{void Linking.openURL(DEVELOPER_SUPPORT_MESSAGE.url).catch(()=>Alert.alert('Unable to open Ko-fi','Visit '+DEVELOPER_SUPPORT_MESSAGE.url));}}><Text style={s.claimText}><GameIcon name="fa-heart" size={14}/> Join or Donate on Ko-fi</Text></Pressable></View>:null}
  {(n.action==='afkClaim'||n.action==='claimInboxReward')?<View style={v2?s.claimRow2:s.claimRow}><Pressable accessibilityRole="button" accessibilityLabel={'Claim '+n.title} style={s.claim} onPress={()=>act(n.action==='claimInboxReward'?{type:'claimInboxReward',id:n.id.slice('system:'.length)}:{type:'afkClaim',id:n.id})}><Text style={s.claimText}><GameIcon name="fa-bone" size={14}/> Claim</Text></Pressable></View>:null}
 </>);
 const gearButton=(style,color)=>(
  <Pressable accessibilityRole="button" accessibilityLabel="Notification panel style" accessibilityState={{expanded:pickerOpen}} onPress={()=>setPickerOpen(!pickerOpen)} style={style}>
   {faIcon('fa-gear',18,color)}
  </Pressable>);
 const picker=pickerOpen?<View style={s.picker}>
  <Text style={s.pickerTitle}>Panel style</Text>
  <View style={s.segRow}>
   {[['v1','v1 · Classic'],['v2','v2 · Compact']].map(([id,label])=><Pressable key={id} accessibilityRole="button" accessibilityState={{selected:panelVersion===id}} onPress={()=>pickPanel(id)} style={[s.segBtn,panelVersion===id&&s.segBtnSel]}><Text style={[s.segText,panelVersion===id&&s.segTextSel]}>{label}</Text></Pressable>)}
  </View>
  <Text style={s.pickerHint}>v1 is the default. Your pick is saved on this device.</Text>
 </View>:null;
 const claimableRewards=g.notificationInbox.filter(n=>n.action==='claimInboxReward').length;
 const banners=(<>
  {serverBacked&&claimableRewards>=2?<View style={{padding:10,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:C.glass}}><Text style={{flex:1,color:C.text,fontWeight:'800'}}>{claimableRewards} rewards waiting</Text><Pressable accessibilityRole="button" accessibilityLabel={'Claim all '+claimableRewards+' rewards'} style={s.claim} onPress={()=>act({type:'claimAllInboxRewards'})}><Text style={s.claimText}><GameIcon name="fa-gift" size={14}/> Claim All</Text></Pressable></View>:null}
  {items.some(n=>n.action==='claimInboxReward'||n.action==='afkClaim')&&['QUEUED','SAVING','RETRYING','BLOCKED','QUEUED_OFFLINE'].includes(syncStatus?.state)?<View accessibilityRole="alert" style={{padding:10,gap:5,backgroundColor:C.glass}}><Text style={{color:C.text}}> {syncStatus.state==='RETRYING'?'Reward or gameplay sync pending — retrying automatically.':syncStatus.state==='BLOCKED'?'Cloud sync unavailable — check your connection or browser storage.':syncStatus.state==='QUEUED_OFFLINE'?'Offline — pending actions will sync when connected.':'Synchronizing gameplay actions…'}</Text>{['RETRYING','BLOCKED'].includes(syncStatus.state)&&onRetrySync?<Pressable accessibilityRole="button" onPress={onRetrySync} style={s.claim}><Text style={s.claimText}>Retry sync</Text></Pressable>:null}</View>:null}
  {claimNotice&&/reward|claim|cloud|pending|browser|sync/i.test(claimNotice)?<View accessibilityRole="alert" style={{padding:10,backgroundColor:C.glass}}><Text style={{color:C.text}}>{claimNotice}</Text></View>:null}
 </>);
 const empty=<View style={s.empty}><Text style={s.emptyTitle}>All caught up!</Text><Text style={s.emptyText}>Your rewards, puppy reminders and system notices appear here.</Text></View>;
 if(v2)return <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType={g.reducedMotion||!g.animatedUi?'none':'fade'} onRequestClose={onClose}>
  <PuppyPointer enabled={g.puppyPointerEnabled} style={[s.scrim,{paddingTop:insets.top+18,paddingBottom:insets.bottom+18}]}>
   <View accessibilityViewIsModal style={[s.panel2,{height:short?'96%':'90%'}]}>
    <View style={s.header2}><Image source={({uri:"/assets/logos/puppy_clicker.png"})} resizeMode="contain" style={s.logo2}/><Text style={s.heading2}>Notifications</Text>{gearButton(s.iconBtn2,C.muted)}<Pressable accessibilityRole="button" accessibilityLabel="Close notifications" onPress={onClose} style={s.iconBtn2}><GameIcon name="fa-xmark" size={20} color={C.text}/></Pressable></View>
    {picker}
    {banners}
    <View style={s.filters2}>{tabsV2.map(([id,title])=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:filter===id}} onPress={()=>setFilter(id)} style={[s.segBtn,filter===id&&s.segBtnSel]}><Text style={[s.segText,filter===id&&s.segTextSel]}>{title}</Text>{id==='all'&&unread?<View style={s.unreadBadge}><Text style={s.unreadCount}>{Math.min(99,unread)}</Text></View>:null}</Pressable>)}</View>
    <ScrollView style={{flex:1}} contentContainerStyle={s.content2}>{items.length===0?empty:groups.map(([groupKey,,titleV2,list])=>list.length?<View key={groupKey} style={{gap:2}}><Text style={s.day2}>{titleV2.toUpperCase()}</Text>{list.map(n=><View key={n.id} style={[s.item2,n.pinned&&s.item2Pinned,n.action&&!n.pinned&&s.item2Claimable]}>
     <Pressable accessibilityRole="button" accessibilityLabel={n.title+(n.read?'':', unread')} onPress={()=>openItem(n)} style={s.item2Head}>
      <View style={s.iconBox2}><CatIcon category={n.category} variant="v2"/></View>
      <View style={{flex:1,gap:2}}><View style={s.titleRow}><Text numberOfLines={1} style={s.itemTitle2}>{n.title}</Text><Text style={s.time}>{n.pinned?<><GameIcon name="fa-thumbtack" size={11}/> Always available</>:dateLabel(n.createdAt)}</Text></View><Text numberOfLines={2} style={s.itemBody2}>{n.body}</Text></View>
      {!n.read?<View style={s.dot}/>:null}
     </Pressable>{claimRows(n)}
    </View>)}</View>:null)}</ScrollView>
    <View style={s.footer2}><Pressable accessibilityRole="button" disabled={!hasRead} accessibilityState={{disabled:!hasRead}} onPress={()=>{act({type:'clearReadNotifications'});if(serverBacked)act({type:'afkClearRead'});}} style={[s.footerBtn2,!hasRead&&{opacity:.55}]}><Text style={s.footerText2}><GameIcon name="fa-trash-can" size={13}/> Clear Read</Text></Pressable><Pressable accessibilityRole="button" disabled={!unread} accessibilityState={{disabled:!unread}} onPress={()=>{act({type:'markNotificationsRead'});if(serverBacked)act({type:'afkMarkAllRead'});}} style={[s.footerBtn2,s.markAll2,!unread&&{opacity:.55}]}><Text style={[s.footerText2,{color:'#FFFFFF'}]}><GameIcon name="fa-check" size={13}/> Mark All Read</Text></Pressable></View>
   </View>
  </PuppyPointer>
 </Modal>;
 return <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType={g.reducedMotion||!g.animatedUi?'none':'fade'} onRequestClose={onClose}>
  <PuppyPointer enabled={g.puppyPointerEnabled} style={[s.scrim,{paddingTop:insets.top+18,paddingBottom:insets.bottom+18}]}>
   <View accessibilityViewIsModal style={[s.panel,{height:short?'96%':'90%'}]}>
    <View style={s.header}><Image source={({uri:"/assets/logos/puppy_clicker.png"})} resizeMode="contain" style={s.logo}/><Text style={s.heading}>Notifications</Text>{gearButton(s.gear1,'#FFFFFF')}<Pressable accessibilityRole="button" accessibilityLabel="Close notifications" onPress={onClose} style={s.close}><GameIcon name="fa-xmark" size={22} color="#FFFFFF"/></Pressable></View>
    {picker}
    {banners}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filters} contentContainerStyle={s.filterContent}>{tabs.map(([id,icon,title])=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:filter===id}} onPress={()=>setFilter(id)} style={[s.tab,filter===id&&s.selected]}><Text style={s.tabText}>{icon?<><GameIcon name={icon} size={14}/> </>:null}{title}</Text>{id==='all'&&unread?<View style={s.unreadBadge}><Text style={s.unreadCount}>{Math.min(99,unread)}</Text></View>:null}</Pressable>)}</ScrollView>
    <ScrollView style={{flex:1}} contentContainerStyle={s.content}>{items.length===0?empty:groups.map(([groupKey,title,,list])=>list.length?<View key={groupKey} style={{gap:8}}><Text style={s.day}>{title}</Text>{list.map(n=><View key={n.id} style={[s.item,n.action&&s.claimable,n.pinned&&s.pinnedItem]}>
     <Pressable accessibilityRole="button" accessibilityLabel={n.title+(n.read?'':', unread')} onPress={()=>openItem(n)} style={s.itemHead}>
      <View style={s.emojiBox}><CatIcon category={n.category} variant="v1"/></View>
      <View style={{flex:1,gap:4}}><View style={s.titleRow}><Text numberOfLines={2} style={s.itemTitle}>{n.title}</Text><View style={s.timeRow}><Text style={s.time}>{n.pinned?<><GameIcon name="fa-thumbtack" size={11}/> Always available</>:dateLabel(n.createdAt)}</Text>{!n.read?<View style={s.dot}/>:null}</View></View><Text style={s.itemBody}>{n.body}</Text></View>
     </Pressable>{claimRows(n)}
    </View>)}</View>:null)}</ScrollView>
    <View style={s.footer}><Pressable accessibilityRole="button" disabled={!hasRead} accessibilityState={{disabled:!hasRead}} onPress={()=>{act({type:'clearReadNotifications'});if(serverBacked)act({type:'afkClearRead'});}} style={[s.footerButton,!hasRead&&{opacity:.55}]}><Text style={s.footerText}><GameIcon name="fa-trash-can" size={13}/> Clear Read</Text></Pressable><Pressable accessibilityRole="button" disabled={!unread} accessibilityState={{disabled:!unread}} onPress={()=>{act({type:'markNotificationsRead'});if(serverBacked)act({type:'afkMarkAllRead'});}} style={[s.footerButton,s.markAll,!unread&&{opacity:.55}]}><Text style={[s.footerText,{color:'#FFFFFF'}]}><GameIcon name="fa-check" size={13}/> Mark All Read</Text></Pressable></View>
   </View>
  </PuppyPointer>
 </Modal>;
}
const s=themedStyles(()=>({
 scrim:{flex:1,backgroundColor:'rgba(0,0,0,.65)',justifyContent:'center',paddingHorizontal:8},panel:{maxHeight:850,width:'100%',maxWidth:570,alignSelf:'center',backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,boxShadow:C.glow,borderRadius:30,overflow:'hidden'},header:{backgroundColor:'#625DD7',paddingHorizontal:14,paddingVertical:9,flexDirection:'row',alignItems:'center',gap:9},logo:{width:46,height:46,backgroundColor:'#EFEEFF',borderRadius:14},heading:{fontSize:23,fontWeight:'900',color:'#FFFFFF',flex:1},close:{width:44,height:44,flexShrink:0,borderRadius:22,borderWidth:1,borderColor:'#A7A4EC',backgroundColor:'#7772D9',alignItems:'center',justifyContent:'center'},closeText:{fontSize:26,color:'#FFFFFF',lineHeight:26,includeFontPadding:false,transform:[{translateY:-1}],textAlign:'center'},filters:{maxHeight:61,backgroundColor:'#162D37'},filterContent:{padding:9,gap:6,alignItems:'center'},tab:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:12,paddingVertical:10,borderRadius:24,borderWidth:1,borderColor:'#34464D'},selected:{backgroundColor:'#716DE3',borderColor:'#918EF0'},unreadBadge:{minWidth:20,paddingHorizontal:5,paddingVertical:1,borderRadius:12,backgroundColor:'#E84B59'},unreadCount:{fontSize:12,color:'#FFFFFF',fontWeight:'900'},tabText:{fontSize:16,fontWeight:'800',color:'#FFFFFF'},content:{padding:10,gap:16,paddingBottom:18},day:{color:C.accentInk,fontSize:19,fontWeight:'900',paddingVertical:7},item:{backgroundColor:'#FFFFFE',padding:10,borderRadius:18,borderWidth:1,borderColor:'#DEE5E9',gap:10},pinnedItem:{borderWidth:2,borderColor:'#5ADAF3'},claimable:{borderWidth:2,borderColor:'#FFD56B'},itemHead:{flexDirection:'row',gap:10},titleRow:{flexDirection:'row',gap:6,alignItems:'flex-start'},claimRow:{paddingLeft:56,alignItems:'flex-end'},emojiBox:{width:46,height:46,backgroundColor:'#FFF5CE',borderRadius:16,alignItems:'center',justifyContent:'center'},itemTitle:{flex:1,color:'#202039',fontSize:14,fontWeight:'900'},itemBody:{color:'#616775',fontSize:12,lineHeight:18},timeRow:{flexDirection:'row',alignItems:'center',gap:7},time:{fontSize:11,color:'#616775'},dot:{width:9,height:9,borderRadius:5,backgroundColor:'#23A3E5'},claim:{alignSelf:'flex-end',paddingHorizontal:16,paddingVertical:8,borderWidth:1,borderColor:'#268A42',backgroundColor:'#2EA851',borderRadius:24},claimText:{fontSize:14,fontWeight:'800',color:'#FFFFFF'},supportButton:{backgroundColor:'#14567E',borderColor:'#5ADAF3'},footer:{backgroundColor:'#162D37',padding:10,flexDirection:'row',gap:7},footerButton:{flex:1,justifyContent:'center',alignItems:'center',minHeight:44,borderRadius:25,borderWidth:1,borderColor:'#AAA6DF',padding:6},markAll:{backgroundColor:'#716DE3',borderColor:'#716DE3'},footerText:{fontSize:14,fontWeight:'800',color:'#C3C0F5',textAlign:'center'},empty:{padding:20,gap:9},emptyTitle:{fontSize:21,fontWeight:'800',color:C.text,textAlign:'center'},emptyText:{fontSize:15,lineHeight:22,color:C.muted,textAlign:'center'},
 gear1:{width:44,height:44,borderRadius:22,borderWidth:1,borderColor:'#A7A4EC',backgroundColor:'#7772D9',alignItems:'center',justifyContent:'center'},
 picker:{backgroundColor:C.glass,padding:12,gap:8,borderBottomWidth:1,borderBottomColor:C.glassLine},pickerTitle:{fontSize:14,fontWeight:'900',color:C.text},pickerHint:{fontSize:12,color:C.muted},
 segRow:{flexDirection:'row',gap:6},segBtn:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingHorizontal:10,paddingVertical:9,borderRadius:12,borderWidth:1,borderColor:C.glassLine,backgroundColor:C.glass},segBtnSel:{backgroundColor:C.accent,borderColor:C.accent},segText:{fontSize:13,fontWeight:'800',color:C.muted},segTextSel:{color:'#FFFFFF'},
 panel2:{maxHeight:850,width:'100%',maxWidth:570,alignSelf:'center',backgroundColor:C.glass,borderRadius:20,overflow:'hidden',borderWidth:1,borderColor:C.glassLine,boxShadow:C.glow},header2:{paddingHorizontal:12,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:8,borderBottomWidth:1,borderBottomColor:C.glassLine},logo2:{width:34,height:34,borderRadius:10,backgroundColor:'#EFEEFF'},heading2:{fontSize:18,fontWeight:'900',color:C.text,flex:1},iconBtn2:{width:44,height:44,flexShrink:0,borderRadius:11,borderWidth:1,borderColor:C.glassLine,backgroundColor:C.glass,alignItems:'center',justifyContent:'center'},closeText2:{fontSize:24,color:C.text,lineHeight:24,includeFontPadding:false,transform:[{translateY:-1}],textAlign:'center'},
 filters2:{flexDirection:'row',gap:6,padding:10,paddingBottom:2},
 content2:{padding:10,gap:12,paddingBottom:16},day2:{color:C.muted,fontSize:11,fontWeight:'900',letterSpacing:1,paddingVertical:5},item2:{paddingVertical:9,paddingHorizontal:6,borderBottomWidth:1,borderBottomColor:C.glassLine,gap:7,borderLeftWidth:3,borderLeftColor:'transparent'},item2Pinned:{borderLeftColor:'#5ADAF3'},item2Claimable:{borderLeftColor:'#FFD56B'},item2Head:{flexDirection:'row',gap:9,alignItems:'flex-start'},iconBox2:{width:34,height:34,backgroundColor:C.accentSoft,borderRadius:10,alignItems:'center',justifyContent:'center'},itemTitle2:{flex:1,color:C.text,fontSize:13,fontWeight:'800'},itemBody2:{color:C.muted,fontSize:12,lineHeight:17},claimRow2:{paddingLeft:49,alignItems:'flex-end'},
 footer2:{padding:10,flexDirection:'row',gap:7,borderTopWidth:1,borderTopColor:C.glassLine},footerBtn2:{flex:1,justifyContent:'center',alignItems:'center',minHeight:40,borderRadius:12,borderWidth:1,borderColor:C.glassLine,padding:6},markAll2:{backgroundColor:C.accent,borderColor:C.accent},footerText2:{fontSize:13,fontWeight:'800',color:C.muted,textAlign:'center'}
}));
