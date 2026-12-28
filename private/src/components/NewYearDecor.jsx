import React from "react";
import "./NewYearDecor.css";

// New Year 2027 fireworks decor (rolling local dates: Dec 31–Jan 2 in
// the viewer's timezone). Same rules as ChristmasDecor: aria-hidden,
// pointer-events none so decor never blocks a tap, reduced-motion
// static. Mark, 2026-12-28: NO decor on the top-left site logo — the
// logo stays plain; garland, chip, hero arc and footer only.
const STAR_COLORS = ["#ffd166", "#9be8ff", "#ff9ab0", "#a8edc6"];

export function NewYearGarland({ className = "" }) {
  return (
    <div className={"pup-ny-garland " + className} aria-hidden="true" data-testid="newyear-garland">
      <span className="pup-ny-garland-swag" />
      <span className="pup-ny-garland-stars">
        {Array.from({ length: 28 }, (_, i) => (
          <i key={i} className="fas fa-star" style={{ color: STAR_COLORS[i % 4], animationDelay: (i % 7) * 0.28 + "s" }} />
        ))}
      </span>
    </div>
  );
}

export function FireworksBurst({ className = "", color = "#ffd166" }) {
  const rays = Array.from({ length: 8 }, (_, i) => {
    const angle = (i * Math.PI) / 4;
    return {
      x1: 40 + Math.cos(angle) * 10, y1: 40 + Math.sin(angle) * 10,
      x2: 40 + Math.cos(angle) * 34, y2: 40 + Math.sin(angle) * 34,
      cx: 40 + Math.cos(angle) * 38, cy: 40 + Math.sin(angle) * 38,
    };
  });
  return (
    <svg className={"pup-ny-burst " + className} viewBox="0 0 80 80" aria-hidden="true" focusable="false">
      {rays.map((ray, i) => (
        <g key={i} stroke={color} strokeWidth="3" strokeLinecap="round">
          <line x1={ray.x1} y1={ray.y1} x2={ray.x2} y2={ray.y2} />
          <circle cx={ray.cx} cy={ray.cy} r="3" fill={color} stroke="none" />
        </g>
      ))}
      <circle cx="40" cy="40" r="4" fill={color} />
    </svg>
  );
}

// Star arc over a hero puppy (homepage hero + demo scene only).
export function NewYearLightsArc({ className = "" }) {
  const stars = Array.from({ length: 13 }, (_, i) => {
    const t = 0.04 + i * 0.0767;
    const x = (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * 160 + t * t * 314;
    const y = (1 - t) * (1 - t) * 58 + 2 * (1 - t) * t * -14 + t * t * 58;
    return { x, y, color: STAR_COLORS[i % 4], delay: (i % 7) * 0.28 };
  });
  return (
    <svg className={"pup-ny-arc " + className} viewBox="0 0 320 72" aria-hidden="true" focusable="false" data-testid="newyear-lights-arc">
      <path d="M6 58 Q160 -14 314 58" fill="none" stroke="#8a7a4a" strokeWidth="2" />
      {stars.map((star, i) => (
        <path key={i} className="pup-ny-arc-star" fill={star.color}
          style={{ animationDelay: star.delay + "s" }}
          transform={"translate(" + star.x + " " + (star.y + 7) + ")"}
          d="m0-7 2 4.6 5 .6-3.7 3.4 1 4.9L0 13.4l-4.3 2.1 1-4.9L-7-2.8l5-.6z" />
      ))}
    </svg>
  );
}

export function NewYearEventChip() {
  return (
    <a className="pup-ny-event-chip" href="/newyear" data-testid="newyear-event-chip">
      <i className="fas fa-star" aria-hidden="true" /> 2027 New Year event · your midnight
    </a>
  );
}

// In-flow footer row: fireworks bursts either side of a confetti strip.
export function NewYearFooterDecor() {
  return (
    <div className="pup-ny-footer-decor" aria-hidden="true" data-testid="newyear-footer-decor">
      <FireworksBurst className="pup-ny-footer-burst" color="#ffd166" />
      <span className="pup-ny-confetti" />
      <FireworksBurst className="pup-ny-footer-burst" color="#9be8ff" />
    </div>
  );
}
