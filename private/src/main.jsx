import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import InAppBrowserWall from "./components/InAppBrowserWall.jsx";
import CrashBoundary from "./components/CrashBoundary.jsx";
import { currentInAppBrowser } from "./game/web/inAppBrowser.js";
import { initPlayerCache } from "./storage/playerCacheWeb.js";
import { claimStaleChunkReload } from "./lib/staleChunk.js";
import { initPwaInstallCapture } from "./lib/pwaInstall.js";

// Social apps' built-in browsers (Snapchat, Instagram, TikTok, ...) inject
// scripts that error on every page and restrict storage the game needs, so
// they get a wall asking the player to open the site in a real browser.
// The game (and its activity reporter) never mounts for them.
const inAppBrowser = currentInAppBrowser();
// Capture beforeinstallprompt at entry: the browser fires it once,
// early, and the Install Web App popup replays it from its button.
if(!inAppBrowser){initPwaInstallCapture();void initPlayerCache();}
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <CrashBoundary>{inAppBrowser ? <InAppBrowserWall app={inAppBrowser} /> : <App />}</CrashBoundary>
  </React.StrictMode>,
);

// A deploy replaces hashed chunks; a tab holding the previous index can
// fail to lazy-load the game (PUPPY-CRASH-902). Reload once to pick up the
// fresh index instead of leaving the player on a crash screen.
if(typeof window!=="undefined"){
 window.addEventListener("vite:preloadError",event=>{
  if(!claimStaleChunkReload())return;
  event.preventDefault();
  window.location.reload();
 });
}

if(import.meta.env.PROD&&"serviceWorker" in navigator){
 window.addEventListener("load",()=>{
  navigator.serviceWorker.register("/sw.js").catch(()=>{});
 });
}
