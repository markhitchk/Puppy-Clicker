import React from "react";
import {Platform,Text} from "react-native";
import {faIconForEmoji} from "../../../components/emojiFaIcons.js";
import {faArrowLeft} from "@fortawesome/free-solid-svg-icons/faArrowLeft";
import {faArrowRight} from "@fortawesome/free-solid-svg-icons/faArrowRight";
import {faArrowRightArrowLeft} from "@fortawesome/free-solid-svg-icons/faArrowRightArrowLeft";
import {faArrowUp} from "@fortawesome/free-solid-svg-icons/faArrowUp";
import {faArrowUpRightFromSquare} from "@fortawesome/free-solid-svg-icons/faArrowUpRightFromSquare";
import {faArrowsRotate} from "@fortawesome/free-solid-svg-icons/faArrowsRotate";
import {faAward} from "@fortawesome/free-solid-svg-icons/faAward";
import {faBagShopping} from "@fortawesome/free-solid-svg-icons/faBagShopping";
import {faBan} from "@fortawesome/free-solid-svg-icons/faBan";
import {faBars} from "@fortawesome/free-solid-svg-icons/faBars";
import {faBaseball} from "@fortawesome/free-solid-svg-icons/faBaseball";
import {faBasketShopping} from "@fortawesome/free-solid-svg-icons/faBasketShopping";
import {faBath} from "@fortawesome/free-solid-svg-icons/faBath";
import {faBed} from "@fortawesome/free-solid-svg-icons/faBed";
import {faBell} from "@fortawesome/free-solid-svg-icons/faBell";
import {faBolt} from "@fortawesome/free-solid-svg-icons/faBolt";
import {faBone} from "@fortawesome/free-solid-svg-icons/faBone";
import {faBowlFood} from "@fortawesome/free-solid-svg-icons/faBowlFood";
import {faBullhorn} from "@fortawesome/free-solid-svg-icons/faBullhorn";
import {faBullseye} from "@fortawesome/free-solid-svg-icons/faBullseye";
import {faBurst} from "@fortawesome/free-solid-svg-icons/faBurst";
import {faCalendarDays} from "@fortawesome/free-solid-svg-icons/faCalendarDays";
import {faChampagneGlasses} from "@fortawesome/free-solid-svg-icons/faChampagneGlasses";
import {faChartColumn} from "@fortawesome/free-solid-svg-icons/faChartColumn";
import {faChartLine} from "@fortawesome/free-solid-svg-icons/faChartLine";
import {faCheck} from "@fortawesome/free-solid-svg-icons/faCheck";
import {faChevronDown} from "@fortawesome/free-solid-svg-icons/faChevronDown";
import {faChevronLeft} from "@fortawesome/free-solid-svg-icons/faChevronLeft";
import {faChevronRight} from "@fortawesome/free-solid-svg-icons/faChevronRight";
import {faChevronUp} from "@fortawesome/free-solid-svg-icons/faChevronUp";
import {faChildReaching} from "@fortawesome/free-solid-svg-icons/faChildReaching";
import {faCircle} from "@fortawesome/free-solid-svg-icons/faCircle";
import {faCircleCheck} from "@fortawesome/free-solid-svg-icons/faCircleCheck";
import {faCircleInfo} from "@fortawesome/free-solid-svg-icons/faCircleInfo";
import {faCircleQuestion} from "@fortawesome/free-solid-svg-icons/faCircleQuestion";
import {faCircleUser} from "@fortawesome/free-solid-svg-icons/faCircleUser";
import {faClipboardList} from "@fortawesome/free-solid-svg-icons/faClipboardList";
import {faClock} from "@fortawesome/free-solid-svg-icons/faClock";
import {faCloud} from "@fortawesome/free-solid-svg-icons/faCloud";
import {faClover} from "@fortawesome/free-solid-svg-icons/faClover";
import {faCoins} from "@fortawesome/free-solid-svg-icons/faCoins";
import {faComments} from "@fortawesome/free-solid-svg-icons/faComments";
import {faCompactDisc} from "@fortawesome/free-solid-svg-icons/faCompactDisc";
import {faCompass} from "@fortawesome/free-solid-svg-icons/faCompass";
import {faComputerMouse} from "@fortawesome/free-solid-svg-icons/faComputerMouse";
import {faCookie} from "@fortawesome/free-solid-svg-icons/faCookie";
import {faCopy} from "@fortawesome/free-solid-svg-icons/faCopy";
import {faCrown} from "@fortawesome/free-solid-svg-icons/faCrown";
import {faDesktop} from "@fortawesome/free-solid-svg-icons/faDesktop";
import {faDiamond} from "@fortawesome/free-solid-svg-icons/faDiamond";
import {faDice} from "@fortawesome/free-solid-svg-icons/faDice";
import {faDog} from "@fortawesome/free-solid-svg-icons/faDog";
import {faDownload} from "@fortawesome/free-solid-svg-icons/faDownload";
import {faDrumstickBite} from "@fortawesome/free-solid-svg-icons/faDrumstickBite";
import {faDumbbell} from "@fortawesome/free-solid-svg-icons/faDumbbell";
import {faEllipsis} from "@fortawesome/free-solid-svg-icons/faEllipsis";
import {faEnvelope} from "@fortawesome/free-solid-svg-icons/faEnvelope";
import {faEnvelopeOpenText} from "@fortawesome/free-solid-svg-icons/faEnvelopeOpenText";
import {faEye} from "@fortawesome/free-solid-svg-icons/faEye";
import {faEyeSlash} from "@fortawesome/free-solid-svg-icons/faEyeSlash";
import {faFire} from "@fortawesome/free-solid-svg-icons/faFire";
import {faFlask} from "@fortawesome/free-solid-svg-icons/faFlask";
import {faFloppyDisk} from "@fortawesome/free-solid-svg-icons/faFloppyDisk";
import {faFolderOpen} from "@fortawesome/free-solid-svg-icons/faFolderOpen";
import {faGamepad} from "@fortawesome/free-solid-svg-icons/faGamepad";
import {faGear} from "@fortawesome/free-solid-svg-icons/faGear";
import {faGem} from "@fortawesome/free-solid-svg-icons/faGem";
import {faGift} from "@fortawesome/free-solid-svg-icons/faGift";
import {faGlobe} from "@fortawesome/free-solid-svg-icons/faGlobe";
import {faHandPointer} from "@fortawesome/free-solid-svg-icons/faHandPointer";
import {faHandshake} from "@fortawesome/free-solid-svg-icons/faHandshake";
import {faHeart} from "@fortawesome/free-solid-svg-icons/faHeart";
import {faHourglassHalf} from "@fortawesome/free-solid-svg-icons/faHourglassHalf";
import {faHouse} from "@fortawesome/free-solid-svg-icons/faHouse";
import {faInbox} from "@fortawesome/free-solid-svg-icons/faInbox";
import {faIndustry} from "@fortawesome/free-solid-svg-icons/faIndustry";
import {faKey} from "@fortawesome/free-solid-svg-icons/faKey";
import {faLifeRing} from "@fortawesome/free-solid-svg-icons/faLifeRing";
import {faLightbulb} from "@fortawesome/free-solid-svg-icons/faLightbulb";
import {faLink} from "@fortawesome/free-solid-svg-icons/faLink";
import {faList} from "@fortawesome/free-solid-svg-icons/faList";
import {faListCheck} from "@fortawesome/free-solid-svg-icons/faListCheck";
import {faLock} from "@fortawesome/free-solid-svg-icons/faLock";
import {faMagnifyingGlass} from "@fortawesome/free-solid-svg-icons/faMagnifyingGlass";
import {faMedal} from "@fortawesome/free-solid-svg-icons/faMedal";
import {faMeteor} from "@fortawesome/free-solid-svg-icons/faMeteor";
import {faMobileScreenButton} from "@fortawesome/free-solid-svg-icons/faMobileScreenButton";
import {faMoon} from "@fortawesome/free-solid-svg-icons/faMoon";
import {faPalette} from "@fortawesome/free-solid-svg-icons/faPalette";
import {faPaw} from "@fortawesome/free-solid-svg-icons/faPaw";
import {faPen} from "@fortawesome/free-solid-svg-icons/faPen";
import {faPills} from "@fortawesome/free-solid-svg-icons/faPills";
import {faPlugCircleXmark} from "@fortawesome/free-solid-svg-icons/faPlugCircleXmark";
import {faRainbow} from "@fortawesome/free-solid-svg-icons/faRainbow";
import {faReceipt} from "@fortawesome/free-solid-svg-icons/faReceipt";
import {faRepeat} from "@fortawesome/free-solid-svg-icons/faRepeat";
import {faRibbon} from "@fortawesome/free-solid-svg-icons/faRibbon";
import {faRightFromBracket} from "@fortawesome/free-solid-svg-icons/faRightFromBracket";
import {faRightToBracket} from "@fortawesome/free-solid-svg-icons/faRightToBracket";
import {faRobot} from "@fortawesome/free-solid-svg-icons/faRobot";
import {faRocket} from "@fortawesome/free-solid-svg-icons/faRocket";
import {faRotateLeft} from "@fortawesome/free-solid-svg-icons/faRotateLeft";
import {faRotateRight} from "@fortawesome/free-solid-svg-icons/faRotateRight";
import {faSackDollar} from "@fortawesome/free-solid-svg-icons/faSackDollar";
import {faScroll} from "@fortawesome/free-solid-svg-icons/faScroll";
import {faSeedling} from "@fortawesome/free-solid-svg-icons/faSeedling";
import {faShieldHalved} from "@fortawesome/free-solid-svg-icons/faShieldHalved";
import {faShirt} from "@fortawesome/free-solid-svg-icons/faShirt";
import {faSnowflake} from "@fortawesome/free-solid-svg-icons/faSnowflake";
import {faSoap} from "@fortawesome/free-solid-svg-icons/faSoap";
import {faSquare} from "@fortawesome/free-solid-svg-icons/faSquare";
import {faSquareCheck} from "@fortawesome/free-solid-svg-icons/faSquareCheck";
import {faStar} from "@fortawesome/free-solid-svg-icons/faStar";
import {faStore} from "@fortawesome/free-solid-svg-icons/faStore";
import {faSuitcase} from "@fortawesome/free-solid-svg-icons/faSuitcase";
import {faThumbtack} from "@fortawesome/free-solid-svg-icons/faThumbtack";
import {faTicket} from "@fortawesome/free-solid-svg-icons/faTicket";
import {faTrashCan} from "@fortawesome/free-solid-svg-icons/faTrashCan";
import {faTree} from "@fortawesome/free-solid-svg-icons/faTree";
import {faTriangleExclamation} from "@fortawesome/free-solid-svg-icons/faTriangleExclamation";
import {faTrophy} from "@fortawesome/free-solid-svg-icons/faTrophy";
import {faUpload} from "@fortawesome/free-solid-svg-icons/faUpload";
import {faUser} from "@fortawesome/free-solid-svg-icons/faUser";
import {faUserLock} from "@fortawesome/free-solid-svg-icons/faUserLock";
import {faUserPen} from "@fortawesome/free-solid-svg-icons/faUserPen";
import {faUserPlus} from "@fortawesome/free-solid-svg-icons/faUserPlus";
import {faUserShield} from "@fortawesome/free-solid-svg-icons/faUserShield";
import {faUsers} from "@fortawesome/free-solid-svg-icons/faUsers";
import {faVolumeHigh} from "@fortawesome/free-solid-svg-icons/faVolumeHigh";
import {faVolumeXmark} from "@fortawesome/free-solid-svg-icons/faVolumeXmark";
import {faWandMagicSparkles} from "@fortawesome/free-solid-svg-icons/faWandMagicSparkles";
import {faXmark} from "@fortawesome/free-solid-svg-icons/faXmark";

