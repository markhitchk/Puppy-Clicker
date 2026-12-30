import {readGirlMapSync,pickGirlVersionSync,readGirlMapNative,writeGirlMapNative} from '../../../storage/girlVersion.js';
import React,{useEffect,useState} from 'react';
import {Image,Modal,Platform,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors as C,themedStyles} from '../theme.js';
import NeonButton from './NeonButton.jsx';
import GameIcon,{GameEmojiIcon} from './GameIcon.jsx';
import FavoriteHeart from './FavoriteHeart.jsx';
import {UPGRADES,RARITIES} from '../engine/game.js';
import {LEGACY_V6_PUPPIES} from '../engine/rosterV6.js';
import {PUPPY_IMAGES} from '../assets/puppies.js';
import {usePuppyRarity} from '../../../hooks/usePuppyRarity.js';
import {rarityLabels,rarityOrder,unlockText,transferText} from '../../../lib/puppyRarity.js';
import {useBoundState,nativeBoundEnabled} from '../../../hooks/useBoundState.js';

/**
 * React Native port of the website InventoryScreen's in-game (origin="play")
 * variant: same sections, counts, filters and read-only content, rendered
 * with RN primitives so the Backpack works on web and Android from one
 * implementation. The website account page keeps using the DOM
 * InventoryScreen (src/pages/InventoryScreen.jsx), which also loads its own
 * verified cloud save; this component renders the live game state it is
 * handed by the shared game tree.
 */
const numeric=value=>Number.isFinite(Number(value))?Math.max(0,Math.trunc(Number(value))):0;
const number=value=>numeric(value).toLocaleString('en-US');
const currencies=[
 ['fa-cookie','Treats','treats'],
 ['fa-bone','Bones','bones'],
 ['fa-coins','Pup Coins','pupCoins'],
 ['fa-paw','Casino Chips','casinoChips']
];
const accessoryIcons={Bandana:'fa-shirt',Bow:'fa-ribbon',Crown:'fa-crown'};
// Ticket dot colors match the rarity hues the emoji circles used.
const rarityDotColors={COMMON:'#e8e8e8',UNCOMMON:'#3ddc84',RARE:'#3d9bdc',EPIC:'#b45ce0',LEGENDARY:'#f2c94c'};
const sections=[
 ['puppies','fa-dog','Puppies'],
 ['accessories','fa-ribbon','Accessories'],
 ['tickets','fa-ticket','Tickets'],
 ['upgrades','fa-arrow-up','Upgrades'],
 ['wallet','fa-cookie','Wallet']
];
const sortOptions=[['roster','Roster order'],['rarity','Rarity'],['name','Name A–Z'],['favorites','Favorites first']];
const puppyInfo=new Map(LEGACY_V6_PUPPIES.map(p=>[p.id,p]));
const puppyGroup=p=>p.groupTitle||(p.groupId==='creator'?'Community Creations':p.groupId==='test'||p.id.startsWith('test_')?'Test Puppies':
 p.groupId==='v2'||p.id.startsWith('v2_')&&p.id!=='v2_discord_pup'?'V2 Puppies':
 p.id==='v2_discord_pup'?'Community':'V1 Puppies');
