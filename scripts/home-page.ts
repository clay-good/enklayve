/**
 * The home page's search-facing head and its no-JavaScript fallback.
 *
 * enklayve renders in the browser, so `index.html` ships as an empty shell —
 * and an empty shell is exactly what a crawler that does not run JavaScript
 * indexes. For a long time that shell said "enklayve" in its `<title>` and
 * nothing at all in its body, which meant the front page of a site with
 * sixty-nine free calculators offered a search engine one word, none of it a
 * word anybody searches for.
 *
 * Both halves are rendered here from the registry and the shared copy in
 * `src/ui/seo.ts`, and injected into `index.html` at build time by the Vite
 * plugin in vite.config.ts, so the claim and the catalog cannot drift apart.
 * The fallback lives inside `#app`, which the shell replaces on boot — so it
 * is the first paint for a person and the whole page for a crawler that never
 * gets that far, and it costs nothing either way.
 */
import { TILES } from "../src/tiles/registry";
import { HOME_TITLE, CATALOG_SUMMARY, HERO_TITLE, HERO_SUB } from "../src/ui/seo";
import { escapeHtml, TOOL_COUNT, HUB_COUNT } from "./tools-index";
import { SITE_ORIGIN } from "./sitemap";
import { toolPageUrl } from "./tool-pages";

/**
 * The home's meta description. Google shows roughly 160 characters and cuts the
 * rest mid-word, so the promise has to arrive before the cut rather than in a
 * trailing clause nobody sees — this ran to 204 and lost "computed on your
 * device", which is the whole argument, from every search result.
 */
export const HOME_DESCRIPTION =
  `${TOOL_COUNT} free calculators for take-home pay, federal and state taxes, ` +
  "retirement, mortgages, debt payoff and benefits you may be owed. Computed on your device.";

/** The social-card headline (Open Graph / Twitter), warmer than the `<title>`. */
export const SOCIAL_TITLE = `enklayve: ${TOOL_COUNT} free, private money tools that show their math`;

/** The placeholders in index.html that the two blocks below replace. */
export const HEAD_MARKER = "<!-- enklayve:head -->";
export const FALLBACK_MARKER = "<!-- enklayve:catalog -->";

/**
 * The home's title, description, social copy, and structured data.
 *
 * The JSON-LD is a `@graph`: the app itself (free, any browser) and an
 * `ItemList` of the twelve topic areas, each pointing at its own crawlable
 * landing page. The full sixty-nine-item list lives on `/tools.html`, which is
 * not precached — keeping it off the home keeps the offline shell small.
 */
export function renderHomeHead(): string {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "enklayve",
        url: `${SITE_ORIGIN}/`,
        description: HOME_DESCRIPTION,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Any (web browser)",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        featureList: TILES.map((t) => t.title),
      },
      {
        "@type": "ItemList",
        name: `enklayve calculators, in ${HUB_COUNT} topic areas`,
        numberOfItems: TILES.length,
        itemListElement: TILES.map((t, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: t.title,
          description: t.description,
          url: `${SITE_ORIGIN}/${toolPageUrl(t.id)}`,
        })),
      },
    ],
  };

  return [
    `<title>${escapeHtml(HOME_TITLE)}</title>`,
    `    <meta name="description" content="${escapeHtml(HOME_DESCRIPTION)}" />`,
    `    <meta property="og:title" content="${escapeHtml(SOCIAL_TITLE)}" />`,
    `    <meta property="og:description" content="${escapeHtml(HOME_DESCRIPTION)}" />`,
    `    <meta name="twitter:title" content="${escapeHtml(SOCIAL_TITLE)}" />`,
    `    <meta name="twitter:description" content="${escapeHtml(HOME_DESCRIPTION)}" />`,
    `    <script type="application/ld+json">${JSON.stringify(graph)}</script>`,
  ].join("\n");
}

/**
 * The crawlable, no-JavaScript home — and the first screen a person sees.
 *
 * This markup used to be a *different page* than the one the app renders: its
 * own `<h1>`, its own paragraphs, and a bulleted list of all thirteen areas,
 * all of it swapped out wholesale the moment the bundle executed. The CSS was
 * loaded and the column was styled, so nothing was broken — but a first visit
 * watched the front page rewrite itself, and a page that rewrites itself reads
 * as a glitch rather than as a fast load. That was the whole of the "garbled
 * text on first load" report.
 *
 * It now paints the app's own first screen — the same header, the same hero
 * title and lede, from the same two strings in `src/ui/seo.ts` — so what the
 * shell replaces is identical to what it replaces it with, and the swap is
 * invisible above the fold. The crawlable catalog follows underneath, where it
 * reads as a section of the page instead of as the page itself.
 *
 * The shell still replaces all of it on boot (`root.replaceChildren`), so this
 * is a paint, not a hydration target: nothing here has to stay in sync with the
 * app beyond the two hero strings, which are imported rather than copied.
 */
export function renderHomeFallback(): string {
  // Each area, not each calculator. All of them are named on /tools.html, which
  // this links to and the sitemap lists — naming them here too would cost about
  // a kilobyte gzipped of a precached shell with little to spare.
  const areas = TILES.map(
    (hub) =>
      `          <li><a href="/${toolPageUrl(hub.id)}">${escapeHtml(hub.title)}</a>: ` +
      `${escapeHtml(hub.description)}</li>`,
  ).join("\n");

  // The header and hero are the app's, markup for markup, so the boot swap is a
  // no-op where the reader is looking. The catalog below carries the keyword
  // heading the `<h1>` used to carry; the `<title>` and meta description, which
  // are what a search result actually shows, are keyword-first either way.
  return `<header class="app-header">
      <a class="wordmark-link" href="/"
        ><span class="wordmark">enklayve</span
        ><span class="wordmark-tagline">personal finance</span></a
      >
    </header>
    <main class="content">
      <section class="hero">
        <h1 class="hero-title">${escapeHtml(HERO_TITLE)}</h1>
        <p class="hero-sub">${escapeHtml(HERO_SUB)}</p>
      </section>
      <section class="boot-fallback">
        <h2>Free personal finance calculators that never send your data anywhere</h2>
        <p>${escapeHtml(HOME_DESCRIPTION)}</p>
        <p>${escapeHtml(CATALOG_SUMMARY)}</p>
        <h2>${TOOL_COUNT} calculators, in ${HUB_COUNT} areas</h2>
        <ul>
${areas}
        </ul>
        <p><a href="/tools">See all ${TOOL_COUNT} calculators →</a> ·
          <a href="/states">Take-home pay by state →</a> ·
          <a href="/guides">Guides: what to do, in order →</a> ·
          <a href="/about">Why enklayve is free and private →</a></p>
      </section>
    </main>`;
}

/** Inject both blocks into the index.html source. */
export function injectHomeSeo(html: string): string {
  return html.replace(HEAD_MARKER, renderHomeHead()).replace(FALLBACK_MARKER, renderHomeFallback());
}
