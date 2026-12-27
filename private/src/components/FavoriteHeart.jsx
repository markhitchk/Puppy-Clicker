import React,{useEffect,useRef,useState} from 'react';
import '../styles/favorite-heart.css';

// Animated favorite heart (Mark, 2026-12-27: "add animations to the
// heart"). Just the heart, compact glyph — the animation is the chrome:
// favoriting pops with overshoot, blooms pink, bursts tiny hearts and
// pulses a ring; unfavoriting shrink-settles back to the outline.
// Animation runs ONLY when `favorite` changes after mount, so grids
// never animate on first render or scroll, and re-renders never replay.
// Rapid taps restart cleanly: each change gets a fresh fx key and the
// previous cleanup timer is cancelled. Decorative layers are
// pointer-events:none and unmount after ~500ms.
const BURST=[
 {dx:-16,dy:-13,size:7,color:'#FF5C9D'},
 {dx:15,dy:-15,size:6,color:'#FF8FB8'},
 {dx:-19,dy:2,size:6,color:'#FFB3CD'},
 {dx:19,dy:1,size:7,color:'#FF5C9D'},
 {dx:-11,dy:14,size:5,color:'#FF8FB8'},
 {dx:12,dy:13,size:5,color:'#FFD3E4'}
];
const SPECKS=[
 {dx:-12,dy:-9},{dx:12,dy:-8},{dx:0,dy:13}
];
export default function FavoriteHeart({favorite=false}){
 const [fx,setFx]=useState(null);
 const prev=useRef(favorite);
 const counter=useRef(0);
 const timer=useRef(null);
 useEffect(()=>{
  if(prev.current===favorite)return;
  prev.current=favorite;
  counter.current+=1;
  setFx({dir:favorite?'on':'off',n:counter.current});
  if(timer.current)clearTimeout(timer.current);
  timer.current=setTimeout(()=>setFx(null),520);
 },[favorite]);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 return <span className={'pup-fav-heart'+(fx?' is-animating-'+fx.dir:'')} aria-hidden="true">
  {fx&&<span key={'ring'+fx.n} className="pup-fav-ring"/>}
  {fx&&fx.dir==='on'&&BURST.map((p,i)=><i key={'b'+fx.n+'-'+i}
   className="fas fa-heart pup-fav-particle"
   style={{'--dx':p.dx+'px','--dy':p.dy+'px',fontSize:p.size,color:p.color}}/>)}
  {fx&&fx.dir==='off'&&SPECKS.map((p,i)=><span key={'s'+fx.n+'-'+i}
   className="pup-fav-speck"
   style={{'--dx':p.dx+'px','--dy':p.dy+'px'}}/>)}
  <i key={fx?'h'+fx.n:'h'} className={(favorite?'fas':'fa-regular')+' fa-heart pup-fav-glyph'}/>
 </span>;
}
