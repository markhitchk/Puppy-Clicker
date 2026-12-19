import React, { useEffect, useRef, useState } from "react";
import {
  WEB_PREFERENCES_CHANGED,
  loadWebPreferences,
} from "../game/web/preferences.js";

// THE one Puppy Clicker loader. Every screen on the site uses this —
// full page, inside a card, inline in a tab/list, or as skeleton cards.
// Same panel, logo, colours and bar everywhere; only the words change.
//
// Simple like the original by default: logo, eyebrow, loading text, bar,
// footnote. No checklist, no visible percent.
// VERBOSE (Browser Settings > Appearance > Verbose loading, off by
// default): adds the step checklist, percent, "Step x of y", a live
// diagnostic log (step timings, slow-step and offline warnings, retries)
// and, on failure, the catalog error code + recovery + Copy diagnostics.
// Log/error text is plain-language only — never tokens, ids or raw
// exceptions. Callers pass log={[{level,text}]} and
// error={{code,title,message,recovery,supportRef}} from the error catalog.
// The bar LOADS, it does not bounce back and forth:
//   steps given    -> bar fills left-to-right as each real step finishes,
//                     percent = completed / total.
//   progress given -> bar fills to that fraction (0..1).
//   neither given  -> one-way sweep left-to-right on loop (a single fetch
//                     with no known steps). Never `alternate`, never reverse.
//
// PER SCREEN: each screen has its own steps + its own progress, starting
// at 0% when that screen starts loading. Nothing carries over between
// screens — give it key={screen} (or just mount it per screen) and pass
// completed as THAT screen's real work finishes:
//   <WebLoading key="play"  screen="play"  completed={2}/>
//   <WebLoading key="admin" screen="admin" completed={1}/>
//   <WebLoading key="shop"  screen="shop"  variant="compact" completed={0}/>
//   <WebLoading screen="puppies" variant="skeleton" count={8}/>
//   <WebLoading screen="page" variant="inline"/>
// Custom steps still override: steps={[...]} completed={n}.
//
// Backwards compatible: stage / detail / compact work exactly as before.
// The bar moves smoothly and continuously (no jump-wait-jump): between
// real steps it eases toward — but never reaches — the next step, and
// only a real completed step lets it cross that mark. 100% means done.
export const PUP_LOADING_SCREENS = {
  // Site / account
  home:     { eyebrow: "PUPPY CLICKER", title: "Loading Puppy Clicker…", detail: "Getting the site ready for you.",
              steps: ["Pup Account", "Site content"] },
  account:  { eyebrow: "PUP ACCOUNT", title: "Verifying your Pup Account", detail: "Checking your secure sign-in and account status.",
              steps: ["Secure sign-in", "Account status"],
              stepText: ["Checking your secure sign-in…", "Checking your account status…"] },
  callback: { eyebrow: "SECURE SIGN-IN", title: "Completing sign-in", detail: "Confirming your identity with Puppy Clicker.",
              steps: ["Identity confirmed", "Pup Account linked"] },
  admin:    { eyebrow: "PUPPY CLICKER · STAFF CONSOLE", title: "Loading Administration", detail: "Verifying staff permissions and loading the staff console.",
              steps: ["Staff permissions", "Console data", "Stats"],
              stepText: ["Verifying staff permissions…", "Loading console data…", "Loading stats…"] },
  // Game screens — each one loads (and reports) separately
  play:     { eyebrow: "PUPPY CLICKER", title: "Getting your puppy world ready", detail: "Preparing your puppies, rewards and game settings.",
              steps: ["Pup Account", "Saved puppies", "Rewards", "Settings"],
              stepText: ["Verifying your Pup Account…", "Loading your saved puppies…", "Loading rewards…", "Getting your settings ready…"] },
  progress: { eyebrow: "CLOUD PROGRESS", title: "Loading your saved puppies", detail: "Verifying protected progress before gameplay begins.",
              steps: ["Cloud save found", "Progress verified", "Puppies restored"] },
  puppies:  { eyebrow: "PUPPIES", title: "Loading your puppies…", detail: "Fetching your collection and the latest puppies.",
              steps: ["Puppy catalog", "Your collection", "Artwork"],
              stepText: ["Loading the puppy catalog…", "Loading your collection…", "Loading puppy artwork…"] },
  pupdex:   { eyebrow: "PUPDEX", title: "Loading PupDex…", detail: "Fetching the latest published puppies.",
              steps: ["Published puppies", "Rarities"] },
  shop:     { eyebrow: "SHOP", title: "Loading the Shop…", detail: "Fetching items, prices and your balance.",
              steps: ["Items", "Prices", "Your balance"],
              stepText: ["Loading Shop items…", "Checking prices…", "Checking your balance…"] },
  rewards:  { eyebrow: "REWARDS", title: "Loading rewards…", detail: "Checking what you can claim.",
              steps: ["Reward inbox", "Claim status"],
              stepText: ["Loading your reward inbox…", "Checking what you can claim…"] },
  care:     { eyebrow: "PUP CARE", title: "Loading Pup Care…", detail: "Checking on your puppy.",
              steps: ["Your puppy", "Care status"] },
  gacha:    { eyebrow: "PUPPY GACHA", title: "Loading Puppy Gacha…", detail: "Warming up the capsule machine.",
              steps: ["Capsule machine", "Your tickets"] },
  casino:   { eyebrow: "PUPPY CASINO", title: "Loading Puppy Casino…", detail: "Setting up the tables.",
              steps: ["Casino access", "Your chips"] },
  trade:    { eyebrow: "TRADE HUB", title: "Loading Trade Hub…", detail: "Fetching current trades.",
              steps: ["Trade listings", "Your offers"] },
  chat:     { eyebrow: "CHAT", title: "Loading chat…", detail: "Connecting you to the pack.",
              steps: ["Connection", "Recent messages"] },
  settings: { eyebrow: "SETTINGS", title: "Loading settings…", detail: "Fetching your preferences.",
              steps: ["Preferences", "Pup Account"] },
  // Site pages
  redeem:   { eyebrow: "REDEEM", title: "Loading Redeem…", detail: "Checking your Pup Account.",
              steps: ["Pup Account", "Redeem status"] },
  donate:   { eyebrow: "DONATE", title: "Loading Donate…", detail: "Preparing the donation panel.",
              steps: ["Pup Account", "Donation panel"] },
  christmas:{ eyebrow: "CHRISTMAS", title: "Loading Christmas…", detail: "Hanging the decorations.",
              steps: ["Advent calendar", "Your gifts"] },
  saving:   { eyebrow: "PUP ACCOUNT", title: "Saving…", detail: "Keeping your progress safe. Don't close this tab." },
  page:     { eyebrow: "PUPPY CLICKER", title: "Loading…", detail: "One moment while this page gets ready." },
};
// Legacy stage names still resolve to their screen.
PUP_LOADING_SCREENS.startup = PUP_LOADING_SCREENS.play;

