import React from "react";
import { useFonts } from "expo-font";
import NativeApp from "../src/game/App.jsx";
import {initPlayerCacheNative} from "../src/storage/playerCacheNative.js";

// One game UI: this Expo (Android) entry mounts the exact same root
// component the website's /play route renders (src/App.jsx -> <NativeApp/>),
// so the Android app and the website can never drift into two different
// games again. NativeApp brings its own SafeAreaProvider, error boundary
// and account gate, and PuppyApp manages the status bar itself, so the
// entry needs no extra wrappers — and no website chrome: on Android the
// game UI is the whole screen, exactly the component /play mounts.
//
// The one asset the entry must load first is the Font Awesome solid
// font: GameIcon (src/game/src/components/GameIcon.jsx) draws the
// game's icons as glyphs from fa-solid-900.ttf — version 6.5.2, the same
// glyph set the website's CDN stylesheet serves — registered under the
// family name GameIcon uses. Render nothing until it is ready (a failed
// load still mounts the game; only the icons would be missing).
export default function App() {
  React.useEffect(()=>{void initPlayerCacheNative();},[]);
  const [fontsLoaded, fontError] = useFonts({
    "FontAwesome6Free-Solid": require("@fortawesome/fontawesome-free/webfonts/fa-solid-900.ttf"),
    // Outline face for the favorite heart (regular until tapped, then solid).
    "FontAwesome6Free-Regular": require("@fortawesome/fontawesome-free/webfonts/fa-regular-400.ttf"),
  });
  if (!fontsLoaded && !fontError) return null;
  return <NativeApp />;
}
