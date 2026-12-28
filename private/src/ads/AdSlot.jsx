import React, {useEffect, useState} from "react";

// Google AdSense, isolated edition (web bundle only, never the Android app).
//
// Ads never touch the page layout: this renders one small floating "Ads"
// button (fixed position, overlays nothing in the document flow). Tapping
// it opens a dedicated full-screen viewer with a single ad unit inside;
// closing it returns the player exactly where they were. No reward is
// offered and nothing encourages clicking the ad itself.
//
// Activation: the publisher ID is baked in below (it is public — it shows
// in every page's source). The button appears only once an ad unit slot
// is configured via VITE_ADSENSE_SLOT_VIEWER (or VITE_ADSENSE_SLOT_FOOTER).
// Keep Auto Ads OFF in the AdSense dashboard for this setup. The script
// loads ONLY after the player taps the Ads button (never on page load,
// so no Google cookies before that choice); Auto Ads would inject placements into
// pages, which this design deliberately avoids.
const clientId = import.meta.env.VITE_ADSENSE_CLIENT || "ca-pub-9235625210787814";
const slotId = import.meta.env.VITE_ADSENSE_SLOT_VIEWER ||
  import.meta.env.VITE_ADSENSE_SLOT_FOOTER || "";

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

export default function AdViewer() {
  const [open, setOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);
  useEffect(() => {
    if (!open) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers / script not ready: the viewer simply shows blank.
    }
    const onKey = (event) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, openCount]);
  if (!clientId || !slotId) return null;
  return (
    <>
      <button type="button" className="ad-viewer-button"
        onClick={() => { if (clientId && slotId) loadAdsense(clientId); setOpenCount((n) => n + 1); setOpen(true); }}
        style={{position: "fixed", right: 14, bottom: 14, zIndex: 9000,
          padding: "8px 14px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.25)",
          background: "rgba(16,18,26,0.88)", color: "#fff", fontSize: 13, cursor: "pointer",
          backdropFilter: "blur(4px)"}}>
        Ads
      </button>
      {open && (
        <div className="ad-viewer-overlay" role="dialog" aria-modal="true" aria-label="Advertisement"
          onClick={() => setOpen(false)}
          style={{position: "fixed", inset: 0, zIndex: 9500, background: "rgba(5,6,10,0.82)",
            display: "flex", alignItems: "center", justifyContent: "center", padding: 16}}>
          <div className="ad-viewer-panel" onClick={(event) => event.stopPropagation()}
            style={{width: "min(960px, 100%)", maxHeight: "92vh", overflow: "auto",
              background: "#10121a", borderRadius: 16, padding: 16,
              border: "1px solid rgba(255,255,255,0.14)"}}>
            <div style={{display: "flex", alignItems: "center", justifyContent: "space-between",
              marginBottom: 8}}>
              <small style={{opacity: 0.55, fontSize: 11, letterSpacing: "0.08em",
                textTransform: "uppercase"}}>Advertisement</small>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close advertisement"
                style={{padding: "6px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.25)",
                  background: "transparent", color: "#fff", cursor: "pointer"}}>
                Close
              </button>
            </div>
            <ins key={openCount} className="adsbygoogle" style={{display: "block"}}
              data-ad-client={clientId} data-ad-slot={slotId}
              data-ad-format="auto" data-full-width-responsive="true"/>
          </div>
        </div>
      )}
    </>
  );
}
