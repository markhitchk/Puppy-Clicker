import {effectiveMotion,paletteFor,scaleStyles,uiScaleFactor} from './engine/settings.js';
// Website design scales (src/styles/shared tokens), shared by the glass/neon
// surfaces below and the components that consume them.
export const radius={sm:8,md:12,lg:16,xl:20,xxl:24,full:9999};
export const spacing={xs:4,sm:8,md:12,lg:16,xl:20,xxl:24,xxxl:32};
const rgbOf=hex=>{const m=/^#([0-9a-fA-F]{6})$/.exec(typeof hex==='string'?hex:'');return m?[0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16)):null;};
// Website glass/neon treatment, derived from the active palette so a custom
// accent, the winter theme, high contrast and light mode each get their own
// glass instead of hard-coded dark values: translucent card fill, an
// accent-tinted border, and a soft accent glow (suppressed for high contrast,
// whose opaque line already carries the boundary).
const withGlass=(palette,high=false)=>{
 const card=rgbOf(palette.card),accent=rgbOf(palette.accent);
 const glass=card?`rgba(${card.join(',')},${palette.dark?0.74:0.82})`:palette.card;
 const glassLine=high||!accent?palette.line:`rgba(${accent.join(',')},${palette.dark?0.28:0.38})`;
 const glow=high||!accent?'none':`0 0 18px rgba(${accent.join(',')},${palette.dark?0.22:0.16})`;
 const glowShadow={shadowColor:palette.accent,shadowOffset:{width:0,height:0},shadowOpacity:high?0:0.3,shadowRadius:12,elevation:6};
 return {...palette,glass,glassLine,glow,glowShadow,purple:'#7B5CFF',pink:'#FF5C9D'};
};
// One app surface. Existing scenes share this palette and rebuild their style
// dictionaries only when appearance changes, never on animation frames.
const webPalette=(preferences,systemDark=true)=>{
 const winter=preferences.seasonalTheme==='winter'&&preferences.highContrast!==true;
 const accent=winter?'#80DCEB':(!preferences.accentHex||preferences.accentHex.toUpperCase()==='#00B8F0')?'#00E5FF':preferences.accentHex;
 // Default to the supplied dark design while retaining explicit accessibility preferences.
 const base=paletteFor({...preferences,accentHex:accent,themeMode:preferences.themeMode||'dark'},systemDark);
 if(!base.dark)return withGlass(winter?{...base,bg:'#EAF6FC',surface:'#F5FCFF',card:'#FFFFFF',line:'#A4C4D7',text:'#1A3447',muted:'#365A70'}:base,preferences.highContrast===true);
 if(winter)return withGlass({...base,bg:'#101C2C',surface:'#172D40',card:'#1D3B50',line:'#527B91',text:'#F3FAFF',muted:'#C2DDE9',gold:'#FFE1A0',green:'#86E1C5'});
 const high=preferences.highContrast===true;
 return withGlass({...base,bg:'#0A0C12',surface:'#12151F',card:high?'#252D3D':'#1A1E2B',line:high?'#A0BDD0':'rgba(0,229,255,0.25)',text:'#FFFFFF',muted:high?'#E7EDF1':'#A0A8C0',gold:'#FFD166',green:'#34D399'},high);
};
export const colors=webPalette({});
export const interaction={buttons:true};
let revision=0,scale=1,signature='';
export function applyAppearance(preferences,systemDark){
 interaction.buttons=effectiveMotion(preferences).buttons;
 const palette=webPalette(preferences,systemDark),nextScale=uiScaleFactor(preferences);
 const next=JSON.stringify([palette,nextScale]);
 if(next!==signature){Object.assign(colors,palette);scale=nextScale;signature=next;revision++;}
 return palette;
}
export function themedStyles(factory){
 let version=-1,cache;
 return new Proxy({}, {get(_target,key){if(version!==revision){cache=scaleStyles(factory(),scale);version=revision;}return cache[key];}});
}
