import {readGirlMapSync} from '../../storage/girlVersion.js';
import PuppyAssetViewer from './PuppyAssetViewer.jsx';
import React from 'react';
import PuppyCollectionCard from '../../components/PuppyCollectionCard.jsx';
import PuppyCollectionDetails from '../../components/PuppyCollectionDetails.jsx';
import {unlockText} from '../../lib/puppyRarity.js';
import {PUPPY_IMAGES} from '../src/assets/puppies.js';

// Shared artwork and rarity styles with /pupdex, while keeping all gameplay
// mutations inside the existing verified /play actions.
function boyArt(puppy){
 const image=PUPPY_IMAGES[puppy.id]?.uri||puppy.image||'';
 return image.replace(/^\/assets\/(v1|v2)\//,'/assets/transparent/$1/');
}
function transparentArt(puppy){
 // Girl variant: if the player picked the girl version of this puppy in its
 // details dialog (localStorage 'pup-girl-version' map by puppy id), show
 // the girl art here too. Girl PNGs are already transparent, so no
 // /assets/transparent rewrite applies to them.
 if(puppy.girlImage){try{const m=readGirlMapSync();if(m[puppy.id]==='girl')return puppy.girlImage;}catch{}}
 return boyArt(puppy);
}
const groupFor=puppy=>puppy.groupTitle||'Puppies';

export function WebPlayPupDexCard({puppy,name,owned,current,favorite,onInspect,onToggleFavorite,artVersion=0}){
 return <PuppyCollectionCard area="roster" puppy={puppy} name={name} image={transparentArt(puppy)}
  group={groupFor(puppy)} rarity={puppy.rarity} unlock={puppy.rarity?unlockText(puppy):'Owned from an earlier version'}
  statuses={[{text:current?'Current':owned?'Unlocked':<><i className="fas fa-lock" aria-hidden="true"/> Locked</>,className:current?'meet-puppy-badge-status play-pupdex-current':owned?'meet-puppy-badge-status':'play-pupdex-locked'},...(owned&&puppy.copyState?.bound?[{text:<><i className="fas fa-lock" aria-hidden="true"/> Account-bound</>,className:'meet-puppy-badge-status pup-bound-badge'}]:[])]}
  favorite={favorite} favoriteDisabled={!owned}
  onFavorite={typeof onToggleFavorite==='function'?()=>onToggleFavorite(puppy.id):undefined}
  artVersion={artVersion} cardClass="play-pupdex-card" contentClass="play-pupdex-card-content"
  data={{'data-pup-card':puppy.id,'data-owned':String(owned),'data-current':String(current)}}
  label={'Inspect '+(puppy.name||name)} onSelect={()=>onInspect(puppy.id)}/>;
}

// The same full-resolution lightbox interaction as the public PupDex, but
// launched from the authenticated roster's existing puppy-detail modal.
export function WebPlayPuppyAssetViewer({puppy,assetId,name,onClose}){
 if(!puppy)return null;
 return <PuppyAssetViewer puppy={puppy} name={name} assetId={assetId}
  uri={transparentArt(puppy)} collection={groupFor(puppy)} onClose={onClose}
  className="play-pupdex-asset-dialog"/>;
}

export function WebRosterPuppyDetails({puppy,assetId,name,originalName,owned,current,favorite,onClose,onUse,onRename,onFavorite,onClaim}){
 if(!puppy)return null;
 // The details dialog swaps between its image prop (the boy version) and
 // puppy.girlImage itself, so it must receive the boy art here — passing
 // the pre-swapped transparentArt() would leave its Boy toggle showing
 // the girl picture.
 return <PuppyCollectionDetails key={puppy.id} area="roster" puppy={puppy}
  name={name} originalName={originalName} assetId={assetId} image={boyArt(puppy)} group={groupFor(puppy)}
  owned={owned} current={current} favorite={favorite} onClose={onClose}
  onUse={onUse} onRename={onRename} onFavorite={onFavorite} onClaim={onClaim}/>;
}
