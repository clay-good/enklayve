import { describe, it, expect } from "vitest";
import worker, { type Env } from "../worker/index";

/**
 * Behavioral guard for the Cloudflare Worker's security-header contract
 * (BUILD-SPEC.md §2, §11) — the deploy-time boundary that makes "nothing ever
 * leaves your device" enforceable. The release audit only string-matches the
 * source for `connect-src 'none'`; this drives the real `fetch` with a mock
 * Static Assets binding and asserts every header, the per-path CSP variations,
 * and the cache policy. A dropped header, a loosened CSP, or a broken /ocr/
 * carve-out fails here rather than shipping silently.
 */
function mockEnv(body = "<!doctype html>", status = 200): Env {
  return {
    ASSETS: {
      fetch: async () =>
        new Response(body, {
          status,
          headers: { "Content-Type": "text/html" },
        }),
    },
  };
}

function get(path: string, env: Env = mockEnv()): Promise<Response> {
  return worker.fetch(new Request(`https://enklayve.com${path}`), env);
}

describe("worker security headers", () => {
  it("a page carries the full family header set and locks connect-src to 'none'", async () => {
    const h = (await get("/")).headers;
    const csp = h.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("wasm-unsafe-eval"); // a page never needs it
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).toContain("frame-ancestors 'none'");

    expect(h.get("Referrer-Policy")).toBe("no-referrer");
    expect(h.get("X-Content-Type-Options")).toBe("nosniff");
    expect(h.get("X-Frame-Options")).toBe("DENY");
    expect(h.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(h.get("Cross-Origin-Resource-Policy")).toBe("same-origin");

    const hsts = h.get("Strict-Transport-Security") ?? "";
    expect(hsts).toMatch(/max-age=\d{7,}/);
    expect(hsts).toContain("includeSubDomains");
    expect(hsts).toContain("preload");

    const pp = h.get("Permissions-Policy") ?? "";
    for (const feat of ["accelerometer", "camera", "geolocation", "microphone", "payment", "usb"]) {
      expect(pp, `${feat} must be disabled`).toContain(`${feat}=()`);
    }
  });

  it("the service worker may fetch same-origin, but pages stay 'none'", async () => {
    expect((await get("/sw.js")).headers.get("Content-Security-Policy")).toContain(
      "connect-src 'self'",
    );
    expect((await get("/")).headers.get("Content-Security-Policy")).toContain("connect-src 'none'");
  });

  it("the OCR assets get connect-src 'self' + wasm-unsafe-eval, scoped to /ocr/*", async () => {
    const ocr =
      (await get("/ocr/tesseract-core.wasm")).headers.get("Content-Security-Policy") ?? "";
    expect(ocr).toContain("connect-src 'self'");
    expect(ocr).toContain("script-src 'self' 'wasm-unsafe-eval'");

    // A sibling hashed asset is NOT relaxed.
    const asset = (await get("/assets/app-1234.js")).headers.get("Content-Security-Policy") ?? "";
    expect(asset).toContain("connect-src 'none'");
    expect(asset).not.toContain("wasm-unsafe-eval");
  });

  it("caches hashed assets immutably and revalidates html/manifest", async () => {
    // Each non-HTML path is served through a mock that answers with its own
    // content type. The shared `mockEnv` returns `text/html` for everything,
    // which is precisely the single-page-app fallback the worker now turns into
    // a 404 — a realistic asset server does not hand back a page for a .js.
    const served = (type: string): Env => ({
      ASSETS: {
        fetch: async () => new Response("body", { status: 200, headers: { "Content-Type": type } }),
      },
    });
    expect(
      (await get("/assets/index-abcd1234.js", served("text/javascript"))).headers.get(
        "Cache-Control",
      ),
    ).toBe("public, max-age=31536000, immutable");
    expect((await get("/")).headers.get("Cache-Control")).toBe("no-cache");
    expect((await get("/tools.html")).headers.get("Cache-Control")).toBe("no-cache");
    expect(
      (await get("/data/manifest.json", served("application/json"))).headers.get("Cache-Control"),
    ).toBe("no-cache");
    expect(
      (await get("/site.webmanifest", served("application/manifest+json"))).headers.get(
        "Cache-Control",
      ),
    ).toBe("no-cache");
    expect(
      (await get("/sitemap.xml", served("application/xml"))).headers.get("Cache-Control"),
    ).toBe("public, max-age=3600, must-revalidate");
  });

  it("passes the upstream status and body through, still decorated with headers", async () => {
    const res = await get("/missing", mockEnv("not found", 404));
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("not found");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Content-Security-Policy")).toContain("connect-src 'none'");
  });
});

