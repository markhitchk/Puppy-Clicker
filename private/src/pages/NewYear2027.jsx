import React, { useEffect, useState } from "react";
import PuppyArtwork from "../game/web/PuppyArtwork.jsx";
import { pupRewardsApi } from "../lib/pupWebApi.js";
import { ACCESSORY_ART, ACCESSORY_PLACEMENT } from "../game/src/assets/accessories.js";
import { FireworksBurst } from "../components/NewYearDecor.jsx";
import {
  localTimeZone, countdownParts, newYearPhase, claimOpen, huntOpen,
  accessoriesOpen, NEW_YEAR_TREATS, GOLDEN_PAW_HUNT_TREATS,
} from "../../supabase/functions/_shared/new-year.js";
import "./Christmas2026.css";
import "./NewYear2027.css";

// New Year 2027 Paw Drop — rolling release at each player's local
// midnight (Mark, 2026-12-28). Reuses the Christmas page's layout
// classes so the two seasonal pages cannot drift apart; gold/navy
// overrides live in NewYear2027.css. Claim is server-validated
// (api/gifts.js new-year-claim); this page only renders the window.
function useClock() {
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return clock;
}

function AccessoryCard({ name, description, open }) {
  const art = ACCESSORY_ART[name];
  const place = ACCESSORY_PLACEMENT[name];
  return (
    <article className="xmas26-gift-pup ny27-accessory">
      <div className="ny27-accessory-scene">
        <PuppyArtwork id="classic" name="Classic" uri="/assets/transparent/v1/v1_classic.png" size={120} lazy />
        {art && place ? (
          <img className="ny27-accessory-art" src={art.uri} alt="" aria-hidden="true" decoding="async"
            style={{ left: place.left, top: place.top, width: place.width, aspectRatio: place.aspect, transform: "rotate(" + place.rotate + ")" }} />
        ) : null}
      </div>
      <h3>{name}</h3>
      <p>{description}</p>
      <button className="xmas26-secondary" type="button" disabled={!open}
        onClick={() => window.location.assign("/play?tab=shop")}>
        {open ? "Claim free in Shop" : "Opens December 31 your time"}
      </button>
    </article>
  );
}