const puppyDisplay=(p,game)=>game.puppyNames?.[p.id]||(p.id===game.puppyStyle?game.puppyName:p.name);
const nativeId=p=>p.assetId||(p.groupId==='v1'?'v1_'+p.id:p.id);
const artworkUri=(p,girlMap={})=>{
 // Girl variant: same device-local choice as the details dialogs
 // ('pup-girl-version' map by puppy id, default Boy). Girl PNGs are
 // already transparent, so no transparent rewrite applies to them.
 if(p.girlImage&&girlMap[p.id]==='girl')return p.girlImage;
 const image=PUPPY_IMAGES[p.id]?.uri||p.image||'';
 return image.replace(/^\/assets\/(v1|v2)\//,'/assets/transparent/$1/');
};
const loadGirlMap=()=>Platform.OS==='web'?readGirlMapSync():{};
const saveGirlChoice=(id,version)=>{
 if(Platform.OS==='web'){pickGirlVersionSync(id,version);return;}
 readGirlMapNative(AsyncStorage).then(m=>writeGirlMapNative(AsyncStorage,{...m,[id]:version})).catch(()=>{});
};

function FilterSelect({label,value,options,onSelect}){
 const [open,setOpen]=useState(false);
 const current=options.find(([id])=>id===value);
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{expanded:open}}
   onPress={()=>setOpen(!open)} style={s.selectButton}>
   <Text style={s.selectText}>{label}: {current?current[1]:value}</Text>
  </Pressable>
  {open?<View style={s.options}>{options.map(([id,text])=><Pressable key={id} accessibilityRole="radio"
   accessibilityState={{checked:value===id}} onPress={()=>{onSelect(id);setOpen(false);}} style={s.option}>
   <Text style={s.optionText}>{text}{value===id?<> <GameIcon name="fa-check" size={12}/></>:''}</Text></Pressable>)}</View>:null}
 </>;
}

function PuppyArtwork({puppy,size,girlMap}){
 const uri=artworkUri(puppy,girlMap);
 if(!uri)return <GameIcon name="fa-paw" size={size*0.5}/>;
 return <Image source={{uri}} resizeMode="contain" accessibilityLabel={puppy.name+' artwork'} style={{width:size,height:size}}/>;
}

function InventoryPuppyDetails({puppy,game,onClose,girlMap,onPickGirl}){
 const insets=useSafeAreaInsets();
 if(!puppy)return null;
 const name=puppyDisplay(puppy,game);
 const current=game.puppyStyle===puppy.id;
 const favorite=Array.isArray(game.favoritePuppies)&&game.favoritePuppies.includes(puppy.id);
 const personality=puppy.personality,funFact=puppy.funFact||puppy.fun_fact,favoriteThing=puppy.favorite||puppy.favorite_thing;
 return <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
  <View style={[s.scrim,{paddingTop:insets.top+12,paddingBottom:insets.bottom+12}]}>
   <View accessibilityViewIsModal style={s.panel}>
    <View style={s.panelHeader}><Text style={s.panelHeading}>Puppy Details</Text>
     <Pressable accessibilityRole="button" accessibilityLabel="Close puppy details" onPress={onClose} style={s.close}>
      <Text style={s.cross}>×</Text></Pressable></View>
    <ScrollView contentContainerStyle={s.panelContent} keyboardShouldPersistTaps="handled">
     <View style={s.identity}>
      <PuppyArtwork puppy={puppy} size={104} girlMap={girlMap}/>
      <View style={{flex:1,gap:5,minWidth:0}}>
       <Text style={s.name}>{name}</Text>
       <Text style={s.muted}>{nativeId(puppy)}</Text>
       <View style={s.pills}>
        <View style={s.pill}><Text style={s.pillText}>{puppyGroup(puppy)}</Text></View>
        <View style={s.pill}><Text style={s.pillText}>{rarityLabels[puppy.rarity]||'Rarity unavailable'}</Text></View>
        <View style={s.pill}><Text style={s.pillText}>{current?'Current':'Owned'}</Text></View>
        {favorite?<View style={s.favoriteChip}><FavoriteHeart favorite size={18} reducedMotion={Boolean(game.reducedMotion||game.animatedUi===false||game.performancePreset==='battery_saver')}/><Text style={s.favoriteChipText}>Favorite</Text></View>:null}
       </View>
      </View>
     </View>
     <Text style={s.sectionBody}>{unlockText(puppy.rarity?puppy:null)}</Text>
     {transferText(puppy.rarity?puppy:null,puppy.copyState)?<Text style={s.sectionBody}>{puppy.copyState?.bound?<><GameIcon name="fa-lock" size={12}/> </>:null}{transferText(puppy.rarity?puppy:null,puppy.copyState)}</Text>:null}
     {puppy.girlImage?<View style={s.badges}>
      {['boy','girl'].map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:(girlMap?.[puppy.id]==='girl')===(v==='girl')}}
       accessibilityLabel={'Show '+v+' version'} onPress={()=>onPickGirl?.(puppy.id,v)}
       style={[s.pill,(girlMap?.[puppy.id]==='girl')===(v==='girl')&&s.pillSelected]}>
       <Text style={s.pillText}>{v==='girl'?'Girl':'Boy'}</Text></Pressable>)}
     </View>:null}
     {puppy.description?<View style={s.section}><Text style={s.sectionHeading}>About</Text>
      <Text style={s.sectionBody}>{puppy.description}</Text></View>:null}
     {personality?<View style={s.section}><Text style={s.sectionHeading}>Personality</Text>
      <Text style={s.sectionBody}>{personality}</Text></View>:null}
     {funFact?<View style={s.section}><Text style={s.sectionHeading}>Fun fact</Text>
      <Text style={s.sectionBody}>{funFact}</Text></View>:null}
     {favoriteThing?<View style={s.section}><Text style={s.sectionHeading}>Favorite thing</Text>
      <Text style={s.sectionBody}>{favoriteThing}</Text></View>:null}
     <Pressable accessibilityRole="button" accessibilityLabel="Done" onPress={onClose} style={s.primary}>
      <Text style={s.primaryText}>Done</Text></Pressable>
    </ScrollView>
   </View>
  </View>
 </Modal>;
}

