import {readGirlMapSync} from '../storage/girlVersion.js';
import PuppyCollectionCard from '../components/PuppyCollectionCard.jsx';
import PuppyCollectionDetails from '../components/PuppyCollectionDetails.jsx';
import "../styles/puppy-details.css";
import React,{useEffect,useMemo,useState} from "react";
// Import alongside the dialog so styling cannot be omitted by a partial stylesheet deploy.
import {usePuppyRarity} from '../hooks/usePuppyRarity.js';
import {useBoundState} from '../hooks/useBoundState.js';
import {client} from '../lib/supabase.js';
import {pupWebApi} from '../lib/pupWebApi.js';
import {useRoster} from '../game/src/state/useRoster.js';
import {collectionStats,rarityLabels,rarityOrder,unlockText,transferText} from '../lib/puppyRarity.js';
import roster from "../data/roster.js";
import {LEGACY_V6_PUPPIES} from "../game/src/engine/rosterV6.js";
import {PUPPY_IMAGES} from "../game/src/assets/puppies.js";
import {matchPuppy,puppyAssetId,puppyDetailsHref,readPuppyQuery,withoutPuppyQuery} from "../lib/puppyLinks.js";
import {QOL_KEYS,favoriteIds,readJson,recallViewState,rememberRecent,rememberViewState,toggleFavorite} from "../qol/qol.js";
import WebEmptyState from "../components/WebEmptyState.jsx";
import WebLoading from "../components/WebLoading.jsx";

const info=new Map(LEGACY_V6_PUPPIES.map(p=>[p.id,p]));
const catalog=new Map(roster.map(p=>[p.id,p]));
// Merge the published roster and bundled image IDs. Test and developer puppies
// are first-class roster entries, not hidden simply because they are restricted.
const artworkCatalog=[...new Set([...roster.map(p=>p.id),...Object.keys(PUPPY_IMAGES)])]
 .map(id=>{
  const p=catalog.get(id)||{id};
  const details=info.get(id);
  return {
   ...p,
   id,
   image:p.image||PUPPY_IMAGES[id]?.uri,
   name:details?.name||p.name||id,
   description:details?.description||(
    p.group==="test"?"Development-only puppy used to verify game stability.":"A special Puppy Clicker companion."
   ),
   emoji:details?.emoji||"🐾",
   redeemOnly:details?.redeemOnly??p.redeemOnly??false,
   group:p.group==="discord_rewards"?"discord":p.group||details?.group||"special"
  };
 }).filter(p=>Boolean(p.image));
