import React from 'react';
import {ActivityIndicator,Pressable,Text} from 'react-native';
import {colors as C,themedStyles} from '../theme.js';

/**
 * NeonButton — website neon call-to-action for the shared game UI.
 * Variants follow the site: primary is an accent fill with dark text and
 * the accent glow, secondary is transparent with an accent border and
 * accent text, ghost is borderless accent text, and purple/pink are the
 * site's filled secondary accents. Colors resolve from the active theme
 * palette, so the button follows the player's accent and appearance
 * choices. Presentation only: onPress/disabled semantics are the caller's.
 */
export default function NeonButton({title,children,onPress,variant='primary',disabled=false,loading=false,style,textStyle,...rest}){
 const busy=disabled||loading;
 return <Pressable accessibilityRole="button" onPress={onPress} disabled={busy}
  style={({pressed})=>[s.base,s[variant]||s.primary,busy&&s.disabled,pressed&&!busy&&s.pressed,style]} {...rest}>
  {loading?<ActivityIndicator color={variant==='primary'?C.onAccent:'#FFFFFF'}/>:
  children??<Text style={[s.label,s[(variant||'primary')+'Text']||s.primaryText,textStyle]}>{title}</Text>}
 </Pressable>;
}
const s=themedStyles(()=>({
 base:{minHeight:48,borderRadius:16,borderWidth:1.5,paddingHorizontal:20,paddingVertical:12,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
 primary:{backgroundColor:C.accent,borderColor:C.accent,boxShadow:C.glow,...C.glowShadow},
 secondary:{backgroundColor:'transparent',borderColor:C.accent},
 ghost:{backgroundColor:'transparent',borderColor:'transparent'},
 purple:{backgroundColor:C.purple,borderColor:C.purple},
 pink:{backgroundColor:C.pink,borderColor:C.pink},
 label:{fontSize:15,lineHeight:20,fontWeight:'700',letterSpacing:0.2,textAlign:'center'},
 primaryText:{color:C.onAccent},
 secondaryText:{color:C.accentInk},
 ghostText:{color:C.accentInk},
 purpleText:{color:'#FFFFFF'},
 pinkText:{color:'#FFFFFF'},
 disabled:{opacity:0.45},
 pressed:{opacity:0.85},
}));
