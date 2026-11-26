/**
 * Pre-rendered per-tile shells (BUILD-SPEC.md §11, Phase 11; the roughlogic
 * pattern). enklayve is a fragment-routed single page, so on its own no
 * individual tool has a crawlable URL. This emits one static, self-contained
 * HTML page per tile, served at `/tools/<id>`, carrying the tool's name, what it
 * does, how it works, what it covers, its trusted sources, and links to the
 * tools next to it, with a prominent link into the live on-device tool. Search
 * engines get a real, indexable landing page for every tool; people who land on
 * one are one click from the app.
 *
 * Rendered here (not inline in the Vite plugin) so a test guards it against
 * registry drift. Styling is inline (the CSP allows 'unsafe-inline' for styles)
 * and nothing cross-origin is *loaded* — only the "learn more" anchors point
 * out, exactly as the live app does — so the privacy promise is intact.
 */
import { TILES, SUB_TOOLS } from "../src/tiles/registry";
import { HUB_NARRATIVE } from "../src/tiles/hubNarrative";
import { TOOL_NARRATIVE } from "./tool-narrative";
import type { TileDefinition } from "../src/tiles/types";
import { escapeHtml, PAGE_STYLE, breadcrumb, INDEX_PAGE_URL } from "./tools-index";
import { SITE_ORIGIN } from "./sitemap";
import { TAX_YEAR } from "./shards";

/** The build path for a tile's shell — the file the bundle emits. */
export function toolPagePath(id: string): string {
  return `tools/${encodeURIComponent(id)}.html`;
}

/**
 * The public URL of a tile's shell, which is NOT its filename.
 *
 * The host serves these pages with clean URLs: a request for
 * `/tools/take-home.html` is answered with a 307 to `/tools/take-home`, and the
 * extensionless URL is the one that returns 200. Every canonical, every
 * `og:url`, every breadcrumb and every sitemap entry here named the `.html`
 * form — so all eighty-one pages declared as canonical a URL that redirects
 * away from them, and the sitemap handed a crawler eighty-one redirects. The
 * file keeps its extension; the URL it is advertised under does not.
 */
export function toolPageUrl(id: string): string {
  return `tools/${encodeURIComponent(id)}`;
}

/**
 * The name a person types into a search box, where it differs from the name
 * the tool wears in the app. "Take-Home Pay" is a fine heading inside a
 * calculator; nobody searches for it. They search "take-home pay calculator
 * 2026", and a page whose title never says "calculator" or the year loses that
 * query to one that does. `{year}` is the federal shard's tax year, so these
 * roll with the data rather than with someone's memory.
 */
