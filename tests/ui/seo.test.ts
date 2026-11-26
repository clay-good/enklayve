import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  renderToolPage,
  searchName,
  SEARCH_NAMED_IDS,
  toolPages,
  toolPagePath,
  toolPageUrl,
} from "../../scripts/tool-pages";
import {
  statePages,
  stateInfos,
  statePageUrl,
  workedExample,
  STATES_INDEX_URL,
} from "../../scripts/state-pages";
import { guidePages, GUIDES } from "../../scripts/guides";
import { HUB_NARRATIVE } from "../../src/tiles/hubNarrative";
import { TAX_YEAR } from "../../scripts/shards";
import { US_STATES } from "../../src/data/usStates";
import { ANTI_BUDGET_SECTIONS } from "../../src/ui/guideCopy";
import { loadLazyHows } from "../../src/tiles/lazy";
import { pmiEndDateTile } from "../../src/tiles/pmiEndDate";
import { escapeHtml } from "../../scripts/tools-index";
import { renderSitemap, renderRobots, SITE_ORIGIN } from "../../scripts/sitemap";
import { indexablePaths } from "../../scripts/indexable";
import { injectHomeSeo, HEAD_MARKER, FALLBACK_MARKER } from "../../scripts/home-page";
import { renderAboutPage, ABOUT_PAGE_PATH, ABOUT_PAGE_URL } from "../../scripts/about-page";
import { renderToolsIndex, INDEX_PAGE_URL } from "../../scripts/tools-index";
import { ABOUT_POINTS, US_RESOURCES } from "../../src/ui/aboutCopy";
import { HOME_TITLE } from "../../src/ui/seo";
import { TILES, SUB_TOOLS } from "../../src/tiles/registry";
import { TOOL_NARRATIVE } from "../../scripts/tool-narrative";

/** Every indexable tool page: the registered tiles (hubs + My Plan) plus each
 *  hosted sub-tool calculator. */
const PAGE_COUNT = TILES.length + SUB_TOOLS.length;

/**
 * The crawlability surface (BUILD-SPEC.md §11, Phase 11): one pre-rendered shell
 * per tile, a sitemap of every indexable URL, and a robots.txt. These guard all
 * three against registry drift — every tool must keep a stable, indexable home.
 */
