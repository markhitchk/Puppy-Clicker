import React,{useState} from 'react';
import PuppyArtwork from '../game/web/PuppyArtwork.jsx';
import {rarityLabels} from '../lib/puppyRarity.js';
import {collectionCapabilities} from '../lib/puppyCollectionModes.js';
import '../styles/collection-card.css';

// One web collection card for the game roster, inventory and public PupDex.
// Selection only opens details; all mutations remain in the verified game modal.
// Favorite is just the heart on the art (Mark's pick, 2026-12-27): outline
// heart top-left, tap fills it pink. No circle, pill or gray button. The
// heart is a sibling of the select link/button — never nested inside it —
// so tapping it cannot trigger card selection or navigation.
export default function PuppyCollectionCard({area='pupdex',puppy,name,image,group,rarity,unlock,statuses=[],favorite=false,
 onFavorite,favoriteDisabled=false,
 href,onSelect,label,cardClass='',contentClass='',buttonClass='',data={},artVersion=0}){
 const tier=rarity||'common';
 const caps=collectionCapabilities(area);
 const rarityName=rarityLabels[rarity]||'Legacy owned';
 const [popping,setPopping]=useState(false);
 const canToggle=typeof onFavorite==='function';
 const content=<>
  <div className="meet-puppy-art">
   <PuppyArtwork key={puppy.id+':'+artVersion} id={puppy.id} name={name+' puppy artwork'} uri={image} size={215} lazy/>
   <span className="meet-puppy-group">{group}</span>
   {!canToggle&&caps.showFavorites&&favorite&&<span className="collection-card-favorite" role="img" aria-label="Favorite"><i className="fas fa-heart" aria-hidden="true"/></span>}
  </div>
  <div className="meet-puppy-body">
   <h3>{name}</h3>
   <div className="meet-puppy-badges" aria-label="Rarity and availability">
    <span className="meet-puppy-badge meet-puppy-badge-rarity"><i className="pup-rarity-dot" aria-hidden="true"/>{rarityName}</span>
    {unlock&&<span className="meet-puppy-badge collection-card-unlock">{unlock}</span>}
    {statuses.map(({text,className=''})=><span key={text} className={'meet-puppy-badge '+className}>{text}</span>)}
   </div>
  </div>
 </>;
 const cls='meet-puppy-link collection-card-content '+contentClass;
 return <article className={'meet-puppy-card collection-card '+cardClass} data-rarity={tier} data-collection-mode={area} {...data}>
  {href?<a className={cls} href={href} onClick={onSelect} aria-label={label} aria-haspopup="dialog">{content}</a>:
   <div className={cls}>{content}<button type="button" className={'collection-card-select '+buttonClass}
    aria-label={label} aria-haspopup="dialog" onClick={onSelect}/></div>}
  {canToggle&&<button type="button" disabled={favoriteDisabled}
   className={'collection-card-favorite-btn'+(favorite?' is-favorite':'')+(popping?' is-popping':'')}
   aria-pressed={favorite}
   aria-label={(favorite?'Remove ':'Add ')+name+(favorite?' from favorites':' to favorites')}
   onClick={event=>{event.preventDefault();event.stopPropagation();setPopping(true);onFavorite();}}
   onAnimationEnd={()=>setPopping(false)}>
   <i className={(favorite?'fas':'fa-regular')+' fa-heart'} aria-hidden="true"/>
  </button>}
 </article>;
}