const SEARCH_NAMES: Record<string, string> = {
  // --- Paycheck & Taxes ---
  "take-home": "Take-Home Pay Calculator {year}",
  w4: "W-4 Withholding Calculator {year}",
  "hourly-salary": "Hourly to Salary Calculator",
  "federal-income-tax": "Federal Income Tax Calculator {year}",
  "filing-jointly-vs-separately": "Married Filing Jointly vs Separately Calculator",
  "marginal-explorer": "Marginal Tax Rate Calculator {year}",
  // "Paycheck Optimizer" is our name for it. What people type is the thing they
  // want to know: what putting more into the 401(k) does to the paycheck.
  "paycheck-optimizer": "401(k) Paycheck Impact Calculator",
  "amt-screener": "AMT Calculator {year}",
  "gift-tax": "Gift Tax Calculator {year}",

  // --- Self-Employed & 1099 ---
  "self-employment-tax": "Self-Employment Tax Calculator {year}",
  "quarterly-taxes": "Quarterly Estimated Tax Calculator {year}",
  "freelance-rate": "Freelance Rate Calculator",
  "contract-vs-salary": "1099 vs W-2 Calculator",
  "se-retirement": "SEP-IRA vs Solo 401(k) Calculator {year}",

  // --- Investing ---
  "capital-gains": "Capital Gains Tax Calculator {year}",
  "cost-basis": "Cost Basis Calculator (FIFO and Specific ID)",
  "tax-loss-harvesting": "Tax-Loss Harvesting Calculator",
  // The tax this computes has a name, and it is not "child tax". IRC §1(g) is
  // the kiddie tax, and "Child Tax Estimator" both missed that search and
  // collided with the Child Tax Credit two hubs away, which is a different
  // thing entirely and is what a reader typing "child tax" is usually after.
  "child-tax": "Kiddie Tax Calculator {year}",
  "compound-growth": "Compound Interest Calculator",
  "trump-account": "Trump Account Calculator (Child Savings)",
  "savings-bond": "I Bond Calculator",
  inflation: "Inflation Calculator (CPI)",

  // --- Retirement ---
  "retirement-optimizer": "401(k) and IRA Contribution Calculator {year}",
  "roth-ladder": "Roth Conversion Ladder Calculator",
  "backdoor-roth": "Backdoor Roth Calculator",
  "ira-deduction": "IRA Deduction Calculator {year}",
  rmd: "RMD Calculator {year}",
  "retirement-drawdown": "Retirement Withdrawal Calculator",
  "retirement-cash-out": "401(k) Early Withdrawal Penalty Calculator",
  "social-security": "Social Security Break-Even Calculator",
  "social-security-tax": "Social Security Taxable Benefits Calculator",
  // "Downshift Point" is the calm name for a thing the internet already named.
  // Nobody searches it; "coast FIRE calculator" is searched a great deal.
  downshift: "Coast FIRE Calculator",

  // --- Medicare & Later Life ---
  "medicare-irmaa": "Medicare IRMAA Calculator {year}",
  "medicare-penalties": "Medicare Late Enrollment Penalty Calculator",
  "hsa-medicare-timing": "HSA and Medicare Enrollment Calculator",
  "ss-earnings-test": "Social Security Earnings Test Calculator {year}",
  "ss-spousal-survivor": "Social Security Spousal and Survivor Benefits Calculator",
  "ssi-estimate": "SSI Benefit Calculator {year}",
  "medicare-savings": "Medicare Savings Program Eligibility Checker {year}",

  // --- Borrowing & Debt ---
  "debt-freedom": "Debt Payoff Calculator (Snowball vs Avalanche)",
  "loan-amortization": "Mortgage & Loan Amortization Calculator",
  refinance: "Refinance Break-Even Calculator",
  "auto-loan": "Auto Loan Calculator",
  "balance-transfer": "Balance Transfer Calculator",
  "student-loan-payment": "Student Loan Payment Calculator",

  // --- Budgeting & Cash Flow ---
  "spending-plan": "50/30/20 Budget Calculator",
  "cash-flow": "Monthly Cash Flow Calculator",
  // A sinking fund is the mechanism; "how much do I save a month to hit this
  // by then" is the question, and savings-goal is how it is asked.
  "sinking-fund": "Savings Goal Calculator",

  // --- Home & Big Purchases ---
  "home-affordability": "Home Affordability Calculator",
  "rent-vs-buy": "Rent vs Buy Calculator",
  "pmi-end-date": "PMI Removal Date Calculator",
  "home-sale-gain": "Home Sale Capital Gains Tax Calculator {year}",
  "college-cost": "College Savings Calculator",

  // --- Insurance & Protection ---
  "health-plan": "Health Insurance Plan Comparison Calculator (HDHP vs PPO)",
  "cobra-vs-marketplace": "COBRA vs Marketplace Cost Calculator",
  "eob-checker": "Medical Bill and EOB Checker",
  "life-insurance": "Life Insurance Needs Calculator",
  "disability-insurance": "Disability Insurance Needs Calculator",
  "umbrella-liability": "Umbrella Insurance Coverage Calculator",
  // Not a calculator, and calling it one would be the kind of small dishonesty
  // this site is meant not to commit.
  "estate-checklist": "Estate Planning and Beneficiary Checklist",

  // --- Benefits & Aid ---
  screener: "Benefits Eligibility Checker {year}",
  fpl: "Federal Poverty Level Calculator {year}",
  eitc: "EITC Calculator {year}",
  ctc: "Child Tax Credit Calculator {year}",
  "aca-ptc": "ACA Subsidy Calculator {year}",
  "savers-credit": "Saver's Credit Calculator {year}",
  "dependent-care": "Dependent Care FSA vs Tax Credit Calculator {year}",
  snap: "SNAP Eligibility Calculator {year}",
  medicaid: "Medicaid Eligibility Calculator {year}",
  "fafsa-sai": "FAFSA Student Aid Index Calculator",
  pell: "Pell Grant Calculator",
  "education-credits": "AOTC vs Lifetime Learning Credit Calculator {year}",

  // --- Benefit Cliffs ---
  "cliff-explorer": "Benefits Cliff Calculator",
  "marginal-reality": "True Marginal Rate Calculator (With Benefit Losses)",
  "second-income": "Second Income Calculator (Is Going Back to Work Worth It?)",

  // --- When Money Is Tight ---
  "bill-triage": "Which Bills to Pay First",
  "life-events": "Life-Event Money Checklists",
  "enrollment-windows": "Benefit Enrollment and Appeal Deadlines",
  "ui-estimator": "Unemployment Benefits Calculator",
  garnishment: "Wage Garnishment Calculator",
  "charity-care": "Hospital Financial Assistance Eligibility Checker",
  "free-filing": "Free Tax Filing Options {year}",

  // --- Where You Stand ---
  "peace-of-mind": "Net Worth and Emergency Fund Calculator",
  sabbatical: "Career Break Savings Calculator",

  // --- Hubs, whose page lists the calculators it holds ---
  "paycheck-taxes": "Paycheck & Tax Calculators {year}",
  "self-employed": "Self-Employed & 1099 Tax Calculators",
  investing: "Investing & Capital Gains Calculators",
  retirement: "Retirement Calculators {year}",
  "medicare-later-life": "Medicare Cost Calculators {year}",
  debt: "Loan, Mortgage & Debt Calculators",
  "budget-cashflow": "Budget & Cash Flow Calculators",
  "home-purchases": "Home Buying Calculators",
  protection: "Insurance Needs Calculators",
  benefits: "Benefits & Aid Eligibility Calculators",
  "benefit-cliffs": "Benefit Cliff Calculators",
  "when-money-is-tight": "Help When Money Is Tight",
  "where-you-stand": "Where You Stand: Financial Check-Up",
};

