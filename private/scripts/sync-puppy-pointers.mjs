// The original Puppy Clicker cursor artwork is the SVG pack in
// assets/cursors (paw_default.svg, paw_hover.svg, ...). That folder
// is the source of truth for every cursor on the site; the build
// copies it into public/assets/cursors for serving (gen-roster) and
// this script derives sized SVG variants there, because a CSS
// cursor's rendered size comes from the image's intrinsic size.
// Nothing is downloaded and no PNG cursor pack is used.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const CURSOR_DIR=fileURLToPath(new URL('../../assets/cursors/',import.meta.url));
const SIZES_DIR=fileURLToPath(new URL('../../public/assets/cursors/sizes/',import.meta.url));
const SIZES=[24,32,40,48,56,64,72,80,88,96];
const NAMES=['paw_default','paw_hover','paw_click','paw_text','paw_link','paw_drag','paw_disabled','paw_casino'];

export async function syncPuppyPointers(){
 await mkdir(SIZES_DIR,{recursive:true});
 for(const name of NAMES){
  let svg;
  try{svg=await readFile(join(CURSOR_DIR,name+'.svg'),'utf8');}
  catch{throw new Error(`Puppy cursor pack: missing assets/cursors/${name}.svg`);}
  if(!/<svg[^>]*\bwidth="64"[^>]*\bheight="64"/.test(svg))
   throw new Error(`Puppy cursor pack: ${name}.svg is not a 64x64 SVG`);
  await Promise.all(SIZES.map(size=>writeFile(
   join(SIZES_DIR,`${name}_${size}.svg`),
   svg.replace(/(<svg[^>]*\bwidth=")64(")/,`$1${size}$2`).replace(/(<svg[^>]*\bheight=")64(")/,`$1${size}$2`),
   'utf8')));
 }
 console.log('Puppy cursor SVGs: original paw artwork sized 24-96 px in 8px steps');
}
await syncPuppyPointers();