export default function NewYear2027() {
  const clock = useClock();
  const [timeZone] = useState(localTimeZone);
  const [fireworks, setFireworks] = useState(true);
  const [claimState, setClaimState] = useState(""); // ''|busy|claimed|already|error
  const [claimError, setClaimError] = useState("");
  const phase = newYearPhase(clock, timeZone);
  const countdown = countdownParts(clock, timeZone);
  const canClaim = claimOpen(clock, timeZone);
  const huntIsOpen = huntOpen(clock, timeZone);
  const accessoriesAreOpen = accessoriesOpen(clock, timeZone);

  async function claim() {
    setClaimState("busy");
    setClaimError("");
    try {
      const result = await pupRewardsApi({ action: "new-year-claim", timeZone });
      setClaimState(result.status === "already" ? "already" : "claimed");
    } catch (error) {
      setClaimState("error");
      setClaimError(
        error?.message === "SIGN_IN_REQUIRED"
          ? "Sign in with your Pup Account to claim."
          : error?.message === "NEW_YEAR_CLAIM_CLOSED"
            ? "The drop is not open in your timezone right now."
            : "The claim could not reach the server yet — try again shortly. Nothing is lost.");
    }
  }

  const claimLabel = claimState === "busy" ? "Claiming…"
    : claimState === "claimed" ? "Claimed — check Rewards"
    : claimState === "already" ? "Already claimed"
    : canClaim ? "Claim Treats + Countdown"
    : phase === "ended" ? "Claim window closed"
    : "Claim opens at your midnight";

  return (
    <div className="xmas26-page ny27-page">
      <header className="xmas26-hero ny27-hero">
        <div className="xmas26-hero-copy">
          <span className="xmas26-kicker ny27-kicker">PUPPY CLICKER · SEASONAL EVENT</span>
          <h1>New Year 2027 Paw Drop</h1>
          <p>December 31 – January 2 · your time · Countdown puppy, Treats &amp; gold paws</p>
          <p className="ny27-tz-pill"><i className="fas fa-star" aria-hidden="true" /> Your midnight · {timeZone}</p>
          <div className="xmas26-actions">
            <button className="xmas26-primary ny27-primary" type="button"
              onClick={() => document.getElementById("ny27-drop")?.scrollIntoView({ block: "start" })}>
              <i className="fas fa-gift" aria-hidden="true" /> Midnight Paw Drop
            </button>
            <button className="xmas26-secondary" type="button" onClick={() => setFireworks((v) => !v)} aria-pressed={fireworks}>
              <i className="fas fa-star" aria-hidden="true" /> {fireworks ? "Hide fireworks" : "Show fireworks"}
            </button>
          </div>
        </div>
        <div className="xmas26-hero-scene ny27-hero-scene">
          {fireworks && <>
            <FireworksBurst className="ny27-burst ny27-burst-left" color="#ffd166" />
            <FireworksBurst className="ny27-burst ny27-burst-right" color="#9be8ff" />
          </>}
          <PuppyArtwork id="v2_countdown" name="Countdown" uri="/assets/transparent/v2/v2_countdown.png" size={240} />
        </div>
      </header>

      <section className="xmas26-stats ny27-stats" aria-label="Event rewards">
        <div><strong>{NEW_YEAR_TREATS.toLocaleString()}</strong><span>Treats at your midnight</span></div>
        <div><strong>Countdown</strong><span>New Year puppy to keep</span></div>
        <div><strong>2</strong><span>Free accessories to keep</span></div>
        <div><strong>7</strong><span>Gold paws to find</span></div>
      </section>

      <div className="xmas26-layout">
        <div className="xmas26-calendar">
          <section className="xmas26-panel ny27-drop" id="ny27-drop" aria-label="Midnight Paw Drop">
            <span className="xmas26-kicker ny27-kicker">YOUR MIDNIGHT · JANUARY 1 · 12:00 AM YOUR TIME</span>
            <h2><i className="fas fa-star" aria-hidden="true" /> Midnight Paw Drop</h2>
            <div className="ny27-countdown" role="timer" aria-label="Countdown to your midnight">
              {[["days", countdown.days], ["hours", countdown.hours],
                ["minutes", countdown.minutes], ["seconds", countdown.seconds]].map(([label, value]) => (
                <div key={label}><strong>{String(value).padStart(2, "0")}</strong><span>{label}</span></div>
              ))}
            </div>
            <p>Counting down to <strong>your</strong> midnight. When it hits zero, claim <strong>{NEW_YEAR_TREATS.toLocaleString()} Treats</strong> and the <strong>Countdown</strong> puppy — once per account. Your gifts go to game notifications / Rewards HQ to claim.</p>
            <div className="xmas26-gift-pups">
              <article className="xmas26-gift-pup ny27-countdown-card">
                <PuppyArtwork id="v2_countdown" name="Countdown" uri="/assets/transparent/v2/v2_countdown.png" size={120} lazy />
                <h3>Countdown</h3>
                <p>Midnight-navy, star-speckled, and first to the party. Revamped for 2027 — his gold tag reads NewYear2027.</p>
                <button className="xmas26-secondary" type="button"
                  onClick={() => window.location.assign("/pupdex?pup=v2_countdown")}>View in PupDex</button>
              </article>
            </div>
            <div className="xmas26-actions">
              <button className="xmas26-primary ny27-primary" type="button"
                disabled={!canClaim || claimState === "busy" || claimState === "claimed" || claimState === "already"}
                onClick={claim}>
                <i className="fas fa-gift" aria-hidden="true" /> {claimLabel}
              </button>
              <button className="xmas26-secondary" type="button"
                onClick={() => window.location.assign("/rewards")}>Rewards HQ</button>
            </div>
            {claimState === "claimed" && <p role="status">Happy New Year! Your {NEW_YEAR_TREATS.toLocaleString()} Treats and Countdown are in your reward inbox.</p>}
            {claimState === "already" && <p role="status">You already claimed this year's Paw Drop. Happy New Year!</p>}
            {claimState === "error" && <p role="status">{claimError}</p>}
            <p>Claim through January 2 at 11:59 PM your time. Midnight comes to you — the drop opens when your timezone reaches January 1.</p>
            <p className="ny27-tz-pill"><i className="fas fa-star" aria-hidden="true" /> Your midnight · {timeZone}</p>
          </section>

          <section className="xmas26-panel" aria-label="2027 party accessories">
            <span className="xmas26-kicker ny27-kicker">FREE · KEEP FOREVER</span>
            <h2>2027 party accessories</h2>
            <div className="xmas26-gift-pups">
              <AccessoryCard name="2027 Party Hat" open={accessoriesAreOpen}
                description="Midnight-navy party hat with a gold 2027 and pompom. Wear it on any puppy." />
              <AccessoryCard name="Star Glasses" open={accessoriesAreOpen}
                description="Gold star frames for midnight. Wear them on any puppy." />
            </div>
            <p>Free in the Shop (Pup Coins tab), like the Santa Hat — claim December 31 through January 2, 11:59 PM your time.</p>
          </section>
        </div>

        <aside className="xmas26-side">
          <section className="xmas26-panel ny27-hunt">
            <span className="xmas26-kicker ny27-kicker">DECEMBER 31 – JANUARY 1 · YOUR TIME</span>
            <h2><i className="fas fa-paw" aria-hidden="true" /> Golden Paw Hunt</h2>
            <p className="ny27-hunt-paws" aria-hidden="true">
              {Array.from({ length: 7 }, (_, i) => <i key={i} className="fas fa-paw" />)}
            </p>
            <p>Find <strong>7 gold paws</strong> hiding around the game — the New Year edition of the daily Paw Hunt, with a bigger {GOLDEN_PAW_HUNT_TREATS} Treats bonus. Runs on your local dates.</p>
            <button className="xmas26-primary ny27-primary" type="button" disabled={!huntIsOpen}
              onClick={() => window.location.assign("/play")}>
              {huntIsOpen ? "Start Paw Hunt" : "Opens December 31 your time"}
            </button>
          </section>
          <section className="xmas26-panel">
            <h2>Event rules</h2>
            <ul className="xmas26-rules-list">
              <li>Rolling release: the countdown ends at <strong>your</strong> midnight — January 1, 2027 at 12:00 AM in your timezone ({timeZone} here).</li>
              <li>{NEW_YEAR_TREATS.toLocaleString()} Treats and the Countdown puppy once per account. Claim through January 2 at 11:59 PM your time from game notifications or Rewards HQ. Already own Countdown? You receive 1,000 Treats instead.</li>
              <li>Party Hat and Star Glasses are free to claim December 31 – January 2 your time, and yours to keep.</li>
              <li>Golden Paw Hunt runs December 31 – January 1 your time, one hunt per account.</li>
              <li>Puppy Clicker doesn't work over a VPN, proxy or Tor — turn it off to play and claim.</li>
            </ul>
          </section>
        </aside>
      </div>

      <div className="xmas26-actions">
        <button className="xmas26-secondary" type="button" onClick={() => window.location.assign("/play")}>Back to Puppy Clicker</button>
      </div>
    </div>
  );
}
