import {readGirlMapSync,pickGirlVersionSync,readGirlMapNative,writeGirlMapNative} from '../../../storage/girlVersion.js';
import {rarityLabels} from '../../../lib/puppyRarity.js';
import React,{useEffect,useState} from 'react';
import {Modal,Platform,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {colors as C,themedStyles} from '../theme.js';
import NeonButton from './NeonButton.jsx';
import GameIcon from './GameIcon.jsx';
import {suggestPuppyName} from '../../../lib/nameSuggestions.js';

/**
 * Kotlin PuppyRosterDialogSystem parity. A preview owns the Use/Rename
 * confirmation; it never mutates progress without the caller's action.
 */
export default function PuppyDetailsDialog({puppy,visible,onClose,portrait,girlPortrait,assetId,originalName,
 displayName,unlocked,current,favorite,onToggleFavorite,onRetryArtwork,onViewAsset,onClaimFree,onUse,onRename}){
 const insets=useSafeAreaInsets();
 const [mode,setMode]=useState('preview');
 const [name,setName]=useState('');
 useEffect(()=>{if(visible){setMode('preview');setName(displayName||'');}},[visible,puppy?.id,displayName]);
 // Girl version: a variant of this same puppy (same model), not a separate
 // roster entry. Device-local Boy/Girl choice persisted per puppy under
 // 'pup-girl-version' (a JSON map by puppy id) — the same key and shape the
 // web details dialog uses; Boy is the default. Follows the tree's
 // device-local pattern (web localStorage sync, native AsyncStorage).
 const [girl,setGirl]=useState(false);
 useEffect(()=>{if(!visible||!puppy?.girlImage){setGirl(false);return;}
  try{if(Platform.OS==='web'&&typeof localStorage!=='undefined'){setGirl(readGirlMapSync()[puppy.id]==='girl');return;}}catch{}
  let alive=true;readGirlMapNative(AsyncStorage).then(m=>{if(alive)setGirl(m[puppy.id]==='girl');}).catch(()=>{});
  return()=>{alive=false;};},[visible,puppy?.id,puppy?.girlImage]);
 const pickGirl=v=>{setGirl(v);
  if(Platform.OS==='web'){pickGirlVersionSync(puppy.id,v?'girl':'boy');return;}
  readGirlMapNative(AsyncStorage).then(m=>writeGirlMapNative(AsyncStorage,{...m,[puppy.id]:v?'girl':'boy'})).catch(()=>{});};
 if(!puppy)return null;
 const finish=()=>{setMode('preview');onClose?.();};
 const renameValue=name.trim().replace(/\n/g,' ').slice(0,18);
 const webAssetViewer=Platform.OS==='web'&&typeof onViewAsset==='function';
 const freeTest=Platform.OS==='web'&&['test_v1_crash_dummy','test_v2_crash_dummy'].includes(puppy?.id)&&puppy?.rarity==='common'&&puppy?.acquisition==='standard'&&typeof onClaimFree==='function';
 const title=mode==='rename'?'Rename Puppy':mode==='use'?'Use Puppy':unlocked||freeTest?'Puppy Details':'How to Unlock';
 const performUse=()=>{if(!unlocked||current)return;onUse?.(puppy.id);finish();};
 const performRename=()=>{if(!current||!renameValue)return;onRename?.(renameValue);finish();};
 return <Modal visible={Boolean(visible)} transparent statusBarTranslucent navigationBarTranslucent
  animationType="fade" onRequestClose={finish}>
  <View style={[s.scrim,{paddingTop:insets.top+12,paddingBottom:insets.bottom+12}]}>
   <View accessibilityViewIsModal style={s.panel}>
    <View style={s.header}><Text style={s.heading}>{title}</Text>
     <Pressable accessibilityRole="button" accessibilityLabel="Close puppy details" onPress={finish}
      style={s.close}><Text style={s.cross}>×</Text></Pressable></View>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
     <View dataSet={webAssetViewer?{pupDetailHero:'true',rarity:puppy.rarity||'common'}:undefined} style={s.identity}>
      <View style={s.portrait}>{girl&&girlPortrait?girlPortrait:portrait}</View>
      <View style={{flex:1,gap:5,minWidth:0}}>
       <Text style={s.name}>{displayName||originalName}</Text>
       <Text style={s.muted}>{assetId}</Text>
       <View style={s.pills}>
        {webAssetViewer?<><View style={s.pill}><Text style={s.pillText}>{puppy.groupTitle||'Puppies'}</Text></View>
        <View style={s.pill}><Text style={s.pillText}>{rarityLabels[puppy.rarity]||'Legacy owned'}</Text></View></>:
        <View style={s.pill}><Text style={s.pillText}>{puppy.groupTitle||'Puppies'} · {rarityLabels[puppy.rarity]}</Text></View>}
        <View style={s.pill}><Text style={s.pillText}>{current?'Current':unlocked?'Unlocked':<><GameIcon name="fa-lock" size={12}/> Locked</>}</Text></View>
       </View>
      </View>
     </View>
     {puppy.girlImage&&girlPortrait?<View style={s.versionToggle}>
      <Pressable accessibilityRole="button" accessibilityLabel="Show boy version" accessibilityState={{selected:!girl}} onPress={()=>pickGirl(false)} style={[s.versionOption,!girl&&s.versionOptionActive]}><Text style={!girl?s.versionOptionActiveText:s.versionOptionText}>Boy</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Show girl version" accessibilityState={{selected:girl}} onPress={()=>pickGirl(true)} style={[s.versionOption,girl&&s.versionOptionActive]}><Text style={girl?s.versionOptionActiveText:s.versionOptionText}>Girl</Text></Pressable>
     </View>:null}
     <Text style={s.sectionBody}>{puppy.unlockSource} · {puppy.transfer}</Text>
     {mode==='preview'&&unlocked?<>
      <View style={s.section}><Text style={s.sectionHeading}>About</Text>
       <Text style={s.sectionBody}>{puppy.description||'No additional puppy details are available yet.'}</Text>
      </View>
      {displayName!==originalName?<View style={s.section}><Text style={s.sectionHeading}>Original roster name</Text><Text style={s.sectionBody}>{originalName}</Text></View>:null}
      <Pressable accessibilityRole="button" accessibilityLabel={favorite?'Remove puppy from favorites':'Add puppy to favorites'}
       accessibilityState={{selected:Boolean(favorite)}}
       onPress={onToggleFavorite} style={({pressed})=>[s.favoriteRow,pressed&&{transform:[{scale:.98}]}]}>
       <GameIcon name="fa-heart" regular={!favorite} size={24} color={favorite?'#FF5C9D':'#FFFFFF'} style={Platform.OS==='web'?{filter:'drop-shadow(0 1px 3px rgba(0,0,0,.65))'}:s.favoriteHeart}/>
       <Text style={[s.favoriteLabel,favorite&&s.favoriteLabelOn]}>{favorite?'Favorited':'Favorite'}</Text>
       <Text style={s.favoriteHint}>{favorite?'Tap to remove':'Add to favorites'}</Text>
      </Pressable>
      <View style={s.row}>
       {webAssetViewer?<Pressable accessibilityRole="button" accessibilityLabel="View Asset" onPress={onViewAsset}
        style={s.secondary}><Text style={s.secondaryText}>View Asset</Text></Pressable>:
       <Pressable accessibilityRole="button" accessibilityLabel="Retry puppy artwork" onPress={onRetryArtwork}
        style={s.secondary}><Text style={s.secondaryText}><GameIcon name="fa-rotate-right" size={14}/> Retry Art</Text></Pressable>}
      </View>
      {!current?<NeonButton variant="primary" title="Use Puppy" accessibilityLabel="Use Puppy" style={s.neonPrimary} textStyle={s.neonPrimaryText}
       onPress={()=>setMode('use')}/>:null}
      {current?<Pressable accessibilityRole="button" accessibilityLabel="Rename Puppy" style={s.secondary}
       onPress={()=>{setName(displayName||'');setMode('rename');}}><Text style={s.secondaryText}>Rename Puppy</Text></Pressable>:null}
     </>:null}
     {mode==='preview'&&!unlocked?<View style={s.section}>
      <Text style={s.sectionHeading}>Unlock requirement</Text>
      <Text style={s.sectionBody}>{puppy.unlockSource||'Unlock instructions are not available yet.'}</Text>
      {freeTest?<NeonButton variant="primary" title="Claim Free" accessibilityLabel={'Claim '+originalName+' for free'} style={s.neonPrimary} textStyle={s.neonPrimaryText} onPress={onClaimFree}/>:null}
      {webAssetViewer?<Pressable accessibilityRole="button" accessibilityLabel="View Asset" style={s.secondary} onPress={onViewAsset}><Text style={s.secondaryText}>View Asset</Text></Pressable>:
      <Pressable accessibilityRole="button" accessibilityLabel="Retry puppy artwork" style={s.secondary} onPress={onRetryArtwork}><Text style={s.secondaryText}><GameIcon name="fa-rotate-right" size={14}/> Retry Art</Text></Pressable>}
     </View>:null}
     {mode==='use'?<View style={s.section}><Text style={s.sectionHeading}>Make active puppy</Text>
      <Text style={s.sectionBody}>Use {originalName} as your active puppy?</Text></View>:null}
     {mode==='rename'?<View style={s.section}><Text style={s.sectionHeading}>Original roster name</Text>
      <Text style={s.sectionBody}>{originalName}</Text>
      <TextInput accessibilityLabel="New puppy name" value={name} maxLength={18} onChangeText={setName}
       placeholder="Puppy name" placeholderTextColor={C.muted} style={s.input}/>
      <Text style={s.muted}>{name.length}/18</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Generate random puppy name"
       style={s.secondary} onPress={()=>{try{setName(suggestPuppyName(name));}catch{setName('Buddy');}}}>
       <Text style={s.secondaryText}><GameIcon name="fa-dice" size={14}/> Generate puppy name</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Restore original puppy name" onPress={()=>setName(originalName.slice(0,18))}>
       <Text style={s.secondaryText}>Use original name</Text></Pressable></View>:null}
     {mode==='preview'?<NeonButton variant={webAssetViewer?'secondary':'primary'} title={unlocked?'Done':'Close'} accessibilityLabel="Done"
      style={webAssetViewer?s.neonSecondary:s.neonPrimary} textStyle={webAssetViewer?s.neonSecondaryText:s.neonPrimaryText} onPress={finish}/>:
      <View style={s.row}>
       <Pressable accessibilityRole="button" accessibilityLabel="Cancel" style={s.secondary} onPress={()=>setMode('preview')}><Text style={s.secondaryText}>Cancel</Text></Pressable>
       <Pressable accessibilityRole="button" accessibilityLabel={mode==='rename'?'Save puppy name':'Confirm use puppy'}
        disabled={mode==='rename'&&!renameValue} style={[s.primary,{flex:1},mode==='rename'&&!renameValue&&{opacity:.4}]}
        onPress={mode==='rename'?performRename:performUse}><Text style={s.primaryText}>{mode==='rename'?'Save':'Use Puppy'}</Text></Pressable>
      </View>}
    </ScrollView>
   </View>
  </View>
 </Modal>;
}
const s=themedStyles(()=>({
 scrim:{flex:1,justifyContent:'center',paddingHorizontal:16,backgroundColor:'rgba(0,0,0,0.70)'},
 panel:{width:'100%',maxWidth:460,maxHeight:'95%',alignSelf:'center',borderRadius:28,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,boxShadow:C.glow,...C.glowShadow,overflow:'hidden'},
 header:{paddingHorizontal:20,paddingTop:14,paddingBottom:6,flexDirection:'row',alignItems:'center'},
 heading:{flex:1,color:C.text,fontWeight:'900',fontSize:23},
 close:{width:44,height:44,flexShrink:0,alignItems:'center',justifyContent:'center'},
 cross:{fontSize:26,lineHeight:26,includeFontPadding:false,transform:[{translateY:-1}],textAlign:'center',color:C.text},
 content:{paddingHorizontal:16,paddingBottom:18,gap:11},
 identity:{backgroundColor:C.dark?'#172B35':C.accentSoft,borderRadius:20,padding:10,flexDirection:'row',alignItems:'center',gap:11},
 portrait:{width:116,alignItems:'center',justifyContent:'center'},
 name:{fontSize:23,fontWeight:'900',color:C.text},
 muted:{fontSize:13,color:C.muted},
 pills:{flexDirection:'row',flexWrap:'wrap',gap:5},
 pill:{borderRadius:22,backgroundColor:C.dark?'#4A4556':'#E6E0EE',paddingHorizontal:10,paddingVertical:5},
 pillText:{color:C.text,fontSize:12,fontWeight:'800'},
 section:{backgroundColor:C.dark?'#172B35':C.accentSoft,borderRadius:18,padding:12,gap:7},
 sectionHeading:{color:C.muted,fontSize:16,fontWeight:'900'},
 sectionBody:{color:C.text,fontSize:17,lineHeight:25},
 row:{flexDirection:'row',gap:8,alignItems:'stretch'},
 favoriteRow:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48,paddingHorizontal:4},
 favoriteHeart:{textShadowColor:'rgba(0,0,0,.65)',textShadowOffset:{width:0,height:1},textShadowRadius:3},
 favoriteLabel:{color:C.text,fontWeight:'800',fontSize:17},
 favoriteLabelOn:{color:'#FFD3E4'},
 favoriteHint:{marginLeft:'auto',color:C.muted,fontWeight:'700',fontSize:14},
 secondary:{flex:1,minHeight:42,borderWidth:1,borderColor:C.accent,borderRadius:24,alignItems:'center',justifyContent:'center',padding:7},
 neonPrimary:{borderRadius:24,minHeight:44,paddingVertical:8,paddingHorizontal:12},
 neonPrimaryText:{fontSize:16,fontWeight:'900'},
 neonSecondary:{borderRadius:24,minHeight:46,flex:1,paddingVertical:8,paddingHorizontal:8},
 neonSecondaryText:{fontSize:15,fontWeight:'800'},
 secondaryText:{color:C.accentInk,fontWeight:'800',fontSize:15},
 primary:{minHeight:48,backgroundColor:C.accent,borderRadius:24,alignItems:'center',justifyContent:'center',padding:9},
 primaryText:{color:C.dark?'#071C25':'#FFFFFF',fontSize:16,fontWeight:'900'},
 input:{color:C.text,borderColor:C.glassLine,borderWidth:1,borderRadius:13,minHeight:48,paddingHorizontal:14},
 versionToggle:{flexDirection:'row',gap:3,padding:3,borderRadius:999,borderWidth:1,borderColor:C.glassLine,backgroundColor:C.dark?'#0F2230':C.accentSoft},
 versionOption:{flex:1,minHeight:36,borderRadius:999,alignItems:'center',justifyContent:'center',paddingVertical:7,paddingHorizontal:8},
 versionOptionActive:{backgroundColor:C.accent},
 versionOptionText:{color:C.accentInk,fontWeight:'800',fontSize:14},
 versionOptionActiveText:{color:C.dark?'#071C25':'#FFFFFF',fontWeight:'900',fontSize:14}
}));