const featuredIds=["classic","golden","poodle","spotty","v2_frost","v2_honey","v2_biscuit","v2_fox","v2_artist"];
const categories=[
 ["all","All puppies"],["v1","V1 classics"],["v2","V2 puppies"],
 ["discord","Discord"],["creator","Community Creations"],["special","Special"],["test","Test puppies"]
];
const specialPuppy=p=>p.redeemOnly||p.id.includes("dev_pup")||p.group==="discord";
const groupLabel=p=>p.group==="v1"?"V1 classics":p.group==="v2"?"V2 puppies":p.group==="creator"?"Community Creations":p.group==="discord"?"Discord":p.group==="test"?"Test puppies":"Special";
const transparentImage=p=>(p.image||'').replace(/^\/assets\/(v1|v2)\//,"/assets/transparent/$1/");
// Girl variant on PupDex cards, same device-local choice as the details
// dialog (localStorage 'pup-girl-version' map by puppy id, default Boy).
// Girl PNGs are already transparent, so no transparent rewrite applies.
const girlImageFor=p=>{
 if(!p.girlImage)return null;
 try{const m=readGirlMapSync();return m[p.id]==='girl'?p.girlImage:null;}catch{return null;}
};
const displayImage=p=>girlImageFor(p)||transparentImage(p);

function PuppyCard({p,onSelect,artVersion=0,favorite=false,onFavorite}){
 return <PuppyCollectionCard puppy={p} name={p.name} image={displayImage(p)} group={groupLabel(p)} artVersion={artVersion}
  rarity={p.rarity} unlock={unlockText(p)} favorite={favorite} onFavorite={onFavorite}
  statuses={[...(p.collectionStatus?[{text:p.collectionStatus,className:'meet-puppy-badge-status'}]:[]),...(p.copyState?.bound?[{text:<><i className="fas fa-lock" aria-hidden="true"/> Account-bound</>,className:'meet-puppy-badge-status pup-bound-badge'}]:[])]}
  href={puppyDetailsHref(p)} label={'View '+p.name+' puppy details'} onSelect={event=>onSelect?.(event,p)}/>;
}

function PublicPuppyDetails({puppy,onDismiss,onPrevious,onNext,favorite,onFavorite}){
 return <PuppyCollectionDetails area="pupdex" puppy={puppy} name={puppy.name} onPrevious={onPrevious} onNext={onNext}
  assetId={puppyAssetId(puppy)} image={transparentImage(puppy)} group={groupLabel(puppy)}
  favorite={favorite} onFavorite={onFavorite}
  collectionStatus={puppy.collectionStatus} onClose={onDismiss}/>;
}

export default function MeetPuppies({preview=false}){
 useEffect(()=>{if(preview)return;const old=document.title;document.title="PupDex 🐾 | Puppy Clicker";return()=>{document.title=old;};},[preview]);
 const catalogState=usePuppyRarity();
 const boundState=useBoundState();
 const {items}=useRoster();
 const [owned,setOwned]=useState(null);
 useEffect(()=>{
  if(preview||!client)return;
  let active=true,version=0;
  const sessionChanged=(_event,session)=>{
   const request=++version;
   setOwned(null);
   if(session?.access_token)queueMicrotask(()=>pupWebApi({action:'pupdex-owned'}).then(data=>{
    if(active&&request===version)setOwned(data.owned);
   }).catch(()=>{}));
  };
  const {data}=client.auth.onAuthStateChange(sessionChanged);
  return ()=>{active=false;data.subscription.unsubscribe();};
 },[preview]);
 const publicPuppies=useMemo(()=>catalogState.rows.map(row=>{
  const remote=items.find(p=>p.id===row.puppy_id);
  const art=artworkCatalog.find(p=>p.id===row.puppy_id)||{
   ...remote,id:row.puppy_id,name:remote?.name||row.puppy_id,group:remote?.groupId||'special'
  };
  const collectionStatus=owned?owned.includes(row.puppy_id)?'Unlocked':'Locked':row.rarity==='unobtainable'?'Locked':null;
  return {...art,...row,collectionStatus,copyState:boundState.puppies[row.puppy_id]||null};
 }),[catalogState.rows,items,owned,boundState]);
 const savedView=recallViewState('pupdex',{tier:'all',order:'roster',query:'',category:'all',ownedFilter:'all'});
 const [tier,setTier]=useState(savedView.tier),[order,setOrder]=useState(savedView.order);
 const [ownedFilter,setOwnedFilter]=useState(savedView.ownedFilter);
 const [favorites,setFavorites]=useState(()=>favoriteIds());
 // Grid cards read the Boy/Girl choice from localStorage at render time,
 // which is not reactive: bump a tick (forwarded as the cards' artVersion,
 // remounting their artwork) whenever the details dialog changes the
 // choice, so the grid swaps art immediately instead of on a later render.
 const [girlTick,setGirlTick]=useState(0);
 useEffect(()=>{const bump=()=>setGirlTick(t=>t+1);window.addEventListener('pup-girl-version-change',bump);window.addEventListener('storage',bump);return()=>{window.removeEventListener('pup-girl-version-change',bump);window.removeEventListener('storage',bump);};},[]);
 const [query,setQuery]=useState(savedView.query||"");
 const [category,setCategory]=useState(savedView.category||"all");
 useEffect(()=>{if(!preview)rememberViewState('pupdex',{tier,order,query,category,ownedFilter});},[preview,tier,order,query,category,ownedFilter]);
 const [selectedId,setSelectedId]=useState(()=>!preview&&typeof window!=="undefined"
  ?readPuppyQuery(window.location.search):null);
 const puppies=useMemo(()=>preview?
  featuredIds.map(id=>publicPuppies.find(p=>p.id===id)).filter(Boolean):
  publicPuppies.filter(p=>(tier==="all"||p.rarity===tier)&&(category==="all"||p.group===category||(category==="special"&&specialPuppy(p)))&&
   (ownedFilter==="all"||(ownedFilter==="favorites"&&favorites.includes(p.id))||(ownedFilter==="owned"&&owned?.includes(p.id))||(ownedFilter==="missing"&&owned&&!owned.includes(p.id)))&&
   (p.name+" "+(p.number||"")+" "+p.description+" "+puppyAssetId(p)).toLowerCase().includes(query.trim().toLowerCase()))
   .sort((a,b)=>order==="rarity"?rarityOrder.indexOf(b.rarity)-rarityOrder.indexOf(a.rarity)
    :order==="name"?a.name.localeCompare(b.name)
    :order==="number"?(a.number||999)-(b.number||999)
    :order==="recent"?readJson(QOL_KEYS.recentPuppies,[]).indexOf(a.id)-readJson(QOL_KEYS.recentPuppies,[]).indexOf(b.id):0),
 [preview,category,query,tier,order,ownedFilter,favorites,owned,publicPuppies]);
 const selectedPuppy=!preview?matchPuppy(publicPuppies,selectedId):null;

 useEffect(()=>{
  if(preview)return;
  const syncFromUrl=()=>setSelectedId(readPuppyQuery(window.location.search));
  window.addEventListener("popstate",syncFromUrl);
  return ()=>window.removeEventListener("popstate",syncFromUrl);
 },[preview]);

 const selectPuppy=(event,puppy)=>{
  // Home preview cards use their real href so navigation also works without JS.
  if(preview||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  const url=new URL(window.location.href);
  url.searchParams.set("pup",puppyAssetId(puppy));
  for(const key of ["puppy","id","asset",""])url.searchParams.delete(key);
  window.history.pushState(window.history.state,"",url.pathname+url.search+url.hash);
  rememberRecent(QOL_KEYS.recentPuppies,puppy.id);
  setSelectedId(puppyAssetId(puppy));
 };

 const dismissPuppy=()=>{
  const url=new URL(window.location.href);
  const search=withoutPuppyQuery(url.search);
  window.history.replaceState(window.history.state,"",url.pathname+search+url.hash);
  setSelectedId(null);
 };

 const selectedIndex=selectedPuppy?puppies.findIndex(p=>p.id===selectedPuppy.id):-1;
 const stepPuppy=delta=>{const next=puppies[selectedIndex+delta];if(!next)return;
  const url=new URL(window.location.href);url.searchParams.set("pup",puppyAssetId(next));
  window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
  rememberRecent(QOL_KEYS.recentPuppies,next.id);setSelectedId(puppyAssetId(next));};
 return <section className={"meet-puppies "+(preview?"meet-puppies-preview":"meet-puppies-full")}>
  <div className="section-intro">
   <p className="eyebrow"><i className="fas fa-dog" aria-hidden="true"/> OFFICIAL PUPPY ROSTER</p>
   <h2>{preview?"Meet the puppies":"PupDex"}</h2>
   <p>Meet the original companions, developer pups, community rewards and test puppies. Special and testing puppies are not automatically unlocked.</p>
  </div>
  {!preview?<div className="meet-puppy-controls">
   <label className="meet-search">Search puppies
    <input type="search" aria-label="Search puppies" placeholder="Search by name, description or asset ID…" value={query}
     onChange={e=>setQuery(e.target.value)}/>
   </label>
   <div className="meet-puppy-filters" role="group" aria-label="Puppy collection">
    {categories.map(([id,label])=><button key={id} type="button" className={category===id?"active":""}
     aria-pressed={category===id} onClick={()=>setCategory(id)}>{label} <span className="meet-puppy-filter-count">{id==="all"?publicPuppies.length:publicPuppies.filter(p=>p.group===id||(id==="special"&&specialPuppy(p))).length}</span></button>)}
   </div>
   <div className="meet-puppy-sort-controls">
    <label>Rarity <select aria-label="Rarity" value={tier} onChange={e=>setTier(e.target.value)}><option value="all">All rarities</option>{rarityOrder.map(k=><option key={k} value={k}>{rarityLabels[k]}</option>)}</select></label>
    <label>Show <select aria-label="Ownership filter" value={ownedFilter} onChange={e=>setOwnedFilter(e.target.value)}><option value="all">All</option><option value="favorites">Favorites</option>{owned?<><option value="owned">Owned only</option><option value="missing">Missing only</option></>:null}</select></label>
    <label>Sort <select aria-label="Sort puppies" value={order} onChange={e=>setOrder(e.target.value)}><option value="roster">Roster order</option><option value="number">Number</option><option value="name">Name</option><option value="rarity">Rarity</option><option value="recent">Recently viewed</option></select></label>
   </div>
   <div className="meet-puppy-counts">
    {owned&&<p className="meet-count">{collectionStats(catalogState.rows,owned)}</p>}
    <p className="meet-count">{catalogState.loading&&!publicPuppies.length?"Loading puppies…":puppies.length+" of "+publicPuppies.length+" puppies"}</p>
   </div>
  </div>:null}
  {catalogState.loading&&!publicPuppies.length
   ?<WebLoading key="puppies" screen="puppies" variant="skeleton" count={preview?featuredIds.length:8}/>
   :<div className="meet-puppy-grid">
   {puppies.map(p=><PuppyCard key={p.id} p={p} artVersion={girlTick} onSelect={selectPuppy}
    favorite={favorites.includes(p.id)}
    onFavorite={preview?undefined:()=>setFavorites(toggleFavorite(p.id))}/>)}
  </div>}
  {!puppies.length&&!catalogState.loading?<WebEmptyState title={catalogState.error?"PupDex unavailable":"No puppies match"} message={catalogState.error?"Please try again in a moment.":"Try clearing search and filters."} actionLabel="Clear filters" onAction={()=>{setQuery("");setCategory("all");setTier("all");setOwnedFilter("all");}}/>:null}
  {preview?<div className="meet-more"><a href="/pupdex" className="cta cta-secondary">See the full puppy roster <i className="fas fa-arrow-right" aria-hidden="true"/></a></div>:
   <div className="meet-more"><p>Want to collect these puppies? Your unlocks are managed securely in the game.</p><p><a href="/play" className="cta cta-primary"><i className="fas fa-paw" aria-hidden="true"/> Play Puppy Clicker</a> <a href="/demo" className="cta cta-secondary">Try the demo</a> <button type="button" className="cta cta-secondary" onClick={()=>window.scrollTo({top:0,behavior:"smooth"})}><i className="fas fa-arrow-up" aria-hidden="true"/> Back to top</button></p></div>}
  {selectedPuppy?<PublicPuppyDetails key={selectedPuppy.id} puppy={selectedPuppy} onDismiss={dismissPuppy} onPrevious={selectedIndex>0?()=>stepPuppy(-1):null} onNext={selectedIndex>=0&&selectedIndex<puppies.length-1?()=>stepPuppy(1):null} favorite={favorites.includes(selectedPuppy.id)} onFavorite={()=>setFavorites(toggleFavorite(selectedPuppy.id))}/>:null}
 </section>;
}
