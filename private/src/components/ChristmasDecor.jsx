import React from "react";
import "./ChristmasDecor.css";

// Sitewide Christmas decorations (Option C, full festive). Web seasonal
// chrome only, like WinterSnow: App.jsx passes christmasDecor only when
// the same gate as snow passes (admin winterEnabled && user winterSnow,
// creator routes excluded). Every piece is aria-hidden + pointer-events
// none (see ChristmasDecor.css) so decorations never block a tap, and
// the bulb/tree colors and geometry reuse the Christmas 2026 page
// (WinterDecor / .xmas26-lights / ChristmasTree in Christmas2026.jsx).
const BULB_COLORS = ["#ff9ab0", "#fce5a0", "#9be8ff", "#a8edc6"];

export function ChristmasGarland({ className = "" }) {
  return (
    <div className={"pup-xmas-garland " + className} aria-hidden="true" data-testid="christmas-garland">
      <span className="pup-xmas-garland-swag" />
      <span className="pup-xmas-garland-bulbs">
        {Array.from({ length: 28 }, (_, i) => (
          <i key={i} style={{ "--light-color": BULB_COLORS[i % 4], animationDelay: (i % 7) * 0.28 + "s" }} />
        ))}
      </span>
    </div>
  );
}

export function ChristmasWreath() {
  return (
    <svg className="pup-xmas-wreath" viewBox="0 0 72 72" aria-hidden="true" focusable="false" data-testid="christmas-wreath">
      <circle cx="36" cy="34" r="29" fill="none" stroke="#185c50" strokeWidth="9" />
      <circle cx="36" cy="34" r="29" fill="none" stroke="#2e7d68" strokeWidth="9" strokeDasharray="4 7" strokeLinecap="round" />
      <circle cx="36" cy="34" r="33" fill="none" stroke="#9fd6c9" strokeWidth="1.4" strokeDasharray="2 6" strokeLinecap="round" opacity=".8" />
      {[[36, 5], [58, 16], [64, 40], [50, 59], [22, 59], [8, 40], [14, 16]].map(([x, y]) => (
        <circle key={x + ":" + y} cx={x} cy={y} r="3.2" fill="#ef7e8b" stroke="#eafafa" strokeOpacity=".55" />
      ))}
      <path d="M36 62 26 55q-7 6 0 10l10-3 10 3q7-4 0-10z" fill="#ab395b" stroke="#ef7e8b" strokeWidth="1.4" />
      <circle cx="36" cy="62" r="3.4" fill="#ef7e8b" />
    </svg>
  );
}

// Same tree geometry/colors as ChristmasTree on the Christmas 2026 page.
export function ChristmasTreeDecor({ className = "" }) {
  return (
    <svg className={"pup-xmas-tree " + className} viewBox="0 0 160 220" aria-hidden="true" focusable="false" data-testid="christmas-tree">
      <ellipse cx="80" cy="207" rx="73" ry="10" fill="#c7ecff" opacity=".56" />
      <path d="M71 166h18v37H71z" fill="#765048" />
      <path d="m80 18-38 58h15L26 119h18L9 176q71 34 142 0l-35-57h18l-31-43h15z" fill="#185c50" stroke="#9fd6c9" strokeWidth="1.5" />
      <path d="M80 20 42 76q38 10 76 0M26 119q54 15 108 0M9 176q71 26 142 0" fill="none" stroke="#d7f5ef" strokeWidth="5" strokeLinecap="round" />
      <path d="M51 76q24 21 59 12M38 120q43 31 83 10M23 164q56 31 116 0" fill="none" stroke="#efc97c" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" />
      {[[62, 67, "#ef7e8b"], [98, 89, "#b6eaff"], [51, 109, "#ffcf7a"], [80, 115, "#f19bbd"], [105, 135, "#b6eaff"], [39, 154, "#ef7e8b"], [75, 151, "#ffcf7a"], [121, 167, "#ef9cb8"], [64, 174, "#b6eaff"]].map(([x, y, c]) => (
        <circle key={x + ":" + y} cx={x} cy={y} r="5" fill={c} stroke="#eafafa" strokeOpacity=".6" />
      ))}
      <path d="m80 2 4 10 11 1-8 7 2 11-9-6-9 6 2-11-8-7 11-1z" fill="#ffe3a1" stroke="#fff5ce" />
      <rect x="11" y="181" width="32" height="24" rx="3" fill="#ab395b" /><path d="M24 181h6v24" stroke="#ffdc9d" strokeWidth="4" />
      <rect x="116" y="187" width="34" height="19" rx="3" fill="#467ea6" /><path d="M130 187h6v19" stroke="#c1f5ff" strokeWidth="4" />
    </svg>
  );
}

// Lights arc over a hero puppy (homepage hero + demo scene only).
export function ChristmasLightsArc({ className = "" }) {
  const bulbs = Array.from({ length: 13 }, (_, i) => {
    const t = 0.04 + i * 0.0767;
    const x = (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * 160 + t * t * 314;
    const y = (1 - t) * (1 - t) * 58 + 2 * (1 - t) * t * -14 + t * t * 58;
    return { x, y, color: BULB_COLORS[i % 4], delay: (i % 7) * 0.28 };
  });
  return (
    <svg className={"pup-xmas-arc " + className} viewBox="0 0 320 72" aria-hidden="true" focusable="false" data-testid="christmas-lights-arc">
      <path d="M6 58 Q160 -14 314 58" fill="none" stroke="#769c91" strokeWidth="2" />
      <path d="M6 54 Q160 -18 314 54" fill="none" stroke="#185c50" strokeWidth="4" strokeDasharray="3 6" strokeLinecap="round" opacity=".85" />
      {bulbs.map((bulb, i) => (
        <ellipse key={i} className="pup-xmas-arc-bulb" cx={bulb.x} cy={bulb.y + 7} rx="4" ry="5.6"
          fill={bulb.color} style={{ animationDelay: bulb.delay + "s" }} />
      ))}
    </svg>
  );
}

export function ChristmasEventChip() {
  return (
    <a className="pup-xmas-event-chip" href="/26xmas" data-testid="christmas-event-chip">
      <i className="fas fa-tree" aria-hidden="true" /> Christmas event
    </a>
  );
}

// In-flow footer row: tree + gifts each side of a snowbank strip. Normal
// document flow (never a fixed overlay), so it cannot cover footer links.
export function ChristmasFooterDecor() {
  return (
    <div className="pup-xmas-footer-decor" aria-hidden="true" data-testid="christmas-footer-decor">
      <ChristmasTreeDecor className="pup-xmas-footer-tree" />
      <span className="pup-xmas-snowbank" />
      <ChristmasTreeDecor className="pup-xmas-footer-tree" />
    </div>
  );
}