describe("a sub-resource the asset server could not find", () => {
  /** The single-page-app fallback: 200, and the shell, whatever was asked for. */
  const spa = (): Env => ({
    ASSETS: {
      fetch: async () =>
        new Response("<!doctype html><title>enklayve</title>", {
          status: 200,
          headers: { "Content-Type": "text/html" },
        }),
    },
  });

  it("is a 404, not the home page wearing a .js URL", async () => {
    // A browser holding an index.html from before a deploy asks for the old
    // hashed chunk, which is gone. `not_found_handling = "single-page-
    // application"` hands back the shell with a 200, the browser parses a page
    // as a module, and a deploy looks to the reader like the code broke. The
    // service worker settled this in its own form one commit before this
    // session: a request that cannot be served is an error.
    const r = await get("/assets/index-OLDHASH.js", spa());
    expect(r.status).toBe(404);
    expect(r.headers.get("Content-Type")).toContain("text/plain");
  });

  it("never caches that miss, let alone for a year", async () => {
    // The path starts with /assets/, so the ordinary policy would be
    // `immutable` for a year — which would make one bad deploy permanent in
    // that browser.
    const r = await get("/assets/index-OLDHASH.js", spa());
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(r.headers.get("Cache-Control")).not.toContain("immutable");
  });

  it("still carries the security headers, because a 404 is a response too", async () => {
    const r = await get("/assets/index-OLDHASH.js", spa());
    expect(r.headers.get("Content-Security-Policy") ?? "").toContain("connect-src 'none'");
    expect(r.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("leaves the fallback alone for a route, which is what it is for", async () => {
    // Extensionless paths are the app's own routes and must open the shell.
    for (const path of ["/", "/take-home", "/deeply/nested/route"]) {
      const r = await get(path, spa());
      expect(r.status, `${path} should still open the app`).toBe(200);
    }
  });

  it("does not mistake a real asset for the fallback", async () => {
    const js: Env = {
      ASSETS: {
        fetch: async () =>
          new Response("export const a = 1;", {
            status: 200,
            headers: { "Content-Type": "text/javascript" },
          }),
      },
    };
    const r = await get("/assets/index-CURRENT.js", js);
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toContain("immutable");
  });

  it("passes a real 404 through rather than rewriting it", async () => {
    const missing: Env = {
      ASSETS: {
        fetch: async () => new Response("nope", { status: 404 }),
      },
    };
    expect((await get("/assets/gone.js", missing)).status).toBe(404);
  });

  it("does not cache a real error, whatever the path would have earned", async () => {
    // The cache policy is chosen from the path, so a genuine 404 on a hashed
    // asset was `immutable` for a year — the same permanence the fallback
    // branch refuses, reached from the other side — and an error anywhere else
    // was cached for an hour.
    const missing: Env = {
      ASSETS: { fetch: async () => new Response("nope", { status: 404 }) },
    };
    expect((await get("/assets/gone.js", missing)).headers.get("Cache-Control")).toBe("no-store");
    expect((await get("/data/gone.json", missing)).headers.get("Cache-Control")).toBe("no-store");

    const broken: Env = {
      ASSETS: { fetch: async () => new Response("boom", { status: 500 }) },
    };
    expect((await get("/index.html", broken)).headers.get("Cache-Control")).toBe("no-store");

    // And the security headers still ride along, because an error is a response.
    expect((await get("/assets/gone.js", missing)).headers.get("X-Frame-Options")).toBe("DENY");
  });
});

/**
 * A retired page has to say it moved.
 *
 * `not_found_handling = "single-page-application"` answers an extensionless path
 * with no file behind it by serving the app shell at 200, which is correct for
 * `/#/take-home` and wrong for a URL that used to be a calculator. To a crawler
 * that is a soft 404: the URL keeps indexing and now shows the home page under
 * the title it was ranked for, and a reader following a bookmark gets the same
 * silent wrong answer rather than the tool that replaced it.
 *
 * These assertions are about the contract, not the one entry: the redirect must
 * come before the asset fetch (otherwise the shell wins), must be a 301 so the
 * ranking signals move, and must still carry the security headers, because a
 * redirect is a response.
 */
describe("retired pages redirect instead of soft-404ing into the shell", () => {
  it("301s a retired tool page to the tool that replaced it", async () => {
    const res = await get("/tools/freedom-date");
    expect(res.status).toBe(301);
    expect(res.headers.get("Location")).toBe("https://enklayve.com/tools/debt-freedom");
  });

  it("redirects the .html form the build used to emit, which was reachable too", async () => {
    const res = await get("/tools/freedom-date.html");
    expect(res.status).toBe(301);
    expect(res.headers.get("Location")).toBe("https://enklayve.com/tools/debt-freedom");
  });

  it("answers before the asset server, so the shell cannot win the URL", async () => {
    // A mock that would hand back a 200 shell for anything, which is exactly
    // what production does for an extensionless miss.
    const res = await get("/tools/freedom-date", mockEnv("<!doctype html><title>home</title>"));
    expect(res.status).toBe(301);
    expect(await res.text()).toBe("");
  });

  it("carries the security headers, and is not cached on the device", async () => {
    const res = await get("/tools/freedom-date");
    expect(res.headers.get("Content-Security-Policy")).toContain("connect-src 'none'");
    expect(res.headers.get("Strict-Transport-Security")).toContain("max-age=");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Cache-Control")).toBe("no-cache");
  });

  it("leaves a live tool page alone", async () => {
    expect((await get("/tools/debt-freedom")).status).toBe(200);
  });
});
