/**
 * DayFlow service worker — Phase 17 offline app shell.
 *
 * Strategy:
 * - Navigations: network-first, then cached page, then /offline.html.
 * - Eligible static assets (/_next/static/, icons, manifest, fonts,
 *   styles/scripts/images): stale-while-revalidate.
 * - Everything else (including any API/dynamic requests): passthrough,
 *   never cached. Personal data lives in localStorage only and is
 *   never touched by this worker.
 *
 * Update lifecycle: NO skipWaiting(). A new worker waits until all
 * existing clients close, so an active session (e.g. focus timer)
 * is never interrupted or force-reloaded.
 *
 * Bump CACHE_VERSION for every shell change to evict stale caches.
 */
const CACHE_VERSION = "v1";
const SHELL_CACHE = `dayflow-shell-${CACHE_VERSION}`;
const RUNTIME_CACHE = `dayflow-runtime-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline.html";
const MAX_RUNTIME_ENTRIES = 80;

const PRECACHE_URLS = [
  "/",
  OFFLINE_URL,
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-512.png",
  "/icon.svg",
];

function isCacheable(response) {
  return response && response.ok && response.status === 200;
}

async function trimCache(cache, maxEntries) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - maxEntries; i++) {
    await cache.delete(keys[i]);
  }
}

async function put(runtimeCache, request, response) {
  const cache = await caches.open(runtimeCache);
  await cache.put(request, response);
  await trimCache(cache, MAX_RUNTIME_ENTRIES);
}

self.addEventListener("install", (event) => {
  // Deliberately no skipWaiting(): the new worker must wait.
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await cache.addAll(PRECACHE_URLS);
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter(
            (name) =>
              name.startsWith("dayflow-") &&
              name !== SHELL_CACHE &&
              name !== RUNTIME_CACHE,
          )
          .map((name) => caches.delete(name)),
      );
      // Claiming clients already controlled by this (newly activated)
      // worker's predecessor is safe; it never reloads pages.
      await self.clients.claim();
    })(),
  );
});

async function handleNavigation(request) {
  try {
    const response = await fetch(request);
    if (isCacheable(response)) {
      await put(SHELL_CACHE, request, response.clone());
    }
    return response;
  } catch {
    const cached =
      (await caches.match(request, { ignoreSearch: true })) ||
      (await caches.match("/", { ignoreSearch: true }));
    if (cached) return cached;
    const offline = await caches.match(OFFLINE_URL, { ignoreSearch: true });
    return (
      offline ||
      new Response("You are offline.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    );
  }
}

function isStaticAsset(request, url) {
  return (
    url.origin === self.location.origin &&
    (request.destination === "script" ||
      request.destination === "style" ||
      request.destination === "font" ||
      request.destination === "worker" ||
      request.destination === "image" ||
      url.pathname.startsWith("/_next/static/") ||
      url.pathname.startsWith("/icons/") ||
      url.pathname === "/manifest.webmanifest" ||
      url.pathname === "/icon.svg")
  );
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then(async (response) => {
      if (isCacheable(response)) {
        await put(RUNTIME_CACHE, request, response.clone());
      }
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never intercept cross-origin

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
  } else if (isStaticAsset(request, url)) {
    event.respondWith(staleWhileRevalidate(request));
  }
  // All other same-origin GETs fall through to the network uncached.
});
