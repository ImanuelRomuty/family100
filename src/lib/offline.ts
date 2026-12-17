/**
 * Offline support helpers.
 *
 * The service worker pre-caches static app shells. Dynamic game routes are
 * cached after the host opens them, but a brand-new game ID cannot be fetched
 * offline. In that case we use static fallback routes that read the game ID
 * from a query parameter instead.
 */

export function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

export function fullPageNavigate(href: string): void {
  if (typeof window === "undefined") return;
  window.location.assign(href);
}

/**
 * Maps a same-origin URL to its offline-friendly equivalent when needed.
 * Other routes are returned unchanged; they are pre-cached by the service
 * worker and served with a full browser navigation.
 */
export function getOfflineFallbackHref(url: URL): string {
  if (url.origin !== window.location.origin) return url.href;

  const segments = url.pathname.split("/").filter(Boolean);
  const decodeSegment = (segment: string) => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  };

  if (segments[0] === "game") {
    if (segments[1] === "result" && segments[2] && segments[2] !== "play") {
      const id = decodeSegment(segments[2]);
      return `/game/result/play?id=${encodeURIComponent(id)}${url.hash}`;
    }

    if (segments[2] === "result" && segments[1] && segments[1] !== "play") {
      const id = decodeSegment(segments[1]);
      return `/game/result/play?id=${encodeURIComponent(id)}${url.hash}`;
    }

    if (segments[2] === "judge" && segments[1] && segments[1] !== "play") {
      const id = decodeSegment(segments[1]);
      return `/game/judge/play?id=${encodeURIComponent(id)}${url.hash}`;
    }

    if (segments[2] === "display" && segments[1] && segments[1] !== "play") {
      const id = decodeSegment(segments[1]);
      return `/game/display/play?id=${encodeURIComponent(id)}${url.hash}`;
    }

    if (segments[2] === "setup" && segments[1] && segments[1] !== "play") {
      const id = decodeSegment(segments[1]);
      return `/game/setup/play?id=${encodeURIComponent(id)}${url.hash}`;
    }

    if (
      (segments[2] === "leaderboard" || segments[2] === "tie-breaker") &&
      segments[1] &&
      segments[1] !== "play"
    ) {
      const id = decodeSegment(segments[1]);
      return `/game/judge/play?id=${encodeURIComponent(id)}${url.hash}`;
    }

    if (segments.length === 2 && segments[1] !== "setup" && segments[1] !== "play" && segments[1] !== "judge" && segments[1] !== "display") {
      const id = decodeSegment(segments[1]!);
      return `/game/judge/play?id=${encodeURIComponent(id)}${url.hash}`;
    }
  }

  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * When offline, use a full browser navigation instead of the App Router's RSC
 * fetch. The service worker then serves pre-cached document HTML for static
 * routes and the fallback shells for dynamic game routes.
 */
export function installOfflineLinkInterceptor(): () => void {
  if (typeof document === "undefined") return () => undefined;

  const handleClick = (event: MouseEvent) => {
    if (!isOffline()) return;
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const target = event.target instanceof Element ? event.target.closest("a") : null;
    if (!target) return;
    if (target.hasAttribute("download")) return;

    const linkTarget = target.getAttribute("target");
    if (linkTarget && linkTarget !== "_self") return;

    const rawHref = target.getAttribute("href");
    if (!rawHref || rawHref.startsWith("#")) return;

    let url: URL;
    try {
      url = new URL(rawHref, window.location.href);
    } catch {
      return;
    }

    if (url.origin !== window.location.origin) return;
    if (url.protocol !== "http:" && url.protocol !== "https:") return;

    event.preventDefault();
    event.stopPropagation();
    window.location.assign(getOfflineFallbackHref(url));
  };

  document.addEventListener("click", handleClick, true);
  return () => document.removeEventListener("click", handleClick, true);
}

/**
 * Asks the service worker to store a route document for offline refresh.
 * Safe to call in development, offline, or in browsers without service worker
 * support.
 */
export async function cacheCurrentRouteForOffline(route: string): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (isOffline()) return;

  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const worker = registration?.active;
    if (!worker) return;

    const url = new URL(route, window.location.origin);
    if (url.origin !== window.location.origin) return;

    worker.postMessage({ type: "FAMILY100_CACHE_ROUTE", url: url.pathname + url.search });
  } catch {
    // Offline caching is a progressive enhancement; gameplay itself does not depend on it.
  }
}
