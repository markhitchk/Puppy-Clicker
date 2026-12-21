import React,{useState} from 'react';
import {Image as RNImage,Platform,Text as RNText} from 'react-native';
import manifest from './portraitManifest.json';
import GameIcon from '../src/components/GameIcon.jsx';

export default React.memo(function PuppyArtwork({id,name,uri,size,lazy=false,fullResolution=false,onUnavailable}){
 const bundled=manifest[id];
 const [failed,setFailed]=useState(false),[unavailable,setUnavailable]=useState(false),[loaded,setLoaded]=useState(false);
 // Variant artwork: the portrait manifest is generated from the default
 // (boy) artwork only (scripts/prepare-web-portraits.mjs), so a caller
 // passing a different uri for this id — e.g. the girl version in
 // /assets/girl/ — means it. Without this, the bundled boy thumbnail /
 // fallback silently overrides every variant and the Boy/Girl toggle
 // changes state without ever changing the picture.
 const variant=Boolean(uri&&bundled?.fallback&&uri!==bundled.fallback);
 // Cards use responsive thumbnails. Asset viewers always request the full
 // resolution export, even when the browser reports a low device pixel ratio.
 // Inspectors use the actual lossless source PNG, not a lossy WebP that
 // may have been upscaled from a small original. Card thumbnails remain
 // responsive and bandwidth-efficient.
 const source=variant?uri:fullResolution
  ?(bundled?.fallback||uri)
  :failed?(bundled?.fallback||uri):(bundled?.small||uri);
 const srcSet=!variant&&!failed&&!fullResolution&&bundled
  ?[['small',256],['large',640],['full',1536]]
   .filter(([key])=>bundled[key])
   .map(([key,nominalWidth])=>`${bundled[key]} ${bundled[key+'Width']||nominalWidth}w`)
   .join(', '):undefined;
 // Full-resolution PNGs can be ~1 MB. Show the small, usually cached WebP
 // thumbnail underneath until the lossless original has loaded.
 const placeholder=fullResolution&&!variant&&!loaded&&bundled?.small?{backgroundImage:`url(${bundled.small})`,
  backgroundSize:'contain',backgroundPosition:'center',backgroundRepeat:'no-repeat'}:null;
 if(Platform.OS!=='web'){
  // Native renders the same artwork through RN Image: the responsive WebP
  // srcSet and the CSS placeholder underneath a full-resolution load are
  // browser-only optimizations. The fallback chain mirrors the web one —
  // primary source, then the bundled fallback, then the unavailable
  // placeholder — and the web branch below is byte-for-byte unchanged.
  if(!source||unavailable)return <GameIcon name="fa-paw" size={size*0.5}/>;
  return <RNImage source={{uri:source}} accessibilityLabel={name} resizeMode="contain"
   onError={()=>{if(!fullResolution&&!failed&&bundled&&source!==(bundled.fallback||uri))setFailed(true);else {setUnavailable(true);onUnavailable?.();}}}
   onLoad={()=>setLoaded(true)}
   style={{width:size,height:size}}/>;
 }
 if(!source||unavailable)return <span className="puppy-art-unavailable" role="img" aria-label={name+' artwork unavailable'}><i className="fas fa-paw" aria-hidden="true"/></span>;
 return <img className="puppy-artwork" alt={name} src={source} draggable={false}
  srcSet={srcSet} sizes={srcSet?Math.round(size)+'px':undefined}
  width={size} height={size}
  loading={fullResolution?'eager':lazy?'lazy':'eager'} decoding="async"
  fetchPriority={fullResolution?'high':undefined}
  onError={()=>{if(!fullResolution&&!failed&&bundled&&source!==(bundled.fallback||uri))setFailed(true);else {setUnavailable(true);onUnavailable?.();}}}
  onLoad={()=>setLoaded(true)}
  style={{width:size,height:size,objectFit:'contain',display:'block',backgroundColor:'transparent',userSelect:'none',WebkitUserDrag:'none',...placeholder}}/>;
});
