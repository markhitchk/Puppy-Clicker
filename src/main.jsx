import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import InAppBrowserWall from "./components/InAppBrowserWall.jsx";
import { currentInAppBrowser } from "./native/web/inAppBrowser.js";

// Social apps' built-in browsers (Snapchat, Instagram, TikTok, ...) inject
// scripts that error on every page and restrict storage the game needs, so
// they get a wall asking the player to open the site in a real browser.
// The game (and its activity reporter) never mounts for them.
const inAppBrowser = currentInAppBrowser();
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {inAppBrowser ? <InAppBrowserWall app={inAppBrowser} /> : <App />}
  </React.StrictMode>,
);

if(import.meta.env.PROD&&"serviceWorker" in navigator){
 window.addEventListener("load",()=>{
  navigator.serviceWorker.register("/sw.js").catch(()=>{});
 });
}
