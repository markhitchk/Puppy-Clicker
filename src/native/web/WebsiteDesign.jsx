import React,{useEffect,useRef,useState} from 'react';
import {Animated,Easing,Modal,Pressable,Text,TextInput,View} from 'react-native';
import {suggestPuppyName} from '../../nameSuggestions.js';
import {level} from '../src/engine/game.js';
import {colors as C} from '../src/theme.js';
import {MAX_PLAYER_LEVEL,MAX_PLAYER_XP,levelXp,nextXpTarget} from '../src/engine/balancedProgression.js';

export function GameProgressHeader({game:g,children}){
 const current=level(g),progress=current>=MAX_PLAYER_LEVEL?100:Math.max(0,Math.min(100,100*(g.xp-levelXp(current))/Math.max(1,nextXpTarget(g.xp)-levelXp(current))));
 return <div className="game-progress-header">
  <section className="cyber-panel level-panel"><span aria-hidden="true">⭐</span><div className="min-w-0 flex-1"><strong>Player Level {current} / {MAX_PLAYER_LEVEL}</strong><p>{current>=MAX_PLAYER_LEVEL?'MAX LEVEL · XP '+MAX_PLAYER_XP.toLocaleString():g.xp.toLocaleString()+' / '+nextXpTarget(g.xp).toLocaleString()+' XP'}</p><div className="cyber-progress" role="progressbar" aria-label="Player level progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><span style={{width:progress+'%'}}/></div></div></section>
  <section className="cyber-panel streak-panel"><span aria-hidden="true">🔥</span><div className="streak-copy"><strong>{g.dailyStreak} day streak</strong><p>Yearly gift bonus · up to 365 days</p><div className="streak-dots" aria-label={g.dailyStreak+' day streak'}>{Array.from({length:7},(_,i)=><span key={i} className={i<g.dailyStreak?'filled':''}>{i<g.dailyStreak?'✓':''}</span>)}</div></div>{children}</section>
 </div>;
}

export function RenamePuppyDialog({name,onSave,onClose}){
 const [value,setValue]=useState(name),[error,setError]=useState('');
 const save=()=>{const next=value.trim();if(!next)return;onSave(next);};
 return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
  <View style={{flex:1,backgroundColor:'rgba(0,0,0,0.55)',alignItems:'center',justifyContent:'center',padding:16}}>
   <View style={{width:'100%',maxWidth:480,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,borderRadius:24,padding:24,gap:14,boxShadow:C.glow}}>
    <Text style={{fontSize:20,fontWeight:'700',color:C.text}}>Rename puppy</Text>
    <Text style={{fontSize:14,color:C.muted,lineHeight:21}}>Choose a nickname for your current puppy, or generate a cute one.</Text>
    <View style={{gap:7}}>
     <Text style={{fontSize:13,fontWeight:'600',color:C.text}}>Puppy name</Text>
     <TextInput accessibilityLabel="Puppy name" value={value} onChangeText={setValue} maxLength={18} autoFocus returnKeyType="done" onSubmitEditing={save} style={{borderWidth:1,borderColor:C.line,backgroundColor:C.card,borderRadius:14,padding:12,fontSize:15,color:C.text}}/>
    </View>
    <Pressable accessibilityRole="button" onPress={()=>{try{setValue(suggestPuppyName(value));setError('');}catch{setError('Secure name suggestions are unavailable in this browser.');}}} style={{minHeight:46,paddingHorizontal:18,paddingVertical:12,borderRadius:999,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,alignItems:'center',justifyContent:'center'}}>
     <Text style={{fontSize:15,fontWeight:'600',color:C.text}}>🎲 Generate puppy name</Text>
    </Pressable>
    {error?<Text accessibilityRole="alert" style={{fontSize:12,color:C.danger}}>{error}</Text>:null}
    <View style={{flexDirection:'row',gap:12}}>
     <Pressable accessibilityRole="button" onPress={onClose} style={{flex:1,minHeight:46,paddingHorizontal:18,paddingVertical:12,borderRadius:999,backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,alignItems:'center',justifyContent:'center'}}>
      <Text style={{fontSize:15,fontWeight:'600',color:C.text}}>Cancel</Text>
     </Pressable>
     <Pressable accessibilityRole="button" onPress={save} style={{flex:1,minHeight:46,paddingHorizontal:18,paddingVertical:12,borderRadius:999,backgroundColor:C.accent,alignItems:'center',justifyContent:'center'}}>
      <Text style={{fontSize:15,fontWeight:'600',color:C.onAccent}}>Save name</Text>
     </Pressable>
    </View>
   </View>
  </View>
 </Modal>;
}

// One floating paw print from the Play stage backdrop. The web version
// floated these with a CSS keyframe loop; this is the same gentle bob
// driven by Animated so the stage renders identically in React Native.
function PlatformPaw({style,duration,reducedMotion}){
 const drift=useRef(new Animated.Value(0)).current;
 useEffect(()=>{
  if(reducedMotion){drift.stopAnimation();drift.setValue(0);return;}
  const loop=Animated.loop(Animated.sequence([
   Animated.timing(drift,{toValue:1,duration:duration/2,easing:Easing.inOut(Easing.ease),useNativeDriver:true}),
   Animated.timing(drift,{toValue:0,duration:duration/2,easing:Easing.inOut(Easing.ease),useNativeDriver:true})
  ]));
  loop.start();return ()=>loop.stop();
 },[drift,duration,reducedMotion]);
 return <Animated.Text style={[{position:'absolute',fontSize:35,opacity:0.18},style,{transform:[{translateY:drift.interpolate({inputRange:[0,1],outputRange:[0,-10]})}]}]}>🐾</Animated.Text>;
}

