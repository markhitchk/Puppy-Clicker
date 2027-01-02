import roster from "../data/roster.js";
import {LEGACY_V6_PUPPIES} from "../game/src/engine/rosterV6.js";
import {PUPPY_IMAGES} from "../game/src/assets/puppies.js";
import {rarityLabels} from "./puppyRarity.js";

// Roster name/art/group lookup for profile cards, mirroring MeetPuppies.
const info=new Map(LEGACY_V6_PUPPIES.map(p=>[p.id,p]));
const catalog=new Map(roster.map(p=>[p.id,p]));
const groupLabel=group=>group==="v1"?"V1 classics":group==="v2"?"V2 puppies":
 group==="creator"?"Community Creations":group==="discord"?"Discord":
 group==="test"?"Test puppies":"Special";
const transparent=image=>(image||"").replace(/^\/assets\/(v1|v2)\//,"/assets/transparent/$1/");
export function profilePet(id,rarity){
 const p=catalog.get(id)||{id};
 const details=info.get(id);
 const image=p.image||PUPPY_IMAGES[id]?.uri||null;
 return {
  id,
  name:details?.name||p.name||id,
  image:image?transparent(image):null,
  group:groupLabel(p.group==="discord_rewards"?"discord":p.group||details?.group||"special"),
  rarity:rarity||null,
  rarityLabel:rarityLabels[rarity]||null
 };
}
