import React,{useState} from 'react';
import {Image as RNImage,Platform,Text as RNText} from 'react-native';
import manifest from './portraitManifest.json';

export default React.memo(function PuppyArtwork({id,name,uri,size,lazy=false,fullResolution=false,onUnavailable,animatedUri=null}){
 const bundled=manifest[id];
 const [failed,setFailed]=useState(false),[unavailable,setUnavailable]=useState(false),[loaded,setLoaded]=useState(false),[gifFailed,setGifFailed]=useState(false);
 // Shared animated GIF (roster/PupDex/inventory cards): shown instead of
 // the static portrait; any load failure falls back to the normal
 // portrait chain below, never to a broken image.
 const animated=animatedUri&&!gifFailed&&!fullResolution?animatedUri:null;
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
 const source=animated||(variant?uri:fullResolution
  ?(bundled?.fallback||uri)
  :failed?(bundled?.fallback||uri):(bundled?.small||uri));
 const srcSet=!animated&&!variant&&!failed&&!fullResolution&&bundled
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
  if(!source||unavailable)return <RNText accessibilityLabel={name+' artwork unavailable'} style={{fontSize:size*0.5}}>🐾</RNText>;
  return <RNImage source={{uri:source}} accessibilityLabel={name} resizeMode="contain"
   onError={()=>{if(animated)setGifFailed(true);else if(!fullResolution&&!failed&&bundled&&source!==(bundled.fallback||uri))setFailed(true);else {setUnavailable(true);onUnavailable?.();}}}
   onLoad={()=>setLoaded(true)}
   style={{width:size,height:size}}/>;
 }
 if(!source||unavailable)return <span className="puppy-art-unavailable" role="img" aria-label={name+' artwork unavailable'}>🐾</span>;
 return <img className="puppy-artwork" alt={name} src={source}
  srcSet={srcSet} sizes={srcSet?Math.round(size)+'px':undefined}
  width={size} height={size}
  loading={fullResolution?'eager':lazy?'lazy':'eager'} decoding="async"
  fetchPriority={fullResolution?'high':undefined}
  onError={()=>{if(animated)setGifFailed(true);else if(!fullResolution&&!failed&&bundled&&source!==(bundled.fallback||uri))setFailed(true);else {setUnavailable(true);onUnavailable?.();}}}
  onLoad={()=>setLoaded(true)}
  style={{width:size,height:size,objectFit:'contain',display:'block',...placeholder}}/>;
});
