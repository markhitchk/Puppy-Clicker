import {puppyAssetId} from "./puppyLinks.js";

// Bump when the visual template changes to make a fresh URL for social crawlers.
export const SHARE_CARD_VERSION="v4";
export const SHARE_CARD_WIDTH=1200;
export const SHARE_CARD_HEIGHT=630;
export const shareCardPath=puppy=>"/assets/share/"+puppyAssetId(puppy)+"-"+SHARE_CARD_VERSION+".png";
// Site-wide OG card: the real transparent logo centered on a transparent
// 1200x630 canvas, generated at build time by build-share-previews.mjs
// (the 1024x1024 / 920KB logo itself is too heavy and the wrong shape
// for Discord/Twitter large-image embeds). Bump the version if the
// template changes so crawlers fetch a fresh URL.
export const SITE_OG_IMAGE_PATH="/assets/share/site-v1.png";