/** A title that already says what kind of tool it is needs no "Calculator". */
const NAMES_ITS_KIND =
  /\b(calculator|checker|estimator|estimate|planner|screener|checklist|chooser|explorer|optimizer|picker|timeline|sequences|limits|windows|triage)\b|\?$/i;

/**
 * Every id that has a deliberate search name, for the test that holds this
 * table against the registry.
 *
 * The table above is hand-kept, and a hand-kept list of what the code declares
 * narrows silently: a tool added to the registry got a `<title>` from the
 * fallback below without anybody deciding what it should rank for, and the one
 * test on this was satisfied by any title containing the word "Calculator" —
 * which the fallback produces by construction. So twenty-five pages went out
 * under names from the app's own vocabulary rather than a searcher's: "Peace of
 * Mind Calculator", "Downshift Point Calculator", "Bill Triage", and a kiddie
 * tax filed under "Child Tax Estimator", one hub away from the Child Tax Credit
 * it is not. The gate is coverage now, not shape.
 */
export const SEARCH_NAMED_IDS: ReadonlySet<string> = new Set(Object.keys(SEARCH_NAMES));

/** The searchable name a tile's page leads its `<title>` with. */
export function searchName(tile: TileDefinition, isHub: boolean): string {
  const named = SEARCH_NAMES[tile.id];
  if (named) return named.replace("{year}", String(TAX_YEAR));
  if (NAMES_ITS_KIND.test(tile.title)) return tile.title;
  return `${tile.title} ${isHub ? "Calculators" : "Calculator"}`;
}

/** Every tile that has a page, by id — used to resolve sibling and related links. */
const TITLE_BY_ID = new Map<string, string>([
  ...TILES.map((t) => [t.id, t.title] as const),
  ...SUB_TOOLS.map(({ tile }) => [tile.id, tile.title] as const),
]);

const EXTRA_STYLE = `
      .open {
        display: inline-block;
        margin: 1.25rem 0 0.5rem;
        padding: 0.75rem 1.25rem;
        background: #6d28d9;
        color: #fff;
        border-radius: 8px;
      }
      .open:hover { background: #5b21b6; text-decoration: none; }
      .covers { color: #5b5570; font-size: 0.9rem; margin: 0.25rem 0 0; }
      .story-lede { margin: 1rem 0 0; }
      .story-path { margin: 0.5rem 0 0; color: #5b5570; font-size: 0.9rem; }
      .story-more { margin: 0.75rem 0 0; }
      .story-order { padding-left: 1.3rem; margin: 0.4rem 0 0; }
      .story-order li { padding: 0.3rem 0; }
      .story-watch {
        margin: 1rem 0 0;
        padding: 0.8rem 1rem;
        background: #f3effe;
        border-radius: 10px;
        color: #3f3a52;
      }
      ul.plain { padding-left: 1.1rem; }
      ul.plain li { padding: 0.2rem 0; }
      @media (max-width: 480px) {
        .open { display: block; text-align: center; }
      }`;

/** The pages that point at the per-state pages (scripts/state-pages.ts). */
const BY_STATE = new Set(["take-home", "paycheck-taxes", "federal-income-tax", "w4"]);

