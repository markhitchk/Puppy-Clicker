// The Puppy Clicker cursor artwork is the puppy_pointer SVG pack in
// assets/cursors — vector traces of the original PNG pointer pack
// (12 states plus paw_exact; one set, no dark/light theme). That
// folder is the
// source of truth for every cursor on the site; the build copies it
// into public/assets/cursors for serving (gen-roster) and this
// script derives sized SVG variants there, because a CSS cursor's
// rendered size comes from the image's intrinsic size. The former
// paw_*.svg pack is retired: gen-roster keeps it out of public.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const CURSOR_DIR=fileURLToPath(new URL('../../assets/cursors/',import.meta.url));
const SIZES_DIR=fileURLToPath(new URL('../../public/assets/cursors/sizes/',import.meta.url));
const SIZES=[24,32,40,48,56,64,72,80,88,96];
const NAMES=['puppy_pointer_default','puppy_pointer_hover','puppy_pointer_click','puppy_pointer_text_select','puppy_pointer_link','puppy_pointer_grab','puppy_pointer_grabbing','puppy_pointer_not_allowed','puppy_pointer_working','puppy_pointer_precision','puppy_pointer_alternate','puppy_pointer_secondary','paw_exact'];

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
 console.log('Puppy cursor SVGs: puppy_pointer artwork sized 24-96 px in 8px steps');
}
await syncPuppyPointers();
