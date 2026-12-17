/* Family 100 service worker — app-shell precache + runtime cache for offline play. */
const CACHE_VERSION = "family100-v5";
const APP_SHELL = [
  "/dashboard",
  "/questions",
  "/categories",
  "/history",
  "/settings",
  "/game/setup",
  "/game/setup/competition",
  "/game/setup/play",
  "/game/play",
  "/game/judge/play",
  "/game/display/play",
  "/game/result/play",
  "/offline.html",
  "/manifest.webmanifest",
  "/icon.svg",
];

const HTML_ASSET_PATTERN = /(?:src|href)="(\/_next\/static\/[^"#]+)"/g;
const CSS_URL_PATTERN = /url\((['"]?)(\/_next\/static\/[^)'"]+)\1\)/g;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      await Promise.allSettled(
        APP_SHELL.map(async (route) => {
          const response = await fetch(new Request(route, { cache: "reload" }));
          if (!response.ok) return;
          await cache.put(route, response.clone());
          const contentType = response.headers.get("content-type") || "";
          if (contentType.includes("text/html")) {
            const html = await response.clone().text();
            await cacheHtmlAssets(cache, html);
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key.startsWith("family100-") && key !== CACHE_VERSION).map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

function isCacheable(response) {
  return response && response.ok && response.type === "basic";
}

async function cacheHtmlAssets(cache, html) {
  const urls = new Set();
  for (const match of html.matchAll(HTML_ASSET_PATTERN)) {
    if (match[1]) urls.add(match[1]);
  }

  await Promise.allSettled(
    Array.from(urls).map(async (url) => {
      if (await cache.match(url)) return;
      const response = await fetch(url);
      if (!isCacheable(response)) return;
      const contentType = response.headers.get("content-type") || "";
      await cache.put(url, response.clone());
      if (contentType.includes("text/css") || url.endsWith(".css")) {
        const css = await response.clone().text();
        await cacheCssAssets(cache, css, url);
      }
    }),
  );
}

async function cacheCssAssets(cache, css, cssUrl) {
  const urls = new Set();
  for (const match of css.matchAll(CSS_URL_PATTERN)) {
    if (match[2]) urls.add(match[2]);
  }
  if (urls.size === 0) return;
  const base = new URL(cssUrl, self.location.origin).href;

  await Promise.allSettled(
    Array.from(urls).map(async (relative) => {
      const absolute = new URL(relative, base);
      if (absolute.origin !== self.location.origin) return;
      const key = absolute.pathname;
      if (await cache.match(key)) return;
      const response = await fetch(key);
      if (!isCacheable(response)) return;
      await cache.put(key, response.clone());
    }),
  );
}

async function cacheRouteForOffline(path) {
  try {
    const url = new URL(path, self.location.origin);
    if (url.origin !== self.location.origin) return;
    const cache = await caches.open(CACHE_VERSION);
    const request = new Request(url.pathname + url.search, { cache: "reload" });
    const response = await fetch(request);
    if (!isCacheable(response)) return;
    await cache.put(url.pathname + url.search, response.clone());
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("text/html")) {
      const html = await response.clone().text();
      await cacheHtmlAssets(cache, html);
    }
  } catch {
    // Offline route caching is best-effort only.
  }
}

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "FAMILY100_CACHE_ROUTE") {
    event.waitUntil(cacheRouteForOffline(event.data.url));
  }
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_VERSION);
  try {
    const response = await fetch(request);
    if (isCacheable(response)) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw new Error("Offline and not cached");
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (isCacheable(response)) {
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache Next.js dev/HMR endpoints.
  if (url.pathname.includes("webpack-hmr") || url.pathname.startsWith("/__nextjs")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await networkFirst(request);
        } catch {
          if (url.pathname === "/") {
            return Response.redirect(new URL("/dashboard", self.location.origin).href, 302);
          }
          const cache = await caches.open(CACHE_VERSION);
          const cached =
            (await cache.match(request)) ||
            (await cache.match(url.pathname)) ||
            (await cache.match("/dashboard")) ||
            (await cache.match("/offline.html"));
          return cached || Response.error();
        }
      })(),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request).catch(() => Response.error()));
    return;
  }

  // RSC payloads and other same-origin GETs use network-first with cache fallback.
  event.respondWith(
    networkFirst(request).catch(async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await cache.match(request);
      return cached || Response.error();
    }),
  );
});