describe("per-tile static shells", () => {
  it("emits one shell per registered tile and per hosted sub-tool", () => {
    const pages = toolPages();
    expect(pages.length).toBe(PAGE_COUNT);
    const names = new Set(pages.map((p) => p.fileName));
    expect(names.size).toBe(pages.length);
    for (const tile of TILES) {
      expect(names.has(toolPagePath(tile.id))).toBe(true);
    }
    for (const { tile } of SUB_TOOLS) {
      expect(names.has(toolPagePath(tile.id))).toBe(true);
    }
  });

  it("each shell is a complete document with the tool's name, a canonical, and a link into the app", () => {
    for (const tile of TILES) {
      const html = renderToolPage(tile);
      expect(html).toContain("<!doctype html>");
      // Keyword-carrying title: the name people search for, then what it costs.
      expect(html).toContain(
        `<title>${escapeHtml(searchName(tile, true))} · Free &amp; private · enklayve</title>`,
      );
      // A real, deep link into the live on-device tool.
      expect(html).toContain(`href="/#/${tile.id}"`);
      // A self-referential canonical for search engines.
      expect(html).toContain(
        `<link rel="canonical" href="${SITE_ORIGIN}/${toolPageUrl(tile.id)}" />`,
      );
      // Navigation back to the home and the index.
      expect(html).toContain(`href="/${INDEX_PAGE_URL}"`);
    }
  });

  it("carries SoftwareApplication and BreadcrumbList structured data that parses", () => {
    for (const { tile, hubId } of SUB_TOOLS) {
      const html = renderToolPage(tile, hubId);
      const blocks = [
        ...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
      ];
      expect(blocks.length).toBe(2);
      const [app, crumbs] = blocks.map((m) => JSON.parse(m[1]!));
      expect(app["@type"]).toBe("SoftwareApplication");
      expect(app.isAccessibleForFree).toBe(true);
      expect(app.offers.price).toBe("0");
      expect(crumbs["@type"]).toBe("BreadcrumbList");
      // home → All tools → the hub that hosts it → this tool.
      expect(crumbs.itemListElement.length).toBe(4);
      expect(crumbs.itemListElement.at(-1).name).toBe(tile.title);
    }
  });

  /**
   * Sixty-nine landing pages reachable only from the sitemap are sixty-nine
   * orphans. Every calculator's page links the others in its hub, so a crawler
   * that finds one finds the rest, and so does a reader.
   */
  it("links the other calculators in the same hub, and the hub lists the ones it holds", () => {
    for (const { tile, hubId } of SUB_TOOLS) {
      const siblings = SUB_TOOLS.filter((s) => s.hubId === hubId && s.tile.id !== tile.id);
      const html = renderToolPage(tile, hubId);
      for (const s of siblings) {
        expect(html).toContain(`href="/${toolPageUrl(s.tile.id)}"`);
      }
    }
    for (const hub of TILES) {
      const html = renderToolPage(hub);
      for (const s of SUB_TOOLS.filter((s) => s.hubId === hub.id)) {
        expect(html).toContain(`href="/${toolPageUrl(s.tile.id)}"`);
      }
    }
  });

  it("deep-links a hosted calculator into its hub, already switched to it", () => {
    const { tile, hubId } = SUB_TOOLS[0]!;
    expect(renderToolPage(tile, hubId)).toContain(`href="/#/${hubId}?tool=${tile.id}"`);
  });

  it("loads nothing cross-origin (only same-origin styles inline; external links are anchors)", () => {
    for (const tile of TILES) {
      const html = renderToolPage(tile);
      // No cross-origin <script>/<link rel=stylesheet>/<img> loads.
      expect(/<script[^>]+src\s*=\s*"https?:\/\//i.test(html)).toBe(false);
      expect(/<link[^>]+href\s*=\s*"https?:\/\/(?!enklayve\.com\/tools\/)/i.test(html)).toBe(false);
      expect(/<img[^>]+src\s*=\s*"https?:\/\//i.test(html)).toBe(false);
    }
  });
});

describe("home index.html SEO head", () => {
  // The home is the primary indexable page (the SPA shell), and its head is
  // filled in at build time from the registry (scripts/home-page.ts) so the
  // counts and the catalog it claims cannot drift from the tools that exist.
  // This guards the shipped head — the injected result, not the template.
  const source = readFileSync(resolve(__dirname, "../../index.html"), "utf8");
  const html = injectHomeSeo(source);

  it("leaves no un-injected marker behind", () => {
    expect(source).toContain(HEAD_MARKER);
    expect(source).toContain(FALLBACK_MARKER);
    expect(html).not.toContain(HEAD_MARKER);
    expect(html).not.toContain(FALLBACK_MARKER);
  });

  it("carries a canonical, robots, and a keyword-carrying title + description", () => {
    expect(html).toContain(`<link rel="canonical" href="${SITE_ORIGIN}/" />`);
    expect(html).toMatch(/<meta name="robots" content="index, follow" \/>/);
    // The shell sets the same string as the document title on the home, so the
    // tab and the search result say one thing.
    expect(html).toContain(`<title>${escapeHtml(HOME_TITLE)}</title>`);
    expect(HOME_TITLE.toLowerCase()).toContain("free");
    expect(html).toMatch(/<meta name="description" content="[^"]{80,}"/);
  });

  it("names the catalog for a crawler that never runs the app", () => {
    // Without this block the front page of a site with sixty-nine calculators
    // is an empty <div> to anything that does not execute JavaScript.
    for (const hub of TILES) {
      expect(html).toContain(escapeHtml(hub.title));
      expect(html).toContain(`href="/${toolPageUrl(hub.id)}"`);
    }
    expect(html).toContain(`href="/${INDEX_PAGE_URL}"`);
  });

  it("carries Open Graph and Twitter card tags for social previews", () => {
    for (const prop of [
      "og:type",
      "og:site_name",
      "og:title",
      "og:description",
      "og:url",
      "og:image",
    ]) {
      expect(html).toContain(`property="${prop}"`);
    }
    expect(html).toContain('name="twitter:card"');
    // The social card image must be a raster: SVG og:images don't render on
    // Twitter/X, Facebook, LinkedIn, Slack, or iMessage, so a vector here means
    // no preview anywhere the site is shared.
    expect(html).toMatch(/property="og:image" content="[^"]+\.png"/);
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
  });

  it("carries WebApplication and ItemList structured data (JSON-LD) that parses", () => {
    const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    expect(m).not.toBeNull();
    const data = JSON.parse(m?.[1] ?? "null");
    const app = data["@graph"].find((n: { "@type": string }) => n["@type"] === "WebApplication");
    const list = data["@graph"].find((n: { "@type": string }) => n["@type"] === "ItemList");
    expect(app.offers.price).toBe("0");
    // The feature list is the catalog, so it cannot understate what is on offer.
    expect(app.featureList.length).toBe(TILES.length);
    expect(list.itemListElement.length).toBe(TILES.length);
  });

  it("loads nothing cross-origin (only self-referential absolute URLs)", () => {
    // Same guard the release audit applies: any absolute URL must be on the
    // production origin (canonical/og), never a third-party CDN.
    const crossOrigin = html.match(/\b(?:src|href)\s*=\s*"https?:\/\/(?!enklayve\.com[/"])/gi);
    expect(crossOrigin).toBeNull();
  });
});

/**
 * "Why enklayve" is the page that answers "is this free?" and "where does my
 * data go?", and it lived only at the fragment route `#/about` — a URL no
 * crawler can index. The static page mirrors it from the same copy.
 */
describe("static Why enklayve page", () => {
  const html = renderAboutPage();

  it("renders the same argument the in-app view makes, from the same strings", () => {
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("<h1>Why enklayve</h1>");
    for (const point of ABOUT_POINTS) {
      expect(html).toContain(escapeHtml(point.title));
    }
    for (const r of US_RESOURCES) {
      expect(html).toContain(`href="${escapeHtml(r.url)}"`);
    }
  });

  it("names every topic area, and links All Tools for the calculators", () => {
    for (const hub of TILES) {
      expect(html).toContain(`href="/${toolPageUrl(hub.id)}"`);
      expect(html).toContain(escapeHtml(hub.title));
    }
    expect(html).toContain(`href="/${INDEX_PAGE_URL}"`);
    expect(html).toContain(`${SUB_TOOLS.length} calculators, in ${TILES.length} areas`);
  });

  it("carries a canonical, an AboutPage that states the price, and a breadcrumb", () => {
    expect(html).toContain(`<link rel="canonical" href="${SITE_ORIGIN}/${ABOUT_PAGE_URL}" />`);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    expect(blocks.length).toBe(2);
    const [about, crumbs] = blocks.map((m) => JSON.parse(m[1]!));
    expect(about["@type"]).toBe("AboutPage");
    expect(about.mainEntity.isAccessibleForFree).toBe(true);
    expect(about.mainEntity.offers.price).toBe("0");
    expect(crumbs["@type"]).toBe("BreadcrumbList");
  });

  it("loads nothing cross-origin (the resource links are anchors)", () => {
    expect(/<script[^>]+src\s*=\s*"https?:\/\//i.test(html)).toBe(false);
    expect(/<link[^>]+href\s*=\s*"https?:\/\/(?!enklayve\.com\/)/i.test(html)).toBe(false);
    expect(/<img[^>]+src\s*=\s*"https?:\/\//i.test(html)).toBe(false);
  });
});

describe("sitemap.xml", () => {
  // The build's own list, not a second copy of it.
  const xml = renderSitemap(SITE_ORIGIN, indexablePaths());

  it("is a valid urlset listing the home, both site pages, and every tool shell", () => {
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/${INDEX_PAGE_URL}</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/${ABOUT_PAGE_URL}</loc>`);
    for (const tile of TILES) {
      expect(xml).toContain(`<loc>${SITE_ORIGIN}/${toolPageUrl(tile.id)}</loc>`);
    }
  });

  it("has exactly one <loc> per indexable URL (home, site pages, tool, state and guide pages)", () => {
    const locs = xml.match(/<loc>/g) ?? [];
    expect(locs.length).toBe(PAGE_COUNT + 3 + statePages().length + guidePages().length);
    for (const { name } of US_STATES) {
      expect(xml).toContain(`<loc>${SITE_ORIGIN}/${statePageUrl(name)}</loc>`);
    }
  });

  /**
   * A sitemap of redirects. Every entry named the `.html` file rather than the
   * URL the host answers with a 200, so all eighty-four pointed a crawler at a
   * 307 — and each page's canonical named that same redirecting URL.
   */
  it("lists no URL ending in .html, because none of those are served", () => {
    expect(xml).not.toMatch(/\.html/);
  });
});

/**
 * What a search result actually shows.
 *
 * Google renders roughly the first 160 characters of a description and cuts the
 * rest mid-word. The home's ran to 204 and the All Tools index's to 220, which
 * meant the clause carrying the whole argument — free, and computed on your
 * device — was cut from the only line most people ever read about this site.
 * Every page's description has to fit in the window it is shown in.
 */
describe("every page's description fits a search result", () => {
  const pages: [string, string][] = [
    ["home", injectHomeSeo(readFileSync(resolve(__dirname, "../../index.html"), "utf8"))],
    ["tools.html", renderToolsIndex()],
    [ABOUT_PAGE_PATH, renderAboutPage()],
    ...toolPages().map(({ fileName, source }) => [fileName, source] as [string, string]),
    ...[...statePages(), ...guidePages()].map(
      ({ fileName, source }) => [fileName, source] as [string, string],
    ),
  ];

  it("says enough to be worth clicking, and not so much that it is cut off", () => {
    const wrong: string[] = [];
    for (const [name, html] of pages) {
      const d = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
      if (!d) {
        wrong.push(`${name}: no description`);
        continue;
      }
      // Measured as rendered, not as source: "&amp;" is one character on screen.
      const shown = d.replace(/&amp;/g, "&").replace(/&quot;/g, '"');
      if (shown.length < 70 || shown.length > 170) {
        wrong.push(`${name}: ${shown.length} characters`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("leads every title with the page's own subject, not the brand", () => {
    // The first words are the half a search engine weighs and the half a
    // searcher scans, so "enklayve" belongs at the end of all of them.
    for (const [name, html] of pages) {
      const t = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
      expect(t.length, name).toBeGreaterThan(10);
      expect(t.startsWith("enklayve"), name).toBe(false);
      expect(t.endsWith("enklayve"), name).toBe(true);
    }
  });
});

describe("robots.txt", () => {
  const robots = renderRobots(SITE_ORIGIN);

  it("allows all crawlers and advertises the sitemap", () => {
    expect(robots).toContain("User-agent: *");
    expect(robots).toContain("Allow: /");
    expect(robots).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`);
  });
});

describe("a tool whose explanation loads on demand still has it on its crawl page", () => {
  it("writes the loaded how block into the page", async () => {
    await loadLazyHows();
    const html = renderToolPage(pmiEndDateTile, "home-purchases");
    expect(html).toContain("Homeowners Protection Act sets three dates");
  });
});

/**
 * The searches people actually type name the thing and the year: "take-home
 * pay calculator 2026", not "Take-Home Pay". A tool page whose title says
 * neither loses that query to one that does.
 */
describe("tool page titles carry the search", () => {
  it("either names the kind of tool or was renamed away from the app's own words", () => {
    // The original rule here was the first half alone, and it could not fail:
    // the fallback in `searchName` appends "Calculator" to the in-app title, so
    // every page satisfied it by construction while carrying a name out of this
    // product's vocabulary rather than a searcher's.
    //
    // The second half is what gives it teeth. A page may skip the kind-word —
    // "Which Bills to Pay First" and "Free Tax Filing Options" are things
    // people type, and neither is a calculator — but only by having been
    // deliberately worded for search, which means not simply repeating the
    // title the tool wears in the app. A search name identical to the in-app
    // name is the failure this is looking for: it is what "Peace of Mind
    // Calculator" was.
    const NAMES_KIND =
      /calculator|checker|estimat|planner|screener|checklist|chooser|explorer|optimizer|picker|timeline|sequences|limits|windows|triage|deadlines|options|\?$/i;
    const lazy: string[] = [];
    for (const { tile } of SUB_TOOLS) {
      const name = searchName(tile, false);
      if (!NAMES_KIND.test(name) && name === tile.title) lazy.push(tile.id);
    }
    expect(
      lazy,
      "give these a search name rather than the in-app title: what would someone type?",
    ).toEqual([]);
    const takeHome = SUB_TOOLS.find((s) => s.tile.id === "take-home")!.tile;
    expect(searchName(takeHome, false)).toBe(`Take-Home Pay Calculator ${TAX_YEAR}`);
  });

  /**
   * The assertion above is satisfied by the fallback, which appends the word
   * "Calculator" to whatever the tool is called in the app. That is why it
   * never reported anything: a title is "search-shaped" by construction the
   * moment it ends in Calculator, whether or not a single person has ever typed
   * it. Twenty-five pages shipped that way — "Peace of Mind Calculator",
   * "Downshift Point Calculator", "Sinking Fund Planner" — each a fine name
   * inside the product and none of them a query.
   *
   * Shape cannot be tested for, so coverage is tested for instead: every tile,
   * hub and sub-tool alike, must appear in SEARCH_NAMES with a name somebody
   * chose. A new calculator fails here until its search name is decided, which
   * is the moment to decide it.
   */
  /**
   * The same rule as the search names, for the same reason: a hand-kept table
   * keyed by tile id will stop covering the catalog the moment somebody adds a
   * calculator and does not think of it. A page with no note loses the only part
   * of it that answers "is this worth my time", and loses it silently, since the
   * page still renders and still looks finished.
   */
  it("gives every calculator a reason it matters", () => {
    const missing = SUB_TOOLS.map(({ tile }) => tile.id)
      .filter((id) => !TOOL_NARRATIVE[id]?.trim())
      .sort();
    expect(
      missing,
      "add a note to TOOL_NARRATIVE in scripts/tool-narrative.ts: why does this matter, and " +
        "what is the trap?",
    ).toEqual([]);
    const orphaned = Object.keys(TOOL_NARRATIVE)
      .filter((id) => !SUB_TOOLS.some(({ tile }) => tile.id === id))
      .sort();
    expect(orphaned, "this calculator no longer exists; drop its note").toEqual([]);
  });

  it("puts the note on the calculator's page, above the mechanics", () => {
    const takeHome = SUB_TOOLS.find((s) => s.tile.id === "take-home")!;
    const html = renderToolPage(takeHome.tile, takeHome.hubId);
    expect(html).toContain(escapeHtml(TOOL_NARRATIVE["take-home"]!));
    // And the way back up to the area's order, which is the whole reason a
    // crawl page is part of a site rather than an orphan.
    expect(html).toContain(`href="/${"tools/paycheck-taxes"}"`);
  });

  /**
   * A guide's "Use:" line is a list of tool ids, filtered through the registry
   * before rendering, so a renamed or retired calculator does not break the
   * page. It vanishes from it instead, which is worse: the step keeps its
   * argument and quietly loses the tool that lets the reader act on it, and
   * nothing anywhere says so. Freedom Date was exactly this, listed in the
   * money-order guide until it was retired out from under it.
   */
  /**
   * A hub's story names a guide by slug and by label, because the shell cannot
   * import the build module that holds the real titles without pulling a whole
   * HTML renderer in with it. Two copies of a string is two strings that can
   * disagree, so the disagreement is a build failure: a renamed guide, a
   * retired one, or a label edited in one place and not the other.
   */
  it("points every hub story at a guide that exists, by its real title", () => {
    const bySlug = new Map(GUIDES.map((g) => [g.slug, g.title] as const));
    const wrong: string[] = [];
    for (const [hubId, narrative] of Object.entries(HUB_NARRATIVE)) {
      const link = narrative.guide;
      if (!link) continue;
      if (!bySlug.has(link.slug)) {
        wrong.push(`${hubId} → /guides/${link.slug} does not exist`);
      } else if (bySlug.get(link.slug) !== link.label) {
        wrong.push(
          `${hubId} calls /guides/${link.slug} "${link.label}", the guide calls itself ` +
            `"${bySlug.get(link.slug)!}"`,
        );
      }
    }
    expect(wrong).toEqual([]);
  });

  it("links only calculators that exist from every guide step", () => {
    const ids = new Set(SUB_TOOLS.map(({ tile }) => tile.id));
    const broken: string[] = [];
    for (const guide of GUIDES) {
      for (const step of guide.steps) {
        for (const tool of step.tools) {
          if (!ids.has(tool)) broken.push(`${guide.slug} → ${tool}`);
        }
      }
    }
    expect(
      broken,
      "a guide step names a calculator that is not in the registry, so its link is silently " +
        "dropped and the reader is told what to do with no way to do it",
    ).toEqual([]);
  });

  it("gives every guide a step that links at least one calculator", () => {
    // A guide with no tools is an article. The point of these is that each
    // claim has arithmetic behind it the reader can check.
    const toolless = GUIDES.filter((g) => g.steps.every((s) => s.tools.length === 0)).map(
      (g) => g.slug,
    );
    expect(toolless).toEqual([]);
  });

  it("gives every tool and hub a search name somebody chose", () => {
    const missing = [...TILES.map((t) => t.id), ...SUB_TOOLS.map(({ tile }) => tile.id)].filter(
      (id) => !SEARCH_NAMED_IDS.has(id),
    );
    expect(
      missing,
      "add an entry to SEARCH_NAMES in scripts/tool-pages.ts: what would someone type into " +
        "Google to look for this? The fallback appends 'Calculator' to the in-app name, which " +
        "is a title, not a search",
    ).toEqual([]);
  });
});

/**
 * One page per state, because "California paycheck calculator" is a search
 * and `/tools/take-home` names no state. Its examples must be the numbers the
 * calculator itself would show, not a second model of them.
 */
describe("per-state paycheck pages", () => {
  const pages = statePages();
  const infos = stateInfos();

  it("covers all fifty states and DC, plus an index that links every one", () => {
    expect(infos.length).toBe(51);
    expect(pages.length).toBe(52);
    const index = pages.find((p) => p.url === STATES_INDEX_URL)!.source;
    for (const { name } of US_STATES) expect(index).toContain(`href="/${statePageUrl(name)}"`);
  });

  it("prints the engine's own take-home figure, and deep-links the calculator to the state", () => {
    const ca = infos.find((i) => i.code === "CA")!;
    const html = pages.find((p) => p.url === statePageUrl("California"))!.source;
    const takeHome = Math.round(workedExample(ca.jurisdiction, 60_000).totals.takeHome.toNumber());
    expect(html).toContain(`$${takeHome.toLocaleString("en-US")}`);
    expect(html).toContain('href="/#/paycheck-taxes?tool=take-home&st=ca&fs=single&w=80000"');
    expect(html).toContain(`<link rel="canonical" href="${SITE_ORIGIN}/states/california" />`);
  });

  it("says plainly when a state has no income tax on wages", () => {
    const html = pages.find((p) => p.url === statePageUrl("Texas"))!.source;
    expect(html).toContain("Texas has no income tax on wages");
  });

  it("names the county a mandatory local tax is computed for", () => {
    const html = pages.find((p) => p.url === statePageUrl("Maryland"))!.source;
    expect(html).toContain("Montgomery County");
  });

  it("loads nothing cross-origin", () => {
    for (const { source } of pages) {
      expect(/<script[^>]+src\s*=\s*"https?:\/\//i.test(source)).toBe(false);
      expect(/<link[^>]+href\s*=\s*"https?:\/\/(?!enklayve\.com\/)/i.test(source)).toBe(false);
    }
  });
});

/**
 * The anti-budget is what the site leads with, and it lived only on the
 * browser-rendered home, invisible to a crawler. The guide carries the same
 * words the home does.
 */
describe("guides", () => {
  it("renders the home's anti-budget copy, word for word", () => {
    const html = guidePages().find((p) => p.url === "guides/anti-budget")!.source;
    for (const s of ANTI_BUDGET_SECTIONS) expect(html).toContain(escapeHtml(s.body));
  });

  it("links a real tool page from every step", () => {
    for (const g of GUIDES) {
      for (const step of g.steps) {
        expect(step.tools.length, `${g.slug}: ${step.heading}`).toBeGreaterThan(0);
        for (const id of step.tools) {
          expect(
            SUB_TOOLS.some((s) => s.tile.id === id),
            `${g.slug} links ${id}`,
          ).toBe(true);
        }
      }
    }
  });
});
