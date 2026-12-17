// PWA icons: maskable variants keep the logo inside the safe zone so
// Android install icons are not cropped into a box. Generated at build
// time from the master logo (binaries are not committed).
import sharp from 'sharp';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const logo=path.join(root,'public/assets/logos/puppy_clicker.png');
const outDir=path.join(root,'public/assets/icons');
await mkdir(outDir,{recursive:true});
const background={r:10,g:12,b:18,alpha:1}; // manifest background_color #0A0C12
for(const size of [192,512]){
 // "any" purpose: full-bleed logo.
 await sharp(logo).resize(size,size,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}})
  .png().toFile(path.join(outDir,`icon-${size}.png`));
 // Maskable: logo at 70% on the theme background (safe zone is 80%).
 const inner=Math.round(size*0.7);
 const layer=await sharp(logo).resize(inner,inner,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer();
 await sharp({create:{width:size,height:size,channels:4,background}})
  .composite([{input:layer,left:Math.round((size-inner)/2),top:Math.round((size-inner)/2)}])
  .png().toFile(path.join(outDir,`icon-maskable-${size}.png`));
}
console.log('PWA icons generated: icon-192/512 + maskable 192/512');