export function PuppyPlatform({children,name,desktop=false,reducedMotion=false,onSwitch,portraitSize}){
 // Keep the artwork inside a real, square viewport. The previous flex-only
 // wrapper allowed the nested image to size itself from its intrinsic
 // dimensions on some mobile browsers, making large puppy assets overlap the
 // wallet area. The explicit responsive frame clips no artwork: it uses
 // contain sizing and lets the puppy shrink with the available stage.
 const portraitFrame=portraitSize|| (desktop?260:185);
 return <View style={{position:'relative',flex:1,minHeight:desktop?408:220,minWidth:0,alignItems:'center',justifyContent:'flex-end',paddingTop:4,paddingBottom:8,gap:6,overflow:'hidden'}}>
  {!desktop?<View pointerEvents="none" style={{position:'absolute',top:0,left:0,right:0,bottom:0,overflow:'hidden'}}>
   <PlatformPaw style={{left:'15%',top:'15%'}} duration={7000} reducedMotion={reducedMotion}/>
   <PlatformPaw style={{right:'16%',top:'24%'}} duration={8200} reducedMotion={reducedMotion}/>
   <PlatformPaw style={{left:'10%',top:'56%'}} duration={9400} reducedMotion={reducedMotion}/>
   <PlatformPaw style={{right:'10%',top:'61%'}} duration={10600} reducedMotion={reducedMotion}/>
  </View>:null}
  {desktop?<View pointerEvents="none" style={{position:'absolute',left:0,right:0,bottom:4,alignItems:'center'}}>
   <View style={{width:'95%',maxWidth:390,height:44,borderRadius:999,borderWidth:4,borderColor:C.accent,backgroundColor:C.accentSoft,boxShadow:'0 0 12px rgba(0,229,255,0.9),0 7px 0 #07536C,0 13px 0 #0C2030,0 16px 20px rgba(0,229,255,0.27)'}}/>
  </View>:null}
  <View style={{zIndex:1,alignItems:'center',justifyContent:'center',position:'relative',width:'100%',minWidth:0,flexShrink:1}}>
   {!desktop?<View pointerEvents="none" style={{position:'absolute',left:0,right:0,bottom:14,alignItems:'center'}}>
    <View style={{width:'72%',maxWidth:310,height:34,borderRadius:999,borderWidth:3,borderColor:C.accent,backgroundColor:C.accentSoft,boxShadow:'0 0 12px rgba(0,229,255,0.9),0 7px 0 #07536C,0 13px 0 #0C2030,0 16px 20px rgba(0,229,255,0.27)'}}/>
   </View>:null}
   <View testID="puppy-artwork-frame" style={{width:portraitFrame,height:portraitFrame,maxWidth:'100%',maxHeight:'100%',aspectRatio:1,flexShrink:1,alignItems:'center',justifyContent:'center',overflow:'hidden'}}>
    {children}
   </View>
  </View>
  {!desktop?<View style={{alignItems:'center',gap:6,zIndex:1,width:'100%'}}>
   <Text numberOfLines={1} style={{fontSize:20,fontWeight:'700',color:C.text,textAlign:'center',lineHeight:23}}>{name}</Text>
   <View style={{borderWidth:1,borderColor:C.accent,backgroundColor:C.accentSoft,borderRadius:999,paddingHorizontal:10,paddingVertical:2,alignSelf:'center'}}>
    <Text style={{fontSize:10,fontWeight:'600',color:C.accentInk,lineHeight:13}}>Current Puppy</Text>
   </View>
   {onSwitch?<Pressable testID="switch-puppy-action" accessibilityRole="button" accessibilityLabel="Switch puppy" onPress={onSwitch} style={{minHeight:34,paddingHorizontal:12,paddingVertical:6,borderRadius:999,borderWidth:1,borderColor:'rgba(0,229,255,0.4)',alignItems:'center',justifyContent:'center'}}>
    <Text style={{fontSize:12,fontWeight:'700',color:C.accentInk}}>🐶 Switch Puppy</Text>
   </Pressable>:null}
  </View>:null}
 </View>;
}

export function CasinoIntroDialog({onBack,onContinue}){
 const dialog=useRef(null);
 useEffect(()=>{const node=dialog.current;node.showModal();return ()=>node.close();},[]);
 return <dialog ref={dialog} className="casino-intro cyber-panel" aria-labelledby="casino-intro-title" aria-describedby="casino-intro-description" onCancel={event=>{event.preventDefault();onBack();}}>
  <div className="casino-dialog-icon" aria-hidden="true">🎰</div>
  <span className="eyebrow">PUPPY CLICKER</span>
  <h2 id="casino-intro-title">Puppy Casino</h2>
  <span className="casino-notice">Simulated Gambling</span>
  <p id="casino-intro-description">Slots, roulette, blackjack, Plinko, scratchers and the Lucky Pup Wheel use game-only chips. No real money is used and no prizes have real-world cash value.</p>
  <div className="casino-dialog-actions"><button autoFocus className="cyber-button secondary" onClick={onBack}>Go Back</button><button className="cyber-button primary" onClick={onContinue}>Continue <span aria-hidden="true">→</span></button></div>
 </dialog>;
}
