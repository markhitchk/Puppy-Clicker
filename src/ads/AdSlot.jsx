import React, {useEffect, useRef} from "react";

// Google AdSense (web only — this component ships in the website bundle,
// never in the Android app).
//
// Activation: set VITE_ADSENSE_CLIENT to the AdSense publisher ID
// (ca-pub-...) in the Vercel project env, or pass it via DEFAULT_CLIENT
// below. With only the client ID set, the AdSense script loads and Google
// Auto Ads can serve per the AdSense dashboard settings. For the manual
// unit above the footer, also set VITE_ADSENSE_SLOT_FOOTER to the ad
// unit's slot ID. With no client ID configured this renders nothing.
const DEFAULT_CLIENT = "ca-pub-9235625210787814";
const clientId = import.meta.env.VITE_ADSENSE_CLIENT || DEFAULT_CLIENT;

let scriptRequested = false;
function loadAdsense(id) {
  if (scriptRequested || typeof document === "undefined") return;
  scriptRequested = true;
  const script = document.createElement("script");
  script.async = true;
  script.crossOrigin = "anonymous";
  script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
    encodeURIComponent(id);
  document.head.appendChild(script);
}

export default function AdSlot({slot = import.meta.env.VITE_ADSENSE_SLOT_FOOTER || ""}) {
  const pushed = useRef(false);
  useEffect(() => {
    if (!clientId) return;
    loadAdsense(clientId);
    if (slot && !pushed.current) {
      pushed.current = true;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // Ad blockers / not yet loaded: the empty unit simply stays blank.
      }
    }
  }, [slot]);
  if (!clientId || !slot) return null;
  return (
    <div className="ad-slot" aria-label="Advertisement"
      style={{maxWidth: 970, margin: "24px auto 8px", padding: "0 16px", textAlign: "center"}}>
      <small style={{display: "block", opacity: 0.55, fontSize: 11, letterSpacing: "0.08em",
        textTransform: "uppercase", marginBottom: 4}}>Advertisement</small>
      <ins className="adsbygoogle" style={{display: "block"}}
        data-ad-client={clientId} data-ad-slot={slot}
        data-ad-format="auto" data-full-width-responsive="true"/>
    </div>
  );
}
