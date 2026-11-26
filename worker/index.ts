/**
 * Cloudflare Worker asset router for enklayve.com.
 *
 * The Worker serves the static `dist/` build (declared in wrangler.toml as
 * the ASSETS binding) and decorates every response with the family security
 * headers. The Content-Security-Policy is the entire privacy story: with
 * `connect-src 'none'` the browser physically cannot send the user's data
 * anywhere, even if a bug tried to. See BUILD-SPEC.md §2 and §11.
 */

/** Minimal shape of the Workers Static Assets binding (avoids a deps on the
 * full @cloudflare/workers-types; the binding only needs `fetch`). */
interface AssetFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS: AssetFetcher;
}

/**
 * Strict Content-Security-Policy per BUILD-SPEC.md §11.
 * `connect-src 'none'` means no fetch/XHR/WebSocket can leave the page — all
 * datasets are bundled at build time, so nothing is ever fetched at runtime.
 */
function cspFor(pathname: string): string {
  // Two SAME-ORIGIN worker scripts are the only exceptions to `connect-src
  // 'none'`, and each is justified the same way: it fetches same-origin static
  // assets only, has no server endpoint, and never touches the user's in-memory
  // data, so nothing can leave the device. EVERY PAGE keeps `connect-src 'none'`.
  //
  //   /sw.js          the offline service worker (BUILD-SPEC.md §8) — caches
  //                   same-origin assets.
  //   /ocr/*          the tesseract.js OCR worker + its wasm core + the bundled
  //                   language model (BUILD-SPEC-2 §2.2) — loads the scanned-image
  //                   reader on demand. WebAssembly compilation also needs
  //                   `'wasm-unsafe-eval'`, scoped to these asset responses only.
  //
  // A dedicated/service worker's CSP comes from its OWN response headers, not the
  // owner page's, so relaxing /ocr/* here does not loosen any page (the page that
  // spawns the worker stays `connect-src 'none'`; the worker, created from a
  // same-origin URL rather than a blob:, adopts the policy below).
  const isOcr = pathname.startsWith("/ocr/");
  const connectSrc = pathname === "/sw.js" || isOcr ? "connect-src 'self'" : "connect-src 'none'";
  const scriptSrc = isOcr ? "script-src 'self' 'wasm-unsafe-eval'" : "script-src 'self'";
  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    connectSrc,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "manifest-src 'self'",
    "worker-src 'self'",
  ].join("; ");
}

const PERMISSIONS_POLICY = [
  "accelerometer=()",
  "camera=()",
  "geolocation=()",
  "gyroscope=()",
  "magnetometer=()",
  "microphone=()",
  "payment=()",
  "usb=()",
].join(", ");

/** Headers applied to every response. */
function securityHeaders(pathname: string): Record<string, string> {
  return {
    "Content-Security-Policy": cspFor(pathname),
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": PERMISSIONS_POLICY,
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  };
}

/**
 * Cache policy: hashed assets under `/assets/*` are immutable for a year;
 * `index.html` and the data manifest must always be revalidated so a deploy
 * is picked up immediately.
 */
function cacheControlFor(pathname: string): string {
  if (pathname.startsWith("/assets/")) {
    return "public, max-age=31536000, immutable";
  }
  if (
    pathname === "/" ||
    pathname === "/sw.js" ||
    pathname.endsWith(".html") ||
    pathname.endsWith(".webmanifest") ||
    pathname.endsWith("/manifest.json")
  ) {
    return "no-cache";
  }
  return "public, max-age=3600, must-revalidate";
}

/**
 * Whether the asset server answered a sub-resource with the single-page-app
 * fallback — the shell, under a URL that asked for something else.
 *
 * `not_found_handling = "single-page-application"` is right for a navigation:
 * `/#/take-home` has no file behind it and must open the app. It is wrong for
 * everything else. A browser holding a cached `index.html` from before a deploy
 * asks for `/assets/index-OLDHASH.js`, that file is gone, and the asset server
 * hands back `200 text/html` carrying the home page — which the browser then
 * parses as a module and reports as a syntax error, so a deploy looks to the
 * reader like the code broke.
 *
 * The service worker learned this in its own form: a chunk missing from the
 * precache came back as the shell, and dropping a PDF into the Readout offline
 * failed as though the code were broken rather than as though the network were
 * gone. The rule it settled on is the rule here — a request that cannot be
 * served is an error, which is what it is.
 *
 * A path with a file extension is asking for that file. Nothing else is
 * treated as a miss, so extensionless routes keep the fallback that makes the
 * app open.
 */
function isSpaFallbackForAsset(pathname: string, response: Response): boolean {
  if (!response.ok) return false;
  const isHtml = (response.headers.get("Content-Type") ?? "").includes("text/html");
  if (!isHtml) return false;
  const file = pathname.slice(pathname.lastIndexOf("/") + 1);
  const dot = file.lastIndexOf(".");
  if (dot <= 0) return false; // extensionless: a route, not a file
  const ext = file.slice(dot + 1).toLowerCase();
  return ext !== "html";
}

/**
 * Pages that existed, were indexed, and have been retired into another page.
 *
 * A retired tool page cannot simply stop being built. `not_found_handling =
 * "single-page-application"` means an extensionless path with no file behind it
 * is answered with the app shell at `200` — which to a crawler is a soft 404:
 * the URL still works, still indexes, and now shows the home page instead of
 * the calculator it was ranked for. A reader who followed a bookmark gets the
 * same silent wrong answer.
 *
 * So each one names its successor and says so with a 301, which is the status
 * that tells a search engine to move the URL's accumulated signals rather than
 * drop them. Keys are the extensionless form the host serves and the `.html`
 * file the build used to emit, because both were reachable.
 */
const RETIRED_PAGES: Record<string, string> = {
  // 2026-11-26: the Debt Freedom Planner computes the same payoff date from the
  // same `debtPayoff` helper, and one debt is a list of one. Two doors to one
  // answer, in one hub.
  "/tools/freedom-date": "/tools/debt-freedom",
  "/tools/freedom-date.html": "/tools/debt-freedom",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    const movedTo = RETIRED_PAGES[url.pathname];
    if (movedTo) {
      return new Response(null, {
        status: 301,
        headers: {
          ...securityHeaders(url.pathname),
          Location: new URL(movedTo, url.origin).toString(),
          // A permanent redirect is permanent for the crawler, not for the
          // browser cache: these are our own routing decisions and we may well
          // revise one, so nothing pins it on a device for a year.
          "Cache-Control": "no-cache",
        },
      });
    }

    const assetResponse = await env.ASSETS.fetch(request);

    if (isSpaFallbackForAsset(url.pathname, assetResponse)) {
      // 404, and emphatically not the year of `immutable` this path would
      // otherwise earn — caching the shell under a hashed asset URL would make
      // one bad deploy permanent for that browser.
      return new Response("Not found", {
        status: 404,
        headers: {
          ...securityHeaders(url.pathname),
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    const headers = new Headers(assetResponse.headers);
    for (const [key, value] of Object.entries(securityHeaders(url.pathname))) {
      headers.set(key, value);
    }
    // A cache policy is a statement about a document, and an error is not the
    // document. The path decides the policy here, so a genuine 404 on
    // `/assets/x.js` earned `immutable` for a year — the same permanence the
    // fallback branch above refuses, arrived at from the other direction — and
    // an error on any other path was cached for an hour. Only a response that
    // is actually the asset gets the asset's policy.
    headers.set("Cache-Control", assetResponse.ok ? cacheControlFor(url.pathname) : "no-store");

    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  },
};
