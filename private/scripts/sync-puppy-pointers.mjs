// The canonical Android mouse cursor pack lives in this repo at
// public/assets/cursors (moved from markhitchk/pup-clinker
// Mobile/assets/pointers). Build only derives themed/sized variants
// from those committed PNGs; nothing is downloaded.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import sharp from 'sharp';

const CURSOR_DIR=fileURLToPath(new URL('../../public/assets/cursors/',import.meta.url));
const THEMED_DIR=join(CURSOR_DIR,'themes');
const THEME_RENDER_VERSION='contrast-outline-v3-custom-size24-96';
const THEME_MARKER=join(THEMED_DIR,'.theme-revision');
const SIZES=[24,32,40,48,56,64,72,80,88,96];
const THEMES=['dark','light'];
const STATES=['default','hover','click','text_select','link','grab','grabbing','not_allowed','working','precision','alternate','secondary'];
const NAMES=[...THEMES.flatMap(theme=>STATES.map(state=>`puppy_pointer_${theme}_${state}.png`)),'puppy_pointer_paw_exact.png'];

function isPng64(bytes){
 return bytes.length>24 &&
  bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) &&
  bytes.toString('ascii',12,16)==='IHDR' &&
  bytes.readUInt32BE(16)===64 && bytes.readUInt32BE(20)===64;
}
async function validateCanonical(){
 for(const name of NAMES){
  let bytes;
  try{bytes=await readFile(join(CURSOR_DIR,name));}
  catch{throw new Error(`Puppy cursor pack: missing public/assets/cursors/${name}`);}
  if(!isPng64(bytes))throw new Error(`Puppy cursor pack: invalid 64x64 PNG ${name}`);
 }
}
// CSS image cursors cannot be resized with CSS. Generate real raster variants
// from the canonical artwork, not an unrelated Classic Paw replacement.
function isPngSize(bytes,size){
 return bytes.length>24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&
  bytes.toString('ascii',12,16)==='IHDR'&&bytes.readUInt32BE(16)===size&&bytes.readUInt32BE(20)===size;
}
async function themedCursor(original,theme){
 // The supplied dark/light images have similar orange/cyan colors. Enhance the
 // visible contrast without changing the original 64px Android assets.
 const mask=await sharp(original).ensureAlpha().extractChannel('alpha').dilate(2).png().toBuffer();
 const borderColor=theme==='dark'?'#081522':'#FFFFFF';
 const outline=await sharp({create:{width:64,height:64,channels:3,background:borderColor}})
  .joinChannel(mask).png().toBuffer();
 const artwork=await sharp(original).modulate(theme==='dark'
  ?{brightness:0.82,saturation:1.12}
  :{brightness:1.18,saturation:0.92}).png().toBuffer();
 return sharp(outline).composite([{input:artwork,blend:'over'}]).png().toBuffer();
}
async function generateThemedVariants(){
 await mkdir(THEMED_DIR,{recursive:true});
 let needs=false;
 try{if((await readFile(THEME_MARKER,'utf8')).trim()!==THEME_RENDER_VERSION)needs=true;}
 catch{needs=true;}
 if(!needs){
  try{
   for(const theme of THEMES)for(const state of STATES)for(const size of SIZES){
    const file=join(THEMED_DIR,`puppy_pointer_${theme}_${state}_${size}.png`);
    if(!isPngSize(await readFile(file),size)){needs=true;break;}
   }
   for(const size of SIZES){
    const file=join(THEMED_DIR,`puppy_pointer_paw_exact_${size}.png`);
    if(!isPngSize(await readFile(file),size)){needs=true;break;}
   }
  }catch{needs=true;}
 }
 if(!needs)return;
 for(const theme of THEMES)for(const state of STATES){
  const file=join(CURSOR_DIR,`puppy_pointer_${theme}_${state}.png`);
  const rendered=await themedCursor(await readFile(file),theme);
  await Promise.all(SIZES.map(async size=>{
   const target=join(THEMED_DIR,`puppy_pointer_${theme}_${state}_${size}.png`);
   await sharp(rendered).resize(size,size).png().toFile(target);
  }));
 }
 // The exact Android paw has no dark/light pair; size it as-is.
 const paw=await readFile(join(CURSOR_DIR,'puppy_pointer_paw_exact.png'));
 await Promise.all(SIZES.map(async size=>{
  const target=join(THEMED_DIR,`puppy_pointer_paw_exact_${size}.png`);
  await sharp(paw).resize(size,size).png().toFile(target);
 }));
 await writeFile(THEME_MARKER,THEME_RENDER_VERSION+'\n','utf8');
 console.log('Puppy cursor themes: enhanced dark/light contrast at 24–96 px in 8px steps');
}
export async function syncPuppyPointers(){
 await validateCanonical();
 await generateThemedVariants();
}
await syncPuppyPointers();
