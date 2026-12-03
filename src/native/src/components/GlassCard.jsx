import React from 'react';
import {View} from 'react-native';
import {colors as C,themedStyles} from '../theme.js';

/**
 * GlassCard — website glass surface for the shared game UI: translucent
 * elevated fill, accent-tinted 1px border, 20px radius, optional accent
 * glow. All values come from the active theme palette (colors.glass /
 * glassLine / glow), so custom accents, winter, high contrast and light
 * mode each render their own glass. Style-only container; it renders a
 * plain View and changes no layout or behavior of its children.
 */
export default function GlassCard({children,style,glow=false,...rest}){
 return <View style={[s.base,glow&&s.glow,style]} {...rest}>{children}</View>;
}
const s=themedStyles(()=>({
 base:{backgroundColor:C.glass,borderWidth:1,borderColor:C.glassLine,borderRadius:20},
 glow:{boxShadow:C.glow,...C.glowShadow},
}));
