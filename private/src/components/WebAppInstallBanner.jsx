import React, {useEffect, useState, useSyncExternalStore} from "react";
import {
  WEB_APP_INSTALL_LAST_SEEN,
  WEB_APP_INSTALL_PERMANENTLY_DISMISSED,
  currentStandaloneDisplay,
  getPwaInstallServerSnapshot,
  getPwaInstallSnapshot,
  initPwaInstallCapture,
  isAndroidPhone,
  promptPwaInstall,
  shouldShowWebAppInstall,
  subscribePwaInstall,
} from "../lib/pwaInstall.js";
import {COOKIE_CHOICE_CHANGED, readCookieChoice} from "../privacy/cookiePreferences.js";
import {getPlayerCacheSync,setPlayerCacheSync,initPlayerCache} from "../storage/playerCacheWeb.js";
import {claimPopup,releasePopup,subscribePopupQueue} from "../lib/popupQueue.js";

// Install Web App popup: replaces the old Android app / Play Store
// banner in the same bottom-popup slot, with the same gates (Android
// phone, cookie choice first, one popup at a time, 3-day cooldown,
// permanent dismissal). The install event itself is captured early in
// main.jsx (pwaInstall.js); this component only decides visibility.
export default function WebAppInstallBanner() {
  const [wanted, setWanted] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [installing, setInstalling] = useState(false);
  const install = useSyncExternalStore(
    subscribePwaInstall, getPwaInstallSnapshot, getPwaInstallServerSnapshot);
  // Never offer to install inside the installed Web App itself.
  const visible = wanted && claimed && !install.installed && !currentStandaloneDisplay();

  useEffect(() => {
    initPwaInstallCapture();
    let alive = true;
    // Dismissal/cooldown live in Player Cache v2; a sync read before
    // hydration misses them and the banner resurrects, so wait for
    // init (hydrate + migrate) before deciding.
    const decide = () => {
    if (typeof window === "undefined" || !isAndroidPhone(
      navigator.userAgent,
      navigator.userAgentData?.mobile === true,
    )) return;
    if (window.location.pathname === "/auth/discord/callback") return;
    if (currentStandaloneDisplay()) return;
    const bannerStorage={getItem:key=>key===WEB_APP_INSTALL_PERMANENTLY_DISMISSED
      ?(getPlayerCacheSync('webAppInstallDismissed',{fallback:null})??window.localStorage.getItem(key))
      :(getPlayerCacheSync('webAppInstallLastSeen',{fallback:null})??window.localStorage.getItem(key))};
    if (!shouldShowWebAppInstall(bannerStorage)) return;
    // Overlay queue: wait until the cookie choice is made so banners never stack.
    if (!readCookieChoice()) {
      const show = () => { if (readCookieChoice()) { window.removeEventListener(COOKIE_CHOICE_CHANGED, show); setWanted(true); } };
      window.addEventListener(COOKIE_CHOICE_CHANGED, show);
      return () => window.removeEventListener(COOKIE_CHOICE_CHANGED, show);
    }
    setWanted(true);
    };
    initPlayerCache().then(() => { if (alive) decide(); }).catch(() => { if (alive) decide(); });
    return () => { alive = false; };
  }, []);
  // One bottom popup at a time: wait behind any QoL notice.
  useEffect(() => {
    if (!wanted) { releasePopup("web-app-install"); setClaimed(false); return; }
    const tryClaim = () => setClaimed(claimPopup("web-app-install"));
    tryClaim();
    const unsub = subscribePopupQueue(tryClaim);
    return () => { unsub(); releasePopup("web-app-install"); };
  }, [wanted]);

  useEffect(() => {
    if (visible) setPlayerCacheSync('webAppInstallLastSeen',String(Date.now()));
  }, [visible]);

  const close = (permanently = false) => {
    try {
      if (permanently) {
        setPlayerCacheSync('webAppInstallDismissed','1');
      }
    } catch {}
    setWanted(false);
  };

  const onInstall = async () => {
    if (installing) return;
    setInstalling(true);
    const outcome = await promptPwaInstall();
    setInstalling(false);
    // Accepted, or dismissed in the browser's own dialog: close with
    // the normal 3-day cooldown, never permanently. No dialog on offer
    // (Samsung Internet, Firefox, criteria not met, already installed
    // in browser context): show the manual steps instead of a dead end.
    if (outcome === "accepted" || outcome === "dismissed") close(false);
    else setShowSteps(true);
  };

  if (!visible) return null;
  return (
    <aside className="puppy-webapp-banner" aria-label="Install Puppy Clicker Web App">
      <div className="puppy-webapp-banner-icon" aria-hidden="true"><i className="fas fa-dog"/></div>
      <div className="puppy-webapp-banner-body">
        <strong>Install Puppy Clicker [Web App]</strong>
        <p>Add Puppy Clicker to your home screen for faster launching — same Pup Account, no Play Store download.</p>
        {showSteps
          ? <p className="puppy-webapp-banner-steps">Open your browser menu (⋮ or ≡), then tap <strong>Install app</strong> or <strong>Add to Home screen</strong>. Already see Puppy Clicker on your home screen? You're set — open it from there.</p>
          : null}
        <div className="puppy-webapp-banner-actions">
          <button type="button" className="puppy-webapp-banner-install" disabled={installing} onClick={onInstall}>{installing ? "Opening…" : "Install Web App"}</button>
          <button type="button" onClick={() => close(false)}>Not now</button>
          <button type="button" onClick={() => close(true)}>Don't show again</button>
        </div>
      </div>
      <button type="button" className="puppy-webapp-banner-close" aria-label="Dismiss Web App install suggestion" onClick={() => close(false)}>×</button>
    </aside>
  );
}
