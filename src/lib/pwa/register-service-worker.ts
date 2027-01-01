/**
 * Service worker registration (Phase 17).
 *
 * Client-only: call from a `useEffect`, never during server rendering.
 * No skipWaiting() is requested anywhere, so a new worker waits until
 * existing clients close instead of interrupting an active session.
 * Registration failures are swallowed — the app must work without a
 * service worker.
 */

/** Minimal typing for the (Chromium-only) install-prompt event. */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let registrationPromise: Promise<ServiceWorkerRegistration | null> | null =
  null;
let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;

function captureInstallPrompt() {
  if (deferredInstallPrompt) return;
  window.addEventListener("beforeinstallprompt", (event) => {
    // Stored for a future user-controlled install action only. The
    // browser's default behaviour is left alone: nothing is forced
    // or prompted on a timer, and no installation UI is rendered.
    deferredInstallPrompt = event as BeforeInstallPromptEvent;
  });
}

/**
 * Returns the deferred `beforeinstallprompt` event, if the browser
 * has fired one. Callers (if any) should only invoke `prompt()` from
 * an explicit user gesture, honoring the user's choice.
 */
export function getDeferredInstallPrompt(): BeforeInstallPromptEvent | null {
  return deferredInstallPrompt;
}

export function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return Promise.resolve(null);
  }
  captureInstallPrompt();
  // Skip in development: caches would serve stale dev assets, and the
  // production build is the supported offline/installable target.
  if (process.env.NODE_ENV !== "production") {
    return Promise.resolve(null);
  }
  // One registration per page load, even under React StrictMode
  // double-mounting in dev / remounts in prod.
  registrationPromise ??= navigator.serviceWorker
    .register("/sw.js", { scope: "/" })
    .catch(() => null);
  return registrationPromise;
}
