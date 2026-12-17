import gifIds from './puppyGifManifest.json';
import {puppyAssetId} from './puppyLinks.js';

// Shared animated puppy assets: one transparent looping GIF per puppy in
// /assets/puppies-gif/<asset_id>.gif, used by the roster, PupDex and
// inventory cards so all three screens show the same animation.
// Regenerate with scripts/gen-puppy-gifs.py after adding a puppy.
// Girl-variant artwork and creator puppies have no GIF yet; they keep
// their static artwork (returning null here) instead of a broken image.
const GIF_IDS=new Set(gifIds);

export function puppyGifUri(puppy,image){
 const uri=String(image||puppy?.image||'');
 if(uri.includes('/assets/girl/'))return null;
 const assetId=puppyAssetId({id:puppy?.id,image:uri});
 return GIF_IDS.has(assetId)?'/assets/puppies-gif/'+assetId+'.gif':null;
}