const clamp01 = (n) => Math.min(1, Math.max(0, Number(n) || 0));

export default function WebLoading({
  screen,
  stage,              // legacy alias for screen
  variant,            // "full" | "compact" | "inline" | "skeleton"
  compact = false,    // legacy alias for variant="compact"
  eyebrow,
  title,
  detail,
  steps,              // string[] — real loading steps, in order
  completed,          // how many of those steps are actually done
  progress,           // 0..1, when the caller knows a real fraction
  count = 6,          // skeleton cards
  verbose,            // override; default reads Browser Settings
  log = [],           // verbose: [{level:"info"|"ok"|"warn"|"error", text}]
  error = null,       // catalog entry {code,title,message,recovery,supportRef}
  attempt = 1,        // verbose: which try this is (retries)
  onRetry,            // shows Try Again when error is set
  footnote = "Protected Pup Account · Your progress stays safe",
}) {
  const content = PUP_LOADING_SCREENS[screen || stage] || PUP_LOADING_SCREENS.play;
  const words = {
    eyebrow: eyebrow || content.eyebrow,
    title: title || content.title,
    detail: detail || content.detail,
  };
  const kind = variant || (compact ? "compact" : "full");
  // Storage can throw in restricted browsers; the loader must never be
  // the thing that crashes the screen it is loading.
  const readVerbose = () => {
    try { return Boolean(loadWebPreferences().verboseLoading); }
    catch { return false; }
  };
  const [prefVerbose, setPrefVerbose] = useState(readVerbose);
  useEffect(() => {
    const sync = () => setPrefVerbose(readVerbose());
    window.addEventListener(WEB_PREFERENCES_CHANGED, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(WEB_PREFERENCES_CHANGED, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const showVerbose = verbose != null ? Boolean(verbose) : prefVerbose;
  // Determinate only when the caller reports real work done.
  const stepList = steps || (completed != null ? content.steps : null);
  const doneCount = stepList ? Math.min(stepList.length, Math.max(0, completed || 0)) : 0;
  const fraction =
    progress != null ? clamp01(progress)
    : stepList && stepList.length ? doneCount / stepList.length
    : null; // null = unknown, one-way sweep
  // Smooth displayed progress: ease toward the next real milestone,
  // capped just below it, so the bar always creeps forward like a normal
  // loading screen instead of jumping to a step and stopping dead.
  const cap =
    fraction == null ? null
    : fraction >= 1 ? 1
    : stepList && stepList.length
      ? Math.min(0.99, (doneCount + 0.92) / stepList.length)
      : fraction;
  const [displayed, setDisplayed] = useState(0);
  const displayedRef = useRef(0);
  useEffect(() => {
    if (cap == null) return undefined;
    if (cap < displayedRef.current) { // new screen / reset: start again
      displayedRef.current = fraction || 0;
      setDisplayed(displayedRef.current);
    }
    const id = setInterval(() => {
      const cur = displayedRef.current;
      if (cur >= cap) { clearInterval(id); return; }
      const next = Math.min(cap, cur + Math.max(0.0015, (cap - cur) * 0.045));
      displayedRef.current = next;
      setDisplayed(next);
      if (next >= cap) clearInterval(id);
    }, 50);
    return () => clearInterval(id);
  }, [cap, fraction]);
  const percent =
    fraction == null ? null
    : fraction >= 1 ? 100
    : Math.min(99, Math.floor(displayed * 100));
  const [elapsedMs, setElapsedMs] = useState(0);
  const [autoLog, setAutoLog] = useState([]);
  const startedRef = useRef(Date.now());
  const stepStartedRef = useRef(Date.now());
  const prevDoneRef = useRef(0);
  const warnedRef = useRef(false);
  useEffect(() => {
    if (!showVerbose || error) return undefined;
    const id = setInterval(() => setElapsedMs(Date.now() - startedRef.current), 250);
    return () => clearInterval(id);
  }, [showVerbose, error]);
  const pushLog = (level, text) =>
    setAutoLog((rows) => [...rows.slice(-49), { level, text, at: Date.now() - startedRef.current }]);
  // Step transitions + slow-step warning (verbose diagnostics)
  useEffect(() => {
    if (!showVerbose) return;
    if (doneCount > prevDoneRef.current && stepList) {
      const label = stepList[doneCount - 1];
      const took = ((Date.now() - stepStartedRef.current) / 1000).toFixed(1);
      pushLog("ok", `${label} done in ${took}s`);
      stepStartedRef.current = Date.now();
      warnedRef.current = false;
    }
    prevDoneRef.current = doneCount;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneCount, showVerbose]);
  useEffect(() => {
    if (!showVerbose || error) return undefined;
    const id = setInterval(() => {
      const waiting = Date.now() - stepStartedRef.current;
      if (waiting > 8000 && !warnedRef.current && stepList && doneCount < stepList.length) {
        warnedRef.current = true;
        pushLog("warn", `Still loading ${stepList[doneCount]} (${Math.round(waiting / 1000)}s) — connection may be slow`);
      }
    }, 1000);
    const offline = () => pushLog("warn", "Connection lost — waiting to reconnect");
    const online = () => pushLog("ok", "Connection back");
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      clearInterval(id);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showVerbose, error, doneCount]);
  useEffect(() => {
    if (error) pushLog("error", `${error.code || "Error"} — ${error.title || error.message || "Loading failed"}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);


  const bar = (inline = false) => (
    <div
      className={"web-loading-track" + (inline ? " web-loading-track-inline" : "")}
      role="progressbar"
      aria-label={words.title}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent == null ? undefined : percent}
    >
      <div
        className={
          "web-loading-indicator" +
          (fraction == null ? " web-loading-indicator-sweep" : " web-loading-indicator-fill")
        }
        style={fraction == null ? undefined : { width: `${displayed * 100}%` }}
      />
    </div>
  );

  if (kind === "inline" || kind === "skeleton") {
    return (
      <div
        className={kind === "skeleton" ? "web-loading-skeleton" : undefined}
        role="status"
        aria-live="polite"
        aria-label={words.title}
      >
        <p className="web-loading-inline">
          <i className="fas fa-paw" aria-hidden="true" />
          <span>{words.title}</span>
          {bar(true)}
          {showVerbose && percent != null ? (
            <span className="web-loading-percent">{percent}%</span>
          ) : null}
        </p>
        {kind === "skeleton" ? (
          <div className="web-loading-skeleton-grid" aria-hidden="true">
            {Array.from({ length: count }, (_, i) => (
              <div key={i} className="web-loading-skeleton-card" />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={"web-loading" + (kind === "compact" ? " web-loading-compact" : "") + (error ? " web-loading-error" : percent === 100 ? " web-loading-ready" : "")}
      role="status"
      aria-live="polite"
      aria-label={words.title}
    >
      <div className="web-loading-glow" aria-hidden="true" />
      <div className="web-loading-panel">
        <div className="web-loading-particles" aria-hidden="true">
          <i className="fas fa-paw" /><i className="fas fa-paw" /><i className="fas fa-paw" />
          <i className="fas fa-star" /><i className="fas fa-paw" /><i className="fas fa-star" />
        </div>
        <div className="web-loading-mascot" aria-hidden="true">
          <img src="/assets/logos/puppy_clicker.png" alt="" width="108" height="108" />
          <span className="web-loading-spark"><i className="fas fa-star" aria-hidden="true" /></span>
        </div>
        <p className="web-loading-eyebrow">
          <i className="fas fa-paw" aria-hidden="true" /> {words.eyebrow}
        </p>
        <h1 key={error ? "error" : percent === 100 ? "ready" : (content.stepText && completed != null ? content.stepText[Math.min(doneCount, content.stepText.length - 1)] : words.title)} className="web-loading-title">
          {error ? (error.title || "Something went wrong") : percent === 100 ? "Ready!" : (content.stepText && completed != null ? content.stepText[Math.min(doneCount, content.stepText.length - 1)] : words.title)}
        </h1>
        <p className="web-loading-detail">{error ? (error.message || words.detail) : words.detail}</p>

        {showVerbose && stepList && stepList.length ? (
          <ol className="web-loading-steps">
            {stepList.map((label, i) => {
              const state = i < doneCount ? "done" : i === doneCount ? "now" : "todo";
              return (
                <li key={label} className={"web-loading-step web-loading-step-" + state}>
                  <span className="web-loading-step-mark" aria-hidden="true">
                    {state === "done" ? <i className="fas fa-check" /> : null}
                  </span>
                  <span>{label}</span>
                  <span className="web-loading-step-state">
                    {state === "done" ? "Done" : state === "now" ? "Loading…" : ""}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : null}
        {showVerbose && percent != null ? (
          <div className="web-loading-bar-head">
            <span>
              {stepList && stepList.length
                ? `Step ${Math.min(doneCount + 1, stepList.length)} of ${stepList.length}`
                : "Loading"}
            </span>
            <span className="web-loading-percent">{percent}%</span>
          </div>
        ) : null}
        {bar()}
        {error ? (
          <div className="web-loading-error-box" role="alert">
            {error.code ? <p className="web-loading-error-code">{error.code}</p> : null}
            {error.recovery ? <p className="web-loading-error-recovery">{error.recovery}</p> : null}
            {error.supportRef ? <p className="web-loading-error-ref">Support ref: {error.supportRef}</p> : null}
            {onRetry ? (
              <button type="button" className="web-loading-retry" onClick={onRetry}>
                <i className="fas fa-rotate-right" aria-hidden="true" /> Try Again
              </button>
            ) : null}
          </div>
        ) : null}
        {showVerbose ? (
          <div className="web-loading-log-wrap">
            <p className="web-loading-log-head">
              <span>Diagnostics · {screen || stage || "play"} · attempt {attempt}</span>
              <span>{(elapsedMs / 1000).toFixed(1)}s</span>
            </p>
            <ol className="web-loading-log" aria-label="Loading diagnostics">
              {[...autoLog, ...log].slice(-50).map((row, i) => (
                <li key={i} className={"web-loading-log-" + (row.level || "info")}>
                  <span className="web-loading-log-at">
                    {row.at != null ? `+${(row.at / 1000).toFixed(1)}s` : ""}
                  </span>
                  <span>{row.text}</span>
                </li>
              ))}
              {!autoLog.length && !log.length ? (
                <li className="web-loading-log-info"><span className="web-loading-log-at">+0.0s</span><span>Loading started</span></li>
              ) : null}
            </ol>
            <button
              type="button"
              className="web-loading-copy"
              onClick={() => {
                const lines = [
                  `Puppy Clicker loading diagnostics`,
                  `Screen: ${screen || stage || "play"} · Attempt: ${attempt} · Elapsed: ${(elapsedMs / 1000).toFixed(1)}s`,
                  ...(stepList || []).map((label, i) =>
                    `${i < doneCount ? "[done]" : i === doneCount && !error ? "[loading]" : "[waiting]"} ${label}`),
                  ...(error ? [`Error: ${error.code || ""} ${error.title || ""}`, error.message || ""] : []),
                  ...[...autoLog, ...log].map((row) => `${row.at != null ? `+${(row.at / 1000).toFixed(1)}s ` : ""}${row.text}`),
                ].filter(Boolean).join("\n");
                try { navigator.clipboard?.writeText(lines); } catch {}
              }}
            >
              <i className="fas fa-copy" aria-hidden="true" /> Copy diagnostics
            </button>
          </div>
        ) : null}
        {footnote ? <p className="web-loading-footnote">{footnote}</p> : null}
      </div>
    </div>
  );
}
