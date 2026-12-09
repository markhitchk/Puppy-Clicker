import React from "react";
import {Platform,Text} from "react-native";
// Per-icon imports (not the package index): Metro does not tree-shake,
// so importing the index would bundle all ~1,400 icons into the app.
// Every definition below is from @fortawesome/free-solid-svg-icons
// 6.5.2 — the exact Font Awesome version the website loads from CDN
// (index.html), so both platforms draw the same glyph set. The registry
// test (tests/game-icon-registry.test.js) fails if a name used anywhere
// in the tree is missing here or absent from the package.
import {faBaseball} from "@fortawesome/free-solid-svg-icons/faBaseball";
import {faBell} from "@fortawesome/free-solid-svg-icons/faBell";
import {faBolt} from "@fortawesome/free-solid-svg-icons/faBolt";
import {faBone} from "@fortawesome/free-solid-svg-icons/faBone";
import {faBullseye} from "@fortawesome/free-solid-svg-icons/faBullseye";
import {faCircleInfo} from "@fortawesome/free-solid-svg-icons/faCircleInfo";
import {faCircleQuestion} from "@fortawesome/free-solid-svg-icons/faCircleQuestion";
import {faClover} from "@fortawesome/free-solid-svg-icons/faClover";
import {faCompactDisc} from "@fortawesome/free-solid-svg-icons/faCompactDisc";
import {faCookie} from "@fortawesome/free-solid-svg-icons/faCookie";
import {faDiamond} from "@fortawesome/free-solid-svg-icons/faDiamond";
import {faDice} from "@fortawesome/free-solid-svg-icons/faDice";
import {faDog} from "@fortawesome/free-solid-svg-icons/faDog";
import {faDrumstickBite} from "@fortawesome/free-solid-svg-icons/faDrumstickBite";
import {faEllipsis} from "@fortawesome/free-solid-svg-icons/faEllipsis";
import {faGear} from "@fortawesome/free-solid-svg-icons/faGear";
import {faGem} from "@fortawesome/free-solid-svg-icons/faGem";
import {faGift} from "@fortawesome/free-solid-svg-icons/faGift";
import {faHandshake} from "@fortawesome/free-solid-svg-icons/faHandshake";
import {faHeart} from "@fortawesome/free-solid-svg-icons/faHeart";
import {faLifeRing} from "@fortawesome/free-solid-svg-icons/faLifeRing";
import {faList} from "@fortawesome/free-solid-svg-icons/faList";
import {faMoon} from "@fortawesome/free-solid-svg-icons/faMoon";
import {faPaw} from "@fortawesome/free-solid-svg-icons/faPaw";
import {faSoap} from "@fortawesome/free-solid-svg-icons/faSoap";
import {faStar} from "@fortawesome/free-solid-svg-icons/faStar";
import {faStore} from "@fortawesome/free-solid-svg-icons/faStore";
import {faSuitcase} from "@fortawesome/free-solid-svg-icons/faSuitcase";
import {faTicket} from "@fortawesome/free-solid-svg-icons/faTicket";
import {faTree} from "@fortawesome/free-solid-svg-icons/faTree";

export const GAME_ICONS={
 "fa-baseball":faBaseball,"fa-bell":faBell,"fa-bolt":faBolt,"fa-bone":faBone,
 "fa-bullseye":faBullseye,"fa-circle-info":faCircleInfo,"fa-circle-question":faCircleQuestion,
 "fa-clover":faClover,"fa-compact-disc":faCompactDisc,"fa-cookie":faCookie,
 "fa-diamond":faDiamond,"fa-dice":faDice,"fa-dog":faDog,"fa-drumstick-bite":faDrumstickBite,
 "fa-ellipsis":faEllipsis,"fa-gear":faGear,"fa-gem":faGem,"fa-gift":faGift,
 "fa-handshake":faHandshake,"fa-heart":faHeart,"fa-life-ring":faLifeRing,
 "fa-list":faList,"fa-moon":faMoon,"fa-paw":faPaw,"fa-soap":faSoap,
 "fa-star":faStar,"fa-store":faStore,"fa-suitcase":faSuitcase,"fa-ticket":faTicket,
 "fa-tree":faTree,
};

// The one icon component for the game tree. Until phase 9 every icon
// slot branched: web rendered <i className="fas ..."> (the CDN font) and
// Android rendered an emoji stand-in, because the app had no Font
// Awesome in it. Now both platforms render the actual FA glyph from the
// FA font itself:
// - Web: the same <i className="fas ..."> element as before (the site
//   loads the FA 6.5.2 stylesheet in index.html) — rendering unchanged.
// - Native: a Text glyph in the FontAwesome6Free-Solid family, which the
//   Expo entry loads from @fortawesome/fontawesome-free's
//   fa-solid-900.ttf (6.5.2, the same glyph set) before mounting the
//   game. A font glyph — unlike an SVG component — is a <Text>, so it
//   can sit inside the tree's <Txt> labels exactly where the <i> and
//   emoji used to sit, with no layout restructuring.
// Unknown names fall back to fa-paw, matching the tree's existing
// "||'fa-paw'" convention.
export const FA_FONT_FAMILY="FontAwesome6Free-Solid";
export default function GameIcon({name,size=16,color,style}){
 const definition=GAME_ICONS[name]||faPaw;
 if(Platform.OS==="web")return <i className={"fas "+(GAME_ICONS[name]?name:"fa-paw")} aria-hidden="true" style={{fontSize:size,color}}/>;
 const glyph=String.fromCodePoint(parseInt(definition.icon[3],16));
 return <Text style={[{fontFamily:FA_FONT_FAMILY,fontSize:size,color,textAlign:"center"},style]}>{glyph}</Text>;
}