/** A list of links to other tool pages, titles resolved from the registry. */
function linkList(items: { id: string; note?: string }[]): string {
  return items
    .filter((it) => TITLE_BY_ID.has(it.id))
    .map(
      (it) =>
        `        <li><a href="/${toolPageUrl(it.id)}">${escapeHtml(TITLE_BY_ID.get(it.id)!)}</a>` +
        (it.note ? `<span class="d">, ${escapeHtml(it.note)}</span>` : "") +
        `</li>`,
    )
    .join("\n");
}

function section(heading: string, body: string): string {
  return body ? `    <h2>${heading}</h2>\n${body}\n` : "";
}

/**
 * A hub page's story: the point of the area, the order to work through it in,
 * and the mistake it invites (src/tiles/hubNarrative.ts).
 *
 * The same three strings the in-app hub view renders, so the page a search
 * engine indexes and the page a reader uses cannot argue. It matters more here
 * than in the app, in fact: somebody arriving from a search has no idea what
 * else this site holds, and an ordered list of real links to the calculators
 * either side of the one they landed on is the difference between a page and a
 * site.
 *
 * Steps whose tool is not hosted here are dropped, the same belt-and-braces as
 * the app's, so a retired calculator cannot leave a link to a page that is gone.
 */
function hubStory(tileId: string): string {
  const narrative = HUB_NARRATIVE[tileId];
  if (!narrative) return "";
  const hosted = new Set(SUB_TOOLS.filter((s) => s.hubId === tileId).map(({ tile }) => tile.id));
  const steps = narrative.order
    .filter((s) => hosted.has(s.tool) && TITLE_BY_ID.has(s.tool))
    .map(
      (s) =>
        `        <li>${escapeHtml(s.step)} ` +
        `<a href="/${toolPageUrl(s.tool)}">${escapeHtml(TITLE_BY_ID.get(s.tool)!)}</a></li>`,
    )
    .join("\n");

  return (
    `    <p class="story-lede">${escapeHtml(narrative.lede)}</p>\n` +
    (steps
      ? `    <h2>Where to start</h2>\n    <ol class="story-order">\n${steps}\n    </ol>\n`
      : "") +
    `    <p class="story-watch"><strong>Worth knowing.</strong> ${escapeHtml(narrative.watchOut)}</p>\n` +
    (narrative.guide
      ? `    <p class="story-more"><a href="/guides/${encodeURIComponent(narrative.guide.slug)}">` +
        `Read the guide: ${escapeHtml(narrative.guide.label)} →</a></p>\n`
      : "")
  );
}

/**
 * A calculator page's opening: why this one matters, and the way back up to the
 * order its area is worked through in (scripts/tool-narrative.ts).
 *
 * Somebody who arrives here from a search landed on one calculator out of
 * eighty-four and has no idea the other eighty-three exist, let alone that there
 * is a sequence they belong to. The note says why this tool is worth the next
 * ten minutes and what the trap is; the link says which area it sits in, where
 * the steps either side of it are listed.
 */
function toolStory(tileId: string, hubId: string): string {
  const note = TOOL_NARRATIVE[tileId];
  const hub = TITLE_BY_ID.get(hubId);
  const path =
    hub && HUB_NARRATIVE[hubId]
      ? `    <p class="story-path">Part of <a href="/${toolPageUrl(hubId)}">${escapeHtml(hub)}</a>, ` +
        `which has an order worth following.</p>\n`
      : "";
  return (note ? `    <p class="story-lede">${escapeHtml(note)}</p>\n` : "") + path;
}

/**
 * Render the static landing page for one tile.
 *
 * `hubId` is the hub that hosts this calculator (absent for a hub's own page).
 * It decides two things: the deep link into the live app, and which other tools
 * the page points at — the calculators beside it in the same hub for a sub-tool,
 * the calculators it hosts for a hub. Those links are the whole reason the
 * sixty-nine pages read as one site to a crawler rather than as sixty-nine
 * orphans reachable only from the sitemap.
 */
