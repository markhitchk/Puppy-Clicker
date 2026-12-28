// Static mirror of the WebError "vpn" variant for edge middleware,
// which cannot import React/CSS. Same glass panel, red offset pulse
// (card 0.9s, page edge 1.5s phase-shifted .45s), header bar, giant
// "VPN" — its own error, never 403 (Mark, 2026-12-28) — and exactly
// one button, Check again, because Home is blocked too sitewide.
export function vpnBlockedHtml(supportRef) {
  const ref = /^[A-Za-z0-9]{4,32}$/.test(supportRef || "") ? supportRef : "vpncheck";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>VPN detected — Puppy Clicker</title>
<style>
  * { box-sizing: border-box; }
  html, body { height: 100%; overflow: hidden; }
  body { margin: 0; color: #effbff; background: #070b1d;
    font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
  .site-header { display: flex; align-items: center; gap: 10px; padding: 10px 16px;
    border-bottom: 1px solid #ffffff22; background: #0b1226; }
  .site-header img { width: 40px; height: 40px; }
  .site-header strong { font-size: 17px; }
  .site-header small { display: block; font-size: 10px; letter-spacing: .14em; color: #9fd6e8; }
  .web-error-page { position: relative; display: flex; justify-content: center; align-items: center;
    height: calc(100dvh - 61px); padding: 12px; overflow: hidden;
    background: radial-gradient(640px 420px at 50% -8%, rgba(0,229,255,.18), transparent 62%),
      radial-gradient(720px 480px at 50% 112%, rgba(124,108,255,.14), transparent 64%),
      linear-gradient(170deg, #0b1226, #070b1d 58%, #0a0d24); }
  .web-error-page::before { content: ""; position: fixed; inset: 0; z-index: 99998; pointer-events: none;
    box-shadow: inset 0 0 0 3px rgba(255,70,90,.95), inset 0 0 80px rgba(255,40,70,.6);
    animation: web-loading-page-flash 1.5s ease-in-out .45s infinite !important; }
  @keyframes web-loading-page-flash { 0%,100% { opacity: .25; } 50% { opacity: 1; } }
  .web-error-panel { position: relative; max-width: 610px; width: 100%;
    max-height: calc(100dvh - 85px); overflow-y: auto; padding: 20px 22px 18px;
    border: 1px solid rgba(255,92,122,.85); border-radius: 24px;
    background: linear-gradient(160deg, rgba(0,229,255,.16), rgba(25,28,43,.42) 44%, rgba(16,19,31,.48));
    -webkit-backdrop-filter: blur(22px) saturate(1.55); backdrop-filter: blur(22px) saturate(1.55);
    text-align: center; text-shadow: 0 1px 12px rgba(0,0,0,.45);
    animation: web-loading-card-flash .9s ease-in-out infinite !important; }
  @keyframes web-loading-card-flash {
    0%,100% { border-color: rgba(255,92,122,.55); box-shadow: inset 0 1px 0 rgba(255,255,255,.18), 0 24px 70px rgba(0,0,0,.55), 0 0 18px rgba(255,60,90,.3), 0 0 0 1px rgba(255,70,90,.35); }
    50% { border-color: rgba(255,92,122,1); box-shadow: inset 0 1px 0 rgba(255,255,255,.25), 0 24px 70px rgba(0,0,0,.55), 0 0 52px rgba(255,40,70,.85), 0 0 0 3px rgba(255,70,90,.9); } }
  @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    .web-error-panel { background: linear-gradient(160deg, #1a2b3d, #10131f); } }
  .eyebrow { font-size: 12px; letter-spacing: .13em; font-weight: 900; color: #ffb4c0; margin: 10px 0 6px; }
  .web-error-code { font-size: clamp(54px, 13vw, 92px); line-height: 1; font-weight: 1000;
    letter-spacing: -.02em; margin: 2px 0 8px;
    background: linear-gradient(125deg, #ff8fa3, #7bdffc 60%, #b9f1ff);
    background-clip: text; -webkit-background-clip: text; color: transparent; }
  .web-error-panel h1 { font-size: clamp(22px, 4vw, 32px); margin: 0 0 8px; }
  .web-error-subtitle { color: #d2edf7; font-size: 15px; font-weight: 700; line-height: 1.45; margin: 0 0 7px; }
  .web-error-help { font-size: 13.5px; line-height: 1.55; color: #c0d4de; margin: 0; }
  .web-loading-error-box { border: 1px solid #ff5c7a66; border-radius: 14px; padding: 12px; margin: 14px 0 0; background: #10182e99; }
  .web-loading-error-code { color: #ffb4c0; font-weight: 900; letter-spacing: .08em; margin: 0 0 4px; }
  .web-loading-error-ref { color: #c0d4de; font-size: 12.5px; margin: 0; }
  .web-error-actions { display: flex; justify-content: center; margin: 14px 0 10px; }
  .cta { min-height: 46px; min-width: 145px; padding: 14px 22px; border-radius: 999px;
    display: inline-flex; justify-content: center; align-items: center; gap: 8px;
    text-align: center; font-size: 14px; font-weight: 900; text-decoration: none;
    border: 1px solid transparent; cursor: pointer; font-family: inherit; }
  .cta-primary { color: #07141b; background: linear-gradient(135deg, #51efff, #00c4e0); box-shadow: 0 4px 24px #00e5ff25; }
  .web-error-footnote { color: #86aebe; font-size: 11px; margin: 0; }
  @media (max-width: 560px) {
    .web-error-panel { padding: 18px 16px; }
    .web-error-actions .cta { width: 100%; } }
</style>
</head>
<body>
  <header class="site-header">
    <img src="/assets/logos/puppy_clicker.png" alt="">
    <span><strong>Puppy Clicker</strong><small>HARLEY'S STUDIOS</small></span>
  </header>
  <div class="web-error-page">
    <section class="web-error-panel" role="alert" aria-labelledby="web-error-title">
      <img src="/assets/logos/puppy_clicker.png" alt="" width="72" height="72">
      <p class="eyebrow">PUPPY CLICKER · ERROR</p>
      <p class="web-error-code" aria-label="Error VPN">VPN</p>
      <h1 id="web-error-title">VPN detected</h1>
      <p class="web-error-subtitle">Puppy Clicker can't verify your timezone or region while a VPN, proxy or Tor connection is on.</p>
      <p class="web-error-help">Turn it off, wait about a minute, then check again to keep playing. Your puppies and progress are safe — this is not a ban.</p>
      <div class="web-loading-error-box">
        <p class="web-loading-error-code">VPN_BLOCKED</p>
        <p class="web-loading-error-ref">Support ref: ${ref} — quote this if you contact support.</p>
      </div>
      <div class="web-error-actions">
        <button type="button" class="cta cta-primary" onclick="window.location.reload()">Check again</button>
      </div>
      <p class="web-error-footnote">VPN check · No private account data is displayed</p>
    </section>
  </div>
</body>
</html>`;
}

export function vpnBlockedResponse(method, supportRef) {
  return new Response(method === "HEAD" ? null : vpnBlockedHtml(supportRef), {
    status: 403,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
