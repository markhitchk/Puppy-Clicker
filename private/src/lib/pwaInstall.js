// Web App (PWA) install capture + offer policy.
//
// The browser fires beforeinstallprompt once, early, and only when the
// site is installable. Capturing it after Player Cache init (the old
// QolNotices listener) could miss it for the whole visit, so main.jsx
// registers this capture at site entry, before React renders, and the
// install popup subscribes to the stored event. Everything here is
// injectable so tests need no browser.
export const WEB_APP_INSTALL_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000;
export const WEB_APP_INSTALL_LAST_SEEN = "puppy_webapp_install_last_seen_v1";
export const WEB_APP_INSTALL_PERMANENTLY_DISMISSED = "puppy_webapp_install_no_thanks_v1";
// Legacy Android-app offer keys: kept registered/clearable so migration
// and Privacy Center clearing still cover them, but they no longer gate
// any popup. Dismissing the old Android offer must not hide this one.
export const LEGACY_ANDROID_BANNER_LAST_SEEN = "puppy_android_install_last_seen_v1";
export const LEGACY_ANDROID_BANNER_PERMANENTLY_DISMISSED = "puppy_android_install_no_thanks_v1";

// UA is presentation-only. Never use this heuristic as an authorization check.
export function isAndroidPhone(userAgent = "", mobileHint = false) {
  return /Android/i.test(userAgent) && (/Mobile/i.test(userAgent) || mobileHint === true);
}

export function shouldShowWebAppInstall(storage, now = Date.now()) {
  try {
    // Player Cache v2 migration JSON-parses a legacy "1" into the
    // number 1; accept every shape the dismissal has ever had.
    const dismissed = storage.getItem(WEB_APP_INSTALL_PERMANENTLY_DISMISSED);
    if (dismissed === "1" || dismissed === 1 || dismissed === true) return false;
    const previous = Number(storage.getItem(WEB_APP_INSTALL_LAST_SEEN));
    return !Number.isFinite(previous) || previous <= 0 || now - previous >= WEB_APP_INSTALL_COOLDOWN_MS;
  } catch {
    return true; // Private mode / unavailable storage should not crash the site.
  }
}

// True when the page is already running as the installed Web App.
export function isStandaloneDisplay({displayModes = [], navigatorStandalone = false} = {}) {
  if (navigatorStandalone === true) return true;
  return displayModes.some(mode => ["standalone", "fullscreen", "minimal-ui"].includes(mode));
}

export function currentStandaloneDisplay(win = globalThis.window) {
  try {
    if (!win) return false;
    const modes = ["standalone", "fullscreen", "minimal-ui"]
      .filter(mode => win.matchMedia?.(`(display-mode: ${mode})`)?.matches);
    return isStandaloneDisplay({displayModes: modes, navigatorStandalone: win.navigator?.standalone === true});
  } catch {
    return false;
  }
}

export function createPwaInstallCapture() {
  let deferredEvent = null;
  let installed = false;
  let attachedTarget = null;
  const listeners = new Set();
  let snapshot = Object.freeze({promptAvailable: false, installed: false});
  const publish = () => {
    snapshot = Object.freeze({promptAvailable: deferredEvent !== null, installed});
    for (const listener of [...listeners]) {
      try { listener(); } catch {}
    }
  };
  const onBeforeInstallPrompt = event => {
    // Keep the browser's own mini-infobar from competing with our popup;
    // the stored event is replayed from the Install Web App button.
    event.preventDefault();
    deferredEvent = event;
    publish();
  };
  const onAppInstalled = () => {
    deferredEvent = null;
    installed = true;
    publish();
  };
  return {
    attach(target) {
      if (!target?.addEventListener || attachedTarget === target) return false;
      attachedTarget = target;
      target.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      target.addEventListener("appinstalled", onAppInstalled);
      return true;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot() {
      return snapshot;
    },
    // "accepted" | "dismissed" | "unavailable" | "error". The deferred
    // event is single-use: it is cleared whatever the outcome.
    async promptInstall() {
      const event = deferredEvent;
      if (!event) return "unavailable";
      deferredEvent = null;
      try {
        await event.prompt();
        const choice = await event.userChoice;
        publish();
        return choice?.outcome === "accepted" ? "accepted" : "dismissed";
      } catch {
        publish();
        return "error";
      }
    },
  };
}

const capture = createPwaInstallCapture();
const SERVER_SNAPSHOT = Object.freeze({promptAvailable: false, installed: false});

export function initPwaInstallCapture(win = globalThis.window) {
  return capture.attach(win);
}
export function subscribePwaInstall(listener) {
  return capture.subscribe(listener);
}
export function getPwaInstallSnapshot() {
  return capture.getSnapshot();
}
export function getPwaInstallServerSnapshot() {
  return SERVER_SNAPSHOT;
}
export function promptPwaInstall() {
  return capture.promptInstall();
}