export default function GameInventoryScreen({game,registry,account}){
 const [selected,setSelected]=useState('puppies');
 const [search,setSearch]=useState('');
 const [rarityFilter,setRarityFilter]=useState('all');
 const [sort,setSort]=useState('roster');
 const [detailsId,setDetailsId]=useState(null);
 const [girlMap,setGirlMap]=useState(loadGirlMap);
 useEffect(()=>{if(Platform.OS==='web')return;let alive=true;
  readGirlMapNative(AsyncStorage).then(m=>{if(alive)setGirlMap(m);}).catch(()=>{});
  return()=>{alive=false;};},[]);
 const pickGirl=(id,version)=>{saveGirlChoice(id,version);setGirlMap(m=>({...m,[id]:version}));};
 const catalog=usePuppyRarity();
 const boundState=useBoundState(nativeBoundEnabled(account));
 if(!game)return null;
 const roster=registry?.items||[];
 const ownedIds=[...new Set(Array.isArray(game.unlockedPuppies)?game.unlockedPuppies:[])].filter(id=>typeof id==='string');
 const knownPuppies=roster.filter(pup=>ownedIds.includes(pup.id)).map(pup=>{
  const row=catalog.rows.find(item=>item.puppy_id===pup.id);
  const legacy=puppyInfo.get(pup.id);
  return {...pup,...row,description:legacy?.description||pup.description,
   copyState:boundState.puppies[pup.id]||null,
   emoji:legacy?.emoji||'🐾',current:pup.id===game.puppyStyle,
   favorite:game.favoritePuppies?.includes(pup.id)||false};
 });
 const otherPuppies=ownedIds.filter(id=>!roster.some(pup=>pup.id===id));
 const accessories=[...new Set(Array.isArray(game.ownedAccessories)?game.ownedAccessories:[])].filter(name=>typeof name==='string'&&name!=='None');
 const purchasedUpgrades=UPGRADES.filter(upgrade=>numeric(game.upgrades?.[upgrade.id])>0);
 const filter=search.trim().toLowerCase();
 const visiblePuppies=knownPuppies.filter(pup=>
  (rarityFilter==='all'||pup.rarity===rarityFilter)&&
  (pup.name+' '+(game.puppyNames?.[pup.id]||'')+' '+pup.id+' '+puppyGroup(pup)).toLowerCase().includes(filter))
  .sort((a,b)=>sort==='name'?puppyDisplay(a,game).localeCompare(puppyDisplay(b,game)):
   sort==='rarity'?(rarityOrder.indexOf(b.rarity)-rarityOrder.indexOf(a.rarity)):
   sort==='favorites'?Number(game.favoritePuppies?.includes(b.id))-Number(game.favoritePuppies?.includes(a.id)):
   a.number-b.number);
 const visibleOther=rarityFilter==='all'?otherPuppies.filter(id=>id.toLowerCase().includes(filter)):[];
 const counts={puppies:ownedIds.length,accessories:accessories.length,tickets:RARITIES.reduce((n,r)=>n+numeric(game.ticketInventory?.[r]),0),upgrades:purchasedUpgrades.length,wallet:4};
 const inspectedPuppy=detailsId?knownPuppies.find(p=>p.id===detailsId):null;
 return <View testID="pup-inventory" style={s.root}>
  <Text style={s.eyebrow}><GameIcon name="fa-suitcase" size={11}/> PUP ACCOUNT COLLECTION</Text>
  <Text style={s.mutedText}>Your owned puppies, items and balances from your protected game progress.</Text>
  <View style={s.stats} accessibilityLabel="Inventory totals">
   {[['fa-dog','Puppies',ownedIds.length],['fa-ribbon','Accessories',accessories.length],['fa-ticket','Tickets',counts.tickets],['fa-arrow-up','Upgrade types',purchasedUpgrades.length]].map(([icon,label,value])=>
    <View key={label} style={s.stat}><Text style={s.statLabel}><GameIcon name={icon} size={11}/> {label}</Text><Text style={s.statValue}>{number(value)}</Text></View>)}
  </View>
  <View style={s.tabs} accessibilityLabel="Inventory categories">
   {sections.map(([id,icon,label])=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:selected===id}}
    onPress={()=>setSelected(id)} style={[s.tab,selected===id&&s.tabSelected]}>
    <Text style={[s.tabText,selected===id&&s.tabTextSelected]}><GameIcon name={icon} size={13}/> {label}</Text>
    <Text style={[s.tabCount,selected===id&&s.tabTextSelected]}>{number(counts[id])}</Text></Pressable>)}
  </View>
  {selected==='puppies'?<>
   <Text style={s.sectionTitle}><GameIcon name="fa-dog" size={16}/> Puppy collection</Text>
   <Text style={s.mutedText}>Only puppies owned by this Pup Account. Switch puppies in the game Roster.</Text>
   <TextInput accessibilityLabel="Search inventory puppies" placeholder="Name or asset ID…" placeholderTextColor={C.muted}
    value={search} onChangeText={setSearch} maxLength={64} style={s.search}/>
   <FilterSelect label="Rarity" value={rarityFilter} onSelect={setRarityFilter}
    options={[['all','All rarities'],...rarityOrder.map(k=>[k,rarityLabels[k]]) ]}/>
   <FilterSelect label="Sort" value={sort} onSelect={setSort} options={sortOptions}/>
   {catalog.error?<Text accessibilityRole="alert" style={s.notice}>Rarity catalog is temporarily unavailable; your owned puppies are still shown without guessed rarity labels.</Text>:null}
   <Text accessibilityLiveRegion="polite" style={s.mutedText}>{visiblePuppies.length+visibleOther.length} of {ownedIds.length} owned puppies</Text>
   {visiblePuppies.length||visibleOther.length?<View style={s.grid}>
    {visiblePuppies.map(pup=>{
     const name=puppyDisplay(pup,game),current=game.puppyStyle===pup.id;
     return <Pressable key={pup.id} accessibilityRole="button" accessibilityLabel={'View '+name+' puppy details'}
      onPress={()=>setDetailsId(pup.id)} style={s.card}>
      <PuppyArtwork puppy={pup} size={76} girlMap={girlMap}/>
      <Text numberOfLines={1} style={s.cardName}>{name}</Text>
      <Text numberOfLines={1} style={s.cardMeta}>{puppyGroup(pup)}</Text>
      <Text style={s.cardMeta}>{rarityLabels[pup.rarity]||'Rarity unavailable'}</Text>
      <View style={s.badges}>
       <View style={s.pill}><Text style={s.pillText}>Owned</Text></View>
       {current?<View style={s.pill}><Text style={s.pillText}>Current</Text></View>:null}
       {pup.copyState?.bound?<View style={s.pill}><Text style={s.pillText}><GameIcon name="fa-lock" size={10}/> Account-bound</Text></View>:null}
       <View style={{opacity:pup.favorite?1:0}}><FavoriteHeart favorite={Boolean(pup.favorite)} size={18} reducedMotion={Boolean(game.reducedMotion||game.animatedUi===false||game.performancePreset==='battery_saver')}/></View>
      </View>
     </Pressable>;
    })}
    {visibleOther.map(id=><View key={id} style={s.unknownRow}>
     <GameIcon name="fa-paw" size={30}/>
     <View style={{flex:1,minWidth:0}}>
      <Text style={s.itemName}>{game.puppyNames?.[id]||id.replaceAll('_',' ')}</Text>
      <Text style={s.mutedText}>Owned puppy · artwork and rarity unavailable</Text>
     </View>
     <View style={s.pill}><Text style={s.pillText}>Owned</Text></View>
    </View>)}
   </View>:<View style={s.empty}>
    <Text style={s.mutedText}>No owned puppies match these filters.</Text>
    <NeonButton variant="secondary" title="Reset filters" accessibilityLabel="Reset filters" onPress={()=>{setSearch('');setRarityFilter('all');setSort('roster');}} style={s.secondaryBtn} textStyle={s.secondaryBtnText}/>
   </View>}
  </>:null}
  {selected==='accessories'?<>
   <Text style={s.sectionTitle}><GameIcon name="fa-ribbon" size={16}/> Accessories</Text>
   <Text style={s.mutedText}>Purchased accessories are permanent. Equip them in the game Shop.</Text>
   {accessories.length?<View style={s.items}>
    {accessories.map(name=><View key={name} style={s.itemRow}>
     <GameIcon name={accessoryIcons[name]||"fa-gift"} size={20}/>
     <View style={{flex:1,minWidth:0}}><Text style={s.itemName}>{name}</Text><Text style={boundState.accessories[name]?.bound?s.boundText:s.mutedText}>{boundState.accessories[name]?.bound?'Account-bound · Bought on Ko-fi · Can\'t be traded or gifted':'Owned permanently'}</Text></View>
     <View style={s.pill}><Text style={s.pillText}>{game.accessory===name?'Equipped':'Owned'}</Text></View>
    </View>)}
   </View>:<Text style={s.mutedText}>No purchased accessories yet. Visit the Shop to collect some.</Text>}
  </>:null}
  {selected==='tickets'?<>
   <Text style={s.sectionTitle}><GameIcon name="fa-ticket" size={16}/> Upgrade tickets</Text>
   <Text style={s.mutedText}>Ticket colors match their rarity. Spend them on eligible Shop upgrades.</Text>
   <View style={s.items}>
    {RARITIES.map(rarity=><View key={rarity} style={s.itemRow}>
     <GameIcon name="fa-circle" size={18} color={rarityDotColors[rarity]}/>
     <View style={{flex:1,minWidth:0}}><Text style={s.itemName}>{rarity.charAt(0)+rarity.slice(1).toLowerCase()} ticket</Text>
      <Text style={s.mutedText}>{rarityLabels[rarity.toLowerCase()]}</Text></View>
     <Text style={s.itemValue}>×{number(game.ticketInventory?.[rarity])}</Text>
    </View>)}
   </View>
  </>:null}
  {selected==='upgrades'?<>
   <Text style={s.sectionTitle}><GameIcon name="fa-arrow-up" size={16}/> Purchased upgrades</Text>
   <Text style={s.mutedText}>Only purchased upgrade levels, not Shop offers.</Text>
   {purchasedUpgrades.length?<View style={s.items}>
    {purchasedUpgrades.map(upgrade=><View key={upgrade.id} style={s.itemRow}>
     <GameEmojiIcon emoji={upgrade.emoji} size={20}/>
     <View style={{flex:1,minWidth:0}}><Text style={s.itemName}>{upgrade.name}</Text>
      <Text style={s.mutedText}>{upgrade.description}</Text>
      {upgrade.rarity?<Text style={s.mutedText}>{rarityLabels[upgrade.rarity.toLowerCase()]}</Text>:null}</View>
     <Text style={s.itemValue}>Lv. {number(game.upgrades[upgrade.id])}</Text>
    </View>)}
   </View>:<Text style={s.mutedText}>You haven't purchased any upgrades yet.</Text>}
  </>:null}
  {selected==='wallet'?<>
   <Text style={s.sectionTitle}><GameIcon name="fa-cookie" size={16}/> Wallet</Text>
   <Text style={s.mutedText}>Current protected game balances. Viewing inventory never changes them.</Text>
   <View style={s.items}>
    {currencies.map(([icon,label,key])=><View key={key} style={s.itemRow}>
     <GameIcon name={icon} size={20}/>
     <View style={{flex:1,minWidth:0}}><Text style={s.itemName}>{label}</Text><Text style={s.mutedText}>Available balance</Text></View>
     <Text style={s.itemValue}>{number(game[key])}</Text>
    </View>)}
   </View>
  </>:null}
  <Text style={s.footer}><GameIcon name="fa-lock" size={12}/> Read-only inventory · Your protected cloud save remains the source of truth.</Text>
  {inspectedPuppy?<InventoryPuppyDetails puppy={inspectedPuppy} game={game} onClose={()=>setDetailsId(null)} girlMap={girlMap} onPickGirl={pickGirl}/>:null}
 </View>;
}

