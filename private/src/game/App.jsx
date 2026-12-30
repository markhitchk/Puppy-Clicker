import {getPlayerCacheSync,setPlayerCacheSync} from '../storage/playerCacheWeb.js';
import {readGirlMapSync,readGirlMapNative} from '../storage/girlVersion.js';
import {rarityLabels,rarityOrder,collectionStats,unlockText,transferText,poolOdds} from '../lib/puppyRarity.js';
import {usePuppyRarity} from '../hooks/usePuppyRarity.js';
import {useBoundState,nativeBoundEnabled} from '../hooks/useBoundState.js';
import DesktopNavigation from './web/DesktopNavigation.jsx';
import {useLanguage} from "../components/LanguagePicker.jsx";
import PuppyArtwork from './web/PuppyArtwork.jsx';
import {WebPlayPupDexCard,WebRosterPuppyDetails} from './web/WebPlayPupDex.jsx';
import {GameProgressHeader,PuppyPlatform,CasinoIntroDialog,RenamePuppyDialog} from './web/WebsiteDesign.jsx';
import {suggestPuppyName} from '../lib/nameSuggestions.js';
import WebAccountGate from "./web/AccountGate.jsx";
import WebLoading from "../components/WebLoading.jsx";
import {saveStatusPresentation} from './web/saveStatus.js';
import {playWebSound,gameActionSound,noticeSound} from './web/soundEffects.js';
import GameInventoryScreen from './src/components/GameInventoryScreen.jsx';
import GlassCard from './src/components/GlassCard.jsx';
import WebErrorPage from "../pages/WebErrorPage.jsx";
import {client as webClient} from "../lib/supabase.js";
import {requestWebPuppyExchange} from "./web/exchangeClient.js";
import ProductionEntry from './src/production/ProductionEntry.jsx';
import BetaAccountEntry from './src/production/BetaAccountEntry.jsx';
import AccountOnboarding from './src/production/AccountOnboarding.jsx';
import PuppyStartupScreen from './src/production/PuppyStartupScreen.jsx';
import PuppyErrorBoundary from './src/production/PuppyErrorBoundary.jsx';
import {classifyStartupFailure,publicStartupIssue} from './src/production/startupErrors.js';
import {startupGate} from './src/production/startupGate.js';
import {useAccountOnboarding} from './src/production/useAccountOnboarding.js';
import {MAIN_TABS,revampedPlayLayout,nextPlayReward} from './src/engine/playRevamp.js';
import {SafeAreaProvider,useSafeAreaInsets} from 'react-native-safe-area-context';
import {applyAppearance,interaction} from './src/theme.js';
import {DEFAULT_PREFERENCES,effectiveMotion} from './src/engine/settings.js';
import SettingsScreen from './src/components/SettingsScreen.jsx';
import PupOverlay from './src/components/PupOverlay.jsx';
import {inQuietHours} from './src/engine/overlay.js';
import {pupRewardsApi} from '../lib/pupWebApi.js';
import {writeJson as writeQolJson,QOL_KEYS} from '../qol/qol.js';
import useEventSettings from '../hooks/useEventSettings.js';
import useAnnouncement from '../hooks/useAnnouncement.js';
import {christmasEnabled} from '../../supabase/functions/_shared/event-settings.js';
import {christmasBannerState} from '../../supabase/functions/_shared/christmas-gift.js';
import {huntOpen as goldenHuntOpen,localTimeZone} from '../../supabase/functions/_shared/new-year.js';
import AccountDetailsScreen from './src/components/AccountDetailsScreen.jsx';
import NotificationInbox from './src/components/NotificationInbox.jsx';
import PuppyDetailsDialog from './src/components/PuppyDetailsDialog.jsx';
import FavoriteHeart from './src/components/FavoriteHeart.jsx';
import AsyncStorage from '@react-native-async-storage/async-storage';
import GameIcon,{GameEmojiIcon} from './src/components/GameIcon.jsx';
import PuppyExchangeScreen from './src/components/PuppyExchangeScreen.jsx';
import PuppyPointer from './src/components/PuppyPointer.jsx';
import {useNotifications} from './src/state/useNotifications.js';
import {themedStyles} from './src/theme.js';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Animated,Easing,Image,ImageBackground,Modal,NativeModules,Pressable,ScrollView,StatusBar,Text,TextInput,Vibration,View,Platform,BackHandler,useColorScheme,useWindowDimensions} from 'react-native';
import {colors as C} from './src/theme.js';
import {useGame} from './src/state/useGame.js';
import {useRoster} from './src/state/useRoster.js';
import {ROSTER,UPGRADES,RARITIES,format,level,wellness,mood,careTapBonus,cost,boneCost,ticketCost,ticketShopCost,accessoryPrices,prestigePointsAvailable,skillNodeRank,skillNodeCost,prestigeTreePointsSpent,handValue} from './src/engine/game.js';
import {SCRATCHERS} from './src/engine/casinoV7.js';
import {ACHIEVEMENTS,achievementStatuses,guestLevel} from './src/engine/progression.js';
import {MAX_PLAYER_LEVEL,MAX_PLAYER_XP,MAX_UPGRADES_PER_ITEM,MAX_REWARD_STREAK_DAYS,levelXp,nextXpTarget} from './src/engine/balancedProgression.js';
import {gachaPool,GACHA_TREAT_COST,gachaTreatCost} from './src/engine/gacha.js';
import {getParentalSettings,parentalSettingsActive} from './src/engine/parentalSettings.js';
import {cardLabel,handTotal,canHit,canStand,canDouble,canSplit} from './src/engine/blackjack.js';
import {blackjackTable,blackjackFan,blackjackSharedCardWidth} from './src/engine/blackjackLayout.js';
import {BLACKJACK_V6,blackjackViewportWidth,blackjackActions,canDealBlackjack,blackjackHandSummaries,blackjackDealerCaption,blackjackDisplayRound} from './src/engine/blackjackV6.js';
import {ONBOARDING_STEPS,validBirthday} from './src/engine/onboarding.js';
import {goalsForDay,progressForGoal,localEpochDay,monthKey,webServerRewardsDate,webServerEpochDay} from './src/engine/monthlyRewards.js';
import {webGoalState} from './web/webGoalState.js';
import ScratchersV6 from './src/components/ScratchersV6.jsx';
import SlotsV6 from './src/components/SlotsV6.jsx';
import RouletteV6 from './src/components/RouletteV6.jsx';
import PlinkoV6 from './src/components/PlinkoV6.jsx';
import LuckyWheelV6 from './src/components/LuckyWheelV6.jsx';
import {V6_PLAY_LAYOUT,v6PlaySizing,v6Format,v6WalletFormat,v6CooldownSeconds,v6PlayTapLabel} from './src/engine/playV6.js';
import {V6_CARE_LAYOUT,canPerformCare,careTreatCost,dailyGiftPreview,parkPreview} from './src/engine/careV6.js';
import {TICKET_RARITY_PRESENTATION,PRESTIGE_SKILL_PRESENTATION,upgradeBranchesForShopTab,skillTreeLayout,SKILL_TREE_PANEL_WIDTH,SKILL_TREE_PANEL_HEIGHT,skillNodeNeeds,upgradeOffer,ticketShopOffer,accessoryOffer,prestigeOffer,canBuySkillNode} from './src/engine/shopV6.js';
import {LEGACY_V6_PUPPIES} from './src/engine/rosterV6.js';
import {GACHA_ART} from './src/assets/gacha.js';
import {ACCESSORY_ART,ACCESSORY_PLACEMENT} from './src/assets/accessories.js';
import {GACHA_MACHINE,gachaMachineFrame} from './src/engine/gachaV6.js';

import {PUPPY_IMAGES} from './src/assets/puppies.js';
const webExchangeRequest=(operation,fields)=>requestWebPuppyExchange(webClient,operation,fields);
// One tab model on every platform: the grouped tab bar and the group
// switcher look up gacha/casino here on Android too (they used to be
// web-only tabs, which is why Android had a different flat tab bar).
const TABS=[...MAIN_TABS,['gacha','fa-dice','Gacha'],['casino','fa-clover','Casino'],['exchange','fa-arrow-right-arrow-left','Trade Hub']];
const TAB_GROUPS=[{id:'play',label:'Play',icon:'fa-paw',tabs:['play']},{id:'puppies',label:'Puppies',icon:'fa-dog',tabs:['roster']},{id:'shop',label:'Shop',icon:'fa-store',tabs:['shop']},{id:'rewards',label:'Rewards',icon:'fa-gift',tabs:['rewards']},{id:'more',label:'More',icon:'fa-ellipsis',tabs:['care','gacha','casino','exchange']}];
const SCREEN_FA_ICONS={play:'fa-paw',care:'fa-heart',roster:'fa-dog',shop:'fa-store',rewards:'fa-gift',gacha:'fa-gem',casino:'fa-dice',exchange:'fa-handshake'};
// Icons render through GameIcon on every platform now (the real Font
// Awesome glyph: the CDN font on web, the bundled FA font in the app) —
// the tab bar / switcher used to fall back to emoji glyphs on Android.
const tabGroupOf=id=>TAB_GROUPS.find(group=>group.tabs.includes(id));
const CARE_FA_ICONS={feed:'fa-drumstick-bite',play:'fa-baseball',wash:'fa-soap',rest:'fa-moon',cuddle:'fa-heart'};
// Favorite = just the heart: white outline, tap fills it #FF5C9D pink.
// Dark shadow keeps the outline readable over light art (web filter /
// native text shadow share this style object shape per platform).
const heartShadow=Platform.OS==='web'
 ?{filter:'drop-shadow(0 1px 3px rgba(0,0,0,.7))'}
 :{textShadowColor:'rgba(0,0,0,.7)',textShadowOffset:{width:0,height:1},textShadowRadius:3};
const CASINO_FA_ICONS={slots:'fa-clover',roulette:'fa-life-ring',blackjack:'fa-diamond',plinko:'fa-bullseye',scratchers:'fa-ticket',wheel:'fa-compact-disc'};
const BURST_SPOTS=[[-72,-58,0,17],[70,-64,.06,14],[-90,4,.1,15],[88,-4,.04,18],[-38,-86,.13,14],[46,-88,.09,16]];
// Web-only celebration burst (same motion as the Advent gift reveal).
// Renders nothing on Android, where the screens keep their own feedback.
function CelebrationBurst({icon=null}){
 if(Platform.OS!=='web')return null;
 return <div className="pup-burst" aria-hidden="true">{BURST_SPOTS.map(([x,y,d,size],i)=><i key={i} className={"fas "+(icon||'fa-star')} style={{'--tx':x+'px','--ty':y+'px',animationDelay:d+'s',fontSize:size}}/>)}</div>;
}
// Game header action row: on web the site CSS styles .game-header-actions;
// on native the same buttons render in an equivalent RN row (a raw <div>
// in the shared tree would crash React Native).
function HeaderActions({children}){
 if(Platform.OS==='web')return <div className="game-header-actions">{children}</div>;
 return <View style={{flexDirection:'row',alignItems:'center',gap:8,flexShrink:0}}>{children}</View>;
}
const skillNames={TAP_TRAINING:'Tap Training',AUTO_TRAINING:'Bonus Training',SMART_SHOPPER:'Smart Shopper',TICKET_SENSE:'Ticket Sense'};
function Txt({children,muted=false,style={},numberOfLines,...textProps}){return <Text {...textProps} numberOfLines={numberOfLines} style={[styles.text,muted&&styles.muted,style]}>{children}</Text>;}
// Ko-fi account-bound copy label: the Roster/PupDex lock + tiny muted
// wording, shared by Play, Care, the desktop care panel and the Gacha
// reveal so the text cannot fork. Renders nothing unless this account
// holds a bound copy. `label` names the item when the surrounding UI
// does not (the equipped accessory); `bothCopy` forces the
// bound + tradeable wording for a just-earned copy (Gacha reveal) even
// when the fetched bound state predates that grant.
function BoundNote({copy,label=null,bothCopy=false,style=null}){
 if(!copy?.bound)return null;
 return <Txt muted style={[styles.tiny,style]}><GameIcon name="fa-lock" size={10}/> {label?label+' · ':''}{transferText(null,bothCopy?{bound:true,tradeable:true}:copy)}</Txt>;
}
function Card({title,children,subtitle}){return <GlassCard style={styles.card}><View style={styles.cardTitle}><Txt style={styles.heading}>{title}</Txt>{subtitle?<Txt muted style={styles.tiny}>{subtitle}</Txt>:null}</View>{children}</GlassCard>;}
const AnimatedPressable=Animated.createAnimatedComponent(Pressable);
function Button({children,onPress,secondary=false,disabled=false,compact=false,danger=false}){
 const scale=useRef(new Animated.Value(1)).current;
 useEffect(()=>{if(!interaction.buttons){scale.stopAnimation();scale.setValue(1);}},[interaction.buttons,scale]);
 const press=pressed=>{if(!interaction.buttons)return;Animated.spring(scale,{toValue:pressed?0.97:1,speed:50,bounciness:2,useNativeDriver:true}).start();};
 return <AnimatedPressable testID={secondary?"cyber-secondary-button":"cyber-primary-button"} onPressIn={()=>press(true)} onPressOut={()=>press(false)} accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button,{transform:[{scale}]},secondary&&styles.buttonSecondary,disabled&&styles.buttonDisabled,compact&&styles.buttonCompact,danger&&styles.buttonDanger]}>
  <Txt style={[styles.buttonText,secondary&&{color:C.accentInk},disabled&&{color:C.muted}]}>{children}</Txt>
 </AnimatedPressable>;
}
function Pair({left,right}){return <View style={styles.pair}><Txt muted style={styles.small}>{left}</Txt><Txt style={styles.value}>{right}</Txt></View>;}
function Meter({label,value,icon}){
 const safe=Math.min(100,Math.max(0,Number(value)||0));
 return <View style={styles.careMeter}>
  <View style={styles.pair}><Txt style={styles.itemName}>{icon} {label}</Txt><Txt style={styles.itemName}>{safe}%</Txt></View>
  <View accessibilityRole="progressbar" accessibilityLabel={label+' need'}
   accessibilityValue={{min:0,max:100,now:safe}} style={styles.careMeterTrack}>
   <View style={[styles.careMeterFill,{width:safe+'%'}]}/>
  </View>
 </View>;
}
function Portrait({puppy,size=228,unlocked=true,accessory='None',lazy=false,imageUri=null}){
 const ratio=0.96;
 const originalAsset=imageUri?{uri:imageUri}:(PUPPY_IMAGES[puppy.id]||(puppy.image?{uri:puppy.image}:null));
 const asset=originalAsset?.uri?.match(/^\/assets\/(v1|v2)\//)?{uri:originalAsset.uri.replace('/assets/','/assets/transparent/')}:originalAsset;
 const accArt=ACCESSORY_ART[accessory],accPlace=ACCESSORY_PLACEMENT[accessory];
 return <View style={[styles.portrait,{width:size,height:size}]}>
  <View style={{width:size*ratio,height:size*ratio,position:'relative'}}>
   <PuppyArtwork key={puppy.id+':'+asset?.uri} id={puppy.id} name={puppy.name} uri={asset?.uri} size={size*ratio} lazy={lazy}/>
   {unlocked&&accArt&&accPlace?<Image pointerEvents="none" source={accArt} resizeMode="contain"
    style={{position:'absolute',left:accPlace.left,top:accPlace.top,width:accPlace.width,aspectRatio:accPlace.aspect,transform:[{rotate:accPlace.rotate}]}}/>:null}
  </View>
  {puppy.emoji?<View pointerEvents="none" style={[styles.portraitBadge,{bottom:size*0.05,right:size*0.05}]}>
   <Txt style={{fontSize:Math.max(9,size*0.13)}}>{puppy.emoji}</Txt>
  </View>:null}
  {!unlocked?<View pointerEvents="none" style={styles.lockedPortraitOverlay}>
   <GameIcon name="fa-lock" size={size*0.22}/>
  </View>:null}
 </View>;
}
// Girl variant wrapper: follows the same device-local Boy/Girl choice as
// the puppy details dialogs (localStorage / AsyncStorage key
// 'pup-girl-version', a JSON map by puppy id; Boy is the default). When
// Girl was picked for a puppy that has a girl version (same model), the
// regular Portrait is rendered with the girl artwork, so Play, Care, the
// roster, the in-game PupDex collection and other portrait surfaces show
// the chosen version instead of always showing the boy artwork.
function GirlPortrait({puppy,...rest}){
 const [girl,setGirl]=useState(false);
 useEffect(()=>{if(!puppy?.girlImage){setGirl(false);return;}
  try{if(Platform.OS==='web'&&typeof localStorage!=='undefined'){setGirl(readGirlMapSync()[puppy.id]==='girl');return;}}catch{}
  let alive=true;readGirlMapNative(AsyncStorage).then(m=>{if(alive)setGirl(m[puppy.id]==='girl');}).catch(()=>{});
  return()=>{alive=false;};},[puppy?.id,puppy?.girlImage]);
 return <Portrait puppy={puppy} imageUri={girl&&puppy?.girlImage?puppy.girlImage:null} {...rest}/>;
}
// Visual structure follows V6Play/V6Wallet/V6NeedPill in the Kotlin launcher.
function PageHeader({subtitle,action}){
 // Screen titles live in the shared game header now, styled like the Play
 // tab. PageHeader only carries the screen's caption line and any action.
 if(!subtitle&&!action)return null;
 return <View style={styles.pageHeader}>
  <View style={{flex:1}}>
   {subtitle?<Txt muted style={styles.pageSubtitle}>{subtitle}</Txt>:null}
  </View>{action||null}</View>;
}
function Wallet({game,bare=false}){
 return <View testID="resource-strip" style={[styles.wallet,bare&&{borderWidth:0,backgroundColor:'transparent',paddingHorizontal:0,paddingVertical:0}]}>
  {[['fa-cookie','Treats',game.treats],['fa-bone','Bones',game.bones],['fa-coins','Pup Coins',game.pupCoins],['fa-paw','Casino Chips',game.casinoChips]].map(([icon,label,value])=>
   <Pressable key={label} accessibilityRole="button"
    accessibilityLabel={label+' exact balance: '+Number(value).toLocaleString('en-US')}
    onPress={()=>Alert.alert(label+' · Exact balance',Number(value).toLocaleString('en-US')+' '+label)}
    style={styles.walletCell}>
    <GameIcon name={icon} size={20}/>
    <Txt numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.52}
     style={styles.walletNumber}>{v6WalletFormat(value,game.compactNumbers!==false)}</Txt>
    <Txt numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={styles.walletLabel}>{label}</Txt>
   </Pressable>)}
 </View>;
}
function NeedPill({icon,value}){
 const safe=Math.min(100,Math.max(0,Number(value)||0));
 return <View style={[styles.needPill,safe<=10&&styles.needPillLow]}>
  <Txt style={styles.needPillText}><GameIcon name={icon} size={12}/> {safe}%</Txt>
  <View accessibilityRole="progressbar" accessibilityLabel={'Puppy care'}
   accessibilityValue={{min:0,max:100,now:safe}} style={styles.needMeterTrack}>
   <View style={[styles.needMeterFill,{width:safe+'%'}]}/>
  </View>
 </View>;
}
function QuickAction({icon,title,subtitle,onPress,disabled=false}){
 return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[styles.quickAction,disabled&&styles.buttonDisabled,pressed&&{opacity:0.75}]}>
  <GameIcon name={icon} size={24}/><Txt numberOfLines={1} style={styles.quickActionTitle}>{title}</Txt><Txt numberOfLines={1} style={styles.quickActionDescription}>{subtitle}</Txt>
 </Pressable>;
}
function DailyGoalCard({g,goal,act,clock,onOpen,readOnly=false,compact=false,pendingTaps=0}){
 const date=webServerRewardsDate(clock),today=webServerEpochDay(clock);
 const claimed=g.dailyDay===today&&g.claimedDailyTasks.includes(goal.id);
 const eligibility=webGoalState(g,goal,date);
 const {progress,complete,status,destination,continueLabel,maxedShop}=eligibility;
 const hint=readOnly?'Cloud progress must finish loading before rewards can be claimed.':status;
 const syncing=goal.metric==='taps'&&pendingTaps>0?
  ' · '+pendingTaps+' tap'+(pendingTaps===1?'':'s')+' awaiting cloud confirmation':'';
 const description=maxedShop?'All upgrades are maxed — your Shop Visit goal is complete.':goal.description;
 const label=readOnly?'Cloud unavailable':complete?'Claim Reward':continueLabel;
 const unavailable=readOnly||(!complete&&typeof onOpen!=='function');
 const activate=()=>{if(readOnly)return;
  if(complete)act({type:'claimDailyGoal',goalId:goal.id,now:clock});
  else onOpen?.(destination);
 };
 if(compact)return <View style={styles.playGoalCard}>
  <GameEmojiIcon emoji={goal.emoji} size={22}/>
  <View style={{flex:1,minWidth:0,gap:5}}>
   <View style={styles.pair}><Txt numberOfLines={1} style={styles.playGoalTitle}>{goal.title}</Txt><Txt style={styles.playGoalTitle}>{Math.min(progress,goal.target)}/{goal.target}</Txt></View>
   <Txt muted numberOfLines={2} style={styles.playGoalDesc}>{description}</Txt>
   <View accessibilityRole="progressbar" accessibilityLabel={goal.title} accessibilityValue={{min:0,max:goal.target,now:Math.min(progress,goal.target)}} style={styles.track}><View style={[styles.fill,{backgroundColor:C.accent,width:Math.min(100,100*progress/goal.target)+'%'}]}/></View>
   <Txt muted style={styles.playGoalHint}>{claimed?'Already claimed.':hint+syncing}</Txt>
   <View style={styles.pair}><Txt muted style={styles.playGoalReward}>Reward: {format(goal.rewardTreats)} <GameIcon name="fa-cookie" size={12}/> + 1 <GameIcon name="fa-bone" size={12}/> + 1 <GameIcon name="fa-coins" size={12}/></Txt>
    {claimed?<Txt style={styles.playClaimed}><GameIcon name="fa-check" size={12}/> Claimed</Txt>:<Button compact secondary={!complete} disabled={unavailable} onPress={activate}>{label}</Button>}
   </View>
  </View>
 </View>;

 return <View style={styles.dailyGoalCard}>
  <GameEmojiIcon emoji={goal.emoji} size={26}/>
  <View style={{flex:1,gap:6}}>
   <View style={styles.pair}><Txt style={styles.itemName}>{goal.title}</Txt><Txt style={styles.value}>{Math.min(progress,goal.target)}/{goal.target}</Txt></View>
   <Txt muted style={styles.small}>{description}</Txt>
   <View style={styles.track}><View style={[styles.fill,{backgroundColor:C.accent,width:Math.min(100,100*progress/goal.target)+'%'}]}/></View>
   {!claimed?<Txt muted style={styles.small}>{hint+syncing}</Txt>:null}
   <View style={styles.pair}><Txt muted style={styles.small}>Reward: {format(goal.rewardTreats)} <GameIcon name="fa-cookie" size={12}/> + 1 <GameIcon name="fa-bone" size={12}/> + 1 <GameIcon name="fa-coins" size={12}/></Txt>
    {claimed?<Txt style={styles.claimedText}><GameIcon name="fa-check" size={12}/> Claimed</Txt>:<Button compact secondary={!complete} disabled={unavailable} onPress={activate}>{label}</Button>}
   </View>
  </View>
 </View>;
}


