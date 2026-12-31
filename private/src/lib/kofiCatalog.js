// Ko-fi shop catalog approved by Mark 2026-12-30 (proposal §2/§9/§10).
// One definition for the Donate/shop UI, the webhook parser, Admin, and
// tests. The database seed in the Ko-fi migration mirrors these values;
// private/tests/kofi-shop.test.js cross-checks the two so they cannot drift.
//
// directLinkCode values are the live Ko-fi product codes (created
// 2026-12-30, also mapped in pup_kofi_products server-side). Product page
// is https://ko-fi.com/s/<directLinkCode>; image is the approved v2
// per-item picture served from /assets/store/.

export const KOFI_BOUND_DISCLOSURE =
 "Account-bound: everything in this pack is delivered to the Paw ID you " +
 "name and stays on that account. Bought puppies and accessories can't be traded, " +
 "gifted, or moved to another account — including if you change your username or " +
 "make a new account. Treats and Pup Coins can only be spent in-game on that " +
 "account. Please double-check the username before paying: after delivery we " +
 "can't move items to a different account. Digital items are non-refundable once " +
 "delivered, except where required by law or if we can't deliver to your account. " +
 "If a payment is refunded or charged back, the delivered items will be removed.";

export const KOFI_PRODUCTS = Object.freeze([
 {key:"treats_jar",name:"Treats Jar",priceUsd:3,directLinkCode:"d50350bb1a",image:"/assets/store/treats_jar.svg",
  grants:[{kind:"currency",itemKey:"treats",amount:5000,label:"5,000 Treats"},
          {kind:"currency",itemKey:"bones_v7",amount:10,label:"10 Bones"}]},
 {key:"treats_sack",name:"Big Treats Sack",priceUsd:5,directLinkCode:"7d7fe40bdc",image:"/assets/store/treats_sack.svg",
  grants:[{kind:"currency",itemKey:"treats",amount:12000,label:"12,000 Treats"},
          {kind:"currency",itemKey:"bones_v7",amount:25,label:"25 Bones"}]},
 {key:"coin_purse",name:"Pup Coin Purse",priceUsd:5,directLinkCode:"08f5bb9418",image:"/assets/store/coin_purse.svg",
  grants:[{kind:"currency",itemKey:"pup_coins_v7",amount:60,label:"60 Pup Coins"}]},
 {key:"royal_pack",name:"Royal Pup Pack",priceUsd:8,directLinkCode:"57e2a70edf",image:"/assets/store/royal_pack.svg",
  grants:[{kind:"accessory",itemKey:"Crown",amount:1,label:"Crown accessory",conversionCoins:150},
          {kind:"currency",itemKey:"treats",amount:5000,label:"5,000 Treats"}]},
 {key:"supporter_bundle",name:"Golden Supporter Bundle",priceUsd:15,directLinkCode:"d891ba9c5f",image:"/assets/store/supporter_bundle.svg",
  grants:[{kind:"currency",itemKey:"treats",amount:30000,label:"30,000 Treats"},
          {kind:"currency",itemKey:"bones_v7",amount:50,label:"50 Bones"},
          {kind:"currency",itemKey:"pup_coins_v7",amount:100,label:"100 Pup Coins"},
          {kind:"accessory",itemKey:"Bandana",amount:1,label:"Bandana accessory",conversionCoins:50},
          {kind:"accessory",itemKey:"Bow",amount:1,label:"Bow accessory",conversionCoins:75},
          {kind:"accessory",itemKey:"Crown",amount:1,label:"Crown accessory",conversionCoins:150}]},
 {key:"puppy_common",name:"Adopt a Common Puppy",priceUsd:3,directLinkCode:"99bf6bf28a",image:"/assets/store/puppy_common.svg",rarity:"common",conversionCoins:25},
 {key:"puppy_uncommon",name:"Adopt an Uncommon Puppy",priceUsd:4,directLinkCode:"cd6a02a8f5",image:"/assets/store/puppy_uncommon.svg",rarity:"uncommon",conversionCoins:40},
 {key:"puppy_rare",name:"Adopt a Rare Puppy",priceUsd:5,directLinkCode:"0035d78476",image:"/assets/store/puppy_rare.svg",rarity:"rare",conversionCoins:60},
 {key:"puppy_epic",name:"Adopt an Epic Puppy",priceUsd:8,directLinkCode:"cee95555e5",image:"/assets/store/puppy_epic.svg",rarity:"epic",conversionCoins:100},
 {key:"puppy_legendary",name:"Adopt a Legendary Puppy",priceUsd:10,directLinkCode:"2e90e434a9",image:"/assets/store/puppy_legendary.svg",rarity:"legendary",conversionCoins:150},
]);