export function renderToolPage(tile: TileDefinition, hubId?: string): string {
  const canonical = `${SITE_ORIGIN}/${toolPageUrl(tile.id)}`;
  const appUrl = hubId
    ? `/#/${encodeURIComponent(hubId)}?tool=${encodeURIComponent(tile.id)}`
    : `/#/${encodeURIComponent(tile.id)}`;
  const name = searchName(tile, hubId === undefined);
  const title = `${name} · Free & private · enklayve`;
  const description = `${tile.description} Free, with no account, and computed entirely on your device.`;

  const how = (tile.how ?? "")
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `      <p>${escapeHtml(p)}</p>`)
    .join("\n");

  const resources = (tile.resources ?? [])
    .map(
      (r) =>
        `        <li><a href="${escapeHtml(r.url)}" rel="noopener noreferrer">${escapeHtml(r.label)}</a></li>`,
    )
    .join("\n");

  // A hub's page lists the calculators it holds; a calculator's page lists the
  // others in its hub, plus the sibling tools the tile itself nominates.
  const hosted = SUB_TOOLS.filter((s) => s.hubId === tile.id).map(({ tile: t }) => ({ id: t.id }));
  const siblings = hubId
    ? SUB_TOOLS.filter((s) => s.hubId === hubId && s.tile.id !== tile.id).map(({ tile: t }) => ({
        id: t.id,
      }))
    : [];
  const related = (tile.related ?? []).map((r) => ({ id: r.tool ?? r.hubId, note: r.note }));

  const covers = tile.keywords.length
    ? `    <p class="covers">Covers: ${escapeHtml(tile.keywords.join(", "))}.</p>\n`
    : "";

  const app = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: tile.title,
    url: canonical,
    description: tile.description,
    applicationCategory: "FinanceApplication",
    applicationSubCategory: "Calculator",
    operatingSystem: "Any (web browser)",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    keywords: tile.keywords.join(", "),
    provider: { "@type": "Organization", name: "enklayve", url: `${SITE_ORIGIN}/` },
  };

  const crumbs = breadcrumb([
    { name: "enklayve", url: `${SITE_ORIGIN}/` },
    { name: "All tools", url: `${SITE_ORIGIN}/${INDEX_PAGE_URL}` },
    ...(hubId && TITLE_BY_ID.has(hubId)
      ? [{ name: TITLE_BY_ID.get(hubId)!, url: `${SITE_ORIGIN}/${toolPageUrl(hubId)}` }]
      : []),
    { name: tile.title, url: canonical },
  ]);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${canonical}" />
    <meta name="robots" content="index, follow" />
    <meta name="theme-color" content="#6D28D9" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="enklayve" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${SITE_ORIGIN}/og-image.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${SITE_ORIGIN}/og-image.png" />
    <script type="application/ld+json">${JSON.stringify(app)}</script>
    <script type="application/ld+json">${crumbs}</script>
    <style>${PAGE_STYLE}${EXTRA_STYLE}
    </style>
  </head>
  <body>
    <nav><a href="/">← enklayve home</a> · <a href="/tools">All tools</a> · <a href="/about">Why enklayve</a></nav>
    <h1>${escapeHtml(name)}</h1>
    <p class="lede">${escapeHtml(tile.description)}</p>
${covers}${hubId ? toolStory(tile.id, hubId) : hubStory(tile.id)}    <a class="open" href="${appUrl}">Open the ${escapeHtml(tile.title)} tool →</a>
${BY_STATE.has(tile.id) ? `    <p><a href="/states">See take-home pay and income tax brackets for every state →</a></p>\n` : ""}${section("How this works", how)}${section(
    hosted.length ? "Calculators in this area" : "Others in this area",
    hosted.length || siblings.length
      ? `    <ul class="tools">\n${linkList(hosted.length ? hosted : siblings)}\n    </ul>`
      : "",
  )}${section(
    "Related tools",
    related.length ? `    <ul class="tools">\n${linkList(related)}\n    </ul>` : "",
  )}${section(
    "Learn more",
    resources ? `    <ul class="plain">\n${resources}\n    </ul>` : "",
  )}    <p class="note">
      Free forever, with no account and no ads. Computed entirely on your device for U.S. taxes
      and benefits — nothing is ever sent anywhere. Educational information, not financial, tax,
      investment, or legal advice.
    </p>
    <p><a href="/tools">See all enklayve calculators →</a></p>
  </body>
</html>
`;
}

/**
 * Every crawlable shell, as build assets ({ fileName, source }): one per
 * registered tile (the hubs + My Plan) and one per hosted sub-tool calculator
 * (its "Open" link deep-links into the hub at `?tool=<id>`), so every tool keeps
 * a stable, indexable landing page after the consolidation.
 */
export function toolPages(): { id: string; fileName: string; source: string }[] {
  return [
    ...TILES.map((t) => ({ id: t.id, fileName: toolPagePath(t.id), source: renderToolPage(t) })),
    ...SUB_TOOLS.map(({ tile, hubId }) => ({
      id: tile.id,
      fileName: toolPagePath(tile.id),
      source: renderToolPage(tile, hubId),
    })),
  ];
}