// In-game Christmas banner on Play. The Advent calendar and the
// Elf/Reindeer choice live on /26xmas, and players who never visit
// that page never find them, so Play itself announces whatever is
// waiting. Web only: the calendar is a website page. Dismissing hides
// it until the count or the day changes, and the dismissal is stored
// so tab switches and reloads do not bring it straight back. It
// renders compact (one line, no subtitle) on mobile and desktop so
// it stops squeezing the Play stage, energy bar and tap button.
function ChristmasEventBanner({banner,compact=false}){
 const [dismissed,setDismissed]=useState(()=>getPlayerCacheSync('christmasBannerDismissed',{fallback:''})||(()=>{try{return localStorage.getItem('pup-christmas-banner-dismissed')||'';}catch{return '';}})());
 if(!banner)return null;
 const key=banner.kind+':'+(banner.count||0)+':'+new Date().toISOString().slice(0,10);
 if(dismissed===key)return null;
 const gift=banner.kind==='gift';
 const dismiss=e=>{e?.stopPropagation?.();setDismissed(key);setPlayerCacheSync('christmasBannerDismissed',key);};
 return <Pressable accessibilityRole="button"
  accessibilityLabel={gift?'Choose your Christmas puppy, Elf or Reindeer':'Open the Santa Paws Advent Calendar, '+banner.count+' gifts waiting'}
  onPress={()=>window.location.assign('/26xmas')}
  style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:compact?8:10,borderWidth:1,borderColor:'rgba(255,209,102,0.55)',backgroundColor:'rgba(74,14,32,0.94)',borderRadius:16,paddingHorizontal:compact?10:12,paddingVertical:compact?6:9,minHeight:48,boxShadow:'0 12px 32px rgba(0,0,0,0.45)',opacity:pressed?0.85:1})}>
  <GameIcon name="fa-gift" size={compact?18:22} color="#FFE3A5"/>
  <View style={{flex:1,minWidth:0}}>
   <Txt numberOfLines={2} style={{fontSize:compact?13:14,fontWeight:'900',color:'#FFE3A5'}}>{gift?'Choose your Christmas puppy — Elf or Reindeer!':banner.count+' Christmas gift'+(banner.count===1?'':'s')+' waiting'}</Txt>
   {!compact?<Txt numberOfLines={1} style={{fontSize:11,fontWeight:'700',color:'#F3D9C8'}}>{gift?'Free gift from HarleyTG · pick by December 31, 11:59 PM UTC':'Santa Paws Advent Calendar · tap to open your gifts'}</Txt>:null}
  </View>
  <GameIcon name="fa-chevron-right" size={15} color="#FFE3A5"/>
  <Pressable accessibilityRole="button" accessibilityLabel="Dismiss Christmas banner"
   onPress={dismiss}
   style={{width:44,height:44,marginRight:-8,alignItems:'center',justifyContent:'center'}}>
   <GameIcon name="fa-xmark" size={14} color="#F3D9C8"/>
  </Pressable>
 </Pressable>;
}
// Reusable announcement banner (admin-set). Shows on Play when the
// Christmas banner is not up, so new features/accessories get seen
// without a code push. Dismissal is per announcement version.
function AnnouncementBanner({announcement,compact=false}){
 const [dismissed,setDismissed]=useState(()=>getPlayerCacheSync('announcementDismissed',{fallback:''})||(()=>{try{return localStorage.getItem('pup-announcement-dismissed')||'';}catch{return '';}})());
 if(!announcement||dismissed===announcement.updatedAt)return null;
 const dismiss=e=>{e?.stopPropagation?.();setDismissed(announcement.updatedAt);setPlayerCacheSync('announcementDismissed',announcement.updatedAt);};
 return <Pressable accessibilityRole="button" accessibilityLabel={announcement.title}
  onPress={()=>{if(announcement.url)window.location.assign(announcement.url);}}
  style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:compact?8:10,borderWidth:1,borderColor:C.glassLine,backgroundColor:C.card,borderRadius:16,paddingHorizontal:compact?10:12,paddingVertical:compact?6:9,minHeight:48,boxShadow:'0 12px 32px rgba(0,0,0,0.45)',opacity:pressed?0.85:1})}>
  <GameIcon name="fa-bullhorn" size={compact?18:22}/>
  <View style={{flex:1,minWidth:0}}>
   <Txt numberOfLines={2} style={{fontSize:compact?13:14,fontWeight:'900',color:C.text}}>{announcement.title}</Txt>
   {!compact&&announcement.body?<Txt numberOfLines={2} style={{fontSize:11,fontWeight:'700',color:C.muted}}>{announcement.body}</Txt>:null}
  </View>
  {announcement.url?<GameIcon name="fa-chevron-right" size={15} color={C.muted}/>:null}
  <Pressable accessibilityRole="button" accessibilityLabel="Dismiss announcement" onPress={dismiss}
   style={{width:44,height:44,marginRight:-8,alignItems:'center',justifyContent:'center'}}>
   <GameIcon name="fa-xmark" size={14} color={C.muted}/>
  </Pressable>
 </Pressable>;
}
function PlayScreen({g,act,clock,schedule,viewportHeight,desktop=false,onOpen,pendingTaps=0,registry,onTired,account}){
 const pup=registry?.items.find(p=>p.id===g.puppyStyle)||ROSTER.find(p=>p.id===g.puppyStyle)||ROSTER[0];
 // Use the height-fitted portrait from revampedPlayLayout on mobile: a
 // fixed 220 portrait is taller than the stage on short viewports, and
 // PuppyPlatform's flex-end alignment then spills the portrait (and its
 // emoji badge) out of the top of the stage, over the wallet bar.
 const layout={...revampedPlayLayout(viewportHeight)};
 if(desktop)layout.portrait=Math.min(260,Math.max(200,Math.round((Number(viewportHeight)||900)*0.29)));
 const eventSettings=useEventSettings();
 const announcement=useAnnouncement();
 const boundState=useBoundState(nativeBoundEnabled(account));
 const puppyCopy=boundState.puppies[g.puppyStyle],accessoryCopy=boundState.accessories[g.accessory];
 const christmasBanner=Platform.OS==='web'?christmasBannerState({now:clock+(Number.isFinite(g.adventClockOffset)?g.adventClockOffset:0),adventClaims:g.adventClaims,christmasGiftChoice:g.christmasGiftChoice,unlockedPuppies:g.unlockedPuppies,enabled:christmasEnabled(eventSettings)}):null;
 const next=nextPlayReward(g,schedule,clock,{serverDay:Platform.OS==='web'}),cooldown=v6CooldownSeconds(g,clock),bonus=careTapBonus(g);
 const animate=g.animatedUi!==false&&g.tapAnimationsEnabled!==false;
 const tapScale=useRef(new Animated.Value(1)).current;
 const rotation=useRef(new Animated.Value(0)).current;
 const lift=useRef(new Animated.Value(0)).current;
 const [ticketVisible,setTicketVisible]=useState(false);
 const [renameOpen,setRenameOpen]=useState(false);
 useEffect(()=>{
  if(!animate){for(const [value,target] of [[tapScale,1],[rotation,0],[lift,0]]){value.stopAnimation();value.setValue(target);}}
 },[animate,tapScale,rotation,lift]);
 useEffect(()=>{
  if(!g.ticketDropSerial||!g.lastTicketDrop)return;
  setTicketVisible(true);if(g.hapticsEnabled)Vibration.vibrate(40);
  const timer=setTimeout(()=>setTicketVisible(false),2750);return ()=>clearTimeout(timer);
 },[g.ticketDropSerial,g.lastTicketDrop]);
 const doTap=()=>{
  if(v6CooldownSeconds(g,Date.now()))return;
  if(g.energy<=10){if(onTired?.())return;Alert.alert(g.puppyName+' is tired','Rest in Pup Care to keep playing.');return;}
  act({type:'tap',now:Date.now()});
  if(g.hapticsEnabled)Vibration.vibrate(12);
  if(!animate)return;
  tapScale.stopAnimation();rotation.stopAnimation();lift.stopAnimation();
  tapScale.setValue(.92);rotation.setValue(-4);lift.setValue(7);
  Animated.parallel([
   Animated.sequence([Animated.spring(tapScale,{toValue:1.08,friction:4,tension:100,useNativeDriver:true}),Animated.spring(tapScale,{toValue:1,friction:6,tension:90,useNativeDriver:true})]),
   Animated.sequence([Animated.spring(rotation,{toValue:4,friction:5,tension:90,useNativeDriver:true}),Animated.spring(rotation,{toValue:0,friction:6,tension:80,useNativeDriver:true})]),
   Animated.sequence([Animated.spring(lift,{toValue:-5,friction:5,tension:95,useNativeDriver:true}),Animated.spring(lift,{toValue:0,friction:6,tension:85,useNativeDriver:true})])
  ]).start();
 };
 const label=cooldown?'Fair-play cooldown · '+cooldown+'s':g.energy<=10?g.puppyName+' is tired · Care needed':'Tap '+g.puppyName;
 return <View style={[styles.playRoot,desktop&&styles.playRootDesktop]}>
  {desktop?<>
   <ImageBackground source={{uri:'/assets/scenes/night-yard-v1.webp'}} resizeMode="cover" style={styles.playYard}/>
   <View pointerEvents="none" style={styles.playYardShade}/>
  </>:null}
  {!desktop?<Wallet game={g}/>:<View pointerEvents="box-none" style={styles.playIdentity}>
   <View style={styles.playIdentityPortrait}><GirlPortrait puppy={pup} size={64} accessory={g.accessory}/></View>
   <View style={{flex:1,minWidth:0}}>
    <Txt numberOfLines={1} style={styles.playIdentityName}>{g.puppyName}</Txt>
    <Txt style={styles.playIdentityMeta}>{pup.assetId||(pup.id.startsWith('v2_')?pup.id:'v1_'+pup.id)} · {pup.id.startsWith('v2_')?'V2':'V1'} Puppies</Txt>
    <View style={[styles.playBadge,styles.playBadgeDesktop]}><Txt style={[styles.playBadgeText,{fontSize:11}]}>Current Puppy</Txt></View>
    <BoundNote copy={puppyCopy} style={{color:'#B9C4DA',marginTop:6}}/>
    <BoundNote copy={accessoryCopy} label={g.accessory} style={{color:'#B9C4DA',marginTop:2}}/>
    <View style={{flexDirection:'row',gap:8,marginTop:12}}>
     <Pressable accessibilityRole="button" accessibilityLabel="Rename current puppy" onPress={()=>setRenameOpen(true)} style={styles.playIdentityButton}><Txt style={styles.playIdentityButtonText}><GameIcon name="fa-pen" size={12}/> Rename</Txt></Pressable>

    </View>
   </View>
  </View>}
  <View pointerEvents="box-none" style={[styles.playBannerOverlay,desktop&&styles.playBannerOverlayDesktop]}>
   <ChristmasEventBanner banner={christmasBanner} compact/>
   {!christmasBanner&&Platform.OS==='web'?<AnnouncementBanner announcement={announcement} compact/>:null}
  </View>
  {renameOpen?<RenamePuppyDialog name={g.puppyName} onClose={()=>setRenameOpen(false)} onSave={name=>{act({type:'rename',name});setRenameOpen(false);}}/>:null}
  <View testID="play-stage" style={[styles.playStage,desktop&&styles.playStageDesktop]}>
   {!desktop?<View pointerEvents="none" style={{position:'absolute',top:10,right:12,zIndex:5,alignItems:'flex-end',gap:4,maxWidth:'68%'}}>
    <View style={{borderWidth:1,borderColor:'rgba(0,229,255,0.48)',backgroundColor:'rgba(0,229,255,0.12)',borderRadius:9,paddingHorizontal:10,paddingVertical:5}}>
     <Txt style={{fontSize:10,fontWeight:'800',letterSpacing:0.5,color:C.accent}}>CURRENT PUPPY</Txt>
    </View>
    <BoundNote copy={puppyCopy} style={{textAlign:'right'}}/>
    <BoundNote copy={accessoryCopy} label={g.accessory} style={{textAlign:'right'}}/>
   </View>:null}
   <PuppyPlatform name={g.puppyName} desktop={desktop} portraitSize={layout.portrait} reducedMotion={!g.idleAnimationsEnabled}>
    <Pressable testID="puppy-tap-target" accessibilityRole="button" accessibilityLabel={'Tap '+g.puppyName+' to earn Treats'} accessibilityState={{disabled:cooldown>0}} disabled={cooldown>0} onPress={doTap}>
     <Animated.View style={{transform:[{scale:tapScale},{rotate:rotation.interpolate({inputRange:[-4,4],outputRange:['-4deg','4deg']})},{translateY:lift}]}}>
      <GirlPortrait puppy={pup} size={layout.portrait} accessory={g.accessory}/>
     </Animated.View>
    </Pressable>
   </PuppyPlatform>
   <View testID="play-energy" style={[styles.playEnergy,desktop&&styles.playEnergyDesktop]}>
    <Txt style={[styles.playEnergyCell,desktop&&styles.playEnergyCellDesktop]}><GameIcon name="fa-bolt" size={13}/> Energy <Txt style={[styles.playEnergyStrong,desktop&&styles.playEnergyStrongDesktop]}>{g.energy}%</Txt></Txt>
    {desktop?<Txt style={styles.playEnergySep}>·</Txt>:null}
    <Txt style={[styles.playEnergyCell,desktop&&styles.playEnergyCellDesktop,!desktop&&styles.playEnergyCellDivider]}><GameIcon name="fa-heart" size={13}/> Care bonus <Txt style={[styles.playEnergyStrong,desktop&&styles.playEnergyStrongDesktop]}>+{bonus} <GameIcon name="fa-cookie" size={12}/> / tap</Txt></Txt>
   </View>
   <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:cooldown>0}} disabled={cooldown>0} onPress={doTap} style={({pressed})=>[styles.playTap,desktop&&styles.playTapDesktop,cooldown>0&&{opacity:.5},pressed&&{transform:[{scale:.98}]}]}>
    <GameIcon name="fa-paw" size={desktop?32:26}/>
    <View style={[styles.playTapText,desktop&&styles.playTapTextDesktop]}>
     <Txt numberOfLines={1} style={[styles.playTapStrong,desktop&&styles.playTapStrongDesktop]}>{label}</Txt>
     {!cooldown&&g.energy>10?<Txt style={[styles.playTapSmall,desktop&&styles.playTapSmallDesktop]}>+{format(g.clickPower+bonus)}{desktop?'':' treats'}</Txt>:null}
    </View>
   </Pressable>
  </View>
  <View testID="play-next-reward" style={[styles.playNextReward,desktop&&styles.playNextRewardDesktop]}>
   <GameIcon name="fa-gift" size={desktop?40:30}/>
   <View style={{flex:1,minWidth:0}}>
    <View style={styles.playRewardHeading}>
     <Txt numberOfLines={1} style={styles.playRewardTitle}>{next.title}</Txt>
     <Txt style={styles.playRewardTitle}>{next.allClaimed?<GameIcon name="fa-check" size={14}/>:next.progress+'/'+next.target}</Txt>
    </View>
    <View accessibilityRole="progressbar" accessibilityLabel="Next reward progress" accessibilityValue={{min:0,max:next.target,now:next.progress}} style={styles.track}><View style={[styles.fill,{backgroundColor:C.accent,width:(100*next.progress/next.target)+'%'}]}/></View>
    {/* The DOM version rendered this hint paragraph, but the in-viewport
        stylesheet hid it ([data-testid=play-viewport] .next-reward p was
        display:none), so it stays hidden here too; the copy and the
        pending-sync logic are preserved verbatim. */}
    <Txt style={{display:'none'}}>{next.allClaimed?'All goals claimed. See you tomorrow!':pendingTaps>0?pendingTaps+' tap'+(pendingTaps===1?' is':'s are')+' syncing. Progress is pending cloud confirmation.':next.progress>=next.target?'Reward ready — open Rewards to claim.':'Keep playing to reach your next reward.'}</Txt>
   </View>
   <Txt style={styles.playRewardValue}>{next.allClaimed?'All claimed':<>{format(next.rewardTreats)} <GameIcon name="fa-cookie" size={13}/></>}</Txt>
  </View>
  {ticketVisible?<View pointerEvents="none" style={[styles.ticketOverlay,{top:2}]}><Txt style={styles.ticketOverlayTitle}><GameIcon name="fa-ticket" size={14}/> {g.lastTicketDrop} UPGRADE TICKET</Txt></View>:null}
 </View>;
}
function DesktopPlayScreen({g,act,clock,schedule,viewportHeight,onOpen,pendingTaps=0,registry,onTired,account}){
 const boundState=useBoundState(nativeBoundEnabled(account));
 const pup=registry?.items.find(p=>p.id===g.puppyStyle)||ROSTER.find(p=>p.id===g.puppyStyle)||ROSTER[0];
 return <View style={styles.playDashboard}>
  <PlayScreen registry={registry} g={g} act={act} clock={clock} schedule={schedule} viewportHeight={viewportHeight} onOpen={onOpen} pendingTaps={pendingTaps} onTired={onTired} account={account} desktop/>
  <View style={styles.playPanels}>
   <View style={styles.playPanel}>
    <Txt style={styles.playPanelTitle}>Your Resources</Txt>
    <Wallet game={g} bare/>
   </View>
   <View style={styles.playPanel}>
    <View style={styles.playPanelHeading}>
     <Txt style={styles.playPanelTitle}>Today’s goals</Txt>
     <Txt muted style={styles.small}>{monthKey(webServerRewardsDate(clock))}</Txt>
     <Button compact secondary onPress={()=>onOpen('rewards')}>All goals <GameIcon name="fa-arrow-right" size={12}/></Button>
    </View>
    {goalsForDay(schedule,new Date(clock)).slice(0,3).map(goal=><DailyGoalCard key={goal.id} g={g} goal={goal} act={act} clock={clock} onOpen={onOpen} compact/>)}
   </View>
   <View style={styles.playPanel}>
    <View style={styles.playPanelHeading}>
     <Txt style={styles.playPanelTitle}>Pup Care Status</Txt>
     <Button compact secondary onPress={()=>onOpen('care')}>Go to Care <GameIcon name="fa-arrow-right" size={12}/></Button>
    </View>
    <View style={styles.playCareContent}>
     <GirlPortrait puppy={pup} size={76} accessory={g.accessory}/>
     <View style={{flex:1,minWidth:0,gap:4}}>
      <Txt style={styles.playCareName}>{g.puppyName}</Txt>
      <Txt muted style={styles.playCareCaption}>{mood(g)} · Wellness {wellness(g)}% · Bond {g.bond}%</Txt>
      <BoundNote copy={boundState.puppies[g.puppyStyle]}/>
      <BoundNote copy={boundState.accessories[g.accessory]} label={g.accessory}/>
      {[['fa-heart','Happiness',g.happiness],['fa-drumstick-bite','Fullness',g.fullness],['fa-bolt','Energy',g.energy],['fa-soap','Cleanliness',g.cleanliness],['fa-handshake','Bond',g.bond]].map(([icon,label,value])=>
       <View key={label} style={styles.playCareRow}>
        <Txt style={styles.playCareRowLabel}><GameIcon name={icon} size={12}/> {label}</Txt>
        <View accessibilityRole="progressbar" accessibilityLabel={label+' need'} accessibilityValue={{min:0,max:100,now:Math.round(value)}} style={[styles.track,{flex:1,height:6}]}><View style={[styles.fill,{backgroundColor:C.accent,width:Math.max(0,Math.min(100,value))+'%'}]}/></View>
        <Txt style={styles.playCareRowValue}>{Math.round(value)}%</Txt>
       </View>)}
     </View>
     <View style={styles.playCareBonus}>
      <Txt style={styles.playCareBonusTitle}><GameIcon name="fa-wand-magic-sparkles" size={13}/> {careTapBonus(g)===2?'Thriving':careTapBonus(g)===1?'Healthy':'Pup'} care bonus</Txt>
      <Txt muted style={styles.playCareBonusText}>+{careTapBonus(g)} Treats on every normal puppy tap.</Txt>
     </View>
    </View>
   </View>
  </View>
 </View>;
}
// Shipped PuppyRevampedCareScreen, preserving the existing care reducer effects.
function CareScreen({g,act,viewportHeight,careBusy=false,registry,account}){
 const boundState=useBoundState(nativeBoundEnabled(account));
 const {width:careViewportWidth}=useWindowDimensions();
 const careWide=careViewportWidth>=960?{width:'100%',maxWidth:820,alignSelf:'center'}:null;
 const [careBurst,setCareBurst]=useState(null);
 const pup=registry?.items.find(p=>p.id===g.puppyStyle)||ROSTER.find(p=>p.id===g.puppyStyle)||ROSTER[0];
 const tiny=viewportHeight<590,compact=viewportHeight<700;
 const portraitSize=tiny?66:compact?78:92;
 const bonus=careTapBonus(g);
 const note=g.energy<=10?'Too tired to earn Treats on Play. Rest above 10% energy.':bonus===2?'Thriving care bonus: +2 Treats on every normal puppy tap.':bonus===1?'Healthy care bonus: +1 Treat on every normal puppy tap.':'Keep wellness at 70%+ to unlock a Treat bonus on Play.';
 const meter=(label,fa,value)=><View key={label} style={styles.compactCareMeter}>
  <Txt style={styles.compactCareLabel}><GameIcon name={fa} size={12}/> {label}</Txt>
  <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{min:0,max:100,now:value}} style={styles.compactCareTrack}><View style={[styles.compactCareFill,{width:Math.max(0,Math.min(100,value))+'%'}]}/></View>
  <Txt style={styles.compactCareValue}>{value}%</Txt>
 </View>;
 const action=(kind,title,detail,label)=><Pressable testID={'care-'+kind} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:careBusy||!canPerformCare(g,kind)}} disabled={careBusy||!canPerformCare(g,kind)} onPress={()=>{act({type:'care',kind,now:Date.now()});if(Platform.OS==='web')setCareBurst({key:Date.now(),kind});}} style={[styles.restoredCareAction,(careBusy||!canPerformCare(g,kind))&&{opacity:.45}]}>
  <GameIcon name={CARE_FA_ICONS[kind]||'fa-heart'} size={21} color={C.accentInk}/><Txt style={styles.restoredCareActionTitle}>{title}</Txt><Txt muted style={styles.restoredCareActionDetail}>{detail}</Txt>
 </Pressable>;
 return <View style={[styles.restoredCare,{gap:tiny?5:8}]}>
  <PageHeader title="Pup Care" subtitle={compact?'Care is separate for each puppy.':'Care for your active puppy. Every puppy keeps its own needs and bond.'}/>
  <View style={[styles.restoredCareIdentity,{paddingVertical:tiny?7:9,position:'relative'},careWide]}>
   <GirlPortrait puppy={pup} size={portraitSize} accessory={g.accessory}/>
   <View style={{flex:1,gap:4,minWidth:0}}><Txt style={{fontSize:16,fontWeight:'900'}}>{g.puppyName}</Txt><Txt muted style={{fontSize:12}}>{mood(g)} · Wellness {wellness(g)}% · Bond {g.bond}%</Txt><BoundNote copy={boundState.puppies[g.puppyStyle]}/><BoundNote copy={boundState.accessories[g.accessory]} label={g.accessory}/></View>
   {careBurst?<CelebrationBurst key={careBurst.key} icon={CARE_FA_ICONS[careBurst.kind]}/>:null}
  </View>
  <View testID="care-stats" style={[styles.restoredCarePanel,{paddingVertical:tiny?6:8},careWide]}>
   {[['Happiness','fa-heart',g.happiness],['Fullness','fa-drumstick-bite',g.fullness],['Energy','fa-bolt',g.energy],['Cleanliness','fa-soap',g.cleanliness],['Bond','fa-handshake',g.bond]].map(([label,fa,value])=>meter(label,fa,value))}
   <View style={styles.restoredCareDivider}/><Txt muted style={{fontSize:12,fontWeight:'700',color:g.energy<=10?C.danger:C.muted}}>{note}</Txt>
  </View>
  <Txt style={{fontSize:14,fontWeight:'900'}}>{careBusy?"Synchronizing care…":"Care actions"}</Txt>
  <View testID="care-actions" style={{gap:tiny?5:8}}>
  <View style={[styles.restoredCareRow,careWide]}>
   {action('feed','Feed',<>-{careTreatCost('feed')} <GameIcon name="fa-cookie" size={11}/></>,'Feed, costs '+careTreatCost('feed')+' Treats')}
   {action('play','Play',<>-1 <GameIcon name="fa-bone" size={11}/> · -12 <GameIcon name="fa-bolt" size={11}/></>,'Play, costs 1 Bone and 12 energy')}
   {action('wash','Clean',<>-{careTreatCost('wash')} <GameIcon name="fa-cookie" size={11}/></>,'Clean, costs '+careTreatCost('wash')+' Treats')}
  </View>
  <View style={[styles.restoredCareRow,careWide]}>
   {action('rest','Rest',<>Free · +30 <GameIcon name="fa-bolt" size={11}/></>,'Rest, free, restores 30 energy')}
   {action('cuddle','Cuddle','Free · +Happy / Bond','Cuddle, free, improves happiness and bond')}
  </View>
  </View>
 </View>;
}
// Part 3: actual launched Kotlin V6Shop / V6Prestige, not a generic store.
function ShopScreen({g,act,onOpen,account}){
 const boundState=useBoundState(nativeBoundEnabled(account));
 const [shopTab,setShopTab]=useState('upgrades');
 const branches=upgradeBranchesForShopTab(shopTab);
 const compact=g.compactNumbers!==false;
 return <View testID="shop-screen" style={styles.gamePage}>
  <PageHeader withLogo title="Puppy Shop" subtitle="Active upgrades, rare tickets, Pup Coins and Puppy Codes."/>
  <Wallet game={g}/>
  <View style={styles.shopTopActions}>
   <Button secondary onPress={()=>Platform.OS==='web'?window.location.assign('/redeem'):Alert.alert('Redeem Puppy Code','Puppy Codes are redeemed on the Puppy Clicker website. Open puppy-clicker.vercel.app/redeem in a browser, sign in, and enter your code — rewards land in your inbox.')}><GameIcon name="fa-ticket" size={14}/> Redeem Code</Button>
   <Button secondary onPress={()=>onOpen('roster')}><GameIcon name="fa-dog" size={14}/> Pups</Button>
  </View>
  <View style={styles.filterRow}>
   {[['upgrades','fa-cookie','Upgrades'],['tickets','fa-ticket','Tickets'],['coins','fa-coins','Pup Coins']].map(([id,icon,label])=>
    <Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:shopTab===id}}
     style={[styles.filterChip,shopTab===id&&styles.filterChipSelected]} onPress={()=>setShopTab(id)}>
     <Txt style={[styles.filterText,shopTab===id&&styles.filterTextSelected]} numberOfLines={1}><GameIcon name={icon} size={13}/> {label}</Txt>
    </Pressable>)}
  </View>
  {shopTab==='coins'?<>
   <View style={styles.pupCoinBalance}>
    <Txt style={styles.itemName}><GameIcon name="fa-coins" size={15}/> Pup Coin Shop</Txt>
    <Txt style={styles.pageTitle}>{v6Format(g.pupCoins,compact)} Pup Coins</Txt>
    <Txt muted style={styles.small}>Pup Coins are the normal Shop currency. They are not Casino Chips.</Txt>
   </View>
   <Txt style={styles.sectionTitle}>Accessories</Txt>
   {['None',...Object.keys(accessoryPrices)].map(name=>{
    const offer=accessoryOffer(g,name);
    return <View key={name} style={styles.shopAccessoryRow}>
     <View style={styles.shopLabel}>
      <Txt style={styles.itemName}>{name}</Txt>
      <Txt muted style={styles.small}>{name==='None'?'Always available':offer.owned&&boundState.accessories[name]?.bound?<><GameIcon name="fa-lock" size={11}/> {transferText(null,boundState.accessories[name])}</>:offer.owned?'Owned permanently':offer.price===0?'Free — Merry Christmas!':offer.price+' Pup Coins'}</Txt>
     </View>
     <Button compact disabled={!offer.canBuy}
      onPress={()=>act({type:offer.owned?'equip':'accessory',name})}>{offer.equipped?'Equipped':offer.owned?'Equip':offer.price===0?'Claim free':'Buy'}</Button>
    </View>;
   })}
   <Txt style={styles.sectionTitle}>Upgrade Tickets</Txt>
   <Txt muted style={styles.small}>Each purchase raises that rarity’s next price by 25% of its base price, capped at 6×.</Txt>
   {RARITIES.map(rarity=>{
    const offer=ticketShopOffer(g,rarity),info=TICKET_RARITY_PRESENTATION[rarity];
    return <View key={rarity} style={styles.shopAccessoryRow}>
     <View style={styles.shopLabel}>
      <Txt style={styles.itemName}><GameEmojiIcon emoji={info.emoji} size={15}/> {info.name}</Txt>
      <Txt muted style={styles.small}>Owned {offer.owned} · Next {v6Format(offer.price,compact)} <GameIcon name="fa-coins" size={12}/></Txt>
     </View>
     <Button compact disabled={!offer.canBuy} onPress={()=>act({type:'ticket',rarity})}>Buy 1</Button>
    </View>;
   })}
  </>:<>
   {shopTab==='upgrades'&&(g.prestigeSkills.SMART_SHOPPER||0)>0?
    <Txt style={styles.shopDiscountLabel}><GameIcon name="fa-star" size={13}/> Smart Shopper discount active</Txt>:null}
   {shopTab==='upgrades'?(()=>{const next=branches.flatMap(group=>group.upgrades).map(u=>({u,o:upgradeOffer(g,u.id)})).filter(x=>x.o.canBuy).sort((a,b)=>a.o.treats-b.o.treats)[0];
    return next?<View style={styles.shopAccessoryRow}><View style={styles.shopLabel}>
     <Txt style={styles.itemName}><GameIcon name="fa-bolt" size={15}/> Next affordable: {next.u.name}</Txt>
     <Txt muted style={styles.small}>Cheapest upgrade you can buy right now · {v6Format(next.o.treats,compact)} <GameIcon name="fa-cookie" size={12}/> + {next.o.bones} <GameIcon name="fa-bone" size={12}/></Txt>
    </View><Button compact onPress={()=>act({type:'purchase',upgradeId:next.u.id})}>Buy</Button></View>
    :<Txt muted style={styles.small}>No upgrades affordable yet — keep tapping!</Txt>;})():null}
   {shopTab==='tickets'?<Card title={<><GameIcon name="fa-ticket" size={16}/> Ticket inventory</>}>
     <Txt muted style={styles.small}>Rare drop: about 1 Upgrade Ticket per 500 legitimate taps.</Txt>
     {RARITIES.map(rarity=><View key={rarity} style={styles.pair}>
      <Txt style={styles.itemName}><GameEmojiIcon emoji={TICKET_RARITY_PRESENTATION[rarity].emoji} size={15}/> {TICKET_RARITY_PRESENTATION[rarity].name}</Txt>
      <Txt style={styles.value}>×{g.ticketInventory[rarity]||0}</Txt>
     </View>)}
    </Card>:null}
   {branches.map(group=>{
    const groupColor=upgradeBranchColor(group.branch);
    return <View key={group.branch} style={styles.treeBranchGroup}>
    <Txt style={[styles.treeBranchTitle,{color:groupColor}]}><GameEmojiIcon emoji={group.emoji} size={15}/> {group.title}</Txt>
    {group.upgrades.map((u,i)=>{
     const o=upgradeOffer(g,u.id),rarity=u.rarity?TICKET_RARITY_PRESENTATION[u.rarity]:null;
     const text=o.skill>0?u.rarity?u.description+' · skill bonus +'+o.skill:u.description+' · Prestige value +'+o.actualAmount:u.description;
     const prereqName=o.prereq?(UPGRADES.find(x=>x.id===o.prereq)?.name||o.prereq):null;
     return <View key={u.id} style={styles.treeChainItem}>
      {i>0?<View style={[styles.treeConnector,{backgroundColor:groupColor}]}/>:null}
      <View style={[styles.shopUpgradeCard,rarity&&styles.shopTicketUpgradeCard,o.locked&&styles.treeNodeLocked,{borderLeftWidth:3,borderLeftColor:groupColor}]}>
       <View style={styles.shopUpgradeHeading}>
        <View style={[styles.shopMedallion,{borderColor:groupColor}]}>
         <GameEmojiIcon emoji={u.emoji} size={21}/>
         <View pointerEvents="none" style={styles.shopMedallionBadge}><Txt style={styles.treeRankBadgeText}>{o.owned}</Txt></View>
        </View>
        <View style={styles.shopLabel}>
         <Txt style={styles.itemName}>{u.name}</Txt>
         <Txt muted style={styles.small}>{text}</Txt>
         <Txt muted style={styles.small}>Owned {o.owned} · Effective {Math.min(MAX_UPGRADES_PER_ITEM,o.owned)}/{MAX_UPGRADES_PER_ITEM}</Txt>
         {o.locked?<Txt style={styles.treeLockedNote}><GameIcon name="fa-lock" size={12}/> Needs {prereqName} rank 1</Txt>:null}
        </View>
        {rarity?<Txt style={styles.shopRarity}><GameEmojiIcon emoji={rarity.emoji} size={13}/> {rarity.name}</Txt>:
         <Button compact disabled={!o.canBuy}
          onPress={()=>act({type:'purchase',upgradeId:u.id})} >{o.owned>=MAX_UPGRADES_PER_ITEM?'MAX':<>{v6Format(o.treats,compact)} <GameIcon name="fa-cookie" size={12}/> + {o.bones} <GameIcon name="fa-bone" size={12}/></>}</Button>}
       </View>
       {rarity?<View style={styles.shopUpgradeFooter}>
        <View style={styles.shopLabel}>
         <Txt style={styles.itemName}>Need {o.tickets} · you have {g.ticketInventory[u.rarity]||0}</Txt>
         <Txt muted style={styles.small}>{o.owned>=MAX_UPGRADES_PER_ITEM?'Maximum effective upgrade reached':<>+ {v6Format(o.treats,compact)} <GameIcon name="fa-cookie" size={12}/> + {o.bones} <GameIcon name="fa-bone" size={12}/></>}</Txt>
        </View>
        <Button compact disabled={!o.canBuy} onPress={()=>act({type:'purchase',upgradeId:u.id})}>{o.owned>=MAX_UPGRADES_PER_ITEM?'MAX':'Upgrade'}</Button>
       </View>:null}
      </View>
     </View>;
    })}
   </View>;
   })}
  </>}
  {Array.isArray(g.purchaseHistory)&&g.purchaseHistory.length?<>
   <Txt style={styles.sectionTitle}><GameIcon name="fa-receipt" size={15}/> Recent purchases</Txt>
   {g.purchaseHistory.slice(0,10).map((entry,i)=><View key={entry.at+'-'+i} style={styles.shopAccessoryRow}>
    <View style={styles.shopLabel}><Txt style={styles.itemName}>{entry.label}</Txt>
    <Txt muted style={styles.small}>{entry.detail}</Txt></View>
    <Txt muted style={styles.small}>{new Date(entry.at).toLocaleDateString('en-US',{month:'numeric',day:'numeric'})}</Txt>
   </View>)}
  </>:null}
 </View>;
}
// Skill tree (Stage 4): branch colors are read from the live palette at
// render time so appearance changes (winter, high contrast, light mode)
// recolor the tree like every other surface.
const treeBranchColor=branch=>({tap:C.accent,auto:C.green,shop:C.purple,ticket:C.pink})[branch]||C.accent;
const upgradeBranchColor=branch=>({click:C.accent,auto:C.green,tickets:C.pink})[branch]||C.accent;
// Connector between two node centers: a thin bar centered on the segment
// midpoint and rotated to its angle (no SVG dependency in this project).
// Nodes render after the links, so their solid fill covers the line ends.
function TreeLink({x1,y1,x2,y2,color,active}){
 const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy),ang=Math.atan2(dy,dx)*180/Math.PI;
 return <View pointerEvents="none" style={{position:'absolute',left:(x1+x2)/2-len/2,top:(y1+y2)/2-1.5,width:len,height:3,borderRadius:2,backgroundColor:color,opacity:active?0.9:0.3,transform:[{rotate:ang+'deg'}]}}/>;
}
function SkillTreeNode({node,color,g,selected,onSelect}){
 const details=PRESTIGE_SKILL_PRESENTATION[node.id];
 const rank=skillNodeRank(g,node.id),maxed=rank>=node.maxRank,locked=skillNodeNeeds(g,node.id).length>0;
 const size=node.size;
 return <Pressable accessibilityRole="button" onPress={onSelect}
  accessibilityLabel={details.title+', level '+rank+' of '+node.maxRank+(node.capstone?', capstone':'')+(locked?', locked':'')}
  style={{position:'absolute',left:node.x-size/2,top:node.y-size/2,width:size,height:size}}>
  <View style={[styles.treeNode,{width:size,height:size,borderRadius:size/2,borderColor:node.capstone?C.gold:color,borderWidth:node.capstone?3:2},
   rank>0&&{backgroundColor:C.accentSoft},maxed&&{backgroundColor:color},locked&&styles.treeNodeLocked,selected&&styles.treeNodeSelected]}>
   <GameEmojiIcon emoji={details.emoji} size={node.capstone?27:21}/>
  </View>
  {locked?<View pointerEvents="none" style={styles.treeNodeLock}><GameIcon name="fa-lock" size={13}/></View>:null}
  <View pointerEvents="none" style={[styles.treeRankBadge,maxed&&{backgroundColor:C.gold,borderColor:C.gold}]}>
   <Txt style={styles.treeRankBadgeText}>{rank}/{node.maxRank}</Txt>
  </View>
 </Pressable>;
}
function PrestigeScreen({g,act,activeCasinoRound=false}){
 const offer=prestigeOffer(g,activeCasinoRound),compact=g.compactNumbers!==false;
 const spent=prestigeTreePointsSpent(g);
 const [selectedSkill,setSelectedSkill]=useState('TAP_TRAINING');
 const layout=skillTreeLayout();
 const selNode=layout.flatMap(b=>b.nodes).find(n=>n.id===selectedSkill)||layout[0].nodes[0];
 const selBranch=layout.find(b=>b.branch===selNode.branch);
 const selDetails=PRESTIGE_SKILL_PRESENTATION[selNode.id];
 const selRank=skillNodeRank(g,selNode.id),selPrice=skillNodeCost(g,selNode.id),selMaxed=selPrice===null;
 const selNeeds=skillNodeNeeds(g,selNode.id),selLocked=selNeeds.length>0;
 return <View style={styles.gamePage}>
  <PageHeader withLogo title="Prestige" subtitle="Permanent progression and skill points."/>
  <View style={styles.prestigeCenter}>
   <View style={styles.prestigeTitle}>
    <GameIcon name="fa-star" size={30}/>
    <View style={{flex:1,gap:3}}>
     <Txt style={styles.prestigeCenterTitle}>Prestige Center</Txt>
     <Txt muted style={styles.small}>Prestige {g.prestigeCount} · {g.skillPoints} skill points available</Txt>
    </View>
   </View>
   {offer.points?<Txt style={styles.itemName}>This run can prestige now for +{offer.points} skill point{offer.points===1?'':'s'}.</Txt>:<>
    <Txt muted style={styles.small}>Earn {v6Format(offer.remaining,compact)} more lifetime treats this run to unlock Prestige.</Txt>
    <View style={styles.prestigeProgressTrack}><View style={[styles.fill,{backgroundColor:C.accent,width:offer.progress+'%'}]}/></View>
   </>}
   {activeCasinoRound?<Txt muted style={styles.small}>Finish the current Casino round before prestiging.</Txt>:null}
   <Button disabled={!offer.canPrestige} onPress={()=>Alert.alert('Prestige this run?',
    'You will earn '+offer.points+' skill point'+(offer.points===1?'':'s')+'. Current treats, upgrades, tickets, daily progress and run stats reset. Puppy Code unlocks, puppy collection, settings, bond, prestige level and existing skills stay.',
    [{text:'Cancel',style:'cancel'},{text:'Prestige',style:'destructive',onPress:()=>act({type:'prestige',now:Date.now()})}])}>
    {offer.canPrestige?'Prestige for +'+offer.points+' SP':'Prestige locked'}
   </Button>
  </View>
  <Txt style={styles.sectionTitle}>Permanent skill tree</Txt>
  <Txt muted style={styles.small}>Skills improve Shop upgrades; they do not give free tap power by themselves. Follow-on skills unlock at rank 3 of their branch root; a capstone needs both follow-ons at rank 1. Tap a node to inspect it.</Txt>
  <View style={styles.treePointsRow}>
   <Txt style={styles.treePointsText}><GameIcon name="fa-star" size={14}/> {g.skillPoints} POINTS AVAILABLE</Txt>
   <Txt muted style={styles.small}>{spent} SP spent in tree</Txt>
  </View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingVertical:2}}>
   <View style={{width:(SKILL_TREE_PANEL_WIDTH+18)*2+12}}>
    <View style={{alignItems:'center',gap:4,marginBottom:8}}>
     <View style={styles.treeHub}><GameIcon name="fa-star" size={24}/></View>
     <Txt style={styles.treeHubLabel}>SKILL TREE</Txt>
    </View>
    {[0,2].map(rowStart=><View key={rowStart} style={{flexDirection:'row',gap:12,marginBottom:12}}>
     {layout.slice(rowStart,rowStart+2).map(group=>{
      const color=treeBranchColor(group.branch);
      const totalRanks=group.nodes.reduce((s,n)=>s+n.maxRank,0);
      const ownedRanks=group.nodes.reduce((s,n)=>s+skillNodeRank(g,n.id),0);
      return <View key={group.branch} style={[styles.treePanel,{borderColor:color}]}>
       <View style={styles.treePanelHeader}>
        <Txt style={[styles.treePanelTitle,{color}]}><GameEmojiIcon emoji={group.emoji} size={15}/> {group.title}</Txt>
        <Txt muted style={styles.small}>{ownedRanks}/{totalRanks}</Txt>
       </View>
       <View style={{width:SKILL_TREE_PANEL_WIDTH,height:SKILL_TREE_PANEL_HEIGHT,position:'relative'}}>
        {group.edges.map(e=><TreeLink key={e.from+'-'+e.to} {...e} color={color}
         active={skillNodeRank(g,e.to)>0||skillNodeNeeds(g,e.to).length===0}/>)}
        {group.nodes.map(node=><SkillTreeNode key={node.id} node={node} color={color} g={g}
         selected={selectedSkill===node.id} onSelect={()=>setSelectedSkill(node.id)}/>)}
       </View>
      </View>;
     })}
    </View>)}
   </View>
  </ScrollView>
  <View style={styles.prestigeSkillCard}>
   <View style={styles.shopUpgradeHeading}>
    <GameEmojiIcon emoji={selDetails.emoji} size={26}/>
    <View style={styles.shopLabel}>
     <Txt style={styles.itemName}>{selDetails.title}{selNode.capstone?' · Capstone':''}</Txt>
     <Txt muted style={styles.small}>{selBranch.title} · Level {selRank} / {selNode.maxRank}</Txt>
     {selLocked?<Txt style={styles.treeLockedNote}><GameIcon name="fa-lock" size={12}/> {selNeeds.map(n=>'Needs '+n.title+' rank '+n.rank).join(' · ')}</Txt>:null}
    </View>
    <Button compact disabled={!canBuySkillNode(g,selNode.id)} onPress={()=>act({type:'skill',skill:selNode.id})}>{selMaxed?'MAX':selPrice+' SP'}</Button>
   </View>
   <Txt muted style={styles.small}>{selDetails.description}</Txt>
  </View>
  <View style={styles.prestigeSkillCard}>
   <Txt style={styles.itemName}><GameIcon name="fa-rotate-left" size={15}/> RESET SKILL TREE</Txt>
   <Txt muted style={styles.small}>{spent>0?'Refund all '+spent+' skill points spent in the tree and pick a new path. Shop upgrade purchases are not affected.':'Spend skill points in the tree to unlock a reset. Respec needs at least one prestige.'}</Txt>
   <Button secondary disabled={spent<1||g.prestigeCount<1} onPress={()=>Alert.alert('Reset the skill tree?',
    'All '+spent+' skill points spent on skills return to your balance. Shop upgrades, prestige level and Pup Coins stay.',
    [{text:'Cancel',style:'cancel'},{text:'Reset tree',style:'destructive',onPress:()=>act({type:'skillRespec'})}])}>
    {spent>0?'Reset tree · +'+spent+' SP back':'Reset tree'}
   </Button>
  </View>
 </View>;
}
function RosterScreen({g,act,registry,onUse,account}){
 // Older/partial saves may lack these arrays; default them so the roster
 // renders instead of tripping the startup error boundary.
 g={...g,unlockedPuppies:Array.isArray(g.unlockedPuppies)?g.unlockedPuppies:[],
  favoritePuppies:Array.isArray(g.favoritePuppies)?g.favoritePuppies:[],
  ownedAccessories:Array.isArray(g.ownedAccessories)?g.ownedAccessories:[]};
 const {width:rosterViewport}=useWindowDimensions();
 const [search,setSearch]=useState('');
 const [status,setStatus]=useState('all');
 const [favoritesOnly,setFavoritesOnly]=useState(false);
 const [category,setCategory]=useState('all');
 const {rows,loading,error}=usePuppyRarity();
 const boundState=useBoundState(nativeBoundEnabled(account));
 const [tier,setTier]=useState('all');
 const allEntries=new Map(registry.items.map(p=>[p.id,p]));
 for(const id of g.unlockedPuppies)if(!allEntries.has(id))allEntries.set(id,{id,name:id,groupTitle:'Owned',groupId:'owned',groupOrder:999,number:0});
 const available=[...allEntries.values()].flatMap(p=>{
  const row=rows.find(r=>r.puppy_id===p.id);
  if(!row&&!g.unlockedPuppies.includes(p.id))return [];
  const copyState=boundState.puppies[p.id]||null;
  return [{...p,...row,copyState,unlockSource:unlockText(row),transfer:transferText(row,copyState)}];
 });
 const [sort,setSort]=useState('unlocked');
 const [inspected,setInspected]=useState(g.puppyStyle);
 const [detailsId,setDetailsId]=useState(null);
 const [view,setView]=useState('browser');
 const [renameOpen,setRenameOpen]=useState(false);
 const [editing,setEditing]=useState(g.puppyName);
 const [accessoriesOpen,setAccessoriesOpen]=useState(false),[sortOpen,setSortOpen]=useState(false),[tierOpen,setTierOpen]=useState(false),[retries,setRetries]=useState({});
 const nativeId=p=>p.assetId||(p.groupId==='v1'?'v1_'+p.id:p.id);
 const puppyName=p=>String(LEGACY_V6_PUPPIES.find(legacy=>legacy.id===p.id)?.name||p.name||p.id);
 const displayName=p=>p.id===g.puppyStyle?g.puppyName:puppyName(p);
 const retry=id=>setRetries(current=>({...current,[id]:(current[id]||0)+1}));
 const sorts=[['rarity','Rarity'],['unlocked','Unlocked First'],['name','Name A–Z'],['name-desc','Name Z–A'],['newest','Newest Added'],['number','Oldest Added'],['category','Category']];
 const sections=[...new Set(available.map(p=>p.groupTitle))].map(title=>({id:title,title,items:available.filter(p=>p.groupTitle===title)}));
 useEffect(()=>setEditing(g.puppyName),[g.puppyName]);

 const selected=available.find(p=>p.id===g.puppyStyle)||available[0];
 const details=available.find(p=>p.id===detailsId);
 const detailsOwned=details?g.unlockedPuppies.includes(details.id):false;
 const detailsCurrent=details?.id===g.puppyStyle;
 const selectedOwned=g.unlockedPuppies.includes(selected?.id);
 const selectedFavorite=g.favoritePuppies.includes(selected?.id);
 const matches=available.filter(p=>{
  const owned=g.unlockedPuppies.includes(p.id);
  return (tier==='all'||p.rarity===tier)&&(status==='all'||(status==='unlocked'&&owned)||(status==='locked'&&!owned))&&
   (!favoritesOnly||g.favoritePuppies.includes(p.id))&&
   (category==='all'||p.groupId===category)&&
   (puppyName(p).toLowerCase().includes(search.toLowerCase().trim())||nativeId(p).toLowerCase().includes(search.toLowerCase().trim())||p.id.includes(search.toLowerCase().trim()));
 }).sort((a,b)=>sort==='rarity'?rarityOrder.indexOf(b.rarity)-rarityOrder.indexOf(a.rarity):sort==='name'?puppyName(a).localeCompare(puppyName(b)):sort==='name-desc'?puppyName(b).localeCompare(puppyName(a)):sort==='newest'?b.number-a.number:sort==='number'?a.number-b.number:sort==='category'?a.groupOrder-b.groupOrder||puppyName(a).localeCompare(puppyName(b)):Number(g.unlockedPuppies.includes(b.id))-Number(g.unlockedPuppies.includes(a.id)));
 const reset=()=>{setTier('all');setSearch('');setStatus('all');setCategory('all');setFavoritesOnly(false);setSort('unlocked');};
 if(!selected)return <Txt>{loading?'Loading PupDex…':error?'PupDex unavailable':'No published puppies.'}</Txt>;
 if(view==='collection')return <View style={styles.gamePage}>
  <PageHeader withLogo title="PupDex" subtitle={collectionStats(rows,g.unlockedPuppies)}/>
  <Txt muted>{error?"Catalog unavailable":loading?"Loading collection…":""}</Txt>
  {sections.map(section=><View key={section.id} style={styles.rosterCollectionGroup}>
   <Txt style={styles.sectionTitle}>{section.title}</Txt>
   {section.items.map(p=>{
    const owned=g.unlockedPuppies.includes(p.id),selected=g.puppyStyle===p.id;
    return <Pressable key={p.id} disabled={!owned}
     accessibilityRole="button" accessibilityState={{disabled:!owned,selected}}
     accessibilityLabel={p.name+(owned?', unlocked':', locked')}
     onPress={()=>onUse?onUse(p.id):act({type:'switch',id:p.id,now:Date.now()})}
     style={[styles.rosterCollectionRow,selected&&styles.rosterSelected]}>
     <GirlPortrait puppy={p} size={86} unlocked={owned} lazy
      accessory={selected?g.accessory:'None'}/>
     <View style={{flex:1,gap:5}}>
      <Txt style={styles.itemName}>{p.name}</Txt>
      <Txt muted style={styles.small}>{p.description}</Txt>
      <Txt muted style={styles.tiny}>{rarityLabels[p.rarity]} · {p.unlockSource}</Txt>
      {p.copyState?.bound?<Txt muted style={styles.tiny}><GameIcon name="fa-lock" size={10}/> {p.transfer}</Txt>:null}
     </View>
     <Txt style={styles.itemName}>{selected?<GameIcon name="fa-check" size={15}/>:owned?'Choose':<GameIcon name="fa-lock" size={15}/>}</Txt>
    </Pressable>;
   })}
  </View>)}
  <Button secondary onPress={()=>setRenameOpen(!renameOpen)}>Rename {g.puppyName}</Button>
  {renameOpen?<View style={styles.rosterRename}>
   <TextInput value={editing} onChangeText={setEditing} maxLength={18}
    accessibilityLabel="Rename puppy" placeholder="Puppy name" placeholderTextColor={C.muted} style={styles.input}/>
   <Pressable accessibilityRole="button" accessibilityLabel="Generate random puppy name" onPress={()=>{try{setEditing(suggestPuppyName(editing));}catch{setEditing('Buddy');}}}
    style={[styles.rosterOutline,{alignSelf:'flex-start'}]}><Txt style={styles.rosterActionText}><GameIcon name="fa-dice" size={14}/> Generate puppy name</Txt></Pressable>
   <View style={styles.actions}>
    <Button onPress={()=>{act({type:'rename',name:editing});setRenameOpen(false);}}>Save</Button>
    <Button secondary onPress={()=>setRenameOpen(false)}>Cancel</Button>
   </View>
  </View>:null}
  <Txt style={styles.sectionTitle}>Accessories</Txt>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7}}>
   {['None',...Object.keys(accessoryPrices)].map(name=><Pressable key={name}
    accessibilityRole="button"
    accessibilityState={{disabled:!g.ownedAccessories.includes(name),selected:g.accessory===name}}
    disabled={!g.ownedAccessories.includes(name)}
    onPress={()=>act({type:'equip',name})}
    style={[styles.filterChip,{flex:0,minWidth:90},g.accessory===name&&styles.filterChipSelected]}>
    <Txt style={[styles.filterText,g.accessory===name&&styles.filterTextSelected]}>
     {name}{boundState.accessories[name]?.bound?' (account-bound)':''}{g.ownedAccessories.includes(name)?'':<> <GameIcon name="fa-lock" size={12}/></>}
    </Txt>
   </Pressable>)}
  </ScrollView>
  <Button compact secondary onPress={()=>setView('browser')}>Browse online V3+ and advanced filters</Button>
  <Txt muted style={styles.small}>Puppy collection; protected Puppy Code and Discord entitlements require verified account services.</Txt>
 </View>;
 return <View style={styles.restoredRoster}>
  {Platform.OS==='web'?details&&<WebRosterPuppyDetails puppy={details} assetId={nativeId(details)}
   name={displayName(details)} originalName={puppyName(details)} owned={detailsOwned} current={detailsCurrent}
   favorite={g.favoritePuppies.includes(details.id)} onClose={()=>setDetailsId(null)}
   onFavorite={()=>{if(detailsOwned)act({type:'favorite',id:details.id});}}
   onClaim={()=>act({type:'claimFreeTest',id:details.id})}
   onUse={id=>onUse?onUse(id):act({type:'switch',id,now:Date.now()})}
   onRename={name=>act({type:'rename',name})}/>:<PuppyDetailsDialog visible={Boolean(details)} puppy={details} onClose={()=>setDetailsId(null)}
   portrait={details?<Portrait key={details.id+':details:'+(retries[details.id]||0)} puppy={details} size={112} unlocked={detailsOwned} accessory={detailsCurrent?g.accessory:'None'}/>:null}
   girlPortrait={details?.girlImage?<Portrait key={details.id+':details:girl:'+(retries[details.id]||0)} puppy={details} imageUri={details.girlImage} size={112} unlocked={detailsOwned} accessory={detailsCurrent?g.accessory:'None'}/>:null}
   originalName={details?puppyName(details):''} displayName={details?displayName(details):''}
   assetId={details?nativeId(details):''} unlocked={detailsOwned} current={detailsCurrent}
   favorite={Boolean(details&&g.favoritePuppies.includes(details.id))} reducedMotion={Boolean(g.reducedMotion||g.animatedUi===false||g.performancePreset==='battery_saver')}
   onToggleFavorite={()=>{if(detailsOwned)act({type:'favorite',id:details.id});}}
   onRetryArtwork={()=>{if(details)retry(details.id);}}
   onUse={id=>onUse?onUse(id):act({type:'switch',id,now:Date.now()})}
   onRename={name=>act({type:'rename',name})}/>}
  <View style={styles.restoredRosterHeader}><View style={{flex:1,minWidth:0}}><Txt muted numberOfLines={1} style={styles.pageSubtitle}>Browse every streamed puppy in the live roster.</Txt></View></View>
  <View style={styles.restoredRosterFilters}>{[['all','All'],['unlocked','Unlocked'],['locked','Locked']].map(([id,label])=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:status===id}} onPress={()=>setStatus(id)} style={[styles.rosterStatus,status===id&&styles.rosterStatusSelected]}><Txt style={[styles.rosterControlText,status===id&&styles.rosterSelectedText]}>{label}</Txt></Pressable>)}</View>
  <View style={styles.restoredRosterFilters}>
   <Pressable accessibilityRole="button" accessibilityLabel="Rarity" accessibilityState={{expanded:tierOpen}} onPress={()=>setTierOpen(!tierOpen)} style={[styles.rosterOutline,{flex:1,alignItems:'flex-start'}]}><Txt style={styles.rosterControlText}>Rarity: {tier==='all'?'All rarities':rarityLabels[tier]}</Txt></Pressable>
  </View>
  {tierOpen?<View style={styles.rosterOptions}>{[['all','All rarities'],...rarityOrder.map(k=>[k,rarityLabels[k]])].map(([id,label])=><Pressable accessibilityRole="radio" accessibilityState={{checked:tier===id}} key={id} onPress={()=>{setTier(id);setTierOpen(false);}} style={styles.rosterOption}><Txt>{label}{tier===id?<> <GameIcon name="fa-check" size={12}/></>:''}</Txt></Pressable>)}</View>:null}
  <TextInput accessibilityLabel="Search puppies or ID" placeholder="Search puppies or ID" placeholderTextColor={C.muted} style={styles.rosterSearch} maxLength={64} value={search} onChangeText={setSearch}/>
  <View style={styles.restoredRosterFilters}>
   <Pressable accessibilityRole="button" accessibilityLabel="Sort puppies" accessibilityState={{expanded:sortOpen}} onPress={()=>setSortOpen(!sortOpen)} style={[styles.rosterOutline,{flex:1,alignItems:'flex-start'}]}><Txt style={styles.rosterControlText}>Sort: {sorts.find(([id])=>id===sort)?.[1]}</Txt></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel="Show favorites only" accessibilityState={{selected:favoritesOnly}} onPress={()=>setFavoritesOnly(!favoritesOnly)} style={[styles.rosterOutline,favoritesOnly&&styles.rosterStatusSelected]}><Txt style={[styles.rosterControlText,favoritesOnly&&styles.rosterSelectedText]}><GameIcon name="fa-heart" size={13} color={C.muted}/> Favorites</Txt></Pressable>
  </View>
  {sortOpen?<View style={styles.rosterOptions}>{sorts.map(([id,label])=><Pressable accessibilityRole="radio" accessibilityState={{checked:sort===id}} key={id} onPress={()=>{setSort(id);setSortOpen(false);}} style={styles.rosterOption}><Txt>{label}{sort===id?<> <GameIcon name="fa-check" size={12}/></>:''}</Txt></Pressable>)}</View>:null}
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:5}}>{[['all','All Categories'],...registry.categories.map(group=>[group.id,group.title])].map(([id,label])=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:category===id}} onPress={()=>setCategory(id)} style={[styles.rosterCategory,category===id&&styles.rosterStatusSelected]}><Txt numberOfLines={1} style={[styles.rosterControlText,category===id&&styles.rosterSelectedText]}>{label}</Txt></Pressable>)}</ScrollView>
  <Txt muted style={styles.small}>{matches.length} shown · {available.filter(p=>g.unlockedPuppies.includes(p.id)).length} unlocked</Txt>
  <View testID="current-puppy-hero" dataSet={Platform.OS==='web'?{pupHero:'true',rarity:selected.rarity||'common'}:undefined} style={[styles.restoredSelectedPanel,rosterViewport>=960&&{maxWidth:820}]}>
   <View style={styles.restoredSelectedRow}>
    <GirlPortrait key={selected.id+':'+(retries[selected.id]||0)} puppy={selected} size={112} unlocked={selectedOwned} accessory={selected.id===g.puppyStyle?g.accessory:'None'}/>
    <View style={{flex:1,gap:2,minWidth:0}}><Txt numberOfLines={1} style={styles.rosterSelectedName}>{displayName(selected)}</Txt><Txt numberOfLines={1} style={styles.rosterMeta}>{nativeId(selected)} · {selected.groupTitle}</Txt>
     {boundState.puppies[selected.id]?.bound?<Txt muted style={styles.tiny}><GameIcon name="fa-lock" size={10}/> {transferText(null,boundState.puppies[selected.id])}</Txt>:null}
     {selected.id===g.puppyStyle?<Txt style={styles.rosterCurrent}>Current Puppy</Txt>:selectedOwned?<Pressable accessibilityRole="button" accessibilityLabel={'Use '+puppyName(selected)} onPress={()=>onUse?onUse(selected.id):act({type:'switch',id:selected.id,now:Date.now()})}><Txt style={styles.rosterCurrent}>Use Puppy</Txt></Pressable>:<Txt style={styles.rosterMeta}>Locked</Txt>}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={(selectedFavorite?'Remove ':'Add ')+displayName(selected)+(selectedFavorite?' from favorites':' to favorites')} accessibilityState={{selected:selectedFavorite,disabled:!selectedOwned}} disabled={!selectedOwned} onPress={()=>act({type:'favorite',id:selected.id})} style={({pressed})=>[styles.rosterHeart,pressed&&{transform:[{scale:.85}]},!selectedOwned&&{opacity:.45}]}><FavoriteHeart favorite={selectedFavorite} size={20} reducedMotion={Boolean(g.reducedMotion||g.animatedUi===false||g.performancePreset==='battery_saver')} style={heartShadow}/></Pressable>
   </View>
   {selected.id===g.puppyStyle?<View style={styles.restoredRosterFilters}>
    <Pressable accessibilityRole="button" accessibilityLabel="Rename current puppy" onPress={()=>setRenameOpen(true)} style={[styles.rosterOutline,{minHeight:30,paddingVertical:3}]}><Txt style={styles.rosterActionText}>Rename</Txt></Pressable>
    <Pressable testID="accessory-picker" accessibilityRole="button" accessibilityLabel="Choose accessory" accessibilityState={{expanded:accessoriesOpen}} onPress={()=>setAccessoriesOpen(!accessoriesOpen)} style={[styles.rosterOutline,{minHeight:30,paddingVertical:3,flex:1}]}><Txt style={styles.rosterActionText}>Accessory: {g.accessory}{boundState.accessories[g.accessory]?.bound?' (account-bound)':''}</Txt></Pressable>
   </View>:null}
   {accessoriesOpen&&selected.id===g.puppyStyle?<View style={styles.rosterOptions}>{['None',...Object.keys(accessoryPrices)].map(name=><Pressable accessibilityRole="button" accessibilityLabel={'Equip '+name} accessibilityState={{disabled:!g.ownedAccessories.includes(name),selected:g.accessory===name}} disabled={!g.ownedAccessories.includes(name)} key={name} onPress={()=>{act({type:'equip',name});setAccessoriesOpen(false);}} style={styles.rosterOption}><Txt>{name}{boundState.accessories[name]?.bound?' (account-bound)':''}{g.ownedAccessories.includes(name)?g.accessory===name?<> <GameIcon name="fa-check" size={12}/></>:'':<> <GameIcon name="fa-lock" size={12}/></>}</Txt></Pressable>)}</View>:null}
   {renameOpen&&selected.id===g.puppyStyle?<View style={styles.rosterRename}><TextInput value={editing} onChangeText={setEditing} maxLength={18} accessibilityLabel="Rename puppy" placeholder="Puppy name" placeholderTextColor={C.muted} style={styles.input}/><View style={styles.actions}><Pressable accessibilityRole="button" accessibilityLabel="Save puppy name" disabled={!editing.trim()} onPress={()=>{act({type:'rename',name:editing});setRenameOpen(false);}} style={styles.rosterOutline}><Txt style={styles.rosterActionText}>Save</Txt></Pressable><Pressable accessibilityRole="button" onPress={()=>{setEditing(g.puppyName);setRenameOpen(false);}} style={styles.rosterOutline}><Txt style={styles.rosterActionText}>Cancel</Txt></Pressable></View></View>:null}
  </View>
  {matches.length?<View testID="puppy-roster-grid" style={styles.restoredRosterGrid}>{matches.map(p=>{
   const owned=g.unlockedPuppies.includes(p.id),fav=g.favoritePuppies.includes(p.id);
   if(Platform.OS==='web')return <WebPlayPupDexCard key={p.id}
    puppy={p} assetId={nativeId(p)} name={displayName(p)} owned={owned}
    current={p.id===g.puppyStyle} favorite={fav} artVersion={retries[p.id]||0}
    onInspect={id=>{setInspected(id);setDetailsId(id);}}
    onUse={id=>onUse?onUse(id):act({type:'switch',id,now:Date.now()})}
    onToggleFavorite={id=>act({type:'favorite',id})}
    onClaimFree={id=>act({type:'claimFreeTest',id})}
    onRetry={retry}/>;
   return <View key={p.id} style={[styles.restoredRosterTile,inspected===p.id&&{borderColor:C.accent}]}>
    <Pressable accessibilityRole="button" accessibilityLabel={'Inspect '+puppyName(p)} onPress={()=>{setInspected(p.id);setDetailsId(p.id);}} style={{width:'100%',alignItems:'center',gap:6}}>
    <GirlPortrait key={p.id+':'+(retries[p.id]||0)} puppy={p} size={rosterViewport<400?104:116} unlocked={owned} lazy/>
    <Txt numberOfLines={1} style={styles.rosterTileName}>{displayName(p)}</Txt><Txt style={styles.rosterMeta}>{rarityLabels[p.rarity]}</Txt><Txt numberOfLines={1} style={styles.rosterMeta}>{nativeId(p)}</Txt><View style={styles.rosterGroupBadge}><Txt numberOfLines={1} style={styles.rosterMeta}>{p.groupTitle}</Txt></View><Txt style={styles.rosterMeta}>{p.id===g.puppyStyle?'Current':owned?'Unlocked':<><GameIcon name="fa-lock" size={12}/> Locked</>}</Txt>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={(fav?'Remove ':'Add ')+displayName(p)+(fav?' from favorites':' to favorites')} accessibilityState={{selected:fav,disabled:!owned}} disabled={!owned} onPress={e=>{e.stopPropagation?.();act({type:'favorite',id:p.id});}} style={({pressed})=>[styles.rosterHeart,{position:'absolute',left:0,top:0},pressed&&{transform:[{scale:.85}]},!owned&&{opacity:.45}]}><FavoriteHeart favorite={fav} size={20} reducedMotion={Boolean(g.reducedMotion||g.animatedUi===false||g.performancePreset==='battery_saver')} style={heartShadow}/></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={'Retry artwork for '+puppyName(p)} onPress={e=>{e.stopPropagation?.();retry(p.id);}} style={styles.rosterRetry}><GameIcon name="fa-rotate-right" size={14}/></Pressable>
   </View>;
  })}</View>:<Card title="No puppies match these filters."><Button secondary onPress={reset}>Reset filters</Button></Card>}
  <Pressable accessibilityRole="button" onPress={()=>Platform.OS==='web'?window.location.assign('/pupdex'):setView('collection')} style={styles.rosterOutline}><Txt style={styles.rosterActionText}>PupDex</Txt></Pressable>
 </View>;
}
// Part 4: source-matched mechanical Gacha stages 0 idle / 1 turn+drop /
// 2 ready to open / 3 opening / 4 reveal. Local guest-only settlement.
function GachaScreen({g,act,state,registry,onBack,viewportHeight=0,account}){
 const boundState=useBoundState(nativeBoundEnabled(account));
 const [stage,setStage]=useState(0);
 const [showInfo,setShowInfo]=useState(false);
 const [message,setMessage]=useState('');
 const turn=useRef(new Animated.Value(0)).current;
 const drop=useRef(new Animated.Value(GACHA_MACHINE.dropOffset)).current;
 const opening=useRef(new Animated.Value(0)).current;
 const revealTimer=useRef(null);
 const result=state.gachaResult;
 const {width,height}=useWindowDimensions();
 // The machine art is 1.5x taller than wide, so on phones a width-only
 // size pushes the knob, capsule and pull buttons out of frame. Size it
 // from the measured content viewport (the same height Play and Care
 // receive): everything else on the page — header row, wallet bar, pull
 // buttons, status/odds lines and the gaps between them — takes ~324px,
 // and the machine gets what is left so the whole screen fits one
 // viewport above the tab bar.
 const viewH=viewportHeight>0?viewportHeight:height;
 // The height cap applies on desktop too: a width-only size there made
 // the machine 840px tall (560 wide) and pushed the pull buttons and
 // odds text far below the fold on shorter windows.
 const fitWidth=Math.max(200,viewH-324)*GACHA_MACHINE.ratio;
 const frame=gachaMachineFrame(Math.max(0,Math.min(width-44,560,fitWidth)));
 const selected=registry.items.find(p=>p.id===result?.puppyId)
  ||ROSTER.find(p=>p.id===result?.puppyId);
 const {rows}=usePuppyRarity();
 const pool=gachaPool(ROSTER.flatMap(p=>{
  const row=rows.find(r=>r.puppy_id===p.id&&r.acquisition==='standard'&&r.rarity!=='unobtainable');
  return row?[{...p,...row}]:[];
 }),g.unlockedPuppies);
 const missing=pool.filter(p=>!g.unlockedPuppies.includes(p.id));
 const purchasesAllowed=!g.gameplayBusy&&stage===0&&!result?.success&&pool.length>0;
 useEffect(()=>{
  if(!result?.success){
   setStage(0);return;
  }
  setMessage('');
  if(g.animationsEnabled===false){turn.setValue(1);drop.setValue(0);opening.setValue(0);setStage(2);return;}
  setStage(1);
  turn.setValue(0);drop.setValue(GACHA_MACHINE.dropOffset);opening.setValue(0);
  const motion=Animated.sequence([
   Animated.timing(turn,{toValue:1,duration:GACHA_MACHINE.knobTurnMs,useNativeDriver:true}),
   Animated.spring(drop,{toValue:0,friction:5,tension:90,useNativeDriver:true})
  ]);
  motion.start(({finished})=>{if(finished)setStage(2);});
  return ()=>{motion.stop();if(revealTimer.current)clearTimeout(revealTimer.current);};
 },[result?.id,turn,drop,opening,g.animationsEnabled]);
 const openCapsule=()=>{
  if(stage!==2||!result?.success)return;
  if(g.animationsEnabled===false){opening.setValue(1);setStage(4);return;}
  setStage(3);
  opening.setValue(0);
  Animated.timing(opening,{toValue:1,duration:GACHA_MACHINE.capsuleOpenMs,
   easing:Easing.inOut(Easing.ease),useNativeDriver:true}).start(({finished})=>{
   if(finished)revealTimer.current=setTimeout(()=>setStage(4),GACHA_MACHINE.revealDelayMs);
  });
 };
 const reset=()=>{setStage(0);setMessage('');act({type:'dismissGacha'});};
 const pull=payment=>{
  if(!purchasesAllowed)return;
  const affordable=payment==='TREATS'?g.treats>=gachaTreatCost():(g.ticketInventory.COMMON||0)>=1;
  if(!affordable){setMessage(payment==='TREATS'?'You need '+gachaTreatCost().toLocaleString('en-US')+' Treats.':'You need 1 Common Ticket.');return;}
  setMessage('');
  act({type:'gacha',payment});
 };
 const turnDegrees=turn.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']});
 const tiltOpacity=opening.interpolate({inputRange:[0,0.12,0.62,1],outputRange:[0,1,1,0]});
 const openOpacity=opening.interpolate({inputRange:[0,0.42,1],outputRange:[0,0,1]});
 // On desktop the page column keeps phone-like proportions: without a cap
 // the wallet bar and the two pull buttons stretched the full content
 // width (up to 1680px) around the centered machine.
 return <View style={[styles.gamePage,{gap:10},width>=960&&{width:'100%',maxWidth:680,alignSelf:'center'}]}>
  <View style={styles.gachaHeader}>
   <Button compact secondary onPress={onBack}><GameIcon name="fa-arrow-left" size={12}/> Back</Button>
   <View style={{flex:1}}>
    <Txt muted style={styles.small}>Turn · Drop · Open · Reveal!</Txt>
   </View>
   <Button compact secondary onPress={()=>setShowInfo(true)}><><GameIcon name="fa-circle-info" size={12}/> Info</></Button>
  </View>
  <View style={styles.gachaWallet}>
   <View style={styles.gachaWalletCell}>
    <Txt style={styles.gachaWalletLabel}><><GameIcon name="fa-cookie" size={11}/> </>{"Treats"}</Txt>
    <Txt style={styles.gachaWalletValue}>{v6Format(g.treats,g.compactNumbers!==false)}</Txt>
   </View>
   <View style={styles.gachaWalletDivider}/>
   <View style={styles.gachaWalletCell}>
    <Txt style={styles.gachaWalletLabel}><><GameIcon name="fa-ticket" size={11}/> </>{"Common Tickets"}</Txt>
    <Txt style={styles.gachaWalletValue}>{g.ticketInventory.COMMON||0}</Txt>
   </View>
  </View>
  <View style={[styles.gachaMachine,{width:frame.width,height:frame.height}]}>
   <Image resizeMode="contain" accessibilityLabel="Original Puppy Gacha machine"
    source={GACHA_ART.machine} style={{position:'absolute',width:frame.width,height:frame.height}}/>
   <Animated.Image source={GACHA_ART.knob} resizeMode="contain"
    accessibilityLabel="Gacha turning knob"
    style={{position:'absolute',...frame.knob,transform:[{rotate:turnDegrees}]}}/>
   {(stage===1||stage===2)?<Animated.Image source={GACHA_ART.capsuleClosed}
    resizeMode="contain" accessibilityLabel="Closed puppy Gacha capsule"
    style={{position:'absolute',...frame.capsule,
     transform:[{translateY:drop}]}}/>:null}
   {stage===3||stage===4?<View style={{position:'absolute',...frame.open}}>
    <Animated.Image source={GACHA_ART.capsuleOpenTilt} resizeMode="contain"
     style={{width:'100%',height:'100%',opacity:tiltOpacity}}/>
    <Animated.Image source={GACHA_ART.capsuleOpen} resizeMode="contain"
     style={{position:'absolute',width:'100%',height:'100%',opacity:openOpacity}}/>
   </View>:null}
   {stage===2?<View style={styles.gachaOpenButton}>
    <Button compact onPress={openCapsule}>Open Capsule</Button>
   </View>:null}
  </View>
  <View style={styles.gachaPurchaseRow}>
   <Pressable accessibilityRole="button"
    disabled={!purchasesAllowed||g.treats<gachaTreatCost()}
    onPress={()=>pull('TREATS')}
    style={[styles.gachaPurchaseButton,{backgroundColor:'#FFB51B',borderColor:'#D89500'},
     (!purchasesAllowed||g.treats<gachaTreatCost())&&styles.buttonDisabled]}>
    <Txt style={styles.gachaPurchaseTitle}><><GameIcon name="fa-cookie" size={13}/> </>{"Pull with Treats"}</Txt>
    <Txt style={styles.gachaPurchaseSubtitle}>{gachaTreatCost().toLocaleString('en-US')} Treats</Txt>
   </Pressable>
   <Pressable accessibilityRole="button"
    disabled={!purchasesAllowed||(g.ticketInventory.COMMON||0)<1}
    onPress={()=>pull('COMMON_TICKET')}
    style={[styles.gachaPurchaseButton,{backgroundColor:'#7C3AED',borderColor:'#5B21B6'},
     (!purchasesAllowed||(g.ticketInventory.COMMON||0)<1)&&styles.buttonDisabled]}>
    <Txt style={styles.gachaPurchaseTitle}><><GameIcon name="fa-ticket" size={13}/> </>{"Use Common Ticket"}</Txt>
    <Txt style={styles.gachaPurchaseSubtitle}>1 Ticket</Txt>
   </Pressable>
  </View>
  {message?<Txt style={styles.gachaFailure}>{message}</Txt>:null}
  <Txt muted style={[styles.small,{textAlign:'center'}]}>
   {pool.length===0?'No puppies are currently eligible for Gacha.':
    missing.length===0?'Collection complete · no unowned Gacha puppies remain.':
    missing.length===1?'1 new puppy remains · new puppies are guaranteed first.':
    missing.length+' new puppies remain · new puppies are guaranteed first.'}
  </Txt>
  <Txt muted style={[styles.tiny,{textAlign:'center'}]}>
   {poolOdds(pool)}{'\n'}Redeem-only and special locked puppies are excluded. Uses earned Treats or Common Upgrade Tickets only; no real money or cash-out.
  </Txt>
  <Txt muted style={[styles.tiny,{textAlign:'center'}]}>
   Rewards require authoritative PupEye verification before they can affect progression.
  </Txt>
  <Modal visible={stage===4&&Boolean(result?.success)} transparent
   animationType={g.reducedMotion||!g.animatedUi?'none':'fade'} onRequestClose={reset}>
   <PuppyPointer enabled={g.puppyPointerEnabled} style={styles.gachaModalScreen}>
    <View style={[styles.gachaRevealCard,{position:'relative'}]}>
     <CelebrationBurst/>
     <Txt style={styles.gachaRevealHeading}><><GameIcon name="fa-star" size={13}/> CAPSULE OPENED! <GameIcon name="fa-star" size={13}/></></Txt>
     <Txt style={[styles.itemName,{color:C.accentInk}]}>{result?.isNewUnlock?'NEW PUPPY!':'PUPPY REVEALED!'}</Txt>
     <View style={styles.gachaRevealPortrait}>
      {selected?<GirlPortrait puppy={selected} size={188} unlocked/>:null}
     </View>
     <Txt style={styles.heading}>{selected?.emoji||<GameIcon name="fa-dog" size={18}/>} {result?.puppyName||'Puppy'}</Txt>
     <Txt muted>{result?.isNewUnlock?'Added to your Puppy Roster.':'Already in your Puppy Roster.'}</Txt>
     {/* The Gacha copy itself is earned and tradeable; this only labels
         a pre-existing Ko-fi bound copy of the revealed puppy, so the
         bound + tradeable wording always applies here. */}
     <BoundNote copy={result?.puppyId?boundState.puppies[result.puppyId]:null} bothCopy style={{textAlign:'center'}}/>
     <Button onPress={()=>{act({type:'switch',id:result.puppyId,now:Date.now()});reset();}}>Use Puppy</Button>
     <Button secondary onPress={reset}>Another Capsule</Button>
     <Button secondary compact onPress={reset}>Close</Button>
    </View>
   </PuppyPointer>
  </Modal>
  <Modal visible={showInfo} transparent animationType={g.reducedMotion||!g.animatedUi?'none':'fade'}
   onRequestClose={()=>setShowInfo(false)}>
   <PuppyPointer enabled={g.puppyPointerEnabled} style={styles.gachaModalScreen}>
    <View style={styles.gachaRevealCard}>
     <Txt style={styles.heading}><GameIcon name="fa-circle-info" size={16}/> Gacha Info</Txt>
     <Txt muted>Turn the machine with Treats or a Common Upgrade Ticket, then open your capsule. New unrestricted puppies are awarded before duplicates.</Txt>
     <Txt muted>Special event, developer, Discord-role and Puppy Code puppies are excluded. Unlocks must be verified by the authoritative Pup Account service.</Txt>
     <Button onPress={()=>setShowInfo(false)}>Got it</Button>
    </View>
   </PuppyPointer>
  </Modal>
 </View>;
}
function RewardsGroup({title,label,description,initiallyOpen=false,children}){
 const [open,setOpen]=useState(initiallyOpen);
 return <View style={{borderWidth:1,borderColor:C.glassLine,borderRadius:20,backgroundColor:C.glass,padding:12,gap:10,boxShadow:C.glow}}>
  <Pressable accessibilityRole="button" accessibilityLabel={label||title} accessibilityState={{expanded:open}}
   onPress={()=>setOpen(value=>!value)}
   style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:8,gap:8}}>
   <View style={{flex:1}}><Txt style={styles.sectionTitle}>{title}</Txt>{description?<Txt muted style={styles.small}>{description}</Txt>:null}</View>
   <GameIcon name={open?"fa-chevron-up":"fa-chevron-down"} size={18}/>
  </Pressable>
  {open?<View style={{gap:12}}>{children}</View>:null}
 </View>;
}
function RewardsScreen({g,act,clock,schedule,onOpen,onPrestige,readOnly=false,pendingTaps=0}){
 const eventSettings=useEventSettings();
 const {t:tr}=useLanguage();
 const date=webServerRewardsDate(clock),today=webServerEpochDay(clock),goals=goalsForDay(schedule,date);
 const claimed=(goal)=>g.dailyDay===today&&g.claimedDailyTasks.includes(goal.id);
 const active=goals.filter(goal=>!claimed(goal)),completed=goals.filter(claimed);
 const giftClaimed=g.lastDailyClaimDay===today;
 const nextStreak=g.lastDailyClaimDay===today-1?Math.min(MAX_REWARD_STREAK_DAYS,g.dailyStreak+1):1;
 const giftReward=150+Math.min(MAX_REWARD_STREAK_DAYS,nextStreak)*25+level(g)*10;
 const statuses=achievementStatuses(g);
 // Claimable-first organization. A goal counts as ready via the exact
 // webGoalState check DailyGoalCard renders from, so the summary strip,
 // the group order and Claim All can never disagree with the cards.
 const readyGoals=[],pendingGoals=[];
 for(const goal of active)(webGoalState(g,goal,date).complete?readyGoals:pendingGoals).push(goal);
 const readyCount=(giftClaimed?0:1)+readyGoals.length;
 const todayDone=completed.length+(giftClaimed?1:0),todayTotal=goals.length+1;
 const achievementsDone=statuses.filter(s=>s.xpRewarded).length;
 // Claim All replays the individual claim actions in display order (daily
 // gift first, then ready goals in schedule order) — no new action types.
 const claimAll=()=>{if(readOnly)return;
  if(!giftClaimed)act({type:'daily',epochDay:today,now:clock});
  for(const goal of readyGoals)act({type:'claimDailyGoal',goalId:goal.id,now:clock});};
 const overviewGroup=<RewardsGroup key="overview" label={tr("overview")} title={<><GameIcon name="fa-star" size={15}/> {tr("overview")}</>} description="Player level and XP progress" initiallyOpen>
  <View style={styles.dailyGiftCard}>
   <GameIcon name="fa-star" size={28}/>
   <View style={{flex:1,gap:5}}>
    <Txt style={styles.itemName}>{tr("levelLabel")+' '+level(g)+' / '+MAX_PLAYER_LEVEL}</Txt>
    <Txt muted style={styles.small}>
     {level(g)>=MAX_PLAYER_LEVEL?tr("maxLevel")+' · XP '+MAX_PLAYER_XP.toLocaleString('en-US'):
      g.xp.toLocaleString('en-US')+' / '+nextXpTarget(g.xp).toLocaleString('en-US')+' XP'}
    </Txt>
    <View accessibilityRole="progressbar" accessibilityLabel="Player XP"
     accessibilityValue={{min:0,max:100,
      now:level(g)>=MAX_PLAYER_LEVEL?100:Math.min(100,Math.floor(100*(g.xp-levelXp(level(g)))/Math.max(1,nextXpTarget(g.xp)-levelXp(level(g))))) }}
     style={[styles.track,{height:7}]}>
     <View style={[styles.fill,{height:7,width:
      (level(g)>=MAX_PLAYER_LEVEL?100:Math.min(100,100*(g.xp-levelXp(level(g)))/Math.max(1,nextXpTarget(g.xp)-levelXp(level(g)))))+'%'}]}/>
    </View>
   </View>
  </View>
 </RewardsGroup>;
 const dailyGroup=<RewardsGroup key="daily" label={tr("dailyRewards")} title={<><GameIcon name="fa-gift" size={15}/> {tr("dailyRewards")}</>} description={tr("dailyDetails")} initiallyOpen>
  {readyCount>1?<Button disabled={readOnly} onPress={claimAll}>{"Claim All · "+readyCount+" ready"}</Button>:null}
  {!giftClaimed?<View style={styles.dailyGiftCard}>
   <GameIcon name="fa-gift" size={30}/><View style={{flex:1,gap:5}}><Txt style={styles.itemName}>{readOnly?'Daily Puppy Gift · Not yet live':'Daily Puppy Gift'}</Txt><Txt muted style={styles.small}>{format(giftReward)} Treats + 2 Bones + 3 Pup Coins</Txt></View>
   <Button compact disabled={readOnly} onPress={()=>act({type:'daily',epochDay:today,now:clock})}>{readOnly?'Not yet live':'Claim'}</Button>
  </View>:null}
  <View style={styles.pair}><Txt style={styles.sectionTitle}>{tr("todaysGoals")}</Txt><Txt muted style={styles.small}>{monthKey(date)} · {readOnly?'Rewards not yet live':schedule?.source==='github'?'Live':schedule?.source==='cache'?'Cached':'Built-in schedule'}</Txt></View>
  {active.length?[...readyGoals,...pendingGoals].map(goal=><DailyGoalCard g={g} goal={goal} act={act} clock={clock} onOpen={onOpen} pendingTaps={pendingTaps} readOnly={readOnly} key={goal.id}/>):<Card title={<><GameIcon name="fa-champagne-glasses" size={16}/> All of today’s goals claimed</>}/>}
 </RewardsGroup>;
 return <View testID="rewards-screen" style={styles.gamePage}>
  <PageHeader title={tr("rewards")} subtitle={tr("rewardsSubtitle")}/>
   {Platform.OS==="web"&&christmasEnabled(eventSettings)&&<button type="button" className="cyber-button secondary" onClick={()=>window.location.assign("/26xmas")}><i className="fas fa-tree" aria-hidden="true"/> Explore Christmas 2026</button>}
  <View style={styles.summaryStrip}>
   <View style={styles.summaryStat}><GameIcon name="fa-fire" size={20} color={C.accentInk}/><Txt style={styles.summaryValue}>{g.dailyStreak}</Txt><Txt muted style={styles.small}>Day streak</Txt></View>
   <View style={styles.summaryStat}><GameIcon name="fa-bullseye" size={20} color={C.accentInk}/><Txt style={styles.summaryValue}>{todayDone+' / '+todayTotal}</Txt><Txt muted style={styles.small}>Claimed today</Txt></View>
   <View style={styles.summaryStat}><GameIcon name="fa-gift" size={20} color={C.accentInk}/><Txt style={[styles.summaryValue,readyCount>0&&{color:C.accentInk}]}>{readyCount}</Txt><Txt muted style={styles.small}>Ready to claim</Txt></View>
  </View>
  {readyCount>0?<>{dailyGroup}{overviewGroup}</>:<>{overviewGroup}{dailyGroup}</>}
  {todayDone>0?<RewardsGroup label={tr("claimedToday")} title={<><GameIcon name="fa-check" size={15}/> {tr("claimedToday")}</>} description={tr("collectedDaily")} >
  <Txt style={styles.sectionTitle}>Claimed</Txt>
   {giftClaimed?<View style={styles.claimedCard}><GameIcon name="fa-gift" size={18}/><View style={{flex:1}}><Txt style={styles.itemName}>{tr("dailyGift")}</Txt><Txt muted style={styles.small}>Treats + 2 Bones + 3 Pup Coins</Txt></View><Txt style={styles.claimedText}><GameIcon name="fa-check" size={12}/> {tr("claimed")}</Txt></View>:null}
   {completed.map(goal=><View style={styles.claimedCard} key={goal.id}><GameEmojiIcon emoji={goal.emoji} size={20}/><View style={{flex:1}}><Txt style={styles.itemName}>{goal.title}</Txt><Txt muted style={styles.small}>{goal.rewardTreats} Treats + 1 Bone + 1 Pup Coin</Txt></View><Txt style={styles.claimedText}><GameIcon name="fa-check" size={12}/> {tr("claimed")}</Txt></View>)}
  </RewardsGroup>:null}
  <RewardsGroup label={tr("progression")} title={<><GameIcon name="fa-wand-magic-sparkles" size={15}/> {tr("progression")}</>} description={tr("progressDetail")+' · '+g.prestigeCount+' prestiges · '+g.skillPoints+' skill points'} >
  <View style={styles.dailyGiftCard}><GameIcon name="fa-star" size={24}/><View style={{flex:1}}><Txt style={styles.itemName}>Prestige</Txt><Txt muted style={styles.small}>{g.prestigeCount} prestiges · {g.skillPoints} skill points</Txt></View><Button compact secondary onPress={onPrestige}>Open</Button></View>
  </RewardsGroup>
  <RewardsGroup label={tr("achievements")} title={<><GameIcon name="fa-trophy" size={15}/> {tr("achievements")}</>} description={tr("completedAwards",{done:achievementsDone,total:ACHIEVEMENTS.length})} >
   <Txt muted style={styles.small}>Earn +50 XP for completed achievements and +25 XP for claimed daily goals.</Txt>
   {statuses.filter(item=>!item.xpRewarded).map(item=><View key={item.id} style={styles.shopItem}><View style={styles.shopLabel}><Txt style={styles.itemName}><GameEmojiIcon emoji={item.emoji} size={15}/> {item.title}</Txt><Txt muted style={styles.small}>{item.description}</Txt></View><Txt style={styles.small}>{Math.min(item.progress,item.target)+' / '+item.target}</Txt></View>)}
   {statuses.some(item=>item.xpRewarded)?<RewardsGroup title={tr("completedAchievements")} description={tr("completedNote")} >
    {statuses.filter(item=>item.xpRewarded).map(item=><View key={item.id} style={[styles.shopItem,{opacity:.6}]}>
     <View style={styles.shopLabel}><Txt style={styles.itemName}><GameEmojiIcon emoji={item.emoji} size={15}/> {item.title}</Txt><Txt muted style={styles.small}>{item.description}</Txt></View>
     <Txt style={styles.small}><GameIcon name="fa-check" size={12}/> +50 XP</Txt>
    </View>)}
   </RewardsGroup>:null}
  </RewardsGroup>
 </View>;
}// The scene assets below are the SAME PNG blobs used by Kotlin's Compose casino.
const CASINO_ART={
 slots:({uri:"/assets/casino/puppy_slots_machine.png"}),
 slotsMascot:({uri:"/assets/casino/puppy_slots_mascot.png"}),
 slotsLever:({uri:"/assets/casino/puppy_slots_lever_handle.png"}),
 roulette:({uri:"/assets/casino/puppy_roulette_wheel_base.png"}),
 rouletteRotor:({uri:"/assets/casino/puppy_roulette_rotor.png"}),
 rouletteTable:({uri:"/assets/casino/puppy_roulette_table.png"}),
 scratchers:({uri:"https://raw.githubusercontent.com/markhitchk/pup-clinker/f35ad86ea874671bc05a3ab3dedde5bf97bbc06b/Mobile/assets/casino/puppy_scratch_play_border.png"}),
 plinko:({uri:"/assets/casino/puppy_plinko_frame.png"}),
 plinkoPegs:({uri:"/assets/casino/puppy_plinko_pegs.png"}),
 plinkoBall:({uri:"/assets/casino/puppy_plinko_ball.png"}),
 wheel:({uri:"/assets/casino/puppy_lucky_wheel_disc.png"}),
 wheelFrame:({uri:"/assets/casino/puppy_lucky_wheel_frame.png"}),
 wheelPointer:({uri:"/assets/casino/puppy_lucky_wheel_pointer.png"}),
 blackjack:({uri:"/assets/casino/puppy_blackjack_table.png"}),
 cardFront:({uri:"https://raw.githubusercontent.com/markhitchk/pup-clinker/f35ad86ea874671bc05a3ab3dedde5bf97bbc06b/Mobile/assets/casino/blank_glossy_cream_card_panel.png"}),
 cardBack:({uri:"https://raw.githubusercontent.com/markhitchk/pup-clinker/f35ad86ea874671bc05a3ab3dedde5bf97bbc06b/Mobile/assets/casino/glossy_blue_paw_print_card_back.png"})
};
const CASINO_PAGES=[
 ['slots','Puppy Slots','Three-reel puppy slot machine',CASINO_ART.slots],
 ['roulette','Puppy Roulette','European roulette table and wheel',CASINO_ART.roulette],
 ['blackjack','Puppy Blackjack','52-card deck · Hit / Stand / Double / Split',CASINO_ART.blackjack],
 ['plinko','Puppy Plinko','Drop a ball through the peg board',CASINO_ART.plinko],
 ['scratchers','Puppy Scratchers','Choose a card and reveal the prize',CASINO_ART.scratchers],
 ['wheel','Lucky Pup Wheel','Spin for simulated prizes',CASINO_ART.wheel]
];
function CasinoArtwork({image,ratio=1,height}){
 return <View style={styles.casinoArtworkFrame}><Image resizeMode="contain" source={image} style={{width:'100%',height:height||undefined,aspectRatio:height?undefined:ratio}}/></View>;
}
function BlackjackArtworkCard({id,hidden=false,width=47,height=66}){
 const source=hidden?CASINO_ART.cardBack:CASINO_ART.cardFront;
 const label=hidden?'Hidden dealer card':cardLabel(id);
 const rank=label.slice(0,-1),suit=label.slice(-1);
 const color=suit==='♥'||suit==='♦'?'#BD2331':'#171717';
 return <ImageBackground accessible accessibilityRole="image" accessibilityLabel={label}
  source={source} resizeMode="stretch" style={[styles.blackjackArtworkCard,{width,height}]} imageStyle={{borderRadius:5}}>
  {!hidden?<><View pointerEvents="none" style={styles.blackjackCardCorner}>
    <Text style={[styles.blackjackCardRank,{fontSize:Math.max(9,width*.29),color}]}>{rank}</Text>
    <Text style={[styles.blackjackCardRank,{fontSize:Math.max(9,width*.29),color}]}>{suit}</Text>
   </View>
   <Text pointerEvents="none" style={[styles.blackjackCardPip,{fontSize:Math.max(12,width*.43),color}]}>{suit}</Text>
  </>:null}
 </ImageBackground>;
}
function BlackjackCardFan({cards=[],hideAfterFirst=false,zone,cardWidth}){
 const fan=blackjackFan(zone.width,cardWidth,cards.length);
 const h=Math.min(fan.cardWidth*1.4,zone.height);
 const left=(zone.width-fan.width)/2;
 return <View style={{position:'absolute',left:zone.left,top:zone.top,width:zone.width,height:zone.height}} pointerEvents="box-none">
  {cards.map((id,index)=><View key={index} style={{position:'absolute',left:left+index*fan.step,top:(zone.height-h)/2}}>
   <BlackjackArtworkCard id={id} hidden={hideAfterFirst&&index>0} width={fan.cardWidth} height={h}/>
  </View>)}
 </View>;
}
function BlackjackFeltTable({round,selectedHand=0,onSelectHand=()=>{}}){
 const {width:windowWidth,height:windowHeight,fontScale}=useWindowDimensions();
 const [measuredWidth,setMeasuredWidth]=useState(0);
 const containerWidth=measuredWidth||Math.max(1,windowWidth-48);
 const width=blackjackViewportWidth(containerWidth,windowHeight,fontScale);
 const metrics=blackjackTable(width);
 const dealer=round?.dealerCards||[];
 const player=round?.hands?.[selectedHand]?.cards||[];
 const shared=blackjackSharedCardWidth(metrics,dealer.length,player.length);
 return <View style={styles.blackjackTableGroup}>
  {round&&round.hands.length>1?<View style={styles.blackjackHandSelector}>
   {round.hands.map((hand,index)=><Pressable key={index}
    accessibilityRole="tab" accessibilityState={{selected:selectedHand===index}}
    accessibilityLabel={'Hand '+(index+1)+(index===round.activeHandIndex&&!round.complete?', current turn':', inspect hand')}
    onPress={()=>onSelectHand(index)}
    style={[styles.blackjackHandChip,selectedHand===index&&styles.blackjackHandChipSelected]}>
    <Txt numberOfLines={1} style={styles.blackjackHandChipLabel}>Hand {index+1}</Txt>
   </Pressable>)}
  </View>:null}
  <View style={{width:'100%',alignItems:'center'}} onLayout={event=>{
   const next=Math.round(event.nativeEvent.layout.width);
   if(next>0&&Math.abs(next-measuredWidth)>1)setMeasuredWidth(next);
  }}>
   <View testID="blackjack_table" accessibilityLabel="Puppy Blackjack green felt table"
    style={{width:metrics.width,height:metrics.height,overflow:'hidden',backgroundColor:'#0B3026'}}>
    <Image source={CASINO_ART.blackjack} resizeMode="stretch" style={{
     position:'absolute',left:0,top:-metrics.artworkTop,width:metrics.width,height:metrics.artworkHeight
    }}/>
    <BlackjackCardFan cards={dealer} hideAfterFirst={Boolean(round&&!round.complete)} zone={metrics.dealer} cardWidth={shared}/>
    <BlackjackCardFan cards={player} zone={metrics.player} cardWidth={shared}/>
    {round?<View pointerEvents="none" style={styles.blackjackTableChip}>
     <View style={styles.blackjackTableChipCenter}/>
    </View>:null}
   </View>
  </View>
  <Txt muted style={[styles.small,{textAlign:'center'}]}>{blackjackDealerCaption(round)}</Txt>
 </View>;
}
function BlackjackV6Panel({g,act,state,onBack}){
 const [wager,setWager]=useState(100);
 const [selectedHand,setSelectedHand]=useState(0);
 const [showRules,setShowRules]=useState(false);
 const active=state.blackjack;
 const displayed=blackjackDisplayRound(active,state.blackjackDisplay);
 const outcome=active?null:state.blackjackDisplay?.outcome||null;
 const controls=active?blackjackActions(active,g.casinoChips):null;
 const {width:windowWidth,fontScale}=useWindowDimensions();
 const oneRow=windowWidth>=BLACKJACK_V6.actionRowThreshold&&fontScale<=1.3;
 useEffect(()=>{
  // Native remember(roundKey,activeHandIndex) follows the next playable hand.
  if(active)setSelectedHand(Math.max(0,active.activeHandIndex));
  else if(displayed)setSelectedHand(0);
 },[active?.activeHandIndex,active?.hands.length,displayed?.complete]);
 const lines=blackjackHandSummaries(displayed,outcome);
 const move=(type)=>{if(active)act({type});};
 const buttons=[
  [<><GameIcon name="fa-paw" size={14} color="#FFFFFF"/> HIT</>,'hit','blackjackHit','#1463AD','#FFFFFF'],
  ['STAND','stand','blackjackStand','#237246','#FFFFFF'],
  ['2× DOUBLE','double','blackjackDouble','#FFCF4A','#322408'],
  [<><GameIcon name="fa-arrow-right-arrow-left" size={14} color="#FFFFFF"/> SPLIT</>,'split','blackjackSplit','#7845AD','#FFFFFF']
 ];
 return <View style={styles.blackjackScreen}>
  <View style={styles.blackjackHeader}>
   <Button compact secondary onPress={onBack}><GameIcon name="fa-chevron-left" size={12}/> Casino</Button>
   <Txt style={[styles.heading,{flex:1}]}>Puppy Blackjack</Txt>
  </View>
  <View style={styles.blackjackWallet}>
   <Txt style={styles.itemName}><GameIcon name="fa-paw" size={15}/> Casino Chip Wallet · {v6WalletFormat(g.casinoChips,g.compactNumbers!==false)} Chips</Txt>
  </View>
  <BlackjackFeltTable round={displayed} selectedHand={selectedHand} onSelectHand={setSelectedHand}/>
  {displayed?<View accessibilityLiveRegion="polite" style={[
   styles.blackjackSummary,outcome&&outcome.hands.some(h=>h.result==='WIN'||h.result==='BLACKJACK')&&styles.blackjackWinSummary
  ]}>
   {lines.map(line=><Txt key={line.index} style={[styles.small,line.active&&{fontWeight:'900',color:C.text}]}>
    Hand {line.index+1} · {line.total}{line.soft?' soft':''} · {line.wager} Chips · {line.status}
   </Txt>)}
   {outcome?<Txt style={styles.itemName}>Round complete · {outcome.totalPayout} Chips returned</Txt>:null}
  </View>:null}
  {active&&!active.complete?<View testID="blackjack_actions" style={styles.blackjackActions}>
   {Array.from({length:oneRow?1:2},(_,row)=><View key={row} style={styles.blackjackActionRow}>
    {buttons.slice(row*(oneRow?4:2),(row+1)*(oneRow?4:2)).map(([label,key,type,backgroundColor,color])=>
     <Pressable key={key} accessibilityRole="button"
      accessibilityState={{disabled:g.gameplayBusy||!controls[key]}}
      disabled={g.gameplayBusy||!controls[key]} onPress={()=>move(type)}
      style={({pressed})=>[styles.blackjackAction,{backgroundColor},!controls[key]&&styles.buttonDisabled,pressed&&{transform:[{scale:.97}]}]}>
      <Text style={[styles.blackjackActionText,{color}]}>{label}</Text>
     </Pressable>)}
   </View>)}
  </View>:null}
  {!active?<>
   <Txt style={styles.sectionTitle}>Wager</Txt>
   <Txt muted style={styles.small}>Natural Blackjack returns 2.5× total. Normal wins return 2×. Pushes return 1×.</Txt>
   <View style={styles.blackjackWagerRow}>
    {BLACKJACK_V6.wagerPresets.map(preset=><Pressable key={preset}
     accessibilityRole="button" accessibilityState={{selected:wager===preset}}
     onPress={()=>setWager(preset)} style={[styles.filterChip,wager===preset&&styles.filterChipSelected]}>
     <Txt style={[styles.filterText,wager===preset&&styles.filterTextSelected]}>{preset}</Txt>
    </Pressable>)}
   </View>
   <Button disabled={g.gameplayBusy||!canDealBlackjack(g.casinoChips,wager,active,g.nativeCasinoPending||g.pendingScratch||g.pendingSlots||g.pendingRoulette||g.pendingPlinko||g.pendingWheel)}
    onPress={()=>{setSelectedHand(0);act({type:'blackjackStart',wager,now:Date.now()});}}>
    {g.pendingScratch||g.pendingSlots||g.pendingRoulette||g.pendingPlinko||g.pendingWheel?'Finish the current Casino round first':g.casinoChips<wager?'Not Enough Chips':'Deal for '+wager+' Chips'}
   </Button>
  </>:null}
  <Button secondary compact onPress={()=>setShowRules(!showRules)}>{showRules?'Hide Blackjack Rules':<><GameIcon name="fa-circle-info" size={13}/> Blackjack Rules</>}</Button>
  {showRules?<View style={styles.blackjackRules}>
   <Txt style={styles.itemName}>Published Blackjack rules</Txt>
   {BLACKJACK_V6.rules.map(([label,value])=><View key={label} style={styles.pair}>
    <Txt muted style={styles.small}>{label}</Txt>
    <Txt style={styles.small}>{value}</Txt>
   </View>)}
   <Txt muted style={styles.small}>Dealer Blackjack is resolved immediately after the initial deal. Split aces cannot be resplit in this version.</Txt>
   <Txt muted style={styles.small}>Every deck position, hand, wager, split, double, and dealer draw is saved to the active casino round.</Txt>
   <Txt muted style={styles.small}>Wagers and payouts are committed by the signed PupEye server. Cards are dealt without exposing the hidden shoe.</Txt>
  </View>:null}
 </View>;
}
function CasinoScreen({g,act,state,bet,setBet,onBack}){
 const [page,setPage]=useState(g.pendingScratch?'scratchers':state.blackjack?'blackjack':g.pendingSlots?'slots':g.pendingRoulette?'roulette':g.pendingPlinko?'plinko':g.pendingWheel?'wheel':'hub');
 const [accepted,setAccepted]=useState(false);
 const {width}=useWindowDimensions();
 const casino=(gameType,extra={})=>act({type:'casino',gameType,wager:bet,...extra});
 const choices=[20,50,100,500,1000];
 const inBlackjack=Boolean(g.nativeCasinoPending||state.blackjack||g.pendingSlots||g.pendingRoulette||g.pendingPlinko||g.pendingScratch||g.pendingWheel);
 const visiblePage=CASINO_PAGES.find(p=>p[0]===page);
 const [winBurst,setWinBurst]=useState(0);
 const seenCasinoResults=useRef({});
 useEffect(()=>{
  const displays={slots:state.slotsDisplay,roulette:state.rouletteDisplay,plinko:state.plinkoDisplay,scratchers:state.scratchDisplay,wheel:state.wheelDisplay};
  const d=displays[page];if(!d)return;
  const key=String(d.roundId||d.id||((d.payout??'')+':'+(d.wager??'')+':'+(d.prize||d.type||'')));
  const prev=seenCasinoResults.current[page];seenCasinoResults.current[page]=key;
  if(prev&&prev!==key&&(Number(d.payout)>0||d.prize==='PUPPY_UNLOCK'))setWinBurst(b=>b+1);
 },[page,state.slotsDisplay,state.rouletteDisplay,state.plinkoDisplay,state.scratchDisplay,state.wheelDisplay]);
 if(!accepted)return <CasinoIntroDialog onBack={onBack} onContinue={()=>setAccepted(true)}/>;
 return <View style={[styles.gamePage,{position:'relative'}]}>
  {winBurst>0?<CelebrationBurst key={winBurst}/>:null}
  {g.nativeCasinoPending?<View accessibilityRole="alert" style={styles.notice}>
   <Txt>{g.nativeCasinoRefund?'An unfinished round from the old app is blocking the Casino. Recover it to return the reserved Chips and start playing.':'Finish your saved Casino round in the registered Android app, let it sync, then refresh here. Your wager is preserved.'}</Txt>
   {g.nativeCasinoRefund?<Button disabled={g.gameplayBusy} onPress={()=>act({type:'casinoRecoverLegacy'})}>{g.gameplayBusy?'Recovering old round…':'Recover old round · Return '+g.nativeCasinoRefund+' Chips'}</Button>:null}
  </View>:null}
  {page!=='blackjack'&&page!=='slots'&&page!=='roulette'&&page!=='plinko'&&page!=='scratchers'&&page!=='wheel'?<><View style={styles.pair}>
   <Button compact secondary onPress={()=>page==='hub'?onBack():setPage('hub')}>{page==='hub'?<><GameIcon name="fa-chevron-left" size={12}/> More menu</>:<><GameIcon name="fa-chevron-left" size={12}/> Casino</>}</Button>
  </View>
  <Txt muted style={styles.small}><><GameIcon name="fa-paw" size={11}/> </>Casino Chip Wallet · {v6WalletFormat(g.casinoChips,g.compactNumbers!==false)} Chips · Simulated, no real-money prizes</Txt></>:null}
  {page==='hub'?<>
   {g.pendingWheel?<View style={styles.dailyGiftCard}>
    <GameIcon name="fa-compact-disc" size={23} color={C.accentInk}/>
    <View style={{flex:1}}><Txt style={styles.itemName}>Unfinished Lucky Pup Wheel Spin</Txt>
     <Txt muted style={styles.small}>Your result is committed. Resume the wheel to reveal and settle once.</Txt></View>
    <Button compact onPress={()=>setPage('wheel')}>Resume</Button>
   </View>:null}
   {g.pendingPlinko?<View style={styles.dailyGiftCard}>
    <GameIcon name="fa-bullseye" size={23} color={C.accentInk}/>
    <View style={{flex:1}}><Txt style={styles.itemName}>Unfinished Plinko Drop</Txt>
     <Txt muted style={styles.small}>Your path, nine-bin landing and payout are saved. Resume the ball drop to settle once.</Txt></View>
    <Button compact onPress={()=>setPage('plinko')}>Resume</Button>
   </View>:null}
   {g.pendingRoulette?<View style={styles.dailyGiftCard}>
    <GameIcon name="fa-life-ring" size={23} color={C.accentInk}/><View style={{flex:1}}>
     <Txt style={styles.itemName}>Unfinished Roulette Spin</Txt>
     <Txt muted style={styles.small}>Your accepted bet and winning pocket are saved. Resume the wheel to reveal and settle.</Txt>
    </View><Button compact onPress={()=>setPage('roulette')}>Resume</Button>
   </View>:null}
   {g.pendingSlots?<View style={styles.dailyGiftCard}>
    <GameIcon name="fa-clover" size={23} color={C.accentInk}/>
    <View style={{flex:1}}>
     <Txt style={styles.itemName}>Unfinished Slots Spin</Txt>
     <Txt muted style={styles.small}>Your original wager and outcome are saved. Resume to reveal and settle once.</Txt>
    </View>
    <Button compact onPress={()=>setPage('slots')}>Resume</Button>
   </View>:null}
   {state.blackjack?<View style={styles.dailyGiftCard}>
    <GameIcon name="fa-diamond" size={23} color={C.accentInk}/>
    <View style={{flex:1}}><Txt style={styles.itemName}>Unfinished Blackjack Hand</Txt>
     <Txt muted style={styles.small}>Your original cards and wager are saved. Resume before opening another casino game.</Txt></View>
    <Button compact onPress={()=>setPage('blackjack')}>Resume</Button>
   </View>:null}
   {g.pendingScratch?<View style={styles.dailyGiftCard}>
    <GameIcon name="fa-ticket" size={23} color={C.accentInk}/><View style={{flex:1}}><Txt style={styles.itemName}>Unfinished Scratchers Card</Txt><Txt muted style={styles.small}>Your saved result is ready. Scratch 68% to claim it; no other wagers can start.</Txt></View>
    <Button compact onPress={()=>setPage('scratchers')}>Resume</Button>
   </View>:null}
   <View style={styles.dailyGiftCard}>
    <GameIcon name="fa-paw" size={25} color={C.accentInk}/><View style={{flex:1}}><Txt style={styles.itemName}>Treats <GameIcon name="fa-arrow-right" size={13}/> Casino Chips</Txt><Txt muted style={styles.small}><>10 <GameIcon name="fa-cookie" size={11}/> = 1 <GameIcon name="fa-paw" size={11}/> · One-way conversion</></Txt></View>
   </View>
   <View style={styles.actions}><Button compact secondary disabled={g.treats<100} onPress={()=>act({type:'exchange',amount:100})}><>100 <GameIcon name="fa-cookie" size={11}/> <GameIcon name="fa-arrow-right" size={11}/> 10 <GameIcon name="fa-paw" size={11}/></></Button><Button compact secondary disabled={g.treats<1000} onPress={()=>act({type:'exchange',amount:1000})}><>1,000 <GameIcon name="fa-cookie" size={11}/> <GameIcon name="fa-arrow-right" size={11}/> 100 <GameIcon name="fa-paw" size={11}/></></Button></View>
   {CASINO_PAGES.map(([id,title,description,art])=><Pressable accessibilityRole="button" key={id} onPress={()=>setPage(id)} style={styles.casinoGameTile}>
    <Image source={art} resizeMode="contain" style={styles.casinoTileArt}/><View style={{flex:1,gap:5}}><Txt style={styles.itemName}><><GameIcon name={CASINO_FA_ICONS[id]||'fa-dice'} size={14} color={C.accentInk}/> </>{title}</Txt><Txt muted style={styles.small}>{description}</Txt></View><GameIcon name="fa-chevron-right" size={16} color={C.muted}/>
   </Pressable>)}
  </>:<>
   {page!=='blackjack'&&page!=='slots'&&page!=='roulette'&&page!=='plinko'&&page!=='scratchers'&&page!=='wheel'?<View style={styles.filterRow}>{choices.map(w=><Pressable key={w} accessibilityRole="button" accessibilityState={{selected:bet===w}} style={[styles.filterChip,bet===w&&styles.filterChipSelected]} onPress={()=>setBet(w)}><Txt numberOfLines={1} style={[styles.filterText,bet===w&&styles.filterTextSelected]}>{w}</Txt></Pressable>)}</View>:null}
   {page==='slots'?<SlotsV6 game={g} pending={g.pendingSlots}
    lastResult={state.slotsDisplay} onAction={act} onBack={()=>setPage('hub')}/>:null}
   {page==='roulette'?<RouletteV6 game={g} pending={g.pendingRoulette}
    lastResult={state.rouletteDisplay} onAction={act} onBack={()=>setPage('hub')}/>:null}
   {page==='plinko'?<PlinkoV6 game={g} pending={g.pendingPlinko}
    lastResult={state.plinkoDisplay} onAction={act} onBack={()=>setPage('hub')}/>:null}
   {page==='scratchers'?<ScratchersV6 game={g} pending={g.pendingScratch}
    lastResult={state.scratchDisplay} onAction={act} onBack={()=>setPage('hub')}/>:null}
   {page==='wheel'?<LuckyWheelV6 game={g} pending={g.pendingWheel}
    lastResult={state.wheelDisplay} onAction={act} onBack={()=>setPage('hub')}/>:null}
   {page==='blackjack'?<BlackjackV6Panel g={g} act={act} state={state} onBack={()=>setPage('hub')}/>:null}
  </>}
 </View>;
}
function OnboardingScreen({g,act,notifications}){
 const step=g.onboardingStep;
 const [name,setName]=useState(g.guestName==='Guest Puppy Fan'?'':g.guestName);
 const [month,setMonth]=useState(g.birthdayMonth?String(g.birthdayMonth):'');
 const [day,setDay]=useState(g.birthdayDay?String(g.birthdayDay):'');
 const advance=()=>act({type:'onboardNext'});
 const dateMonth=month.trim()?Number(month):0,dateDay=day.trim()?Number(day):0;
 return <Card title={<><GameIcon name="fa-paw" size={16}/> SETUP · {ONBOARDING_STEPS[step].replace('_',' ')}</>} subtitle={'Step '+(step+1)+' of 6'}>
  <View style={styles.track}><View style={[styles.fill,{width:((step+1)/6*100)+'%'}]}/></View>
  {step===0?<><Txt style={styles.heading}>Welcome to Puppy Clicker!</Txt><Txt muted>Meet your puppies, earn Treats by tapping, take care of their needs, collect rewards and grow your roster.</Txt><Txt muted>This is the new local React Native preview. Your original Play Store account and cloud progress are not linked to this preview.</Txt></>:null}
  {step===1?<><Txt style={styles.heading}>Set up a guest profile</Txt><Txt muted>Your original Android release uses verified Discord accounts. Discord login and existing-save migration are not enabled yet in this test build.</Txt><Txt style={styles.itemName}>Guest display name</Txt><TextInput accessibilityLabel="Guest name" style={styles.input} placeholder="Guest Puppy Fan" placeholderTextColor={C.muted} value={name} maxLength={24} onChangeText={setName}/><Txt muted style={styles.small}>This name is local and is not an official account or Player ID.</Txt></>:null}
  {step===2?<><Txt style={styles.heading}>Personalize</Txt><Txt muted>Your birthday is optional. Only a month and day are kept in this device's local guest save.</Txt>
   <View style={styles.actions}><View style={{flex:1}}><Txt>Month (1–12)</Txt><TextInput accessibilityLabel="Birthday month" style={styles.input} keyboardType="number-pad" maxLength={2} placeholder="Month" placeholderTextColor={C.muted} value={month} onChangeText={setMonth}/></View>
   <View style={{flex:1}}><Txt>Day (1–31)</Txt><TextInput accessibilityLabel="Birthday day" style={styles.input} keyboardType="number-pad" maxLength={2} placeholder="Day" placeholderTextColor={C.muted} value={day} onChangeText={setDay}/></View></View>
   {!validBirthday(dateMonth,dateDay)?<Txt style={{color:C.danger}}>Choose both a valid month and day or leave both blank.</Txt>:null}
   <Button secondary compact onPress={()=>{setMonth('');setDay('');act({type:'onboardBirthday',month:0,day:0});}}>Skip Birthday</Button>
  </>:null}
  {step===3?<><Txt style={styles.heading}>Permissions & privacy</Txt><Txt muted>All gameplay in this preview is stored in a local guest save. There is no official Supabase synchronization, Discord account, device binding or PupEye verification.</Txt><Txt muted>Completing this screen does not create an account or opt you into data collection. Production security and privacy flows are separate migration requirements.</Txt></>:null}
  {step===4?<><Txt style={styles.heading}>Notifications</Txt><Txt muted>Choose local reward and puppy reminders. Android asks for permission when you enable notifications.</Txt>
   <View style={styles.actions}><Button compact secondary={!g.notificationsOptIn} onPress={async()=>{const enabled=await notifications.request();act({type:'onboardNotifications',enabled});}}>Allow Notifications</Button><Button compact secondary={g.notificationsOptIn} onPress={()=>act({type:'onboardNotifications',enabled:false})}>Keep disabled</Button></View>
   <Txt muted>Current choice: {g.notificationsOptIn?'Local reminders enabled':'Disabled'}</Txt>
  </>:null}
  {step===5?<><Txt style={styles.heading}>Ready to play!</Txt><Pair left="Guest profile" right={g.guestName}/><Pair left="Puppy" right={g.puppyName}/><Pair left="Birthday" right={g.birthdayMonth?g.birthdayMonth+'/'+g.birthdayDay:'Skipped'}/><Pair left="Cloud verification" right="Not connected"/><Txt muted>Start a separate React Native guest save. Your existing Kotlin Puppy Clicker installation and progress remain unchanged.</Txt></>:null}
  <View style={styles.actions}>
   {step>0?<Button compact secondary onPress={()=>act({type:'onboardBack'})}><GameIcon name="fa-arrow-left" size={12}/> Back</Button>:null}
   {step===5?<Button onPress={()=>act({type:'onboardFinish'})}><GameIcon name="fa-paw" size={14}/> Start Playing</Button>:
    <Button disabled={step===2&&!validBirthday(dateMonth,dateDay)} onPress={()=>{
     if(step===1)act({type:'onboardPlayer',name:name.trim()||'Guest Puppy Fan'});
     if(step===2)act({type:'onboardBirthday',month:dateMonth,day:dateDay});
     advance();
    }}>Continue <GameIcon name="fa-arrow-right" size={12}/></Button>}
  </View>
 </Card>;
}
// Beta uses the real Puppy Clicker screen hierarchy, not a migration-only page.
// The production package continues to require an original-key-signed Play upgrade.
export default function App(){return <SafeAreaProvider><PuppyErrorBoundary><WebAccountGate><PuppyApp/></WebAccountGate></PuppyErrorBoundary></SafeAreaProvider>;}
function GameHelpScreen({onOpen,onStartGuide,onStartHunt}){
 // RN port of the former web-only DesktopHelp: same copy, panels and
 // actions, so the in-game Help screen renders on web and Android alike.
 return <View style={{gap:12}}>
  <Txt muted>Your puppy adventure, in the browser.</Txt>
  <View style={styles.card}>
   <Txt style={styles.heading}>Tap, care, collect</Txt>
   <Txt muted>Tap your puppy to earn Treats. Keep energy above 10% with Pup Care, and improve wellness and bond for a care bonus. Browse your unlocked puppies in Roster, buy upgrades in Shop, and claim completed goals in Rewards.</Txt>
   <View style={styles.actions}>
    <Button secondary onPress={()=>onOpen('care')}>Open Pup Care</Button>
    <Button secondary onPress={()=>onOpen('rewards')}>Goals & rewards</Button>
    <Button secondary onPress={()=>onStartGuide?.()}>Replay guide</Button>
    <Button secondary onPress={()=>onStartHunt?.()}>Today's Paw Hunt</Button>
   </View>
  </View>
  <View style={styles.card}>
   <Txt style={styles.heading}>Your Pup Account</Txt>
   <Txt muted>Confirmed gameplay actions save to your signed-in Pup Account. Browser appearance preferences stay on this device. Check Website Settings if your save connection needs attention.</Txt>
   <View style={styles.actions}>
    <Button secondary onPress={()=>onOpen('settings')}>Website Settings</Button>
   </View>
  </View>
 </View>;
}
export function PuppyApp({betaMode=false}){
 const insets=useSafeAreaInsets();
 const systemDark=useColorScheme()==='dark';
 const {state,gameForDisplay,queuedTaps,notificationInbox,act:gameAct,account,cloudState,startupError,syncStatus,lastSavedAt,pendingActions,gameplayBusy,refreshAccount,updateAccountName,fairplay,refreshFairplay,retryPendingActions,careBusy,parentalSettings,parentalPinSet,updateParentalSettings}=useGame({mode:betaMode?'beta':'guest'});
 // Parental Settings content locks (server-enforced as well): a locked
 // feature disappears from navigation and its routes bounce to More.
 const casinoLocked=parentalSettings?.lockCasino===true;
 const gachaLocked=parentalSettings?.lockGacha===true;
 const onboarding=useAccountOnboarding({enabled:betaMode,account,activateAccount:refreshAccount});
 const overlayRef=useRef(null);
 const [careSerial,setCareSerial]=useState(0);
 const act=useCallback(action=>{
  if(action?.type==='care')setCareSerial(n=>n+1);
  // Web-only feedback, fired from the player's own tap/press gesture.
  // Android keeps haptics only; gameplay dispatch is never delayed by audio.
  if(Platform.OS==='web'){const sound=gameActionSound(action);if(sound)playWebSound(sound,{fromGesture:true});}
  gameAct(action);
  if(betaMode&&action.type==='setPreference')void onboarding.update({[action.name]:action.value});
  if(betaMode&&action.type==='resetSettings')void onboarding.update(DEFAULT_PREFERENCES);
 },[gameAct,betaMode,onboarding.update]);
 const lastNoticeSound=useRef('');
 useEffect(()=>{
  if(Platform.OS!=='web'||!state.notice||state.notice===lastNoticeSound.current)return;
  lastNoticeSound.current=state.notice;
  const sound=noticeSound(state.notice);
  if(sound)playWebSound(sound);
 },[state.notice]);
 const [crashChecked,setCrashChecked]=useState(!betaMode);
 const [previousCrash,setPreviousCrash]=useState(null);
 const [startupRetryBusy,setStartupRetryBusy]=useState(false);
 useEffect(()=>{
  if(!betaMode)return;
  let active=true;
  const native=NativeModules.PuppyBetaAccount;
  Promise.resolve(native?.readStartupCrash?.()).then(result=>{
   if(active&&result?.exists===true)setPreviousCrash(publicStartupIssue(result.code));
  }).catch(()=>{/* Crash markers are optional; never block authenticated startup. */})
   .finally(()=>{if(active)setCrashChecked(true);});
  return ()=>{active=false;};
 },[betaMode]);
 const retryStartup=()=>{
  if(startupRetryBusy)return;
  setStartupRetryBusy(true);
  void Promise.allSettled([refreshAccount(),onboarding.reload()])
   .finally(()=>setStartupRetryBusy(false));
 };
 const retryPreviousCrash=()=>{
  if(startupRetryBusy)return;
  setStartupRetryBusy(true);
  const native=NativeModules.PuppyBetaAccount;
  Promise.resolve(native?.clearStartupCrash?.()).then(()=>{
   setPreviousCrash(null);
   return Promise.allSettled([refreshAccount(),onboarding.reload()]);
  }).catch(()=>{/* Keep marker visible until it has been acknowledged. */})
   .finally(()=>setStartupRetryBusy(false));
 };
 const [settingsFocus,setSettingsFocus]=useState(null);
 const [pinPopupDismissed,setPinPopupDismissed]=useState(false);
 const [accountOpen,setAccountOpen]=useState(false);
 const [profileMenuOpen,setProfileMenuOpen]=useState(false);
 const [accountEntryMode,setAccountEntryMode]=useState('signin');
 const openAccount=mode=>{setAccountEntryMode(mode||'signin');setAccountOpen(true);};
 const registry=useRoster();
 const {width} = useWindowDimensions();
 // The desktop layout is web-only: window.matchMedia does not exist in
 // React Native (calling it can throw before first render), and the desktop
 // chrome it gates (DesktopNavigation/GameProgressHeader) is DOM markup.
 // Native always uses the mobile layout, however wide the surface is.
 const [desktop, setDesktop] = useState(() => {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(min-width: 960px)').matches;
 });
 useEffect(() => {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
  const mq = window.matchMedia('(min-width: 960px)');
  const update = () => setDesktop(mq.matches);
  update();
  if (mq.addEventListener) { mq.addEventListener('change', update); return () => mq.removeEventListener('change', update); }
  mq.addListener?.(update); return () => mq.removeListener?.(update);
 }, []);
 // Keep the browser's in-game history separate from site navigation.
 const readPlayRoute=entry=>{
  const route=entry?.puppyPlayRoute;
  // Deep links: /play?tab=shop, /play?screen=settings. History state wins
  // once the player starts navigating; the query only seeds first load.
  const query=Platform.OS==='web'?new URLSearchParams(window.location.search):null;
  const queryTab=query?.get('tab'),queryScreen=query?.get('screen');
  const tab=TABS.some(item=>item[0]===route?.tab)?route.tab:
   TABS.some(item=>item[0]===queryTab)?queryTab:'play';
  const secondary=['help','inventory','achievements','settings','account-details','prestige','exchange','roster','rewards','gacha','casino'].includes(route?.secondary)?route.secondary:
   !route&&['help','inventory','achievements','settings','prestige'].includes(queryScreen)?queryScreen:null;
  return {tab,secondary,menu:route?.menu===true&&!secondary&&tabGroupOf(tab)?.id==='more'};
 };
 const [tab,setTab]=useState(()=>Platform.OS==='web'?readPlayRoute(window.history.state).tab:'play');
 const [secondary,setSecondary]=useState(()=>Platform.OS==='web'?readPlayRoute(window.history.state).secondary:null);
 const [moreMenuOpen,setMoreMenuOpen]=useState(()=>Platform.OS==='web'&&readPlayRoute(window.history.state).menu);
 useEffect(()=>{
  if(Platform.OS!=='web'||window.location.pathname!=='/play')return;
  const onPopState=event=>{
   if(window.location.pathname!=='/play')return;
   const route=readPlayRoute(event.state);
   if(!event.state?.puppyPlayRoute){
    window.history.replaceState({...event.state,puppyPlayRoute:route},'',window.location.href);
   }
   setTab(route.tab);setSecondary(route.secondary);setMoreMenuOpen(route.menu);
  };
  window.addEventListener('popstate',onPopState);
  return ()=>window.removeEventListener('popstate',onPopState);
 },[]);
 useEffect(()=>{
  if(Platform.OS!=='web'||window.location.pathname!=='/play')return;
  const previous=window.history.state;
  const route={tab,secondary,menu:moreMenuOpen&&!secondary&&tabGroupOf(tab)?.id==='more'};
  const url=new URL(window.location.href);
  if(tab==='play'&&!secondary)url.searchParams.delete('tab');else url.searchParams.set('tab',tab);
  if(secondary)url.searchParams.set('screen',secondary);else url.searchParams.delete('screen');
  const href=url.pathname+url.search+url.hash;
  if(!previous?.puppyPlayRoute){
   window.history.replaceState({...previous,puppyPlayRoute:route},'',href);
  }else if(previous.puppyPlayRoute.tab!==tab||previous.puppyPlayRoute.secondary!==secondary||Boolean(previous.puppyPlayRoute.menu)!==route.menu){
   window.history.pushState({...previous,puppyPlayRoute:route},'',href);
  }
 },[tab,secondary,moreMenuOpen]);
 const [bet,setBet]=useState(20);
 const [clock,setClock]=useState(Date.now());
 const [contentHeight,setContentHeight]=useState(600);
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),1000);return ()=>clearInterval(timer);},[]);
 // Kotlin's foreground decay loop: settle care decay every 120 seconds
 // while the game is open. The reducer settles elapsed time at the unified
 // offline rate, so this stays consistent with away decay and (for signed
 // cloud accounts) with the server-side settle on the next intent.
 useEffect(()=>{const timer=setInterval(()=>act({type:'foregroundCareTick',now:Date.now()}),120000);return ()=>clearInterval(timer);},[act]);
 const saved=betaMode?{...gameForDisplay,...Object.fromEntries(Object.keys(DEFAULT_PREFERENCES).map(name=>[name,onboarding.setup[name]??state.game[name]])),birthdayMonth:onboarding.setup.birthdayMonth,birthdayDay:onboarding.setup.birthdayDay}:state.game;
 const appearance=applyAppearance(saved,systemDark);
 const motion=effectiveMotion(saved);
 useEffect(()=>{
  if(Platform.OS!=='web')return;
  const root=document.documentElement;
  const values={'--bg-primary':appearance.bg,'--bg-secondary':appearance.surface,'--bg-elevated':appearance.card,'--bg-modal':appearance.dark?'#161A25':'#FFFFFF','--accent-cyan':appearance.accent,'--accent-cyan-soft':appearance.accent,'--accent-ink':appearance.accentInk,'--on-accent':appearance.onAccent,'--text-primary':appearance.text,'--text-secondary':appearance.muted,'--cyber-border':appearance.line};
  Object.entries(values).forEach(([key,value])=>root.style.setProperty(key,value));
  root.dataset.reducedMotion=String(!motion.decorative);
  root.dataset.buttonMotion=String(motion.buttons);
 },[appearance.bg,appearance.surface,appearance.card,appearance.dark,appearance.accent,appearance.accentInk,appearance.onAccent,appearance.text,appearance.muted,appearance.line,motion.decorative,motion.buttons]);
 const g={...saved,animationsEnabled:motion.casino,tapAnimationsEnabled:motion.tap,idleAnimationsEnabled:motion.decorative&&saved.animationsEnabled,buttonMotionEnabled:motion.buttons};
 const inboxGame={...saved,notificationInbox};
 const [inboxOpen,setInboxOpen]=useState(()=>{const v=new URLSearchParams(globalThis.location?.search||'').get('notifications');return Platform.OS==='web'&&(v===''||v==='1');});
 useEffect(()=>{
  if(Platform.OS!=='web'||!inboxOpen)return;
  const url=new URL(window.location.href);
  const v=url.searchParams.get('notifications');
  if(v===''||v==='1'){
   url.searchParams.delete('notifications');
   window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
  }
 },[inboxOpen]);
 const notifications=useNotifications({game:inboxGame,ready:betaMode?(onboarding.ready&&onboarding.setup.setupComplete&&account?.status==='VERIFIED'&&account?.legalAccepted===true):(state.ready&&saved.onboardingComplete),act,onOpen:()=>setInboxOpen(true)});
 // Where the unified Settings screen was opened from, so its back button
 // can be labelled for — and return to — that origin instead of always
 // naming the tab that happens to sit underneath (opening Settings from
 // the More menu leaves the Care tab underneath, which used to produce a
 // misleading '← Back to Care' that landed on Care, not the menu).
 // Origins: 'more' (More-menu Game Settings row), 'profile' (profile
 // menu), 'screen' (openScreen callers: Help, desktop navigation, the
 // notification inbox, other screens). Account Details' back returns to
 // Settings without touching this, so the original origin survives that
 // detour; a history-restored Settings (web popstate) leaves it null and
 // falls back to the tab-based label below. ANDROID APP ONLY: the web
 // edition's back rule is platform-fixed (see settingsBack) and ignores
 // the recorded origin; the origin machinery stays for the app.
 const [settingsOrigin,setSettingsOrigin]=useState(null);
 const openScreen=id=>{if(Platform.OS==='web')playWebSound('nav',{fromGesture:true});if(id==='notifications'){notifications.check();setInboxOpen(true);}else if(TABS.some(tab=>tab[0]===id)){setTab(id);setSecondary(null);}else if(id==='park'){setSecondary(null);if(tabGroupOf(tab)?.id!=='more')setTab('care');setMoreMenuOpen(true);}else{if(id==='settings'){setSettingsOrigin('screen');setSettingsFocus(null);}setSecondary(id);}};
 // One-time post-login popup: accounts with Parental Settings applied but
 // no Parental PIN set yet. Dismissing records pinPromptSeen through
 // parental-settings-update (server state, ungated while no PIN exists),
 // so it never shows again on any device. Normal accounts (empty
 // settings) and accounts with a PIN never see it.
 const showPinPopup=!pinPopupDismissed&&!!account?.id&&!!parentalSettings&&
  parentalSettingsActive(parentalSettings)&&!parentalPinSet&&!parentalSettings.pinPromptSeen&&
  state.ready&&saved.onboardingComplete;
 const dismissPinPopup=goSetPin=>{
  setPinPopupDismissed(true);
  if(parentalSettings)void updateParentalSettings({...parentalSettings,pinPromptSeen:true},{}).catch(()=>{});
  // Parental Controls live on /account on web; Android keeps the
  // in-game form (no account page in the app).
  if(goSetPin){if(Platform.OS==='web')window.location.assign('/account#parental');
   else{setSettingsFocus('parental');setSettingsOrigin('screen');setSecondary('settings');}}
 };
 const SECONDARY_TITLES={inventory:'Backpack',settings:'Settings',help:'Help',exchange:'Trade Hub','account-details':'Account Details'};
 const activeGroup=tabGroupOf(tab);
 const [groupMemory,setGroupMemory]=useState({});
 useEffect(()=>{if(activeGroup)setGroupMemory(memory=>memory[activeGroup.id]===tab?memory:{...memory,[activeGroup.id]:tab});},[tab]);
 useEffect(()=>{if(activeGroup?.id!=='more')setMoreMenuOpen(false);},[tab]);
 const openGroup=group=>{
  if(Platform.OS==='web')playWebSound('nav',{fromGesture:true});
  const target=group.tabs.includes(groupMemory[group.id])?groupMemory[group.id]:group.tabs.find(id=>TABS.some(item=>item[0]===id));
  if((casinoLocked&&target==='casino')||(gachaLocked&&target==='gacha')){setSecondary(null);setMoreMenuOpen(true);return;}
  if(group.id==='more'){if(target&&target!==tab)setTab(target);setSecondary(null);setMoreMenuOpen(true);return;}
  if(target){setTab(target);setSecondary(null);}setMoreMenuOpen(false);};
 useEffect(()=>{
  if(Platform.OS!=='web')return undefined;
  const onKey=event=>{
   if(event.metaKey||event.ctrlKey||event.altKey)return;
   const target=event.target;
   if(target&&(target.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(target.tagName)))return;
   const groups=['play','puppies','shop','rewards','more'];
   if(['1','2','3','4','5'].includes(event.key)){
    const group=TAB_GROUPS.find(item=>item.id===groups[Number(event.key)-1]);
    if(group)openGroup(group);
   }else if(event.key==='n'||event.key==='N'){notifications.check();setInboxOpen(true);}
  };
  window.addEventListener('keydown',onKey);
  return ()=>window.removeEventListener('keydown',onKey);
 });
 const openMoreItem=id=>{if(Platform.OS==='web')playWebSound('nav',{fromGesture:true});setMoreMenuOpen(false);setTab(id);setSecondary(null);};
 const openMoreSettings=()=>{setMoreMenuOpen(false);setSettingsOrigin('more');setSettingsFocus(null);setSecondary('settings');};
 const backToMoreMenu=()=>{if(secondary==='gacha'||secondary==='casino')setTab(secondary);else if(tabGroupOf(tab)?.id!=='more')setTab('care');setSecondary(null);setMoreMenuOpen(true);};
 // Parental lock guard: a stale route or deep link into a locked feature
 // lands back on the More menu instead of rendering the locked screen.
 useEffect(()=>{
  if((casinoLocked&&(tab==='casino'||secondary==='casino'))||(gachaLocked&&(tab==='gacha'||secondary==='gacha'))){
   setSecondary(null);if(tabGroupOf(tab)?.id!=='more')setTab('care');setMoreMenuOpen(true);
  }
 },[casinoLocked,gachaLocked,tab,secondary]);
 // Settings back button. WEB (More-menu fix): Settings lives under More,
 // so on phones its back button always lands on the More menu; desktop web
 // has side navigation instead of a More menu, so it stays a plain back to
 // the screen underneath. ANDROID APP (unchanged): resolved from the
 // recorded origin — from the More menu it returns to the menu; from Pup
 // Care (Settings opened while Care is the active screen) it names and
 // returns to Care; from anywhere else it is a plain back to the screen
 // underneath. The active Care tab is the authoritative return destination
 // on native: a stale 'more' origin can survive a tab change, so it must
 // never redirect a visible 'Back to Care' control into the More menu.
 const inSettings=secondary==='settings'||secondary==='account-details';
 const settingsBack=Platform.OS==='web'
  ?(desktop?{label:<><GameIcon name="fa-arrow-left" size={12}/> Back</>,onPress:()=>setSecondary(null)}:{label:<><GameIcon name="fa-arrow-left" size={12}/> More menu</>,onPress:backToMoreMenu})
  :(tab==='care'?{label:<><GameIcon name="fa-arrow-left" size={12}/> Back to Care</>,onPress:()=>setSecondary(null)}:settingsOrigin==='more'?{label:<><GameIcon name="fa-arrow-left" size={12}/> More menu</>,onPress:backToMoreMenu}:{label:<><GameIcon name="fa-arrow-left" size={12}/> Back</>,onPress:()=>setSecondary(null)});
 // Hardware back: the web branch mirrors the on-screen Settings back above
 // (BackHandler itself is inert in the browser — browser Back follows the
 // history route state instead); on Android it keeps the long-standing
 // behavior of simply closing the secondary screen.
 useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',()=>{if(!secondary)return false;if(secondary==='settings'&&Platform.OS==='web')settingsBack.onPress();else setSecondary(null);return true;});return ()=>sub.remove();},[secondary,tab,desktop]);
 // Dog Park Adventure lives in the More menu now (moved from Rewards, so
 // the whole Adventures & games set is in one place). The park run is pure
 // timer state (parkActive/parkReadyAtMs) with no screen of its own, so
 // starting/claiming from this menu behaves exactly as it did from the
 // Rewards card. gameplayReadOnly mirrors the readOnly passed to
 // RewardsScreen in main().
 const park=parkPreview(g,clock);
 const gameplayReadOnly=Platform.OS==='web'?account?.gameplayWritable!==true:betaMode&&!(cloudState==='LIVE_SYNCED'||(cloudState==='NO_CLOUD_SAVE'&&account?.gameplayWritable===true));
 const MORE_MENU_ITEMS=[['care','fa-heart','Pup Care','Feed, play, clean, rest and cuddle your active puppy.'],['park','fa-tree','Dog Park Adventure',''],['gacha','fa-gem','Puppy Gacha','Pull capsules with Treats or tickets to win new puppies.'],['casino','fa-dice','Puppy Casino','Slots, roulette, blackjack, plinko, scratchers and the lucky wheel.'],['exchange','fa-handshake','Trade Hub','Gift and trade puppies with friends using your Friend Code.'],['guide','fa-compass','Guide','Replay the 12-step tour: basics, puppies, Pup Care and more.'],['hunt','fa-paw','Paw Hunt','Find today\'s 3 hidden gold paws for 100 Treats.'],['settings','fa-gear','Game Settings','Sound, display, notifications and other game options.']].filter(([id])=>!(casinoLocked&&id==='casino')&&!(gachaLocked&&id==='gacha'));
 const moreMenuView=<View style={styles.moreMenu}>
  <Txt muted style={styles.small}>Everything else to play — pick one:</Txt>
  {MORE_MENU_ITEMS.map(([id,fa,title,detail])=>id==='park'?<View key={id} testID="more-park" style={styles.moreMenuItem}>
   <View style={styles.moreMenuIcon}><GameIcon name={fa} size={20} color={C.accentInk}/></View>
   <View style={{flex:1,gap:2}}><Txt style={styles.moreMenuTitle}>{title}</Txt><Txt muted style={styles.small}>{park.detail}</Txt></View>
   <Button compact disabled={gameplayReadOnly||park.disabled} onPress={()=>act({type:park.ready?'parkClaim':'parkStart',now:Date.now()})}>{gameplayReadOnly?'View only':park.label}</Button>
  </View>:<Pressable key={id} testID={'more-'+id} accessibilityRole="button" accessibilityLabel={title} onPress={()=>id==='settings'?openMoreSettings():id==='guide'?overlayRef.current?.startGuide():id==='hunt'?overlayRef.current?.startHunt():openMoreItem(id)} style={styles.moreMenuItem}>
   <View style={styles.moreMenuIcon}><GameIcon name={fa} size={20} color={C.accentInk}/></View>
   <View style={{flex:1,gap:2}}><Txt style={styles.moreMenuTitle}>{title}</Txt><Txt muted style={styles.small}>{detail}</Txt></View>
   <Txt style={{fontSize:22,color:C.muted}}>›</Txt>
  </Pressable>)}
 </View>;
 const headerTitle=Platform.OS==='web'
  ?(secondary?(SECONDARY_TITLES[secondary]||secondary.replace(/-/g,' ').replace(/\b\w/g,ch=>ch.toUpperCase())):moreMenuOpen&&activeGroup?.id==='more'?'More':(TABS.find(item=>item[0]===tab)?.[2]||'Play'))
  :(moreMenuOpen&&activeGroup?.id==='more'?'More':secondary?(SECONDARY_TITLES[secondary]||secondary.replace(/-/g,' ').replace(/\b\w/g,ch=>ch.toUpperCase())):(TABS.find(item=>item[0]===tab)?.[2]||'Play'));
 // One header action cluster for both bars: the desktop top bar used to
 // render only the level/streak header, leaving Notifications (and the
 // backpack/help shortcuts) unreachable on desktop even though the
 // desktop stylesheet sizes .game-header-actions buttons for that bar.
 const headerActions=<HeaderActions><Pressable accessibilityRole="button" accessibilityLabel="Open inventory" onPress={()=>setSecondary('inventory')} style={styles.headerButton}><GameIcon name="fa-suitcase" size={16} color={C.text}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Notifications, '+inboxGame.notificationInbox.filter(n=>!n.read).length+' unread'} onPress={()=>{notifications.check();setInboxOpen(true);}} style={styles.headerButton}><GameIcon name="fa-bell" size={16} color={C.text}/>{inboxGame.notificationInbox.some(n=>!n.read)?<View style={styles.unreadDot}/>:null}</Pressable><Pressable accessibilityRole="button" accessibilityLabel="Help" onPress={()=>setSecondary('help')} style={styles.headerButton}><GameIcon name="fa-circle-question" size={16} color={C.text}/></Pressable></HeaderActions>;
 const usePuppy=id=>{if(!saved.unlockedPuppies.includes(id))return;act({type:'switch',id,now:Date.now()});setTab('play');setSecondary(null);};
 const main=()=>{
  if(secondary==='help')return <GameHelpScreen onOpen={openScreen} onStartGuide={()=>{setSecondary(null);overlayRef.current?.startGuide();}} onStartHunt={()=>{setSecondary(null);overlayRef.current?.startHunt();}}/>;
  if(secondary==='inventory')return <GameInventoryScreen game={g} registry={registry} account={account}/>;
  if(secondary==='achievements')return <RewardsScreen g={g} act={act} clock={clock} schedule={state.monthlySchedule} onOpen={openScreen} onPrestige={()=>openScreen('prestige')} pendingTaps={queuedTaps} readOnly={Platform.OS==='web'?account?.gameplayWritable!==true:betaMode&&!(cloudState==='LIVE_SYNCED'||(cloudState==='NO_CLOUD_SAVE'&&account?.gameplayWritable===true))}/>;
  // Settings presentation: one unified settings screen over the shared
  // settings model renders on both platforms; the few platform-only extras
  // (browser fullscreen and the sign-out dialog on web, haptics and the
  // release hub on Android) are gated inside the component.
  if(secondary==='settings')return <SettingsScreen g={saved} act={act} onOpen={openScreen} registry={registry} notifications={notifications} betaMode={betaMode} webMode={Platform.OS==='web'} account={account} onConnectAccount={()=>webClient.auth.signOut()} onUpdateAccountName={updateAccountName} onUpdateBirthday={onboarding.update} cloudState={cloudState} syncStatus={syncStatus} lastSavedAt={lastSavedAt} pendingActions={pendingActions} gameplayBusy={gameplayBusy} queuedTaps={queuedTaps} onRefreshAccount={refreshAccount} parentalSettings={parentalSettings} parentalPinSet={parentalPinSet} onUpdateParentalSettings={updateParentalSettings} focusSection={settingsFocus} onReplayGuide={()=>{setSecondary(null);overlayRef.current?.startGuide();}} onStartHunt={()=>{setSecondary(null);overlayRef.current?.startHunt();}}/>;
  if(secondary==='account-details')return <AccountDetailsScreen account={account} cloudState={cloudState}
   onBack={()=>setSecondary('settings')} onManage={()=>openAccount('signin')} onRefresh={refreshAccount}/>;
  if(secondary==='prestige')return <PrestigeScreen g={g} act={act} activeCasinoRound={Boolean(state.blackjack||g.nativeCasinoPending||g.pendingScratch||g.pendingSlots||g.pendingRoulette||g.pendingPlinko||g.pendingWheel)}/>;
  if(secondary==='exchange'||tab==='exchange'&&!secondary)return <PuppyExchangeScreen game={g} registry={registry} account={account} onBack={secondary==='exchange'?()=>setSecondary(null):()=>backToMoreMenu()} onRefresh={refreshAccount} webRequest={webExchangeRequest}/>;
  if(secondary==='roster'||tab==='roster'&&!secondary){
   const roster=<RosterScreen g={g} act={act} registry={registry} onUse={usePuppy} account={account}/>
   return roster;
  }
  if(secondary==='rewards'||tab==='rewards'&&!secondary)return <RewardsScreen g={g} act={act} clock={clock} schedule={state.monthlySchedule} onOpen={openScreen} onPrestige={()=>openScreen('prestige')} pendingTaps={queuedTaps} readOnly={Platform.OS==='web'?account?.gameplayWritable!==true:betaMode&&!(cloudState==='LIVE_SYNCED'||(cloudState==='NO_CLOUD_SAVE'&&account?.gameplayWritable===true))}/>;
  if(secondary==='gacha'||tab==='gacha'&&!secondary)return <GachaScreen g={{...g,gameplayBusy}} act={act} state={state} registry={registry} onBack={()=>backToMoreMenu()} viewportHeight={contentHeight-6} account={account}/>;
  if(secondary==='casino'||tab==='casino'&&!secondary)return <CasinoScreen g={{...g,gameplayBusy}} act={act} bet={bet} setBet={setBet} state={state} onBack={()=>backToMoreMenu()}/>;
  if(tab==='play')return desktop?<DesktopPlayScreen registry={registry} g={g} act={act} clock={clock} schedule={state.monthlySchedule} viewportHeight={contentHeight-6} onOpen={openScreen} pendingTaps={queuedTaps} onTired={()=>overlayRef.current?.showTip('tired')} account={account}/>:<PlayScreen registry={registry} g={g} act={act} clock={clock} schedule={state.monthlySchedule} viewportHeight={contentHeight-6} onOpen={openScreen} pendingTaps={queuedTaps} onTired={()=>overlayRef.current?.showTip('tired')} account={account}/>
  if(tab==='care')return <CareScreen registry={registry} g={g} act={act} viewportHeight={contentHeight-6} careBusy={careBusy} account={account}/>;
  if(tab==='shop')return <ShopScreen g={g} act={act} onOpen={openScreen} account={account}/>;
  return null;
 };
 // Restore an existing signed session and its cloud save on the startup screen.
 // No account banner, cached preview or unverified account can enter gameplay.
 const startPhase=betaMode?startupGate({account,cloudState,setupReady:onboarding.ready,
  setupProblem:onboarding.problem,gameReady:state.ready}):'ready';
 if(!betaMode&&cloudState!=='LIVE_SYNCED'){
   if(cloudState==='LOADING')return <WebLoading key="progress" screen="progress"/>;
   const unavailable=cloudState==='NO_CLOUD_SAVE'
    ?'No cloud save is available yet. If you play on Android, connect the existing Pup Account and sync your save first.'
    :startupError?.code==='PUP_OWNER_DEVICE_UNAVAILABLE'
     ?'Your registered Android PupEye owner installation is unavailable. Open the Android app or use account recovery.'
     :'Cloud progress could not be verified. Check your connection and try again. Your save has not been replaced.';
   return <WebErrorPage code={cloudState==='NO_CLOUD_SAVE'?409:503}
    title="Protected progress unavailable" description={unavailable}
    onRetry={()=>void refreshAccount()} showRecovery/>;
  }
  if(betaMode&&!crashChecked)return <PuppyStartupScreen phase="loading"/>;
 if(betaMode&&previousCrash)return <PuppyStartupScreen phase="crash" issue={previousCrash}
  busy={startupRetryBusy} retry={retryPreviousCrash}/>;
 if(betaMode&&(startPhase==='loading'||startPhase==='connection-error'||startPhase==='setup-error'))
  return <PuppyStartupScreen phase={startPhase} issue={classifyStartupFailure({
   source:startPhase==='setup-error'?'setup':'account',error:startupError,account,cloudState
  })} busy={startupRetryBusy||onboarding.busy} retry={retryStartup}/>;
 if(betaMode&&(startPhase==='signin'||startPhase==='legal'))return <>
  <PuppyStartupScreen phase="loading"/>
  <BetaAccountEntry visible requiredAtStartup initialMode="signin" onboarding
   onVerified={refreshAccount} onClose={()=>{}}/>
 </>;
 if(betaMode&&!onboarding.setup.setupComplete)return <>
  <AccountOnboarding flow={onboarding} account={account} notifications={notifications} onConnect={openAccount}/>
  <BetaAccountEntry visible={accountOpen} initialMode={accountEntryMode} onboarding onVerified={refreshAccount} onClose={()=>setAccountOpen(false)}/>
 </>;
 return <PuppyPointer enabled={saved.puppyPointerEnabled} style={[styles.root,{paddingTop:insets.top,paddingBottom:insets.bottom}]}>
  <StatusBar barStyle={C.dark?'light-content':'dark-content'} backgroundColor={C.bg}/>
  <View style={{flex:1,flexDirection:desktop?'row':'column',minWidth:0,minHeight:0}}>
   {desktop?<DesktopNavigation tabs={TABS} route={secondary||tab} onOpen={openScreen}/>:null}
    <View style={{flex:1,minWidth:0,minHeight:0,position:'relative'}}>
  {state.ready&&saved.onboardingComplete?<View testID="game-top-bar" style={[styles.topBar,!desktop&&{height:50,minHeight:50,maxHeight:50,paddingHorizontal:12,paddingVertical:3}]}>
   {desktop?<><View style={{flex:1,minWidth:0,alignSelf:'stretch'}}><GameProgressHeader game={g}/></View>{headerActions}</>:<><View accessibilityRole="header" style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'flex-start',minWidth:0,gap:10}}><Image source={{uri:'/assets/logos/puppy_clicker.png'}} resizeMode="contain" accessibilityLabel="Puppy Clicker logo" style={{width:38,height:38}}/><View style={{flex:1,justifyContent:'center',minWidth:0,gap:2}}><View style={{flexDirection:'row',alignItems:'baseline',gap:8,minWidth:0}}><Txt numberOfLines={1} style={{fontSize:10,fontWeight:'800',letterSpacing:0.7,color:C.muted}}>PUPPY CLICKER</Txt><Txt numberOfLines={1} style={{fontSize:17,fontWeight:'900',color:C.text}}>{headerTitle}</Txt></View></View></View>{headerActions}</>}
  </View>:null}
  {Platform.OS!=='web'&&!desktop&&state.ready&&saved.onboardingComplete&&!secondary&&!moreMenuOpen&&activeGroup&&activeGroup.tabs.length>1?<View testID="game-group-switch" style={styles.groupSwitch}>
   {activeGroup.id==='more'?<Pressable accessibilityRole="button" accessibilityLabel="Open the More menu" onPress={()=>setMoreMenuOpen(true)} style={styles.groupSwitchChip}><GameIcon name="fa-list" size={13} color={C.muted}/><Txt style={styles.groupSwitchLabel}>Menu</Txt></Pressable>:null}
   {activeGroup.tabs.filter(id=>!(casinoLocked&&id==='casino')&&!(gachaLocked&&id==='gacha')).map(id=>{const item=TABS.find(x=>x[0]===id);if(!item)return null;const selected=tab===id;return <Pressable key={id} accessibilityRole="tab" accessibilityState={{selected}} onPress={()=>{setTab(id);setSecondary(null);}} style={[styles.groupSwitchChip,selected&&styles.groupSwitchChipSelected]}><GameIcon name={SCREEN_FA_ICONS[id]||'fa-paw'} size={13} color={selected?C.accentInk:C.muted}/><Txt numberOfLines={1} style={[styles.groupSwitchLabel,{flexShrink:1},selected&&{color:C.accentInk}]}>{item[2]}</Txt></Pressable>;})}
  </View>:null}

  {state.ready&&g.onboardingComplete&&!secondary&&tab==='play'?<View testID="play-viewport" onLayout={event=>{const height=event.nativeEvent.layout.height;if(height>0)setContentHeight(height);}} style={{flex:1,minHeight:0,minWidth:0,padding:8}}>{main()}</View>:<>
  <ScrollView key={secondary||tab} onLayout={event=>{const height=event.nativeEvent.layout.height;if(height>0)setContentHeight(height);}} style={styles.scroll} contentContainerStyle={[styles.content,(secondary==='settings'||['play','care','roster'].includes(tab)&&!secondary)&&{paddingTop:2,paddingBottom:0,paddingHorizontal:secondary==='settings'?16:tab==='roster'?12:14,gap:0},{maxWidth:desktop?1680:width>650?700:undefined,paddingHorizontal:desktop?24:14,paddingVertical:desktop?18:12}]} keyboardShouldPersistTaps="handled">
   {secondary&&secondary!=='exchange'&&secondary!=='account-details'?<View style={styles.back}>{secondary==='settings'?<Button compact secondary onPress={settingsBack.onPress}>{settingsBack.label}</Button>:<Button compact secondary onPress={()=>setSecondary(null)}><GameIcon name="fa-arrow-left" size={12}/> Back to {TABS.find(x=>x[0]===tab)?.[2]}</Button>}</View>:null}
   {!state.ready?<WebLoading key="play" screen="play" compact/>:!g.onboardingComplete?<OnboardingScreen g={saved} act={act} notifications={notifications}/>:<>{(secondary==='casino'||tab==='casino'&&!secondary)&&!moreMenuOpen?<Wallet game={g}/>:null}{moreMenuOpen&&activeGroup?.id==='more'&&!secondary?moreMenuView:main()}</>}
  </ScrollView>
  </>}
  {!desktop&&state.ready&&g.onboardingComplete&&(!secondary||(Platform.OS==='web'&&inSettings))?<View testID="game-bottom-bar" style={styles.bottomBar}>
   {TAB_GROUPS.map(group=>{const selected=Platform.OS==='web'&&inSettings?group.id==='more':!secondary&&activeGroup?.id===group.id;return <Pressable key={group.id} testID={'tab-'+group.id} accessibilityRole="tab" accessibilityState={{selected}} onPress={()=>openGroup(group)} style={[styles.tab,{minWidth:0,paddingHorizontal:0},selected&&styles.tabSelected]}><GameIcon name={group.icon} size={19} color={selected?C.accentInk:C.muted}/><Txt numberOfLines={1} style={[styles.tabLabel,width<420&&{fontSize:9},selected&&{color:C.accentInk}]}>{group.label}</Txt></Pressable>;})}
  </View>:null}
  <View pointerEvents="box-none" style={[styles.playAlertStack,desktop&&styles.playAlertStackDesktop]}>
{Platform.OS==='web'?(()=>{const save=saveStatusPresentation(syncStatus,{pendingActions,queuedTaps});return save.showBanner?<View accessibilityRole="alert" style={styles.noticeToast}><Txt style={[styles.small,styles.noticeToastText]}>{save.label}{save.detail?' ('+save.detail+')':''}</Txt>{save.canRetry?<Button compact onPress={()=>retryPendingActions?.()}>Retry sync</Button>:null}</View>:null;})():gameplayBusy&&["RETRYING","BLOCKED"].includes(syncStatus?.state)?<View accessibilityRole="alert" style={styles.noticeToast}><Txt style={[styles.small,styles.noticeToastText]}>Your gameplay action is still pending. {syncStatus.state==="RETRYING"?"The server will be retried automatically.":"Check your connection or site storage."}</Txt><Button compact onPress={()=>retryPendingActions?.()}>Retry sync</Button></View>:null}
{state.notice?<Pressable accessibilityRole="alert" accessibilityLabel={state.notice+' Dismiss'} onPress={()=>act({type:'dismiss'})} style={styles.noticeToast}><Txt style={[styles.small,styles.noticeToastText]}>{state.notice}</Txt><View style={styles.noticeDismiss}><GameIcon name="fa-xmark" size={14}/></View></Pressable>:null}
  {!betaMode&&['warning','restricted'].includes(fairplay?.status)?<View accessibilityLiveRegion="polite" style={[styles.noticeToast,styles.fairplayBanner,fairplay.status==='restricted'&&styles.fairplayBannerRestricted]}>
   <Txt style={{fontSize:20}}><GameIcon name="fa-dog" size={19}/> <GameIcon name="fa-eye" size={19}/></Txt>
   <View style={{flex:1,minWidth:0}}>
    <Txt style={styles.fairplayTitle}>{fairplay.status==='restricted'?'PupEye: temporary tap hold':'PupEye fair-play notice'}</Txt>
    <Txt style={styles.fairplayMessage}>{fairplay.message||'Your tapping activity is being reviewed.'}{fairplay.status==='restricted'&&fairplay.restrictedUntil?' Until '+new Date(fairplay.restrictedUntil).toLocaleTimeString()+'.':''}</Txt>
   </View>
   <Pressable accessibilityRole="button" accessibilityLabel="Refresh status" onPress={()=>void refreshFairplay()} style={styles.fairplayRefresh}><Txt style={styles.fairplayRefreshText}>Refresh status</Txt></Pressable>
  </View>:null}
  </View>
  {state.ready&&g.onboardingComplete?<PupOverlay ref={overlayRef} surface="play"
   game={g} puppyName={g.puppyName}
   screen={moreMenuOpen&&activeGroup?.id==='more'&&!secondary?'more':secondary||tab}
   navigateTo={dest=>{
    if(dest?.moreMenu){setSecondary(null);if(tabGroupOf(tab)?.id!=='more')setTab(dest.tab||'care');setMoreMenuOpen(true);}
    else if(dest?.tab){setMoreMenuOpen(false);openScreen(dest.tab);}
   }}
   performCare={kind=>act({type:'care',kind,now:Date.now()})}
   careSerial={careSerial}
   flags={{
    unclaimedRewards:notificationInbox.some(n=>!n.read&&(n.action==='claimInboxReward'||n.action==='afkClaim')),
    affordableUpgrade:UPGRADES.some(u=>g.treats>=cost(g,u)&&g.bones>=boneCost(u)),
    walkReady:park.ready===true,
   }}
   helpEnabled={saved.helpPopupsEnabled!==false}
   quiet={inQuietHours(saved)}
   blocked={showPinPopup||inboxOpen||profileMenuOpen
    ||secondary==='casino'||secondary==='gacha'
    ||(!moreMenuOpen&&!secondary&&(tab==='casino'||tab==='gacha'))}
   parentalNoWaiting={parentalSettings?.noWaiting===true}
   locks={{lockCasino:casinoLocked,lockGacha:gachaLocked}}
   persistence={Platform.OS==='web'?{
    load:()=>getPlayerCacheSync('pupOverlay',{fallback:null}),
    save:value=>setPlayerCacheSync('pupOverlay',value),
   }:null}
   huntKind={goldenHuntOpen(Date.now(),localTimeZone())?'golden':'daily'}
   huntStart={()=>goldenHuntOpen(Date.now(),localTimeZone())
    ?pupRewardsApi({action:'golden-paw-hunt-start',timeZone:localTimeZone()})
    :pupRewardsApi({action:'paw-hunt-start'})}
   huntClaim={()=>goldenHuntOpen(Date.now(),localTimeZone())
    ?pupRewardsApi({action:'golden-paw-hunt-claim',timeZone:localTimeZone()})
    :pupRewardsApi({action:'paw-hunt-claim'})}
   onGuideFinished={()=>{if(Platform.OS==='web')writeQolJson(QOL_KEYS.onboarding,{done:['play','pupdex','rewards','settings'],dismissed:true});}}
   bottomInset={desktop?24:76}
   reducedMotion={!motion.decorative}
   autoGuide={!showPinPopup}
  />:null}
    </View>
   </View>
  <Modal visible={profileMenuOpen} transparent animationType="fade" onRequestClose={()=>setProfileMenuOpen(false)}><Pressable style={{flex:1,backgroundColor:'rgba(0,0,0,0.45)',justifyContent:'flex-start',alignItems:'flex-end',padding:12,paddingTop:insets.top+52}} onPress={()=>setProfileMenuOpen(false)}><Pressable onPress={()=>{}} style={{width:260,maxWidth:'100%',backgroundColor:C.glass,borderColor:C.glassLine,borderWidth:1,borderRadius:14,padding:14,gap:12,boxShadow:C.glow}}><Txt style={{fontWeight:'800'}}>{account?.status==='VERIFIED'?(account?.email||account?.handle||'Pup Account'):'Not signed in'}</Txt>{account?.status!=='VERIFIED'?<Txt style={{color:C.warning||C.text,fontSize:12}}>No active save. Sign in with the Pup Account linked to your Android save to enable web gameplay.</Txt>:null}<Pressable accessibilityRole="button" accessibilityLabel={account?.status==='VERIFIED'?'Sign out':'Sign in'} onPress={()=>{setProfileMenuOpen(false);if(account?.status==='VERIFIED'){void webClient.auth.signOut().then(()=>refreshAccount());}else{openAccount('signin');}}}><Txt>{account?.status==='VERIFIED'?'Sign out':'Sign in'}</Txt></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={()=>{setProfileMenuOpen(false);setSettingsOrigin('profile');setSecondary('settings');}}><Txt>Settings</Txt></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Backpack" onPress={()=>{setProfileMenuOpen(false);setSecondary('inventory');}}><Txt>Backpack</Txt></Pressable></Pressable></Pressable></Modal>
  <NotificationInbox visible={inboxOpen} g={inboxGame} act={act} onClose={()=>setInboxOpen(false)} onNavigate={openScreen} serverBacked={betaMode} syncStatus={syncStatus} claimNotice={state.notice} onRetrySync={retryPendingActions} hideDeveloperMessages={parentalSettings?.hideDonationMessages===true}/>
  {showPinPopup?<Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType={saved.reducedMotion?'none':'fade'} onRequestClose={()=>dismissPinPopup(false)}>
   <PuppyPointer enabled={saved.puppyPointerEnabled} style={styles.gachaModalScreen}>
    <View style={[styles.gachaRevealCard,{gap:10}]}>
     <Txt style={styles.gachaRevealHeading}><GameIcon name="fa-child-reaching" size={14}/> New: Parental Controls</Txt>
     <GameIcon name="fa-dog" size={26}/>
     <Txt style={styles.heading}>Parents — this account has Easy Mode ready</Txt>
     <Txt muted style={{textAlign:'center'}}>Parental Controls are turned on for this account to make Puppy Clicker easier for young players: 10× Treats, 90% off prices and no waiting. Set a Parental PIN to lock in these settings, hide donation messages and keep the Casino closed — so they can't be changed without you.</Txt>
     <Button onPress={()=>dismissPinPopup(true)}>Set a Parental PIN</Button>
     <Button secondary onPress={()=>dismissPinPopup(false)}>Later</Button>
    </View>
   </PuppyPointer>
  </Modal>:null}
  {betaMode?<BetaAccountEntry visible={accountOpen} initialMode={accountEntryMode} onVerified={refreshAccount} onClose={()=>setAccountOpen(false)}/>:null}
 </PuppyPointer>;
}
const styles=themedStyles(()=>({
 restoredRoster:{gap:5,width:'100%'},restoredRosterHeader:{flexDirection:'row',alignItems:'center',gap:6,marginBottom:5},restoredRosterFilters:{flexDirection:'row',gap:6},
 rosterOutline:{minHeight:34,borderRadius:18,borderWidth:1,borderColor:C.muted,paddingHorizontal:10,paddingVertical:5,alignItems:'center',justifyContent:'center'},rosterControlText:{fontSize:12,fontWeight:'700',color:C.muted},rosterActionText:{fontSize:12,fontWeight:'700',color:C.accentInk},rosterSelectedText:{color:C.text},rosterStatus:{flex:1,minHeight:34,borderRadius:7,borderWidth:1,borderColor:C.muted,paddingHorizontal:14,justifyContent:'center'},rosterStatusSelected:{backgroundColor:'#7B5CFF',borderColor:'#9B85FF'},rosterCategory:{minHeight:34,paddingHorizontal:15,borderRadius:7,borderWidth:1,borderColor:C.muted,justifyContent:'center'},rosterSearch:{minHeight:56,borderRadius:22,borderWidth:1,borderColor:C.muted,color:C.text,paddingHorizontal:14,fontSize:16},
 restoredSelectedPanel:{backgroundColor:C.accentSoft,borderRadius:14,padding:6,gap:3,marginVertical:3},restoredSelectedRow:{flexDirection:'row',gap:7,alignItems:'center'},rosterSelectedName:{fontSize:14,fontWeight:'900'},rosterMeta:{fontSize:11,color:C.text,fontWeight:'600'},rosterCurrent:{fontSize:11,color:C.accentInk,fontWeight:'900'},rosterHeart:{width:44,height:44,alignItems:'flex-start',justifyContent:'flex-start',paddingTop:7,paddingLeft:8},rosterHeartText:{fontSize:25,color:C.muted},rosterOptions:{backgroundColor:C.glass,borderRadius:12,borderColor:C.glassLine,borderWidth:1},rosterOption:{minHeight:36,padding:8},
 restoredRosterGrid:{flexDirection:'row',flexWrap:'wrap',gap:7},restoredRosterTile:{width:'31.8%',minWidth:0,alignItems:'center',paddingHorizontal:5,paddingVertical:8,gap:3,borderRadius:18,borderWidth:2,borderColor:'transparent',backgroundColor:C.glass},rosterTileName:{fontSize:16,fontWeight:'900',textAlign:'center',maxWidth:'100%'},rosterGroupBadge:{maxWidth:'100%',borderRadius:14,backgroundColor:C.dark?'#494457':'#E7E1EF',paddingHorizontal:5,paddingVertical:2},rosterRetry:{position:'absolute',right:0,bottom:0,width:28,height:28,justifyContent:'center',alignItems:'center'},

 restoredCare:{width:'100%'},restoredCareIdentity:{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:12,borderRadius:18,borderWidth:1,borderColor:C.glassLine,backgroundColor:C.accentSoft},
 restoredCarePanel:{paddingHorizontal:11,borderRadius:18,borderWidth:1,borderColor:C.glassLine,backgroundColor:C.glass},compactCareMeter:{flexDirection:'row',alignItems:'center',paddingVertical:3},compactCareLabel:{width:92,fontSize:12,fontWeight:'700'},compactCareTrack:{flex:1,height:5,borderRadius:9,backgroundColor:C.dark?'#494457':'#E7E1EF',overflow:'hidden'},compactCareFill:{height:'100%',backgroundColor:C.accent,borderRadius:9},compactCareValue:{width:38,marginLeft:8,fontSize:12,fontWeight:'900'},restoredCareDivider:{height:1,backgroundColor:C.line,marginVertical:5},
 restoredCareRow:{flexDirection:'row',gap:6},restoredCareAction:{flex:1,minWidth:0,minHeight:74,backgroundColor:C.glass,borderRadius:18,borderWidth:1,borderColor:C.glassLine,paddingVertical:6,paddingHorizontal:4,alignItems:'center',justifyContent:'center',gap:2},restoredCareActionTitle:{fontSize:14,fontWeight:'900',textAlign:'center'},restoredCareActionDetail:{fontSize:11,fontWeight:'700',textAlign:'center'},

 restoredPlay:{width:'100%',position:'relative'},
 restoredStage:{flex:1,minHeight:180,borderRadius:22,borderWidth:1,paddingHorizontal:12,paddingVertical:8,alignItems:'center',justifyContent:'center',gap:4},
 restoredEnergy:{fontSize:12,color:C.muted,fontWeight:'700',textAlign:'center',marginVertical:4},
 restoredTap:{width:'100%',borderRadius:18,backgroundColor:C.accent,alignItems:'center',justifyContent:'center',paddingHorizontal:8},
 restoredNextReward:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:11,paddingVertical:8,borderRadius:14,backgroundColor:C.accentSoft,borderColor:C.glassLine,borderWidth:1},

 // Play screen (RN port of the former .cyber-play DOM layout; values follow
 // the effective in-viewport CSS: [data-testid=play-viewport] rules win).
 playRoot:{flex:1,minHeight:0,width:'100%',position:'relative',gap:8},
 playRootDesktop:{flex:1.37,borderWidth:1,borderColor:'#263944',borderRadius:18,paddingTop:12,paddingHorizontal:14,paddingBottom:14,overflow:'hidden',backgroundColor:'#0A0C12'},
 playYard:{position:'absolute',top:0,left:0,right:0,bottom:0},
 playYardShade:{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:'rgba(5,10,18,0.28)'},
 playStage:{flex:1,minHeight:0,overflow:'hidden',borderWidth:1,borderColor:C.glassLine,borderRadius:24,backgroundColor:C.glass,paddingTop:8,paddingHorizontal:12,paddingBottom:14,gap:6,boxShadow:C.glow,...C.glowShadow},
 playStageDesktop:{borderWidth:0,backgroundColor:'transparent',paddingTop:0,paddingHorizontal:24,paddingBottom:0,overflow:'visible',gap:8},
 playEnergy:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:12,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,borderRadius:12,paddingHorizontal:12,paddingVertical:8,minHeight:48},
 playEnergyDesktop:{width:'100%',alignSelf:'stretch',flexWrap:'nowrap',backgroundColor:'transparent',borderWidth:0,paddingHorizontal:0,paddingVertical:0,minHeight:26,gap:5},
 playEnergyCell:{flex:1,textAlign:'center',fontSize:11,color:C.muted},
 playEnergyCellDivider:{borderLeftWidth:1,borderLeftColor:C.glassLine,paddingLeft:10},
 playEnergyCellDesktop:{flexGrow:0,flexShrink:0,flexBasis:'auto',fontSize:14,color:'#C4D2E4'},
 playEnergyStrong:{color:C.text,fontWeight:'700'},
 playEnergyStrongDesktop:{color:'#DCE5F2',fontWeight:'600'},
 playEnergySep:{flexShrink:0,fontSize:14,color:'#C4D2E4'},
 playTap:{width:'100%',minHeight:58,borderRadius:20,borderWidth:1,borderColor:'#8AF6FF',backgroundColor:C.accent,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,paddingHorizontal:12,paddingVertical:7,boxShadow:'0 0 22px rgba(0,229,255,0.33)'},
 playTapDesktop:{minHeight:64,borderRadius:30,borderColor:'#22E8FF',boxShadow:'0 0 24px rgba(0,196,224,0.16)'},
 playTapPaw:{fontSize:24},
 playTapText:{alignItems:'center',minWidth:0},
 playTapTextDesktop:{flexDirection:'row',alignItems:'center',gap:18},
 playTapStrong:{fontSize:20,fontWeight:'700',color:C.onAccent,textAlign:'center',lineHeight:23},
 playTapStrongDesktop:{fontSize:24,fontWeight:'800',color:'#031924',lineHeight:29},
 playTapSmall:{fontSize:12,fontWeight:'600',color:C.onAccent,marginTop:2},
 playTapSmallDesktop:{fontSize:24,fontWeight:'800',color:'#031924',marginTop:0},
 playNextReward:{flexDirection:'row',alignItems:'center',gap:8,minHeight:56,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,borderRadius:18,paddingHorizontal:12,paddingVertical:10},
 playNextRewardDesktop:{paddingHorizontal:14,paddingVertical:12,borderRadius:22,backgroundColor:'rgba(8,45,64,0.86)',borderColor:'#16465A',gap:14},
 playRewardIcon:{fontSize:26},
 playRewardHeading:{flexDirection:'row',justifyContent:'space-between',gap:10,marginBottom:7},
 playRewardTitle:{fontSize:12,fontWeight:'700',color:C.text},
 playRewardValue:{fontSize:12,fontWeight:'700',color:C.text},
 playBadge:{borderWidth:1,borderColor:C.accent,backgroundColor:C.accentSoft,borderRadius:999,paddingHorizontal:10,paddingVertical:2,alignSelf:'center'},
 playBadgeDesktop:{backgroundColor:'rgba(0,103,128,0.72)',borderWidth:0,paddingHorizontal:8,paddingVertical:4,alignSelf:'flex-start'},
 playBadgeText:{fontSize:10,fontWeight:'600',color:C.accentInk,lineHeight:13},
 playIdentity:{position:'absolute',top:84,left:14,zIndex:2,maxWidth:'55%',flexDirection:'row',gap:12},
 playIdentityPortrait:{width:64,height:64,borderWidth:1,borderColor:'#00C4E0',borderRadius:14,backgroundColor:'rgba(7,23,35,0.73)',overflow:'hidden',alignItems:'center',justifyContent:'center',flexShrink:0},
 playIdentityName:{fontSize:24,fontWeight:'700',color:'#FFFFFF',lineHeight:29,textShadowColor:'#031019',textShadowOffset:{width:0,height:2},textShadowRadius:10},
 playIdentityMeta:{fontSize:13,color:'#B9C4DA',marginTop:5,marginBottom:8},
 playIdentityButton:{minHeight:34,paddingHorizontal:14,paddingVertical:6,borderRadius:11,backgroundColor:'rgba(8,35,49,0.78)',borderWidth:1,borderColor:C.glassLine,alignItems:'center',justifyContent:'center'},
 playIdentityButtonText:{fontSize:12,fontWeight:'700',color:C.text},
 playDashboard:{flexDirection:'row',gap:12,width:'100%',flex:1,minHeight:0,alignItems:'stretch'},
 playPanels:{flex:1,minWidth:0,gap:10},
 playPanel:{backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,borderRadius:18,paddingHorizontal:12,paddingVertical:10,gap:8,boxShadow:C.glow,flexShrink:0},
 playPanelHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 playPanelTitle:{fontSize:15,fontWeight:'700',color:C.text,lineHeight:18},
 playCareContent:{flexDirection:'row',gap:10,alignItems:'flex-start'},
 playCareName:{fontSize:14,fontWeight:'800',color:C.text},
 playCareCaption:{fontSize:11},
 playCareRow:{flexDirection:'row',alignItems:'center',gap:8,minHeight:18},
 playCareRowLabel:{width:90,fontSize:11,color:C.text},
 playCareRowValue:{width:32,textAlign:'right',fontSize:10,fontWeight:'700',color:C.text},
 playCareBonus:{borderWidth:1,borderColor:C.glassLine,borderRadius:14,paddingHorizontal:9,paddingVertical:12,maxWidth:120,alignSelf:'flex-end'},
 playCareBonusTitle:{fontSize:10,fontWeight:'700',color:C.text,lineHeight:15},
 playCareBonusText:{fontSize:10,lineHeight:15,marginTop:5},
 playGoalCard:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:10,paddingVertical:8,borderWidth:1,borderColor:C.glassLine,borderRadius:14,backgroundColor:C.glass},
 playGoalEmoji:{fontSize:30},
 playGoalTitle:{fontSize:12,fontWeight:'800',color:C.text},
 playGoalDesc:{fontSize:10,lineHeight:12},
 playGoalHint:{fontSize:10},
 playGoalReward:{fontSize:10},
 playClaimed:{fontSize:11,fontWeight:'800',color:C.green},

 headerButton:{width:34,height:34,borderRadius:11,backgroundColor:C.glass,borderColor:C.glassLine,borderWidth:1,alignItems:'center',justifyContent:'center',marginLeft:6},unreadDot:{position:'absolute',right:3,top:3,width:8,height:8,borderRadius:4,backgroundColor:'#FFB4AB'},
 ticketOverlay:{position:'absolute',top:138,left:12,right:12,zIndex:30,backgroundColor:C.glass,borderColor:C.accent,borderWidth:1,borderRadius:18,paddingHorizontal:12,paddingVertical:12,alignItems:'center',elevation:8},
 ticketOverlayTitle:{fontSize:15,fontWeight:'900',color:C.text,textAlign:'center'},
 ticketOverlayDescription:{fontSize:11,color:C.muted,textAlign:'center',marginTop:3},

 casinoGameTile:{flexDirection:'row',alignItems:'center',gap:12,padding:12,backgroundColor:C.glass,borderRadius:18,borderWidth:1,borderColor:C.glassLine,width:'100%',maxWidth:820,alignSelf:'center'},
 casinoTileArt:{width:80,height:80},
 casinoTileArrow:{fontSize:28,color:C.accentInk},
 casinoArtworkFrame:{backgroundColor:C.glass,borderRadius:20,overflow:'hidden',alignItems:'center',justifyContent:'center'},
 rouletteScene:{height:265,alignItems:'center',justifyContent:'center'},
 rouletteWheel:{height:260,width:260},
 rouletteRotor:{height:188,width:188,position:'absolute'},
 plinkoScene:{height:330,alignItems:'center',justifyContent:'center'},
 plinkoLayer:{height:330,width:'100%',position:'absolute'},
 plinkoBall:{height:27,width:27,position:'absolute',top:37},
 wheelScene:{height:320,alignItems:'center',justifyContent:'center'},
 wheelLayer:{height:310,width:310,position:'absolute'},
 wheelPointer:{height:80,width:55,position:'absolute',top:0},
 // Kotlin PuppyBlackjackUi.kt: compact casino header, table and two/one-row actions.
 blackjackScreen:{gap:8,width:'100%',paddingHorizontal:2},
 blackjackHeader:{flexDirection:'row',alignItems:'center',gap:10},
 blackjackWallet:{paddingHorizontal:12,paddingVertical:8,borderRadius:12,backgroundColor:C.glass},
 blackjackTableGroup:{gap:6,alignItems:'center',width:'100%'},
 blackjackHandSelector:{flexDirection:'row',gap:4,width:'100%'},
 blackjackHandChip:{flex:1,minWidth:0,paddingVertical:9,paddingHorizontal:5,alignItems:'center',borderRadius:17,backgroundColor:C.glass},
 blackjackHandChipSelected:{backgroundColor:C.accentSoft,borderWidth:1,borderColor:C.accent},
 blackjackHandChipLabel:{fontSize:12,fontWeight:'800',color:C.text},
 blackjackCardCorner:{position:'absolute',top:2,left:3,gap:0},
 blackjackCardRank:{fontWeight:'900',lineHeight:14},
 blackjackCardPip:{position:'absolute',alignSelf:'center',top:'29%',fontWeight:'900'},
 blackjackTableChip:{position:'absolute',width:14,height:14,alignSelf:'center',bottom:'17%',borderRadius:7,backgroundColor:'#FFCF4A',alignItems:'center',justifyContent:'center'},
 blackjackTableChipCenter:{width:8,height:8,borderRadius:4,backgroundColor:'#8F5425'},
 blackjackSummary:{gap:4,paddingHorizontal:10,paddingVertical:8,borderRadius:12,borderWidth:1,borderColor:'#FFCF4A',backgroundColor:C.glass},
 blackjackWinSummary:{backgroundColor:C.dark?'#25633E':'#DCF2E1'},
 blackjackActions:{gap:BLACKJACK_V6.actionRowGap},
 blackjackActionRow:{flexDirection:'row',gap:BLACKJACK_V6.actionGap},
 blackjackAction:{flex:1,minWidth:0,minHeight:BLACKJACK_V6.actionHeight,borderRadius:12,alignItems:'center',justifyContent:'center',paddingHorizontal:4,paddingVertical:8},
 blackjackActionText:{fontSize:12,fontWeight:'900',textAlign:'center'},
 blackjackWagerRow:{flexDirection:'row',flexWrap:'wrap',gap:6},
 blackjackRules:{backgroundColor:C.glass,borderRadius:18,padding:14,gap:6,borderWidth:1,borderColor:C.glassLine},
  blackjackFelt:{width:'100%',aspectRatio:1122/1188,borderRadius:22,overflow:'hidden',justifyContent:'space-between',paddingVertical:'16%'},
 blackjackDealerArea:{alignItems:'center',gap:5,minHeight:95},
 blackjackPlayerArea:{alignItems:'center',gap:5,minHeight:105},
 blackjackFeltTitle:{color:'#FCFAE9',fontWeight:'900',fontSize:12,textShadowColor:'#1E392C',textShadowRadius:4},
 blackjackFan:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3,minHeight:68},
 blackjackArtworkCard:{height:66,width:47,justifyContent:'center',alignItems:'center'},
 blackjackCardLabel:{fontSize:15,fontWeight:'900',color:'#1C2424'},

 dailyGoalCard:{flexDirection:'row',gap:12,padding:14,borderRadius:18,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,alignItems:'flex-start'},
 nextRewardCard:{flexDirection:'row',alignItems:'center',gap:10,padding:12,backgroundColor:C.accentSoft,borderColor:C.glassLine,borderWidth:1,borderRadius:14},
 dailyGiftCard:{flexDirection:'row',gap:10,alignItems:'center',padding:14,borderRadius:19,backgroundColor:C.accentSoft,borderColor:C.glassLine,borderWidth:1},
 summaryStrip:{flexDirection:'row',gap:10,padding:12,borderRadius:19,backgroundColor:C.accentSoft,borderColor:C.glassLine,borderWidth:1},
 summaryStat:{flex:1,alignItems:'center',gap:3},
 summaryValue:{fontSize:16,fontWeight:'900'},
 streakCard:{flexDirection:'row',alignItems:'center',gap:12,padding:16,backgroundColor:C.accentSoft,borderRadius:22,borderWidth:1,borderColor:C.glassLine},
 streakDot:{height:24,width:24,justifyContent:'center',alignItems:'center',borderRadius:20,backgroundColor:C.card,borderWidth:1,borderColor:C.glassLine},
 streakDotFilled:{backgroundColor:C.accent,borderColor:C.accent},
 claimedCard:{flexDirection:'row',alignItems:'center',gap:10,padding:12,borderRadius:16,backgroundColor:C.glass,borderColor:C.glassLine,borderWidth:1},
 claimedText:{fontSize:11,fontWeight:'900',color:C.accentInk},

 selectedPuppyPanel:{flexDirection:'row',alignItems:'center',gap:14,backgroundColor:C.glass,borderColor:C.glassLine,borderWidth:1,borderRadius:18,padding:12},

 prestigeCenter:{backgroundColor:C.accentSoft,borderRadius:24,padding:16,gap:11,borderWidth:1,borderColor:C.glassLine},
 prestigeTitle:{flexDirection:'row',alignItems:'center',gap:9},
 settingsGroupTitle:{fontSize:12,fontWeight:'900',letterSpacing:1,color:C.muted,marginTop:7,marginBottom:1},
 settingsSection:{backgroundColor:C.glass,borderColor:C.glassLine,borderWidth:1,borderRadius:17,overflow:'hidden',boxShadow:C.glow},
 settingsSectionHeader:{flexDirection:'row',alignItems:'center',gap:11,paddingHorizontal:14,paddingVertical:14},
 settingsSectionBody:{gap:10,paddingHorizontal:14,paddingBottom:14},
 settingsSectionIcon:{fontSize:24,width:30,textAlign:'center'},
 settingsChevron:{fontSize:22,fontWeight:'700',color:C.muted},
 previewPill:{fontSize:10,fontWeight:'800',color:C.gold,backgroundColor:C.dark?'#352B13':'#FFF0C7',paddingHorizontal:8,paddingVertical:6,borderRadius:10,overflow:'hidden'},

 // Kotlin PuppyGacha.kt machine 1024×1536 + original 5 separate PNG layers.
 gachaHeader:{flexDirection:'row',alignItems:'center',gap:10},
 gachaWallet:{flexDirection:'row',alignItems:'center',borderRadius:20,backgroundColor:C.glass,paddingHorizontal:14,paddingVertical:7,borderWidth:1,borderColor:C.glassLine,boxShadow:C.glow},
 gachaWalletCell:{flex:1,paddingHorizontal:8,gap:1},
 gachaWalletDivider:{height:30,width:1,backgroundColor:C.glassLine},
 gachaWalletLabel:{fontSize:11,fontWeight:'800',color:C.muted},
 gachaWalletValue:{fontSize:18,fontWeight:'900',color:C.text},
 gachaMachine:{alignSelf:'center',position:'relative',overflow:'hidden'},
 gachaOpenButton:{position:'absolute',bottom:GACHA_MACHINE.openButtonBottom,alignSelf:'center'},
 gachaPurchaseRow:{flexDirection:'row',gap:10},
 gachaPurchaseButton:{flex:1,height:56,borderRadius:22,borderWidth:2,justifyContent:'center',alignItems:'center',paddingHorizontal:5},
 gachaPurchaseTitle:{fontSize:11,fontWeight:'900',color:'#FFFFFF',textAlign:'center'},
 gachaPurchaseSubtitle:{fontSize:12,fontWeight:'800',color:'#FFFFFF',textAlign:'center'},
 gachaFailure:{color:'#FFE9E9',fontWeight:'800',textAlign:'center',padding:10,backgroundColor:'#6C2828',borderRadius:14},
 gachaModalScreen:{flex:1,backgroundColor:'rgba(0,0,0,0.70)',justifyContent:'center',paddingHorizontal:20},
 gachaRevealCard:{backgroundColor:C.glass,borderRadius:28,padding:18,gap:12,alignItems:'center',borderWidth:2,borderColor:C.accent},
 gachaRevealHeading:{fontSize:20,fontWeight:'900',color:C.text,textAlign:'center'},
 gachaRevealPortrait:{width:'100%',paddingVertical:10,alignItems:'center',borderRadius:24,backgroundColor:C.accentSoft},
 // Kotlin V6Pups portrait, 86dp horizontal entries and locked scrim.
 portraitBadge:{position:'absolute',backgroundColor:'rgba(19,28,32,0.86)',borderRadius:999,padding:3},
 lockedPortraitOverlay:{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:'rgba(0,0,0,0.42)',alignItems:'center',justifyContent:'center'},
 rosterCollectionGroup:{gap:8},
 rosterCollectionRow:{backgroundColor:C.glass,borderRadius:16,padding:12,flexDirection:'row',alignItems:'center',gap:11,borderWidth:1,borderColor:C.glassLine},
 rosterRename:{gap:9},
 // Kotlin V6Shop and PuppyPupCoinShop native card and offer hierarchy.
 shopTopActions:{flexDirection:'row',gap:8},
 shopDiscountLabel:{color:C.accentInk,fontWeight:'800',fontSize:13},
 shopUpgradeCard:{backgroundColor:C.glass,borderRadius:16,padding:13,gap:9,borderWidth:1,borderColor:C.glassLine},
 shopTicketUpgradeCard:{backgroundColor:C.card},
 shopUpgradeHeading:{flexDirection:'row',alignItems:'center',gap:10},
 shopUpgradeFooter:{flexDirection:'row',alignItems:'center',gap:8,justifyContent:'space-between'},
 shopRarity:{fontSize:12,fontWeight:'800',color:C.gold,maxWidth:90,textAlign:'right'},
 shopAccessoryRow:{flexDirection:'row',alignItems:'center',padding:12,borderRadius:16,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,gap:8},
 pupCoinBalance:{borderRadius:18,backgroundColor:C.accentSoft,padding:14,gap:5,borderWidth:1,borderColor:C.glassLine},
 prestigeCenterTitle:{fontSize:21,fontWeight:'900',color:C.text},
 prestigeProgressTrack:{height:7,backgroundColor:C.line,borderRadius:8,overflow:'hidden'},
 prestigeSkillCard:{backgroundColor:C.glass,borderRadius:16,padding:12,gap:7,borderWidth:1,borderColor:C.glassLine},
 // Skill tree (Stage 2): branch groups render as vertical chains; a short
 // connector bar links each node to the one before it in its chain.
 treeBranchGroup:{gap:9},
 treeBranchTitle:{fontSize:15,fontWeight:'800',color:C.text,marginTop:4},
 treeChainItem:{gap:0},
 treeConnector:{width:4,height:12,marginLeft:41,backgroundColor:C.line,borderRadius:2},
 treeLockedNote:{fontSize:12,fontWeight:'700',color:C.gold},
 treeNodeLocked:{opacity:.55},
 treeCapstoneCard:{borderColor:C.gold},
 // Skill tree (Stage 4): visual node graph on the Prestige screen — a hub
 // over four branch panels in a horizontally scrolling canvas. Nodes are
 // circles with rank badges; links are rotated bars (see TreeLink).
 treePointsRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:9},
 treePointsText:{fontSize:13,fontWeight:'900',letterSpacing:0.5,color:C.gold},
 treeHub:{width:60,height:60,borderRadius:30,borderWidth:2,borderColor:C.gold,backgroundColor:C.card,alignItems:'center',justifyContent:'center'},
 treeHubLabel:{fontSize:12,fontWeight:'900',letterSpacing:1.5,color:C.text},
 treePanel:{borderWidth:1,borderRadius:18,backgroundColor:C.glass,padding:9,gap:2},
 treePanelHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:6,paddingTop:2},
 treePanelTitle:{fontSize:14,fontWeight:'800'},
 treeNode:{alignItems:'center',justifyContent:'center',backgroundColor:C.card},
 treeNodeSelected:{borderColor:C.text,borderWidth:3,boxShadow:C.glow},
 treeNodeLock:{position:'absolute',top:-6,left:-6,fontSize:13},
 treeRankBadge:{position:'absolute',bottom:-6,right:-8,backgroundColor:C.card,borderWidth:1,borderColor:C.glassLine,borderRadius:999,paddingHorizontal:5,paddingVertical:1},
 treeRankBadgeText:{fontSize:10,fontWeight:'800',color:C.text},
 // Shop chains keep their cards (Stage 4 restyle): the upgrade icon sits
 // in a branch-colored circular medallion with an owned-count badge, the
 // same visual language as the Prestige node graph.
 shopMedallion:{width:54,height:54,borderRadius:27,borderWidth:2,backgroundColor:C.card,alignItems:'center',justifyContent:'center'},
 shopMedallionBadge:{position:'absolute',bottom:-5,right:-6,backgroundColor:C.card,borderWidth:1,borderColor:C.glassLine,borderRadius:999,paddingHorizontal:5,paddingVertical:1},
 // Kotlin V6CareAndDaily: two-column action rows, 125dp portrait, 6dp meter tracks.
 careIdentity:{flexDirection:'row',alignItems:'center',gap:14},
 careBond:{fontSize:14,color:C.accentInk,fontWeight:'800'},
 careMeters:{gap:V6_CARE_LAYOUT.careMeterSpacing},
 careMeter:{backgroundColor:C.glass,padding:V6_CARE_LAYOUT.careMeterPadding,borderRadius:14,gap:5},
 careMeterTrack:{width:'100%',height:V6_CARE_LAYOUT.careMeterHeight,backgroundColor:C.line,borderRadius:10,overflow:'hidden'},
 careMeterFill:{height:'100%',borderRadius:10,backgroundColor:C.accent},
 careActionRow:{flexDirection:'row',gap:V6_CARE_LAYOUT.careActionSpacing},
 careRewardNote:{borderRadius:18,backgroundColor:C.accentSoft,padding:12,gap:5},
 careStreakBanner:{flexDirection:'row',alignItems:'center',gap:10,padding:16,borderRadius:V6_CARE_LAYOUT.dailyStreakRadius,backgroundColor:C.accentSoft},
 careStreakTitle:{fontSize:22,fontWeight:'900',color:C.text},
 careDailyGift:{flexDirection:'row',alignItems:'center',gap:10,padding:14,backgroundColor:C.glass,borderRadius:17},
 careParkCard:{flexDirection:'row',alignItems:'center',gap:10,padding:14,backgroundColor:C.glass,borderRadius:17},
 // Kotlin V6 source: PuppyClickerV6Activity.kt and PuppyMainScreensRevamp.kt.
 gamePage:{gap:10},
 pageHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,paddingBottom:2},
 pageTitle:{fontSize:27,fontWeight:'900',letterSpacing:-0.5,color:C.text},
 pageSubtitle:{fontSize:14,color:C.muted,marginTop:2},
 needsRow:{flexDirection:'row',gap:6},
 needPill:{flex:1,minWidth:0,backgroundColor:C.glass,borderRadius:V6_PLAY_LAYOUT.needRadius,paddingVertical:5,paddingHorizontal:6,gap:2},
 needMeterTrack:{width:'100%',height:V6_PLAY_LAYOUT.needMeterHeight,backgroundColor:C.card,borderRadius:4,overflow:'hidden'},
 needMeterFill:{height:'100%',backgroundColor:C.accent,borderRadius:4},
 needPillLow:{backgroundColor:C.dark?'#431F26':'#FFE3E8'},
 needPillText:{fontSize:12,fontWeight:'800',color:C.text},
 tapStage:{backgroundColor:C.accentSoft,borderRadius:V6_PLAY_LAYOUT.stageRadius,alignItems:'center',justifyContent:'center',overflow:'hidden',position:'relative'},
 puppyCircle:{backgroundColor:C.glass,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 tapLabel:{position:'absolute',bottom:V6_PLAY_LAYOUT.stageBottomLabelInset,alignSelf:'center',backgroundColor:C.glass,borderRadius:18,paddingHorizontal:14,paddingVertical:8,maxWidth:'95%'},
 tapLabelText:{fontSize:14,fontWeight:'800',textAlign:'center',color:C.text},
 menuShortcuts:{flexDirection:'row',gap:6,paddingTop:8},
 quickActionRow:{flexDirection:'row',gap:6},
 quickAction:{flex:1,minWidth:0,minHeight:74,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,borderRadius:18,paddingHorizontal:4,paddingVertical:6,justifyContent:'center',alignItems:'center',gap:3},
 quickActionIcon:{fontSize:21},
 quickActionTitle:{fontSize:12,color:C.text,fontWeight:'800',textAlign:'center'},
 quickActionDescription:{fontSize:10,color:C.muted,textAlign:'center'},
 filterRow:{flexDirection:'row',gap:6,marginVertical:3},
 filterChip:{flex:1,minWidth:0,borderRadius:12,borderWidth:1,borderColor:C.glassLine,backgroundColor:C.glass,paddingHorizontal:4,paddingVertical:11,alignItems:'center',justifyContent:'center'},
 filterChipSelected:{backgroundColor:C.accentSoft,borderColor:C.accent},
 filterText:{color:C.muted,fontWeight:'700',fontSize:12,textAlign:'center'},
 filterTextSelected:{color:C.accentInk},
 activePuppy:{flexDirection:'row',alignItems:'center',gap:12,padding:12,backgroundColor:C.glass,borderRadius:18,borderWidth:1,borderColor:C.glassLine},
 sectionTitle:{fontSize:17,fontWeight:'800',color:C.text,marginTop:6},
 upgradeCard:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:C.glass,borderRadius:18,borderWidth:1,borderColor:C.glassLine,paddingHorizontal:12,paddingVertical:16,gap:8},

 root:{flex:1,backgroundColor:C.bg,paddingTop:StatusBar.currentHeight||0},
 text:{fontSize:14,color:C.text},muted:{color:C.muted},small:{fontSize:12},tiny:{fontSize:10,color:C.muted},tinyCenter:{fontSize:10,color:C.muted,textAlign:'center'},
 center:{textAlign:'center',fontSize:12},heading:{fontSize:17,fontWeight:'800',letterSpacing:0.25},brand:{fontSize:17,fontWeight:'900',letterSpacing:0.8},value:{fontWeight:'800'},itemName:{fontWeight:'700',fontSize:14},
 topBar:{height:44,paddingHorizontal:8,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:4,backgroundColor:C.glass},
 topTitles:{flex:1,gap:2},guestTag:{fontSize:10,fontWeight:'800',color:C.gold,backgroundColor:C.dark?'#352B13':'#FFF0C7',paddingVertical:6,paddingHorizontal:8,borderRadius:8,overflow:'hidden'},
 scroll:{flex:1},content:{padding:14,paddingBottom:30,width:'100%',alignSelf:'center',gap:12},
 card:{backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,borderRadius:20,padding:15,gap:10},
 cardTitle:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'},
 wallet:{flexDirection:'row',backgroundColor:C.glass,borderColor:C.glassLine,borderWidth:1,borderRadius:20,paddingHorizontal:6,paddingVertical:9,alignItems:'center'},
 walletCell:{flex:1,minWidth:0,alignItems:'center',justifyContent:'center',gap:3,paddingHorizontal:2},
 walletEmoji:{fontSize:17,lineHeight:21,textAlign:'center'},
 walletLabel:{fontSize:11,color:C.muted,textAlign:'center',flexShrink:1},
 walletNumber:{fontSize:15,fontWeight:'900',color:C.text,textAlign:'center',flexShrink:1},
 bigTap:{alignItems:'center',justifyContent:'center',backgroundColor:C.accentSoft,borderRadius:26,minHeight:286,padding:12,gap:8,borderWidth:1,borderColor:'#23516A'},
 portrait:{backgroundColor:'transparent',alignItems:'center',justifyContent:'center'},
 tapCaption:{fontSize:13,color:C.accentInk,fontWeight:'800',letterSpacing:0.5},
 statsRow:{flexDirection:'row',justifyContent:'space-between'},
 meter:{gap:4},meters:{gap:10},
 track:{height:8,backgroundColor:C.dark?'#2B3140':'#D5D9E2',borderRadius:8,overflow:'hidden'},fill:{height:'100%',borderRadius:8},
 pair:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:9},actions:{flexDirection:'row',gap:7,flexWrap:'wrap',alignItems:'center'},
 actionGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:12},half:{width:'47.5%',gap:4},
 button:{backgroundColor:C.accent,borderRadius:11,minHeight:40,paddingHorizontal:12,paddingVertical:10,alignItems:'center',justifyContent:'center',flexGrow:1},
 buttonSecondary:{backgroundColor:C.card,borderWidth:1,borderColor:C.glassLine},buttonDisabled:{opacity:0.4},buttonCompact:{minHeight:36,paddingHorizontal:9,paddingVertical:7,flexGrow:0},
 buttonDanger:{borderColor:C.danger},buttonText:{fontWeight:'800',fontSize:12,textAlign:'center',color:C.onAccent},
 shopItem:{paddingTop:10,borderTopWidth:1,borderColor:C.glassLine,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 shopLabel:{flex:1,gap:3},roster:{flexDirection:'row',flexWrap:'wrap',gap:8,justifyContent:'space-between'},
 rosterPup:{width:'31%',alignItems:'center',gap:4,backgroundColor:C.card,padding:7,borderRadius:13,borderWidth:1,borderColor:C.glassLine},
 rosterSelected:{borderColor:C.accent},wager:{backgroundColor:C.card,padding:10,borderRadius:10,borderWidth:1,borderColor:C.glassLine},wagerSelected:{borderColor:C.accent,backgroundColor:C.accentSoft},
 notice:{padding:10,paddingHorizontal:16,backgroundColor:C.accentSoft},
 playBannerOverlay:{position:'absolute',top:96,left:0,right:0,zIndex:40},
 playBannerOverlayDesktop:{top:12,left:14,right:14},
 playAlertStack:{position:'absolute',left:8,right:8,bottom:76,zIndex:60,gap:8},
 playAlertStackDesktop:{left:'auto',right:16,bottom:16,width:420,maxWidth:'90%'},
 noticeToast:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48,paddingVertical:8,paddingHorizontal:14,backgroundColor:C.card,borderWidth:1,borderColor:C.glassLine,borderRadius:16,boxShadow:'0 12px 32px rgba(0,0,0,0.45)'},
 noticeToastText:{flex:1,minWidth:0},
 noticeDismiss:{width:44,height:44,marginRight:-10,alignItems:'center',justifyContent:'center'},
 fairplayBanner:{backgroundColor:'rgba(39,52,73,0.97)',borderColor:'#7358b8'},
 fairplayBannerRestricted:{backgroundColor:'#433040',borderBottomColor:'#d79a5d'},
 fairplayTitle:{fontSize:12,fontWeight:'800',color:'#eaf8ff'},
 fairplayMessage:{fontSize:11,color:'#d3d9e8',marginTop:2},
 fairplayRefresh:{borderWidth:1,borderColor:'#669cad',borderRadius:999,paddingVertical:7,paddingHorizontal:11},
 fairplayRefreshText:{color:'#a8f3ff',fontSize:11,fontWeight:'700'},
 bottomBar:{flexDirection:'row',paddingTop:8,paddingBottom:8,backgroundColor:C.glass,borderTopWidth:1,borderTopColor:C.glassLine},
 tab:{flex:1,alignItems:'center',justifyContent:'center',paddingVertical:6,borderRadius:10,gap:3},
 tabSelected:{backgroundColor:C.accentSoft},gachaTabPortrait:{width:28,height:28,borderRadius:14,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine},gachaTabMachine:{width:25,height:25},tabEmoji:{fontSize:18},tabLabel:{fontSize:10,fontWeight:'800',color:C.muted},
 input:{borderWidth:1,borderColor:C.glassLine,backgroundColor:C.card,borderRadius:10,padding:10,fontSize:15,color:C.text},
 back:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'},
 restoredRoster:{gap:12,width:'100%'},
 rosterOutline:{minHeight:40,borderRadius:999,borderWidth:1,borderColor:C.glassLine,paddingHorizontal:14,paddingVertical:9,alignItems:'center',justifyContent:'center'},
 rosterControlText:{fontSize:13,fontWeight:'600',color:C.muted},rosterActionText:{fontSize:13,fontWeight:'600',color:C.accentInk},
 rosterStatus:{flex:1,minHeight:44,borderRadius:14,borderWidth:1,borderColor:C.glassLine,paddingHorizontal:14,alignItems:'center',justifyContent:'center'},
 rosterCategory:{minHeight:40,paddingHorizontal:16,borderRadius:14,borderWidth:1,borderColor:C.glassLine,justifyContent:'center'},
 rosterSearch:{minHeight:50,borderRadius:999,borderWidth:1,borderColor:C.glassLine,color:C.text,paddingHorizontal:18,fontSize:15,backgroundColor:C.glass},
 restoredSelectedPanel:{backgroundColor:C.accentSoft,borderRadius:24,borderWidth:1,borderColor:C.accent,padding:16,gap:12,marginVertical:4,boxShadow:'0 0 20px rgba(0,229,255,0.2)'},
 restoredSelectedRow:{flexDirection:'row',gap:12,alignItems:'center'},rosterSelectedName:{fontSize:22,fontWeight:'700'},rosterMeta:{fontSize:12,color:C.muted,fontWeight:'500'},
 rosterCurrent:{fontSize:12,color:C.accentInk,fontWeight:'600',marginTop:5},
 restoredRosterTile:{minWidth:0,alignItems:'center',paddingHorizontal:10,paddingVertical:18,gap:6,borderRadius:22,borderWidth:1,borderColor:C.glassLine,backgroundColor:C.glass},
 rosterTileName:{fontSize:16,fontWeight:'700',textAlign:'center',maxWidth:'100%'},rosterGroupBadge:{maxWidth:'100%',borderRadius:999,backgroundColor:'#352E51',paddingHorizontal:12,paddingVertical:4},
 pageTitle:{fontSize:30,fontWeight:'700',letterSpacing:-0.5,color:C.text},pageSubtitle:{fontSize:14,color:C.muted,marginTop:5},
 topBar:{minHeight:76,paddingHorizontal:18,paddingVertical:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8,backgroundColor:C.glass,borderBottomWidth:1,borderColor:C.glassLine},
 brand:{fontSize:22,fontWeight:'700'},card:{backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,borderRadius:22,padding:18,gap:12,boxShadow:C.glow,...C.glowShadow},
 button:{backgroundColor:C.accent,borderRadius:999,minHeight:46,paddingHorizontal:18,paddingVertical:12,alignItems:'center',justifyContent:'center',flexGrow:1,boxShadow:C.glow,...C.glowShadow},
 buttonSecondary:{backgroundColor:'transparent',borderWidth:1,borderColor:C.accent},buttonCompact:{minHeight:40,paddingHorizontal:14,paddingVertical:9,flexGrow:0},buttonText:{fontWeight:'600',fontSize:15,textAlign:'center',color:C.onAccent},
 bottomBar:{flexDirection:'row',flexShrink:0,minHeight:58,paddingTop:3,paddingBottom:4,paddingHorizontal:3,backgroundColor:C.glass,borderTopWidth:1,borderTopColor:C.glassLine,gap:1,alignItems:'stretch',overflow:'visible'},tab:{flex:1,minWidth:0,flexShrink:1,alignItems:'center',justifyContent:'center',paddingHorizontal:0,paddingVertical:2,borderRadius:14,gap:1,overflow:'visible'},tabEmoji:{fontSize:19,lineHeight:23},tabLabel:{fontSize:9,lineHeight:12,fontWeight:'700',color:C.muted,textAlign:'center',includeFontPadding:false},
 groupSwitch:{flexDirection:'row',gap:5,paddingHorizontal:10,paddingTop:8,paddingBottom:2},
 groupSwitchChip:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:10,paddingVertical:6,borderRadius:999,borderWidth:1,borderColor:C.glassLine,backgroundColor:C.glass,flexShrink:1,minWidth:0},
 groupSwitchChipSelected:{borderColor:C.accent,backgroundColor:C.accentSoft},
 groupSwitchLabel:{fontSize:12,fontWeight:'800',color:C.muted},
 moreMenu:{gap:10,paddingTop:4},
 moreMenuItem:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,borderRadius:16,padding:14,boxShadow:C.glow},
 moreMenuIcon:{width:44,height:44,borderRadius:22,backgroundColor:C.accentSoft,alignItems:'center',justifyContent:'center'},
 moreMenuTitle:{fontSize:16,fontWeight:'900',color:C.text},
 wallet:{flexDirection:'row',backgroundColor:C.glass,borderColor:C.glassLine,borderWidth:1,borderRadius:22,paddingHorizontal:6,paddingVertical:12,alignItems:'center',boxShadow:C.glow},walletEmoji:{fontSize:20,lineHeight:24,textAlign:'center'},walletNumber:{fontSize:17,fontWeight:'700',color:C.text,textAlign:'center',flexShrink:1},walletLabel:{fontSize:11,color:C.muted,textAlign:'center',flexShrink:1},
 shopUpgradeCard:{backgroundColor:C.glass,borderRadius:22,padding:16,gap:10,borderWidth:1,borderColor:C.glassLine,boxShadow:C.glow},gamePage:{gap:16},dailyGoalCard:{flexDirection:'row',gap:10,padding:14,borderRadius:18,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,alignItems:'flex-start'},
 shopDiscountLabel:{color:C.green,fontWeight:'600',fontSize:13,backgroundColor:'rgba(52,211,153,0.1)',padding:10,borderRadius:12},careMeter:{paddingVertical:5,gap:5},
 filterChip:{flex:1,minWidth:0,borderRadius:14,borderWidth:1,borderColor:C.glassLine,backgroundColor:C.glass,paddingHorizontal:6,paddingVertical:14,alignItems:'center',justifyContent:'center'},input:{borderWidth:1,borderColor:C.glassLine,backgroundColor:C.card,borderRadius:18,padding:14,fontSize:15,color:C.text}

}));