// 78 sellable Puppy Code puppies (§9.2). Starters, seasonal/event,
// developer/Unobtainable, community, test, and Rory (unverified) are absent
// on purpose and must stay absent.
export const KOFI_SELLABLE_PUPPIES = Object.freeze([
 // Common $3 (17)
 ["cocoa","Cocoa","common"],["v2_biscuit","Biscuit","common"],["v2_rosie","Rosie","common"],
 ["v2_bee","Bee","common"],["v2_gamer","Gamer","common"],["v2_donut","Donut","common"],
 ["v2_waffles","Waffles","common"],["v2_penguin","Penguin","common"],["v2_frog","Frog","common"],
 ["v2_bat","Bat","common"],["v2_popcorn","Popcorn","common"],["v2_cupcake","Cupcake","common"],
 ["v2_cookie","Cookie","common"],["v2_strawberry","Strawberry","common"],["v2_lemon","Lemon","common"],
 ["v2_watermelon","Watermelon","common"],["v2_sailor","Sailor","common"],
 // Uncommon $4 (22)
 ["cloud","Cloud","uncommon"],["snowball","Snowball","uncommon"],["v2_honey","Honey","uncommon"],
 ["v2_chestnut","Chestnut","uncommon"],["v2_clover","Clover","uncommon"],["v2_ladybug","Ladybug","uncommon"],
 ["v2_firefighter","Firefighter","uncommon"],["v2_chef","Chef","uncommon"],["v2_boba","Boba","uncommon"],
 ["v2_sushi","Sushi","uncommon"],["v2_avocado","Avocado","uncommon"],["v2_mushroom","Mushroom","uncommon"],
 ["v2_cactus","Cactus","uncommon"],["v2_graduate","Graduate","uncommon"],["v2_deer","Deer","uncommon"],
 ["v2_hedgehog","Hedgehog","uncommon"],["v2_turtle","Turtle","uncommon"],["v2_butterfly","Butterfly","uncommon"],
 ["v2_octopus","Octopus","uncommon"],["v2_koala","Koala","uncommon"],["v2_ice_cream","Ice Cream","uncommon"],
 ["v2_farmer","Farmer","uncommon"],
 // Rare $5 (24)
 ["midnight","Midnight","rare"],["v2_frost","Frost","rare"],["v2_onyx","Onyx","rare"],
 ["v2_domino","Domino","rare"],["v2_flurry","Flurry","rare"],["v2_ember","Ember","rare"],
 ["v2_panda","Panda","rare"],["v2_shark","Shark","rare"],["v2_robot","Robot","rare"],
 ["v2_pirate","Pirate","rare"],["v2_wizard","Wizard","rare"],["v2_knight","Knight","rare"],
 ["v2_sakura","Sakura","rare"],["v2_maple","Maple","rare"],["v2_storm","Storm","rare"],
 ["v2_tiger","Tiger","rare"],["v2_fox","Fox","rare"],["v2_owl","Owl","rare"],
 ["v2_scientist","Scientist","rare"],["v2_artist","Artist","rare"],["v2_cowboy","Cowboy","rare"],
 ["v2_detective","Detective","rare"],["v2_magician","Magician","rare"],["v2_rockstar","Rockstar","rare"],
 // Epic $8 (7)
 ["aurora","Aurora","epic"],["neon_buddy","Neon Buddy","epic"],["golden_night","Golden Night","epic"],
 ["v2_nova","Nova","epic"],["v2_dragon","Dragon","epic"],["v2_unicorn","Unicorn","epic"],
 ["v2_astronaut","Astronaut","epic"],
 // Legendary $10 (8)
 ["galaxy","Galaxy","legendary"],["secret_snoot","Secret Snoot","legendary"],
 ["classic_forever","Classic Forever","legendary"],["v2_prism","Prism","legendary"],
 ["v2_ruby","Ruby","legendary"],["v2_sapphire","Sapphire","legendary"],
 ["v2_emerald","Emerald","legendary"],["v2_rainbow","Rainbow","legendary"],
].map(([id,name,rarity])=>Object.freeze({id,name,rarity})));

export const normalizePuppyName = (value) =>
 String(value||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();

const puppyByName = new Map(KOFI_SELLABLE_PUPPIES.map(p=>[normalizePuppyName(p.name),p]));
const puppyById = new Map(KOFI_SELLABLE_PUPPIES.map(p=>[p.id,p]));

// Buyer writes a display name ("Ice Cream"); accept the raw id too.
export function sellablePuppyByName(value){
 const text=String(value||"").trim();
 return puppyById.get(text.toLowerCase())||puppyByName.get(normalizePuppyName(text))||null;
}

export const kofiProductByKey = (key) => KOFI_PRODUCTS.find(p=>p.key===key)||null;
export const kofiProductUrl = (product) =>
 product?.directLinkCode?"https://ko-fi.com/s/"+product.directLinkCode:null;

// Parse the delivery address out of a Ko-fi order message. The buyer is
// told to write exactly "Paw ID: your-username" and, for puppy tiers,
// "Puppy: puppy-name". The legacy "Pup Account: your-username" label is
// still accepted. Anything missing stays null so the order queues for
// manual delivery instead of granting to a guess.
export function parseKofiMessage(message){
 const text=String(message||"").slice(0,4000);
 const account=text.match(/(?:paw\s*id|pup\s*account)\s*:\s*([A-Za-z0-9_.-]{1,64})/i);
 const puppy=text.match(/puppy\s*:\s*([A-Za-z0-9_ -]{1,64})/i);
 return {
  username:account?account[1].trim():null,
  puppyName:puppy?puppy[1].trim().replace(/\s+/g," "):null,
 };
}

// Per-account bound state text, shared by every screen that shows transfer
// state so the wording cannot fork. `copy` is {bound,tradeable} booleans
// for the signed-in account, or null when unknown (species text only).
export function boundCopyText(copy){
 if(!copy)return "";
 if(copy.bound&&copy.tradeable)return "Bound copy + tradeable copy · Bought copy can't be traded or gifted";
 if(copy.bound)return "Account-bound · Bought on Ko-fi · Can't be traded or gifted";
 return "";
}
