// Snow pile heightmap for the WinterSnow canvas overlay (Christmas2026.jsx).
// Pure, testable state: flakes land on the site footer's top edge and add
// snow here; the pile avalanches toward its angle of repose, settles, and
// slowly melts. Every column is hard-clamped to [0, SNOW_PILE_MAX] on EVERY
// mutation (deposit, avalanche, melt, resize reseed, and read), and
// non-finite inputs are dropped, so no column can ever spike past the cap —
// a corrupt sample must never reach the canvas path as a giant column.
export const SNOW_PILE_STEP=6;
export const SNOW_PILE_MAX=22;
const clampPile=(value,max)=>Number.isFinite(value)?Math.max(0,Math.min(max,value)):0;
export function createSnowPile(step=SNOW_PILE_STEP,max=SNOW_PILE_MAX){
 let pile=new Float32Array(0);
 const clamp=value=>clampPile(value,max);
 return {
  step,max,
  get length(){return pile.length;},
  // (Re)size the heightmap for a canvas CSS width. Existing columns keep
  // their (clamped) heights; new columns get the same gentle seeded drift
  // the overlay has always started from.
  resize(width){
   const w=Number.isFinite(width)&&width>0?width:0;
   const columns=Math.ceil(w/step)+1;
   if(pile.length===columns)return;
   const next=new Float32Array(columns);
   for(let i=0;i<columns;i++)next[i]=clamp(pile[i]??(3.5+1.5*Math.sin(i*.35)+Math.sin(i*.11)));
   pile=next;
  },
  // Snow height at a canvas x coordinate. Always within [0, max].
  at(x){
   if(!pile.length||!Number.isFinite(x))return 0;
   return clamp(pile[Math.max(0,Math.min(pile.length-1,Math.round(x/step)))]);
  },
  // A flake of the given size landed at x; spread its snow over a small
  // mound, scaled down on narrow footers, exactly as the overlay did.
  accumulate(x,size,footerWidth){
   if(!pile.length||!Number.isFinite(x))return;
   const center=Math.round(x/step);
   const scale=Number.isFinite(footerWidth)?Math.max(.45,Math.min(1,footerWidth/1100)):1;
   const amount=(7+(Number.isFinite(size)?size:0)*.25)*scale;
   if(!Number.isFinite(amount)||amount<=0)return;
   const weights=[1,2,3,4,5,4,3,2,1],total=25;
   for(let k=0;k<weights.length;k++){
    const i=center+k-4;if(i<0||i>=pile.length)continue;
    pile[i]=clamp(pile[i]+amount*weights[k]/total);
   }
  },
  // One melt + avalanche pass. dt is clamped to a single frame's worth of
  // time so a huge or non-finite delta (tab switch, stalled rAF) can never
  // dump or drain the pile in one step; both sides of an avalanche move
  // are clamped, so the receiving column cannot be pushed past the cap.
  settle(dt){
   const stepDt=Number.isFinite(dt)?Math.max(0,Math.min(dt,.05)):0;
   for(let i=0;i<pile.length;i++){
    pile[i]=clamp(pile[i]-stepDt*(.02+pile[i]*.008));
    if(i+1<pile.length){
     const diff=pile[i]-pile[i+1];
     if(Number.isFinite(diff)&&Math.abs(diff)>2.2){
      const move=(Math.abs(diff)-2.2)*Math.min(1,stepDt*7)*Math.sign(diff);
      pile[i]=clamp(pile[i]-move);
      pile[i+1]=clamp(pile[i+1]+move);
     }else if(!Number.isFinite(diff)){
      pile[i]=clamp(pile[i]);pile[i+1]=clamp(pile[i+1]);
     }
    }
   }
  },
  maxValue(){
   let maxSeen=0;
   for(const value of pile)if(Number.isFinite(value)&&value>maxSeen)maxSeen=value;
   return Math.min(max,maxSeen);
  },
  // Test/debug snapshot of the raw columns.
  columns(){return Array.from(pile);},
 };
}