const s=themedStyles(()=>({
 root:{gap:10,width:'100%'},
 eyebrow:{fontSize:11,fontWeight:'900',letterSpacing:0.7,color:C.muted},
 mutedText:{fontSize:12,color:C.muted},
 boundText:{fontSize:12,lineHeight:17,fontWeight:'700',color:C.text},
 stats:{flexDirection:'row',flexWrap:'wrap',gap:7},
 stat:{flex:1,minWidth:70,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,borderRadius:14,padding:9,gap:2},
 statLabel:{fontSize:11,color:C.muted,fontWeight:'700'},
 statValue:{fontSize:17,fontWeight:'900',color:C.text},
 tabs:{flexDirection:'row',flexWrap:'wrap',gap:6},
 tab:{flexDirection:'row',alignItems:'center',gap:6,minHeight:36,borderRadius:18,borderWidth:1,borderColor:C.muted,paddingHorizontal:11,paddingVertical:5},
 tabSelected:{backgroundColor:'#7B5CFF',borderColor:'#9B85FF'},
 tabText:{fontSize:12,fontWeight:'700',color:C.muted},
 tabTextSelected:{color:C.text},
 tabCount:{fontSize:12,fontWeight:'800',color:C.muted},
 sectionTitle:{fontSize:17,fontWeight:'800',color:C.text,marginTop:4},
 search:{minHeight:48,borderRadius:14,borderWidth:1,borderColor:C.muted,color:C.text,paddingHorizontal:12,fontSize:14},
 selectButton:{minHeight:40,borderRadius:12,borderWidth:1,borderColor:C.muted,paddingHorizontal:11,justifyContent:'center'},
 selectText:{fontSize:12,fontWeight:'700',color:C.muted},
 options:{backgroundColor:C.glass,borderRadius:12,borderColor:C.glassLine,borderWidth:1},
 option:{minHeight:36,padding:8,justifyContent:'center'},
 optionText:{fontSize:13,color:C.text},
 notice:{fontSize:12,color:C.text,backgroundColor:C.accentSoft,borderRadius:10,padding:9},
 grid:{flexDirection:'row',flexWrap:'wrap',gap:7},
 card:{width:'31.8%',minWidth:0,alignItems:'center',paddingHorizontal:5,paddingVertical:8,gap:3,borderRadius:18,borderWidth:1,borderColor:C.glassLine,backgroundColor:C.glass},
 cardName:{fontSize:13,fontWeight:'900',color:C.text,textAlign:'center',maxWidth:'100%'},
 cardMeta:{fontSize:10,color:C.muted,fontWeight:'600',textAlign:'center'},
 badges:{flexDirection:'row',alignItems:'center',gap:4,flexWrap:'wrap',justifyContent:'center'},
 favorite:{fontSize:13,color:'#FF5C9D'},
 unknownRow:{width:'100%',flexDirection:'row',alignItems:'center',gap:9,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,borderRadius:14,padding:9},
 empty:{gap:9,alignItems:'flex-start'},
 items:{gap:7},
 itemRow:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,borderRadius:14,padding:10},
 itemIcon:{fontSize:24},
 itemName:{fontSize:14,fontWeight:'700',color:C.text},
 itemValue:{fontSize:14,fontWeight:'800',color:C.text},
 footer:{fontSize:11,color:C.muted,marginTop:4},
 secondaryBtn:{minHeight:40,borderRadius:20,paddingHorizontal:14,paddingVertical:7},
 secondaryBtnText:{fontSize:13,fontWeight:'800'},
 scrim:{flex:1,justifyContent:'center',paddingHorizontal:16,backgroundColor:'rgba(0,0,0,0.70)'},
 panel:{width:'100%',maxWidth:460,maxHeight:'95%',alignSelf:'center',borderRadius:28,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,boxShadow:C.glow,overflow:'hidden'},
 panelHeader:{paddingHorizontal:20,paddingTop:18,paddingBottom:8,flexDirection:'row',alignItems:'center'},
 panelHeading:{flex:1,color:C.text,fontWeight:'900',fontSize:23},
 close:{width:44,height:44,flexShrink:0,alignItems:'center',justifyContent:'center'},
 cross:{fontSize:26,lineHeight:26,includeFontPadding:false,transform:[{translateY:-1}],textAlign:'center',color:C.text},
 panelContent:{paddingHorizontal:18,paddingBottom:24,gap:14},
 identity:{backgroundColor:C.dark?'#172B35':C.accentSoft,borderRadius:20,padding:12,flexDirection:'row',alignItems:'center',gap:12},
 name:{fontSize:21,fontWeight:'900',color:C.text},
 muted:{fontSize:13,color:C.muted},
 pills:{flexDirection:'row',flexWrap:'wrap',gap:5},
 pill:{borderRadius:22,backgroundColor:C.dark?'#4A4556':'#E6E0EE',paddingHorizontal:10,paddingVertical:5},
 pillSelected:{backgroundColor:C.accentSoft||'#FF5C9D',borderWidth:2,borderColor:C.accent||'#FF5C9D'},
 pillText:{color:C.text,fontSize:12,fontWeight:'800'},
 favoriteChip:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:2,paddingVertical:5},
 favoriteChipText:{color:'#FFD3E4',fontSize:12,fontWeight:'800'},
 section:{backgroundColor:C.dark?'#172B35':C.accentSoft,borderRadius:18,padding:15,gap:8},
 sectionHeading:{color:C.muted,fontSize:16,fontWeight:'900'},
 sectionBody:{color:C.text,fontSize:15,lineHeight:22},
 primary:{minHeight:48,backgroundColor:C.accent,borderRadius:24,alignItems:'center',justifyContent:'center',padding:9},
 primaryText:{color:C.dark?'#071C25':'#FFFFFF',fontSize:16,fontWeight:'900'}
}));
