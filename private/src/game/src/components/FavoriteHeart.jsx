import React,{useEffect,useRef,useState} from 'react';
import {Animated,Easing,Platform,View} from 'react-native';
import GameIcon from './GameIcon.jsx';

// Animated favorite heart, RN twin of components/FavoriteHeart.jsx
// (Mark, 2026-12-27). Compact glyph; favoriting pops with overshoot,
// bursts tiny pink hearts and pulses a ring; unfavoriting
// shrink-settles to the outline. Runs only when `favorite` changes
// after mount — never on first render or scroll. Rapid taps restart
// cleanly (previous animation stopped, values reset).
const BURST=[
 {dx:-16,dy:-13,size:7,color:'#FF5C9D'},
 {dx:15,dy:-15,size:6,color:'#FF8FB8'},
 {dx:-19,dy:2,size:6,color:'#FFB3CD'},
 {dx:19,dy:1,size:7,color:'#FF5C9D'},
 {dx:-11,dy:14,size:5,color:'#FF8FB8'},
 {dx:12,dy:13,size:5,color:'#FFD3E4'}
];
export default function FavoriteHeart({favorite=false,size=20,reducedMotion=false,style}){
 const scale=useRef(new Animated.Value(1)).current;
 const burst=useRef(new Animated.Value(0)).current;
 const [fx,setFx]=useState(null);
 const prev=useRef(favorite);
 const anim=useRef(null);
 useEffect(()=>{
  if(prev.current===favorite)return;
  prev.current=favorite;
  if(reducedMotion)return;
  if(anim.current)anim.current.stop();
  burst.setValue(0);
  if(favorite){
   setFx('on');
   scale.setValue(.6);
   anim.current=Animated.parallel([
    Animated.sequence([
     Animated.timing(scale,{toValue:1.35,duration:200,easing:Easing.out(Easing.back(2.2)),useNativeDriver:true}),
     Animated.timing(scale,{toValue:.92,duration:110,easing:Easing.inOut(Easing.ease),useNativeDriver:true}),
     Animated.timing(scale,{toValue:1,duration:140,easing:Easing.out(Easing.ease),useNativeDriver:true})
    ]),
    Animated.timing(burst,{toValue:1,duration:450,easing:Easing.out(Easing.cubic),useNativeDriver:true})
   ]);
  }else{
   setFx('off');
   scale.setValue(1);
   anim.current=Animated.parallel([
    Animated.sequence([
     Animated.timing(scale,{toValue:.8,duration:130,easing:Easing.inOut(Easing.ease),useNativeDriver:true}),
     Animated.timing(scale,{toValue:1,duration:190,easing:Easing.out(Easing.back(1.8)),useNativeDriver:true})
    ]),
    Animated.timing(burst,{toValue:1,duration:320,easing:Easing.out(Easing.cubic),useNativeDriver:true})
   ]);
  }
  anim.current.start(({finished})=>{if(finished)setFx(null);});
 },[favorite,reducedMotion,scale,burst]);
 useEffect(()=>()=>{if(anim.current)anim.current.stop();},[]);
 const ringScale=burst.interpolate({inputRange:[0,1],outputRange:[.5,1.65]});
 const ringOpacity=burst.interpolate({inputRange:[0,1],outputRange:[.85,0]});
 const particleOpacity=burst.interpolate({inputRange:[0,.25,1],outputRange:[0,1,0]});
 return <View pointerEvents="none" style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}>
  {fx==='on'?<Animated.View style={{position:'absolute',width:size+10,height:size+10,borderRadius:(size+10)/2,
   borderWidth:2,borderColor:'rgba(255,92,157,.85)',opacity:ringOpacity,
   transform:[{scale:ringScale}]}}/>:null}
  {fx?BURST.map((p,i)=><Animated.View key={i} style={{position:'absolute',left:size/2-p.size/2,top:size/2-p.size/2,
   opacity:particleOpacity,
   transform:[
    {translateX:burst.interpolate({inputRange:[0,1],outputRange:[0,p.dx]})},
    {translateY:burst.interpolate({inputRange:[0,1],outputRange:[0,p.dy]})},
    {scale:burst.interpolate({inputRange:[0,1],outputRange:[.4,1]})}
   ]}}>
   {fx==='on'?<GameIcon name="fa-heart" size={p.size} color={p.color}/>
    :i<3?<View style={{width:4,height:4,borderRadius:2,backgroundColor:'rgba(190,205,220,.8)'}}/>:null}
  </Animated.View>):null}
  <Animated.View style={{transform:[{scale}]}}>
   <GameIcon name="fa-heart" regular={!favorite} size={size}
    color={favorite?'#FF5C9D':'#FFFFFF'}
    style={style||(Platform.OS==='web'
     ?{filter:'drop-shadow(0 1px 3px rgba(0,0,0,.65))'}
     :{textShadowColor:'rgba(0,0,0,.65)',textShadowOffset:{width:0,height:1},textShadowRadius:3})}/>
  </Animated.View>
 </View>;
}