export const GAME_ICONS={
 "fa-arrow-left":faArrowLeft,"fa-arrow-right":faArrowRight,"fa-arrow-right-arrow-left":faArrowRightArrowLeft,
 "fa-arrow-up":faArrowUp,"fa-arrow-up-right-from-square":faArrowUpRightFromSquare,"fa-arrows-rotate":faArrowsRotate,
 "fa-award":faAward,"fa-bag-shopping":faBagShopping,"fa-ban":faBan,
 "fa-bars":faBars,"fa-baseball":faBaseball,"fa-basket-shopping":faBasketShopping,
 "fa-bath":faBath,"fa-bed":faBed,"fa-bell":faBell,
 "fa-bolt":faBolt,"fa-bone":faBone,"fa-bowl-food":faBowlFood,
 "fa-bullhorn":faBullhorn,"fa-bullseye":faBullseye,"fa-burst":faBurst,
 "fa-calendar-days":faCalendarDays,"fa-champagne-glasses":faChampagneGlasses,"fa-chart-column":faChartColumn,
 "fa-chart-line":faChartLine,"fa-check":faCheck,"fa-chevron-down":faChevronDown,"fa-chevron-left":faChevronLeft,
 "fa-chevron-right":faChevronRight,"fa-chevron-up":faChevronUp,"fa-child-reaching":faChildReaching,
 "fa-circle":faCircle,"fa-circle-check":faCircleCheck,"fa-circle-info":faCircleInfo,
 "fa-circle-question":faCircleQuestion,"fa-circle-user":faCircleUser,"fa-clipboard-list":faClipboardList,
 "fa-clock":faClock,"fa-cloud":faCloud,"fa-clover":faClover,
 "fa-coins":faCoins,"fa-comments":faComments,"fa-compact-disc":faCompactDisc,"fa-compass":faCompass,
 "fa-computer-mouse":faComputerMouse,"fa-cookie":faCookie,"fa-copy":faCopy,
 "fa-crown":faCrown,"fa-desktop":faDesktop,"fa-diamond":faDiamond,
 "fa-dice":faDice,"fa-dog":faDog,"fa-download":faDownload,
 "fa-drumstick-bite":faDrumstickBite,"fa-dumbbell":faDumbbell,"fa-ellipsis":faEllipsis,
 "fa-envelope":faEnvelope,"fa-envelope-open-text":faEnvelopeOpenText,"fa-eye":faEye,
 "fa-eye-slash":faEyeSlash,"fa-fire":faFire,"fa-flask":faFlask,
 "fa-floppy-disk":faFloppyDisk,"fa-folder-open":faFolderOpen,"fa-gamepad":faGamepad,
 "fa-gear":faGear,"fa-gem":faGem,"fa-gift":faGift,
 "fa-globe":faGlobe,"fa-hand-pointer":faHandPointer,"fa-handshake":faHandshake,
 "fa-heart":faHeart,"fa-hourglass-half":faHourglassHalf,"fa-house":faHouse,
 "fa-inbox":faInbox,"fa-industry":faIndustry,"fa-key":faKey,
 "fa-life-ring":faLifeRing,"fa-lightbulb":faLightbulb,"fa-link":faLink,
 "fa-list":faList,"fa-list-check":faListCheck,"fa-lock":faLock,
 "fa-magnifying-glass":faMagnifyingGlass,"fa-medal":faMedal,"fa-meteor":faMeteor,
 "fa-mobile-screen-button":faMobileScreenButton,"fa-moon":faMoon,"fa-palette":faPalette,
 "fa-paw":faPaw,"fa-pen":faPen,"fa-pills":faPills,
 "fa-plug-circle-xmark":faPlugCircleXmark,"fa-rainbow":faRainbow,"fa-receipt":faReceipt,"fa-repeat":faRepeat,
 "fa-ribbon":faRibbon,"fa-right-from-bracket":faRightFromBracket,"fa-right-to-bracket":faRightToBracket,
 "fa-robot":faRobot,"fa-rocket":faRocket,"fa-rotate-left":faRotateLeft,
 "fa-rotate-right":faRotateRight,"fa-sack-dollar":faSackDollar,"fa-scroll":faScroll,
 "fa-seedling":faSeedling,"fa-shield-halved":faShieldHalved,"fa-shirt":faShirt,
 "fa-snowflake":faSnowflake,"fa-soap":faSoap,"fa-square":faSquare,
 "fa-square-check":faSquareCheck,"fa-star":faStar,"fa-store":faStore,
 "fa-suitcase":faSuitcase,"fa-thumbtack":faThumbtack,"fa-ticket":faTicket,
 "fa-trash-can":faTrashCan,"fa-tree":faTree,"fa-triangle-exclamation":faTriangleExclamation,
 "fa-trophy":faTrophy,"fa-upload":faUpload,"fa-user":faUser,
 "fa-user-lock":faUserLock,"fa-user-pen":faUserPen,"fa-user-plus":faUserPlus,
 "fa-user-shield":faUserShield,"fa-users":faUsers,"fa-volume-high":faVolumeHigh,
 "fa-volume-xmark":faVolumeXmark,"fa-wand-magic-sparkles":faWandMagicSparkles,"fa-xmark":faXmark,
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
export const FA_REGULAR_FONT_FAMILY="FontAwesome6Free-Regular";
// regular=true draws the outline face (fa-regular on web, the
// fa-regular-400.ttf family the Expo entry loads on native) — used by
// the favorite heart: outline until tapped, then solid filled.
export default function GameIcon({name,size=16,color,style,regular=false}){
 const definition=GAME_ICONS[name]||GAME_ICONS["fa-paw"];
 if(Platform.OS==="web")return <i className={(regular?"fa-regular ":"fas ")+(GAME_ICONS[name]?name:"fa-paw")} aria-hidden="true" style={{fontSize:size,color,...style}}/>;
 const glyph=String.fromCodePoint(parseInt(definition.icon[3],16));
 return <Text style={[{fontFamily:regular?FA_REGULAR_FONT_FAMILY:FA_FONT_FAMILY,fontSize:size,color,textAlign:"center"},style]}>{glyph}</Text>;
}
// Catalog data (achievements, upgrades, goals, casino symbols) still
// carries an emoji field for save/cross-platform compatibility; render
// it as the matching fas fa glyph via src/components/emojiFaIcons.js.
export function GameEmojiIcon({emoji,size=16,color,style,fallback}){
 return <GameIcon name={faIconForEmoji(emoji,fallback)} size={size} color={color} style={style}/>;
}
