import React, {useEffect, useState} from "react";
import {client} from "../lib/supabase.js";
import {verifyPuppySession} from "../game/web/puppyOAuth.js";
import {
  ANDROID_BANNER_LAST_SEEN,
  ANDROID_BANNER_PERMANENTLY_DISMISSED,
  getConfiguredAndroidUrl,
  isAndroidPhone,
  shouldShowAndroidBanner,
} from "../lib/androidBannerPolicy.js";
import {COOKIE_CHOICE_CHANGED, readCookieChoice} from "../privacy/cookiePreferences.js";
import {getPlayerCacheSync,setPlayerCacheSync,initPlayerCache} from "../storage/playerCacheWeb.js";
import {claimPopup,releasePopup,subscribePopupQueue} from "../lib/popupQueue.js";

const androidUrl = getConfiguredAndroidUrl(
  import.meta.env.VITE_ANDROID_APP_URL ||
  "https://play.google.com/store/apps/details?id=com.harleytg.puppyclicker"
);

export default function AndroidAppBanner() {
  const [wanted, setWanted] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const visible = wanted && claimed;
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let alive = true;
    // Dismissal/cooldown live in Player Cache v2; the legacy
    // localStorage keys are deleted by migration. A sync read before
    // hydration misses them and the banner resurrects, so wait for
    // init (hydrate + migrate) before deciding.
    const decide = () => {
    if (typeof window === "undefined" || !isAndroidPhone(
      navigator.userAgent,
      navigator.userAgentData?.mobile === true,
    )) return;
    if (window.location.pathname === "/auth/discord/callback") return;
    const bannerStorage={getItem:key=>key===ANDROID_BANNER_PERMANENTLY_DISMISSED
      ?(getPlayerCacheSync('androidBannerDismissed',{fallback:null})??window.localStorage.getItem(key))
      :(getPlayerCacheSync('androidBannerLastSeen',{fallback:null})??window.localStorage.getItem(key))};
    if (!shouldShowAndroidBanner(bannerStorage)) return;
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
    if (!wanted) { releasePopup("android-banner"); setClaimed(false); return; }
    const tryClaim = () => setClaimed(claimPopup("android-banner"));
    tryClaim();
    const unsub = subscribePopupQueue(tryClaim);
    return () => { unsub(); releasePopup("android-banner"); };
  }, [wanted]);

  useEffect(() => {
    if (visible) setPlayerCacheSync('androidBannerLastSeen',String(Date.now()));
  }, [visible]);
  useEffect(() => {
    if (!visible || !client) return;
    let alive = true;
    const check = async () => {
      try {
        await verifyPuppySession(client);
        if (alive) setSignedIn(true);
      } catch {
        if (alive) setSignedIn(false);
      }
    };
    void check();
    const {data} = client.auth.onAuthStateChange(() => {
      // Do not perform awaited auth calls synchronously in the auth listener.
      setTimeout(() => { if (alive) void check(); }, 0);
    });
    return () => { alive = false; data?.subscription?.unsubscribe(); };
  }, [visible]);

  const close = (permanently = false) => {
    try {
      if (permanently) {
        setPlayerCacheSync('androidBannerDismissed','1');
      }
    } catch {}
    setWanted(false);
  };

  if (!visible) return null;
  return (
    <aside className="puppy-android-banner" aria-label="Official Puppy Clicker Android app">
      <div className="puppy-android-banner-icon" aria-hidden="true"><i className="fas fa-dog"/></div>
      <div className="puppy-android-banner-body">
        <strong>You're on Android!</strong>
        <p>{signedIn
          ? "Enjoy Puppy Clicker on Android with your existing Pup Account."
          : "Download the official Puppy Clicker app for a better experience."}</p>
        <div className="puppy-android-banner-actions">
          {androidUrl
            ? <a className="puppy-android-banner-download" href={androidUrl} target="_blank" rel="noopener noreferrer">Get the Android app</a>
            : <span className="puppy-android-banner-unavailable">Android download link coming soon</span>}
          <button type="button" onClick={() => close(false)}>Not now</button>
          <button type="button" onClick={() => close(true)}>Don't show again</button>
        </div>
      </div>
      <button type="button" className="puppy-android-banner-close" aria-label="Dismiss Android app suggestion" onClick={() => close(false)}>×</button>
    </aside>
  );
}
