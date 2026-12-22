import { useSyncExternalStore } from "react";

// Chrome/Edge/Android fire this event; it is not in the standard DOM typings.
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type InstallState = {
  // Native prompt captured from the browser, ready to be shown on click
  deferred: BeforeInstallPromptEvent | null;
  installed: boolean;
};

const listeners = new Set<() => void>();
let state: InstallState = { deferred: null, installed: false };

function setState(next: Partial<InstallState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function isStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia("(display-mode: standalone)").matches;
}

// Registered at module load (imported from main.tsx) so the event is never missed before React mounts.
if (typeof window !== "undefined") {
  state = { deferred: null, installed: isStandalone() };
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    setState({ deferred: event as BeforeInstallPromptEvent });
  });
  window.addEventListener("appinstalled", () => setState({ deferred: null, installed: true }));
  window.matchMedia("(display-mode: standalone)").addEventListener("change", (e) => {
    if (e.matches) setState({ installed: true });
  });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
const isIos = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
// Safari has no install event: it needs manual "Add to Home Screen / Add to Dock" steps.
const isSafari = /Safari/.test(ua) && !/Chrome|CriOS|FxiOS|Edg|Android/.test(ua);
export const IS_MOBILE =
  (navigator as Navigator & { userAgentData?: { mobile: boolean } }).userAgentData?.mobile ??
  (/Android|iPhone|iPad|iPod|Mobile/i.test(ua) || isIos);

export type InstallMode = "prompt" | "manual-ios" | "manual-safari" | "hidden";

export function useInstallPrompt() {
  const current = useSyncExternalStore(subscribe, () => state, () => state);
  const mode: InstallMode = current.installed
    ? "hidden"
    : current.deferred
      ? "prompt"
      : isIos
        ? "manual-ios"
        : isSafari
          ? "manual-safari"
          : "hidden";

  // Shows the browser's own install dialog; returns true if the user accepted.
  const install = async (): Promise<boolean> => {
    const event = current.deferred;
    if (!event) return false;
    await event.prompt();
    const { outcome } = await event.userChoice;
    // A prompt event can only be used once
    setState({ deferred: null, installed: outcome === "accepted" });
    return outcome === "accepted";
  };

  return { mode, install, isMobile: IS_MOBILE };
}
