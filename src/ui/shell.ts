/**
 * The application shell (BUILD-SPEC.md §10, §11, Phase 4). It assembles the
 * header (wordmark, inline search, theme switch), the command palette, the
 * fragment router, and the content area that home and tiles render into. The
 * shell knows tiles only through the registry and the {@link TileContext}
 * interface, so new tiles never require touching this file.
 */
import { Router, permalinkFor, type Route } from "./router";
import { donutChart, paletteVar, type Slice } from "./charts";
import { CommandPalette } from "./commandPalette";
import { renderReadout } from "./readoutView";
import { staleBanner } from "./staleBanner";
import { renderReport } from "./reportView";
import { applyStoredPreferences } from "./theme";
import { el, clear, option } from "./dom";
import { tileHowResources } from "./explainer";
import { evaluateTaxes, type TaxInput } from "../engine/tax";
import { compoundGrowth } from "../engine/finance";
import type { FilingStatus, Jurisdiction } from "../data/schemas";
import { FPL_KEYED_PROGRAMS, loadBundledData, type BundledData } from "../data/browser";
import { type TileContext, type TileDefinition } from "../tiles/types";
import { getTile, TILES, SUB_TOOLS } from "../tiles/registry";
import { HOME_TITLE, CATALOG_SUMMARY, HERO_TITLE, HERO_SUB } from "./seo";
import { ABOUT_LEDE, ABOUT_POINTS, WHERE_IT_WORKS, US_RESOURCES } from "./aboutCopy";
import { ANTI_BUDGET_TITLE, ANTI_BUDGET_SECTIONS } from "./guideCopy";
import { SituationStore } from "../profile/situation";
import { resolveResidenceLocal, seedResidenceLocal, rememberableCounty } from "./residenceLocal";
import { rememberShared, type SharedFields } from "../tiles/profileSync";
import { obbbaDeductionsMissing } from "../tiles/deductionCopy";

/** Navigate to a tile/home, optionally deep-linking into a hub sub-tool. */
type NavigateFn = (id: string | null, params?: URLSearchParams) => void;

/**
 * The header: just the wordmark and its lowercase tagline. No theme toggle, no
 * search button — enklayve ships a single calm light theme, and tools are
 * reached from the All Tools index and ⌘K (BUILD-SPEC-2 §0.7).
 */
function buildHeader(navigate: (id: string | null) => void): HTMLElement {
  const wordmark = el(
    "button",
    {
      type: "button",
      class: "wordmark-link",
      attrs: { "aria-label": "enklayve home" },
      on: { click: () => navigate(null) },
    },
    el("span", { class: "wordmark", text: "enklayve" }),
    el("span", { class: "wordmark-tagline", text: "personal finance" }),
  );

  return el("header", { class: "app-header" }, wordmark);
}

/**
 * The site footer: a one-line trust note, then a row of uniform buttons — My
 * Situation and the trust links (Why enklayve, the source, the author credit),
 * kept out of the minimal header. Every item is the same shape and size so the
 * row reads as one tidy group and wraps cleanly on a phone. Shown on every view.
 */
function buildFooter(navigate: (id: string | null) => void): HTMLElement {
  const linkBtn = (text: string, href: string, extra = ""): HTMLElement =>
    el(
      "a",
      {
        class: `footer-btn ${extra}`.trim(),
        href,
        attrs: { rel: "noopener noreferrer", target: "_blank" },
      },
      text,
    );

  const whyBtn = el("button", {
    type: "button",
    class: "footer-btn",
    text: "Why enklayve",
    on: { click: () => navigate("about") },
  });

  // The browse-everything path now that the home leads with search, not a grid.
  const allToolsBtn = el("button", {
    type: "button",
    class: "footer-btn",
    text: "All tools",
    on: { click: () => navigate("all-tools") },
  });

  // The guides are static pages the build emits, so this is a real navigation
  // rather than a fragment route — and it is in the same tab, because they are
  // ours. Until now nothing inside the app linked to them at all: six pages
  // arguing the site's whole position on money were reachable from the sitemap,
  // from each other, and from the no-JavaScript home that only a crawler sees.
  const guidesLink = el("a", { class: "footer-btn", href: "/guides" }, "Guides");

  return el(
    "footer",
    { class: "app-footer" },
    el("p", {
      class: "footer-trust",
      text: "Free forever · Private by design · Educational information, not advice.",
    }),
    el(
      "div",
      { class: "footer-links" },
      allToolsBtn,
      guidesLink,
      whyBtn,
      linkBtn("GitHub", "https://github.com/clay-good/enklayve"),
      linkBtn("Made with ♥ by Clay Good", "https://claygood.com", "footer-btn--accent"),
    ),
  );
}

/**
 * The Readout dropzone — the hero of the home experience (BUILD-SPEC-2 §1.1,
 * §2). It is the single most personal moment in the product: drop a document
 * and get an instant private readout, parsed on the device. This is the inviting
 * entry point that navigates into the Readout view, where the deterministic,
 * anchored extraction engine (Phase 14) reads the document.
 */
function readoutDropzone(navigate: (id: string | null) => void): HTMLElement {
  return el(
    "button",
    {
      type: "button",
      class: "readout-dropzone",
      attrs: {
        "aria-label": "Open the Readout to drop a pay stub, W-2, or 1040",
      },
      on: { click: () => navigate("readout") },
    },
    el("span", { class: "readout-dropzone-icon", attrs: { "aria-hidden": "true" }, text: "⤓" }),
    el("span", {
      class: "readout-dropzone-title",
      text: "Drop a pay stub, W-2, or tax form",
    }),
    el("span", {
      class: "readout-dropzone-sub",
      text: "We read it right here on your device and fill in your numbers for you. It is never uploaded.",
    }),
  );
}

/** Pay frequencies the budget income can be entered at, with periods/year so we
 *  can annualize wages for the tax engine and divide the tax back down again. */
const BUDGET_FREQUENCIES: { value: string; label: string; periods: number }[] = [
  { value: "weekly", label: "Weekly", periods: 52 },
  { value: "biweekly", label: "Bi-Weekly", periods: 26 },
  { value: "monthly", label: "Monthly", periods: 12 },
  { value: "annually", label: "Annually", periods: 1 },
];

const BUDGET_FILING_STATUSES: { value: FilingStatus; label: string }[] = [
  { value: "single", label: "Single" },
  { value: "married_jointly", label: "Married filing jointly" },
  { value: "married_separately", label: "Married filing separately" },
  { value: "head_of_household", label: "Head of household" },
  { value: "qualifying_surviving_spouse", label: "Qualifying surviving spouse" },
];

/** Living-expense buckets (everything that isn't tax or investing). */
const BUDGET_SPEND_ROWS: { key: string; label: string }[] = [
  { key: "housing", label: "Housing" },
  { key: "transport", label: "Transport" },
  { key: "food", label: "Food" },
  { key: "debt", label: "Debt" },
  { key: "other", label: "All other expenses" },
];

/**
 * The horizons the home's growth projection shows.
 *
 * Three, not a slider: the point is the shape of the curve, which a reader sees
 * at a glance from ten / twenty / thirty and does not see while dragging.
 */
const GROWTH_YEARS = [10, 20, 30] as const;

/**
 * The assumed average annual return the projection opens on, as a percent.
 *
 * 7% is the long-run nominal figure for a broad U.S. stock index, and it is the
 * number the index-fund literature this site agrees with uses. It is an
 * assumption, not a rule from a statute, so unlike every tax figure here it is
 * editable and labelled as an assumption rather than cited.
 */
const DEFAULT_GROWTH_RATE = 7;

/** The two investing lines that count toward your investment rate. */
const BUDGET_INVEST_ROWS: { key: string; label: string }[] = [
  { key: "retirement", label: "Retirement investments" },
  { key: "brokerage", label: "Brokerage" },
];

/** All 50 states + DC, alphabetical by name. Not every state's income tax is
 *  modeled yet; the budget computes state tax for the ones it has and falls back
 *  to federal + FICA (with an honest note) for the rest. */
const US_STATES: { code: string; name: string }[] = [
  { code: "al", name: "Alabama" },
  { code: "ak", name: "Alaska" },
  { code: "az", name: "Arizona" },
  { code: "ar", name: "Arkansas" },
  { code: "ca", name: "California" },
  { code: "co", name: "Colorado" },
  { code: "ct", name: "Connecticut" },
  { code: "de", name: "Delaware" },
  { code: "dc", name: "District of Columbia" },
  { code: "fl", name: "Florida" },
  { code: "ga", name: "Georgia" },
  { code: "hi", name: "Hawaii" },
  { code: "id", name: "Idaho" },
  { code: "il", name: "Illinois" },
  { code: "in", name: "Indiana" },
  { code: "ia", name: "Iowa" },
  { code: "ks", name: "Kansas" },
  { code: "ky", name: "Kentucky" },
  { code: "la", name: "Louisiana" },
  { code: "me", name: "Maine" },
  { code: "md", name: "Maryland" },
  { code: "ma", name: "Massachusetts" },
  { code: "mi", name: "Michigan" },
  { code: "mn", name: "Minnesota" },
  { code: "ms", name: "Mississippi" },
  { code: "mo", name: "Missouri" },
  { code: "mt", name: "Montana" },
  { code: "ne", name: "Nebraska" },
  { code: "nv", name: "Nevada" },
  { code: "nh", name: "New Hampshire" },
  { code: "nj", name: "New Jersey" },
  { code: "nm", name: "New Mexico" },
  { code: "ny", name: "New York" },
  { code: "nc", name: "North Carolina" },
  { code: "nd", name: "North Dakota" },
  { code: "oh", name: "Ohio" },
  { code: "ok", name: "Oklahoma" },
  { code: "or", name: "Oregon" },
  { code: "pa", name: "Pennsylvania" },
  { code: "ri", name: "Rhode Island" },
  { code: "sc", name: "South Carolina" },
  { code: "sd", name: "South Dakota" },
  { code: "tn", name: "Tennessee" },
  { code: "tx", name: "Texas" },
  { code: "ut", name: "Utah" },
  { code: "vt", name: "Vermont" },
  { code: "va", name: "Virginia" },
  { code: "wa", name: "Washington" },
  { code: "wv", name: "West Virginia" },
  { code: "wi", name: "Wisconsin" },
  { code: "wy", name: "Wyoming" },
];

/**
 * The home budget — now enklayve's one and only budget (consolidated 2026-06-02,
 * replacing the standalone Budget Overview tile). A live, hands-on calculator
 * that takes anyone from "where do I stand?" to a clear answer in about a minute:
 * enter your income at any pay frequency, pick your filing status and state, and
 * the same deterministic tax engine the Take-Home tile uses fills in your taxes
 * automatically. Split the rest across the big living-expense buckets and two
 * investing lines, and watch a donut fill while "left to assign" falls toward
 * zero. It reports your total expenses, total investments, honest net income, and
 * your investment rate against both gross and net. US dollars, US defaults.
 */
/**
 * What the home budget starts filled in with, before the reader touches it.
 *
 * An assumption this site chose, not a figure anyone legislates: a $5,000
 * monthly income with a plausible split, so the donut is showing something the
 * moment the page loads rather than a set of zeros. It is named because it is
 * an assumption on the most-visited surface here, and the rule this repo
 * follows is that a number nobody can look up is a number nobody can argue
 * with — the same reason the engine's bounds carry verdicts.
 */
/** The serial comma, matching the fixed deduction copy this note sits beside. */
const ENGLISH_LIST = new Intl.ListFormat("en-US", { style: "long", type: "conjunction" });

const DEFAULT_BUDGET = {
  income: 5000,
  spend: { housing: 1500, transport: 400, food: 600, debt: 300, other: 500 },
  invest: { retirement: 500, brokerage: 200 },
};

/**
 * The home budget, wired to My Situation.
 *
 * This widget asks for the four things every tax tile asks for — income,
 * filing status, state, and the county where a state makes a local income tax
 * mandatory — and until now it shared none of them. It is the front door: the
 * surface a first visit lands on and the one the README calls the plan in
 * written form. So the reader who filled it in was met by a stranger's $5,000
 * a month when they arrived from Take-Home, and had to retype their own income
 * in the first tool they opened from it. Every calculator on the site has
 * spoken this plumbing since SPEC-2 §3; the page in front of all of them did
 * not, because it is not a tile and the map that pins the writers is derived
 * from the tile registry.
 *
 * What it writes is what its controls hold and no more. The five living-expense
 * rows sum to `totalMonthlyExpenses`, restated monthly whatever the pay
 * frequency; `essentialMonthlyExpenses` is NOT written, because "All other
 * expenses" is the opposite of essential and splitting a total nobody split is
 * the inference this project refuses. Nothing is written on mount — only an
 * edit writes, so the built-in defaults never become a claim about the reader.
 */
function homeBudgetWidget(
  data: BundledData | null,
  profile: SituationStore | null,
  navigate: NavigateFn,
): HTMLElement {
  const fmt0 = (n: number): string =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(Math.round(n));
  const pct0 = (r: number): string => `${Math.round(r * 100)}%`;
  // The fields only accept whole dollars — floor every keystroke to an integer.
  const toInt = (v: string): number => Math.max(0, Math.floor(Number(v) || 0));

  // Federal + FICA tables drive the auto-computed tax line; absent them (the data
  // failed to load) the budget still works with taxes held at zero.
  const fed = data?.federal() ?? null;
  const fica = data?.fica() ?? null;

  /**
   * The reader's own annual income, exactly as another surface recorded it,
   * held until they restate it here.
   *
   * The budget's income box is per-period and whole-dollar, so $85,000 a year
   * prefills as $7,083 a month and multiplies back out to $84,996 — a silent
   * $4 edit to a figure they typed somewhere else, triggered by touching an
   * unrelated row. Keeping the exact annual figure means the write-back, the
   * tax estimate and the "that's about" caption all use the number they gave.
   * Any edit to the income box or the pay frequency clears it: at that point
   * the box IS the statement.
   */
  let annualIncomeExact = profile?.get("annualIncome") ?? null;
  let income =
    annualIncomeExact !== null ? Math.round(annualIncomeExact / 12) : DEFAULT_BUDGET.income;
  let freq = "monthly";
  let fs: FilingStatus = profile?.get("filingStatus") ?? "single";
  let stateCode = profile?.get("stateCode") ?? "";
  /**
   * The county whose income tax this household also pays, in the two states
   * where that is not optional. The budget asks for four things on purpose, and
   * this is a fifth — but a Maryland resident's county tax is up to 3.3% of
   * income, which is larger than several of the spending rows below it, and a
   * budget that leaves it out is not asking one question fewer, it is answering
   * a different household's.
   */
  /**
   * Seeded below rather than here, through the shared module's own seeding
   * rule. Reading `county` straight out of the profile is the one place a
   * remembered id can ride into a state that does not levy it — the trap
   * `seedResidenceLocal` was written for and documents — and the budget is now
   * the fourth surface charging this tax, so it uses all three of the shared
   * rules rather than two of them.
   */
  let localIds: string[] = [];
  const spend: Record<string, number> = { ...DEFAULT_BUDGET.spend };
  const invest: Record<string, number> = { ...DEFAULT_BUDGET.invest };

  // Fixed colors so each donut slice matches its row dot. Taxes read as a muted,
  // "unavoidable" slate rather than a bright discretionary color.
  const color: Record<string, string> = {
    taxes: "var(--enk-text-muted)",
    housing: paletteVar(0),
    transport: paletteVar(1),
    food: paletteVar(2),
    debt: paletteVar(3),
    other: paletteVar(4),
    retirement: paletteVar(5),
    brokerage: paletteVar(6),
  };

  const periodsFor = (f: string): number =>
    BUDGET_FREQUENCIES.find((x) => x.value === f)?.periods ?? 12;
  const perPeriodLabel = (f: string): string =>
    ({ weekly: "a week", biweekly: "every 2 weeks", monthly: "a month", annually: "a year" })[f] ??
    "a month";
  // Every one of the 50 states + DC is modeled, so this is now the load-time
  // fail-safe: it stays true unless a jurisdiction's shard fails to load, in
  // which case that resident falls back to federal + FICA rather than a wrong
  // number (the per-jurisdiction stale/corrupt gate, surfaced as a banner).
  const isModeled = (code: string): boolean => !!(code && data && data.state(code));
  /** The loaded shard for a state code, or null when it is not one we have. */
  const stateFor = (code: string): Jurisdiction | null =>
    isModeled(code) ? (data!.state(code) ?? null) : null;

  /**
   * The three tax inputs the profile already holds and the budget cannot ask
   * for.
   *
   * The widget asks four questions on purpose, so it will never have a field
   * for "Pre-tax adjustments" or for W-2 box 12 codes TP and TT. But the
   * profile carries all three the moment a reader uses Take-Home or drops a
   * W-2 into the Readout, the engine this line calls takes all three, and the
   * note under the tax row used to send people off to answer questions they
   * had already answered. Read once at mount: nothing here edits them.
   */
  const adjustments = profile?.get("preTaxContributions") ?? 0;
  const tips = profile?.get("qualifiedTipsAnnual") ?? 0;
  const overtime = profile?.get("qualifiedOvertimeAnnual") ?? 0;

  /** The income the budget is reasoning about, annualized. */
  const annualIncome = (): number => annualIncomeExact ?? income * periodsFor(freq);

  /** Annual total tax (federal income + FICA + state) via the shared engine. */
  const annualTax = (): number => {
    if (!fed || !fica) return 0;
    const annualWages = annualIncome();
    const stateJ = stateFor(stateCode) ?? undefined;
    const input: TaxInput = {
      filingStatus: fs,
      wages: annualWages,
      adjustments,
      qualifiedTips: tips,
      qualifiedOvertime: overtime,
      localJurisdictionIds: localIds,
    };
    return evaluateTaxes(input, { federal: fed, fica, state: stateJ }).totals.totalTax.toNumber();
  };

  const viz = el("div", { class: "home-budget__viz", attrs: { "aria-live": "polite" } });
  const taxesValue = el("span", { class: "home-budget__derived-value" });
  const incomeHint = el("p", { class: "home-budget__hint" });

  /**
   * The assumed average annual return behind the growth projection below the
   * budget, as a percent. Editable, because it is the one number on this page
   * that nobody can look up: the tax figures come from statute and are cited,
   * this one is a guess about the future and is labelled as one.
   */
  let growthRate = DEFAULT_GROWTH_RATE;
  // Built once and refilled, rather than rebuilt: the rate field lives inside
  // this block, and a block that is cleared and re-rendered on every keystroke
  // takes the caret out of the field the reader is typing in.
  const growthLede = el("p", { class: "home-growth__lede" });
  const growthValues = GROWTH_YEARS.map(() => el("span", { class: "home-growth__value" }));
  const growthBasis = GROWTH_YEARS.map(() => el("span", { class: "home-growth__basis" }));

  const refreshChrome = (): void => {
    // The annualized-income caption: the same money, restated, for context.
    const annual = annualIncome();
    incomeHint.textContent = income > 0 ? `That's about ${fmt0(annual)} a year` : "";
    // Every U.S. income-tax state and DC is now modeled, so there is no longer a
    // "state not modeled yet" case to disclose; `isModeled` still gates the tax
    // computation below as the fail-safe for a state whose shard fails to load.
  };

  const render = (): void => {
    const periods = periodsFor(freq);
    const taxes = annualTax() / periods; // the engine works annually; bring it back
    const totalExpenses = BUDGET_SPEND_ROWS.reduce((s, r) => s + Math.max(0, spend[r.key] ?? 0), 0);
    const totalInvest = BUDGET_INVEST_ROWS.reduce((s, r) => s + Math.max(0, invest[r.key] ?? 0), 0);
    // Take-home pay: what you actually keep after taxes (the money you live on
    // and invest from). "Left to assign" is the zero-based leftover after every
    // expense and investment is given a job.
    const takeHome = income - taxes;
    const left = takeHome - totalExpenses - totalInvest;
    const balanced = Math.round(left) === 0 && income > 0;
    const over = left < 0;

    taxesValue.textContent = fmt0(taxes);
    refreshChrome();

    const slices: Slice[] = [];
    // Whole-dollar slices so the legend matches the rest of the budget (taxes and
    // "left" can carry cents from the division above).
    const push = (label: string, value: number, c: string): void => {
      if (value > 0) slices.push({ label, value: Math.round(value), color: c });
    };
    push("Taxes", taxes, color.taxes!);
    for (const r of BUDGET_SPEND_ROWS) push(r.label, Math.max(0, spend[r.key] ?? 0), color[r.key]!);
    for (const r of BUDGET_INVEST_ROWS)
      push(r.label, Math.max(0, invest[r.key] ?? 0), color[r.key]!);
    if (left > 0)
      slices.push({ label: "Left to assign", value: Math.round(left), color: "var(--enk-accent)" });

    const status = el(
      "p",
      {
        class: `home-budget__status${balanced ? " is-balanced" : ""}${over ? " is-over" : ""}`,
      },
      el("span", {
        class: "home-budget__status-label",
        text: over ? "Over by" : "Left to assign",
      }),
      el("span", { class: "home-budget__status-value", text: fmt0(Math.abs(left)) }),
      el("span", {
        class: "home-budget__status-note",
        text: balanced
          ? "Every dollar has a job 🎉"
          : over
            ? "Trim a category to get back to zero"
            : "Send it to savings or a debt",
      }),
    );

    const grossRate = income > 0 ? totalInvest / income : 0;
    const takeHomeRate = takeHome > 0 ? totalInvest / takeHome : 0;
    const stat = (label: string, value: string, strong = false): HTMLElement =>
      el(
        "div",
        { class: `home-budget__stat${strong ? " home-budget__stat--strong" : ""}` },
        el("span", { class: "home-budget__stat-label", text: label }),
        el("span", { class: "home-budget__stat-value", text: value }),
      );
    // The two investment rates are the hero metrics: side-by-side tinted cards.
    const rates = el(
      "div",
      { class: "home-budget__rates" },
      stat("Investment rate, of gross income", pct0(grossRate), true),
      stat("Investment rate, of take-home pay", takeHome > 0 ? pct0(takeHomeRate) : "—", true),
    );
    const totals = el(
      "div",
      { class: "home-budget__totals" },
      stat("Total expenses", fmt0(totalExpenses)),
      stat("Total investments", fmt0(totalInvest)),
      stat("Take-home pay (after taxes)", fmt0(takeHome)),
    );
    const stats = el("div", { class: "home-budget__stats" }, rates, totals);

    clear(viz);
    viz.classList.toggle("is-balanced", balanced);
    viz.append(
      donutChart({
        slices,
        locale: "en-US",
        ariaLabel: "How your income is split across taxes, expenses, investments, and what is left",
        centerValue: fmt0(income),
        centerLabel: perPeriodLabel(freq),
      }),
      status,
      stats,
    );
    renderGrowth();
  };

  /**
   * Has the reader touched a living-expense row?
   *
   * The five rows open on built-in defaults summing to $3,300 a month, which is
   * a plausible household and nobody's. Changing the pay frequency restates
   * that total, so the frequency control has to re-write it — but only once the
   * rows are the reader's own, or a stranger's $3,300 would land in the profile
   * because someone said they are paid weekly.
   */
  let expensesStated = false;

  /** The five living-expense rows, restated monthly whatever the pay frequency. */
  const monthlyExpenses = (): number => {
    const perPeriod = BUDGET_SPEND_ROWS.reduce((t, r) => t + Math.max(0, spend[r.key] ?? 0), 0);
    return Math.round((perPeriod * periodsFor(freq)) / 12);
  };

  /** The two investing rows, restated monthly whatever the pay frequency. */
  const monthlyInvest = (): number => {
    const perPeriod = BUDGET_INVEST_ROWS.reduce((t, r) => t + Math.max(0, invest[r.key] ?? 0), 0);
    return (perPeriod * periodsFor(freq)) / 12;
  };

  /**
   * The growth projection: where the money on the "Investing" rows above could
   * reach if it keeps going in at the assumed rate.
   *
   * The budget already tells a reader what share of their pay they invest. A
   * percentage is a judgement nobody can picture, though — "15%" means nothing
   * until it is a number of dollars at a date. This turns the same two rows the
   * reader just filled in into that number, at three horizons, with the amount
   * they actually contributed shown underneath each one so the growth half is
   * visible rather than implied.
   *
   * It starts from nothing on purpose. The budget has no field for what is
   * already invested and this will not invent one: a projection that quietly
   * assumed a balance would be answering about a household the reader never
   * described. The full calculator in Investing takes a starting balance.
   */
  const renderGrowth = (): void => {
    const monthly = monthlyInvest();
    growthLede.textContent =
      monthly > 0
        ? `Putting ${fmt0(monthly)} a month in, starting from nothing today, at ${growthRate}% a year:`
        : "Fill in the investing rows above and this shows where that money could reach.";
    GROWTH_YEARS.forEach((years, i) => {
      const { futureValue, totalContributed } = compoundGrowth({
        principal: 0,
        contribution: monthly,
        annualRate: growthRate / 100,
        years,
        periodsPerYear: 12,
      });
      growthValues[i]!.textContent = fmt0(futureValue.toNumber());
      growthBasis[i]!.textContent =
        monthly > 0 ? `${fmt0(totalContributed.toNumber())} of that is money you put in` : "";
    });
  };

  /**
   * Write back the fields the control that just changed actually holds.
   *
   * Per-control rather than one sweep after every edit, because a sweep writes
   * every default the reader never answered: editing the Housing row would
   * declare them single, on $60,000, in no state.
   */
  const remember = (fields: SharedFields & { totalMonthlyExpenses?: number }): void => {
    if (!profile) return;
    rememberShared(profile, fields);
    if (fields.totalMonthlyExpenses !== undefined) {
      profile.set("totalMonthlyExpenses", fields.totalMonthlyExpenses);
    }
  };

  // A whole-dollar input wrapped with a leading "$" so the money reads clearly.
  const moneyInput = (
    value: number,
    step: number,
    ariaLabel: string,
    onInput: (n: number) => void,
  ): HTMLElement => {
    const input = el("input", {
      type: "number",
      min: 0,
      step,
      value,
      attrs: { inputmode: "numeric", "aria-label": ariaLabel },
      on: {
        input: (e) => {
          onInput(toInt((e.target as HTMLInputElement).value));
          render();
        },
      },
    });
    return el(
      "span",
      { class: "home-budget__money" },
      el("span", { class: "home-budget__money-sign", attrs: { "aria-hidden": "true" }, text: "$" }),
      input,
    );
  };

  const numRow = (
    label: string,
    value: number,
    dotColor: string | null,
    step: number,
    onInput: (n: number) => void,
  ): HTMLElement => {
    const dot = el("span", { class: "home-budget__dot", attrs: { "aria-hidden": "true" } });
    if (dotColor) dot.style.background = dotColor;
    return el(
      "label",
      { class: "home-budget__row" },
      dotColor ? dot : null,
      el("span", { class: "home-budget__row-name", text: label }),
      moneyInput(value, step, label, onInput),
    );
  };

  const makeSelect = (
    label: string,
    opts: { value: string; label: string }[],
    current: string,
    extraClass: string,
    onChange: (v: string) => void,
  ): HTMLSelectElement => {
    const sel = el(
      "select",
      { class: `home-budget__select ${extraClass}`.trim(), attrs: { "aria-label": label } },
      ...opts.map((o) => option(o.value, o.label, o.value === current)),
    );
    sel.value = current;
    sel.addEventListener("change", () => {
      onChange(sel.value);
      render();
    });
    return sel;
  };

  const selectRow = (
    label: string,
    opts: { value: string; label: string }[],
    current: string,
    onChange: (v: string) => void,
  ): HTMLElement =>
    el(
      "label",
      { class: "home-budget__row home-budget__row--select" },
      el("span", { class: "home-budget__row-name", text: label }),
      makeSelect(label, opts, current, "", onChange),
    );

  const stateOptions = [
    { value: "", label: "Select your state…" },
    ...US_STATES.map((s) => ({ value: s.code, label: s.name })),
  ];

  // Income + how-often sit on one line ("$5,000 a month"), with the annual
  // equivalent restated underneath.
  const incomeBlock = el(
    "div",
    { class: "home-budget__income" },
    el(
      "label",
      { class: "home-budget__row home-budget__row--income" },
      el("span", { class: "home-budget__row-name", text: "Income" }),
      moneyInput(income, 100, "Income", (n) => {
        income = n;
        annualIncomeExact = null;
        remember({ annualIncome: annualIncome() });
      }),
      makeSelect(
        "How often you're paid",
        BUDGET_FREQUENCIES,
        freq,
        "home-budget__select--freq",
        (v) => {
          freq = v;
          annualIncomeExact = null;
          remember({
            annualIncome: annualIncome(),
            totalMonthlyExpenses: expensesStated ? monthlyExpenses() : undefined,
          });
        },
      ),
    ),
    incomeHint,
  );

  const taxesDot = el("span", { class: "home-budget__dot", attrs: { "aria-hidden": "true" } });
  taxesDot.style.background = color.taxes!;
  const taxesRow = el(
    "div",
    { class: "home-budget__row home-budget__derived" },
    taxesDot,
    el("span", { class: "home-budget__row-name", text: "Taxes (estimated for you)" }),
    taxesValue,
  );
  // This budget asks for four things on purpose, so it cannot know about tips,
  // overtime, a car loan, giving, or who on the return is 65 — and every one of
  // those makes the tax slice above smaller than the one a reader actually owes.
  // The four calculators that run this same engine say so; the surface most
  // people see first said nothing, which is the wrong way round.
  const applied = [
    adjustments > 0 ? `${fmt0(adjustments)} of pre-tax contributions` : null,
    tips > 0 ? `${fmt0(tips)} of qualified tips` : null,
    overtime > 0 ? `${fmt0(overtime)} of qualified overtime` : null,
  ].filter((x): x is string => x !== null);
  const taxesNote = el("p", {
    class: "home-budget__hint",
    text:
      (applied.length === 0
        ? "This estimate is from your income, filing status and state alone. "
        : `This estimate is from your income, filing status and state, plus the ${ENGLISH_LIST.format(applied)} already in My Situation. `) +
      obbbaDeductionsMissing({ tips: tips > 0, overtime: overtime > 0 }),
  });

  const countyRow = el("div");

  /**
   * The county select, present only where a state makes the local tax
   * mandatory. It resolves to the shard's default rather than starting blank:
   * "no county" is not a state a Maryland resident can be in, and a blank one
   * would quietly hand back a budget with three per cent too much in it.
   */
  function renderCounty(): void {
    const state = stateFor(stateCode);
    // The RULE comes from the shared module, so the budget cannot drift from
    // the five tiles that charge the same tax — it had its own copy for an
    // afternoon, and a fix to the shared one (dropping a county belonging to a
    // state you have left) would not have reached here. The PRESENTATION stays
    // local: this is the home budget's own row, not a tile's labeled field.
    localIds = resolveResidenceLocal(state, localIds);
    const residence = state?.residenceLocalTax;
    const addOns = state?.localAddOns ?? [];
    countyRow.replaceChildren();
    if (!residence || addOns.length === 0) return;
    countyRow.append(
      selectRow(
        residence.label,
        addOns.map((a) => ({ value: a.id, label: a.name })),
        localIds[0]!,
        (v) => {
          localIds = [v];
          remember({ county: v });
        },
      ),
    );
  }

  const groupLabel = (text: string): HTMLElement => el("p", { class: "home-budget__group", text });

  const controls = el(
    "div",
    { class: "home-budget__controls" },
    groupLabel("Your income"),
    incomeBlock,
    selectRow("Filing status", BUDGET_FILING_STATUSES, fs, (v) => {
      fs = v as FilingStatus;
      remember({ filingStatus: fs });
    }),
    selectRow("State", stateOptions, stateCode, (v) => {
      stateCode = v;
      // The county goes with the state: `renderCounty` has just resolved it to
      // the new state's default, or cleared it for a state that levies none,
      // and an empty county is written through so leaving Maryland leaves
      // Montgomery behind rather than charging it in Texas.
      renderCounty();
      remember({ stateCode, county: rememberableCounty(stateFor(stateCode), localIds) });
    }),
    countyRow,
    taxesRow,
    taxesNote,
    groupLabel("Living expenses"),
    ...BUDGET_SPEND_ROWS.map((r) =>
      numRow(r.label, spend[r.key]!, color[r.key]!, 50, (n) => {
        spend[r.key] = n;
        expensesStated = true;
        remember({ totalMonthlyExpenses: monthlyExpenses() });
      }),
    ),
    groupLabel("Investing"),
    ...BUDGET_INVEST_ROWS.map((r) =>
      numRow(r.label, invest[r.key]!, color[r.key]!, 50, (n) => {
        invest[r.key] = n;
      }),
    ),
  );

  /**
   * The assumed-return field. Capped at 15% rather than left open: this is a
   * projection a stranger will read as a promise, and a page that will happily
   * compound 40% a year is not a page that can also claim to show honest math.
   */
  const rateInput = el("input", {
    type: "number",
    min: 0,
    max: 15,
    step: 0.5,
    value: growthRate,
    attrs: { inputmode: "decimal", "aria-label": "Assumed average annual return, percent" },
    on: {
      input: (e) => {
        const raw = Number((e.target as HTMLInputElement).value);
        growthRate = Math.min(15, Math.max(0, Number.isFinite(raw) ? raw : 0));
        renderGrowth();
      },
    },
  });

  const growthSection = el(
    "section",
    { class: "home-growth" },
    el("h3", { class: "home-growth__title", text: "Where that money could grow" }),
    growthLede,
    el(
      "div",
      { class: "home-growth__cards" },
      ...GROWTH_YEARS.map((years, i) =>
        el(
          "div",
          { class: "home-growth__card" },
          el("span", { class: "home-growth__horizon", text: `In ${years} years` }),
          growthValues[i]!,
          growthBasis[i]!,
        ),
      ),
    ),
    el(
      "label",
      { class: "home-growth__rate" },
      el("span", { class: "home-growth__rate-label", text: "Assumed average return" }),
      el(
        "span",
        { class: "home-growth__rate-field" },
        rateInput,
        el("span", {
          class: "home-growth__rate-unit",
          attrs: { "aria-hidden": "true" },
          text: "%",
        }),
      ),
    ),
    // Said plainly, because the number above is the most persuasive thing on
    // the page and the least certain. Every other figure here comes from a rule
    // we can cite; this one is arithmetic on a guess.
    el("p", {
      class: "home-growth__note",
      text: "This is arithmetic, not a forecast. It assumes the same average return every single year, with everything reinvested, and it ignores taxes and fees. Real markets do not hand anyone the average in a given year. These are also future dollars: with inflation near 3% a year they buy noticeably less then than the same figure would buy today. Nobody here is telling you what to buy.",
    }),
    el(
      "p",
      { class: "home-growth__more" },
      el(
        "button",
        {
          type: "button",
          class: "btn btn--ghost",
          on: {
            click: () => navigate("investing", new URLSearchParams({ tool: "compound-growth" })),
          },
        },
        "Add a starting balance and set your own rate →",
      ),
    ),
  );

  const section = el(
    "section",
    { class: "home-budget" },
    el("h2", { class: "home-budget__title", text: "Your whole money picture in 60 seconds" }),
    el("p", {
      class: "home-budget__sub",
      text: "Enter your income and where it goes. We estimate your taxes with the same engine as the Take-Home tool, then show what you invest and what's left. Give every dollar a job until what's left to assign reaches zero.",
    }),
    el("div", { class: "home-budget__grid" }, controls, viz),
    growthSection,
  );

  // The remembered county, through the shared seeding rule: only a state that
  // levies a mandatory local may read it back.
  if (profile) localIds = seedResidenceLocal(stateFor(stateCode), [], profile);
  renderCounty();
  render();
  return section;
}

/**
 * The anti-budget note that closes the home budget. Short, plain-English (about a
 * 7th-grade reading level), split into "why it works", "make it automatic", and
 * "the order to fund things" so the idea sticks and people act on it.
 */
function budgetWhy(): HTMLElement {
  const para = (text: string): HTMLElement => el("p", { class: "budget-why__p", text });
  const subhead = (text: string): HTMLElement => el("h3", { class: "budget-why__subhead", text });
  return el(
    "section",
    { class: "budget-why home-budget-why" },
    el("h2", { class: "budget-why__title", text: ANTI_BUDGET_TITLE }),
    ...ANTI_BUDGET_SECTIONS.flatMap((s) =>
      s.heading ? [subhead(s.heading), para(s.body)] : [para(s.body)],
    ),
  );
}

/**
 * The home: a short, calm column — the hero line, the Readout dropzone, the
 * budget (your situation and your plan in one live picture), and the anti-budget
 * note. Tools are reached from the All Tools index (footer) and the ⌘K palette;
 * the per-tool SEO pages and `#/all-tools` index remain.
 */
function renderHome(
  container: HTMLElement,
  navigate: NavigateFn,
  data: BundledData | null = null,
  profile: SituationStore | null = null,
): void {
  clear(container);
  document.title = HOME_TITLE;

  const hero = el(
    "section",
    { class: "hero" },
    el("h1", { class: "hero-title", text: HERO_TITLE }),
    el("p", { class: "hero-sub", text: HERO_SUB }),
  );

  container.append(
    hero,
    readoutDropzone(navigate),
    homeBudgetWidget(data, profile, navigate),
    budgetWhy(),
  );
}

/**
 * The home "how this works / why you can trust it" section: warm, plain-English,
 * US-only, and pointing to the public sources behind every number.
 */
function homeExplainer(navigate: NavigateFn): HTMLElement {
  const point = (title: string, body: string): HTMLElement =>
    el(
      "div",
      { class: "explainer-point" },
      el("h3", { class: "explainer-point-title", text: title }),
      el("p", { class: "explainer-point-body", text: body }),
    );

  return el(
    "section",
    { class: "home-explainer" },
    el("p", { class: "home-explainer-lede", text: ABOUT_LEDE }),
    el("h2", { class: "explainer-subhead", text: "What makes it different" }),
    el("div", { class: "explainer-points" }, ...ABOUT_POINTS.map((p) => point(p.title, p.body))),
    // What the six claims are claims *about*, before the page moves on to where
    // the rules apply. A reader who is being told the site is free and private
    // should learn what there is of it in the same breath.
    aboutCatalog(navigate),
    el("h2", { class: "explainer-subhead", text: "Where it works" }),
    el("p", { class: "home-explainer-lede", text: WHERE_IT_WORKS }),
    el("h2", { class: "explainer-subhead", text: "Trusted resources" }),
    el(
      "ul",
      { class: "explainer-resources" },
      ...US_RESOURCES.map((r) =>
        el(
          "li",
          {},
          el(
            "a",
            { href: r.url, attrs: { rel: "noopener noreferrer", target: "_blank" } },
            r.label,
          ),
        ),
      ),
    ),
  );
}

/**
 * What the site actually holds, named on the page that argues for it.
 *
 * "Why enklayve" made six claims and never said what they were claims *about*.
 * A reader who found this page — and a crawler, which finds it by the same
 * link — learned that the tools were free and private without learning that
 * there were sixty-nine of them or what any of them did. The areas go here, with
 * the count read off the registry; the calculators themselves are named one
 * click away on All Tools, which is the page for that.
 */
function aboutCatalog(navigate: NavigateFn): HTMLElement {
  return el(
    "section",
    { class: "about-catalog" },
    el("h2", {
      class: "explainer-subhead",
      text: `What is inside: ${SUB_TOOLS.length} calculators, in ${TILES.length} areas`,
    }),
    el("p", { class: "home-explainer-lede", text: CATALOG_SUMMARY }),
    el(
      "ul",
      { class: "about-areas" },
      ...TILES.map((hub) =>
        el(
          "li",
          {},
          el(
            "button",
            { type: "button", class: "all-tools-hub", on: { click: () => navigate(hub.id) } },
            `${hub.title} (${SUB_TOOLS.filter((s) => s.hubId === hub.id).length})`,
          ),
          el("span", { class: "about-area-desc", text: hub.description }),
        ),
      ),
    ),
    el(
      "p",
      {},
      el(
        "button",
        {
          type: "button",
          class: "btn btn--ghost",
          on: { click: () => navigate("all-tools") },
        },
        "See all tools →",
      ),
    ),
  );
}

/**
 * The "Why enklayve" page (route `#/about`): the trust story — free forever,
 * truly private, shows its work — used to crowd the home. It now lives on its
 * own calm page, reachable from the footer, so the home can lead with the
 * journey instead of a wall of value propositions.
 */
function renderAbout(container: HTMLElement, navigate: NavigateFn): void {
  clear(container);
  document.title = "Why enklayve · enklayve";

  const back = el(
    "button",
    { type: "button", class: "btn btn--ghost back-link", on: { click: () => navigate(null) } },
    "← Home",
  );

  const head = el(
    "div",
    { class: "tile-head" },
    back,
    el("h1", { class: "tile-title", text: "Why enklayve" }),
  );
  container.append(el("article", { class: "tile" }, head, homeExplainer(navigate)));
}

/**
 * The All Tools index (BUILD-SPEC-2 §1.2): a stable, linkable home for every
 * tool, grouped by pillar. The client route mirrors the static `tools.html`
 * emitted at build time for search-engine crawlability.
 */
function renderAllTools(container: HTMLElement, navigate: NavigateFn): void {
  clear(container);
  document.title = `All ${SUB_TOOLS.length} free calculators · enklayve`;

  const back = el(
    "button",
    { type: "button", class: "btn btn--ghost back-link", on: { click: () => navigate(null) } },
    "← Home",
  );

  const head = el(
    "div",
    { class: "tile-head" },
    back,
    el("h1", { class: "tile-title", text: `All ${SUB_TOOLS.length} free calculators` }),
    el("p", { class: "tile-desc", text: CATALOG_SUMMARY }),
  );

  // One section per topic hub (the unit the app actually navigates to); each
  // heading opens the hub, and every calculator it hosts is listed beneath,
  // deep-linking into the hub already switched to that tool — so the browse
  // path reaches all the calculators by name, not just the hubs.
  container.append(el("article", { class: "tile" }, head, hubSections(navigate)));
}

/**
 * Every topic hub as a section — the heading opens the hub, and each calculator
 * it hosts is listed beneath it, deep-linking into the hub already switched to
 * that tool. Shared by the All Tools index and the home catalog so the two can
 * never list different things.
 */
function hubSections(navigate: NavigateFn): HTMLElement {
  const sections = el("div", { class: "all-tools" });
  for (const hub of TILES) {
    const subs = SUB_TOOLS.filter((s) => s.hubId === hub.id).map((s) => s.tile);
    sections.append(
      el(
        "section",
        { class: "all-tools-group" },
        el(
          "h2",
          { class: "all-tools-hub-heading" },
          el(
            "button",
            { type: "button", class: "all-tools-hub", on: { click: () => navigate(hub.id) } },
            hub.title,
          ),
        ),
        el("p", { class: "all-tools-hub-desc", text: hub.description }),
        el("ul", { class: "tile-list" }, ...subs.map((t) => subToolLink(t, hub.id, navigate))),
      ),
    );
  }
  return sections;
}

/** A calculator entry under a hub in the All Tools index (title + description). */
function subToolLink(tile: TileDefinition, hubId: string, navigate: NavigateFn): HTMLElement {
  return el(
    "li",
    {},
    el(
      "button",
      {
        type: "button",
        class: "tile-link tile-link--stacked",
        on: { click: () => navigate(hubId, new URLSearchParams({ tool: tile.id })) },
      },
      el("span", { class: "tile-link-title", text: tile.title }),
      el("span", { class: "tile-link-desc", text: tile.description }),
    ),
  );
}

function renderTileView(
  container: HTMLElement,
  tile: TileDefinition,
  route: Route,
  router: Router,
  data: BundledData | null,
  locale: string,
  navigate: NavigateFn,
  profile: SituationStore,
): void {
  clear(container);
  document.title = `${tile.title} · enklayve`;

  const back = el(
    "button",
    {
      type: "button",
      class: "btn btn--ghost back-link",
      on: { click: () => navigate(null) },
    },
    "← All tools",
  );

  const head = el(
    "div",
    { class: "tile-head" },
    back,
    el("h1", { class: "tile-title", text: tile.title }),
    el("p", { class: "tile-desc", text: tile.description }),
  );

  const body = el("div", { class: "tile-body" });
  container.append(el("article", { class: "tile" }, head, body));

  if (tile.status !== "ready" || !tile.mount) {
    body.append(
      el("p", {
        class: "coming-soon-note",
        text: "This tool is on the way. Its engine and data are being built phase by phase.",
      }),
    );
    return;
  }

  const ctx: TileContext = {
    root: body,
    params: route.params,
    setParams: (p) => router.replaceState(tile.id, p),
    permalink: (p) => permalinkFor(tile.id, p ?? route.params),
    navigate,
    locale,
    data,
    profile,
  };
  tile.mount(ctx);

  // "How this works" + "Learn more" — explain the logic and the math, and point
  // to trusted U.S. sources, on every tool page (a warm, helpful default).
  const explainer = tileExplainer(tile);
  if (explainer) container.querySelector(".tile")?.append(explainer);
}

/**
 * The explainer shown under every tool: a plain-English "how this works" (the
 * logic and the math), trusted U.S. resource links, and the privacy + US-only
 * promise. Returns null only if a tile somehow has nothing to add.
 */
function tileExplainer(tile: TileDefinition): HTMLElement | null {
  const section = el("section", { class: "tile-explainer" });

  // Hubs carry no `how`/`resources` of their own (their active sub-tool renders
  // those); for an ordinary tile this adds its "How this works" + "Learn more".
  // A hub of harm tier 2 or more does carry a `how`, a copy of its strictest
  // sub-tool's for the audit, and rendering it put a second, unrelated "How this
  // works" under every calculator in the hub — Retirement's showed the 401(k)
  // cash-out's under the RMD tool. So a hub's is never rendered here.
  const isHub = TILES.includes(tile);
  const howres = tileHowResources(isHub ? { ...tile, how: undefined } : tile);
  if (howres) section.append(howres);

  section.append(
    el("p", {
      class: "explainer-promise",
      text: "Computed entirely on your device for U.S. taxes and benefits, nothing is ever sent anywhere, and it's free forever. This is educational information, not financial, tax, investment, or legal advice; it's an estimate from public data and your inputs, so verify anything important with the official source or a qualified professional.",
    }),
  );

  return section;
}

export interface ShellHandle {
  navigate(id: string | null): void;
  destroy(): void;
}

/**
 * Build and mount the full shell into `root`. Data is loaded (and integrity-
 * gated) before routing begins so tiles always see a settled dataset. Returns a
 * handle for tests and teardown.
 */
export async function mountApp(root: HTMLElement): Promise<ShellHandle> {
  const { locale } = applyStoredPreferences();

  const router = new Router();
  const navigate: NavigateFn = (id, params) => router.navigate(id, params);

  // The single in-memory session profile every tile shares (SPEC-2 §3).
  const profile = new SituationStore();

  const palette = new CommandPalette((entry) =>
    navigate(entry.hubId, entry.tool ? new URLSearchParams({ tool: entry.tool }) : undefined),
  );

  let data: BundledData | null = null;
  try {
    data = await loadBundledData();
  } catch {
    data = null;
  }
  // Not awaited: the home page does not need it. See FPL_KEYED_PROGRAMS.
  const keyedPrograms = data?.loadDeferred(FPL_KEYED_PROGRAMS) ?? Promise.resolve(null);

  const content = el("main", { id: "content", class: "content", attrs: { tabindex: "-1" } });
  const header = buildHeader(navigate);
  const footer = buildFooter(navigate);

  // Skip-to-content link (WCAG 2.4.1 "bypass blocks"): the first focusable thing
  // on the page, hidden until focused. It focuses the <main> directly rather than
  // navigating to `#content` — a bare hash fragment would be parsed by the
  // fragment router and bounce the reader to the home.
  const skipLink = el(
    "a",
    {
      class: "skip-link",
      href: "#content",
      on: {
        click: (e) => {
          e.preventDefault();
          content.focus();
          content.scrollIntoView();
        },
      },
    },
    "Skip to content",
  );

  const stale = staleBanner(data);
  root.replaceChildren(skipLink, header, ...(stale ? [stale] : []), content, footer);
  document.body.append(palette.element);

  // Cmd/Ctrl-K toggles the palette from anywhere.
  const onKeyDown = (e: KeyboardEvent): void => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      palette.toggle();
    }
  };
  window.addEventListener("keydown", onKeyDown);

  // Privacy: the profile lives only in memory and is cleared on unload
  // (SPEC §2 principle 8, SPEC-2 §3.2). Nothing is ever persisted automatically.
  const onPageHide = (): void => profile.clear();
  window.addEventListener("pagehide", onPageHide);

  // Bumped on every render, so a render that waited for a shard can tell the
  // reader has gone somewhere else meanwhile and leave the page alone.
  let renderToken = 0;
  const afterKeyedPrograms = (render: () => void): void => {
    const token = ++renderToken;
    void keyedPrograms.then(() => {
      if (token === renderToken) render();
    });
  };

  const renderRoute = (route: Route): void => {
    renderToken++;
    if (!route.tileId) {
      renderHome(content, navigate, data, profile);
      return;
    }
    if (route.tileId === "all-tools") {
      renderAllTools(content, navigate);
      return;
    }
    if (route.tileId === "about") {
      renderAbout(content, navigate);
      return;
    }
    if (route.tileId === "readout") {
      afterKeyedPrograms(() => renderReadout({ container: content, navigate, profile, data }));
      return;
    }
    if (route.tileId === "report") {
      afterKeyedPrograms(() => renderReport({ container: content, navigate, profile, data }));
      return;
    }
    const tile = getTile(route.tileId);
    if (!tile) {
      navigate(null);
      return;
    }
    renderTileView(content, tile, route, router, data, locale, navigate, profile);
  };

  // After any real navigation (a hashchange — input edits use replaceState and
  // never reach the handler), return the reader to the top of the freshly
  // rendered view and move focus into it. Without this, clicking a link near
  // the bottom of a long page left you stranded at that same scroll offset on
  // the new page instead of at its start.
  //
  // The jump is forced *instant* (overriding the global `scroll-behavior:
  // smooth`, which would otherwise animate a long, distracting scroll up) and
  // repeated on the next frame: on mobile the page height isn't settled the
  // instant we replace the content, so a single synchronous scroll can land
  // short and leave you near the bottom. The rAF pass corrects that once layout
  // has settled.
  const jumpToTop = (): void => {
    if (typeof window.scrollTo !== "function") return;
    try {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    } catch {
      window.scrollTo(0, 0);
    }
  };
  let firstRoute = true;
  router.start((route) => {
    renderRoute(route);
    jumpToTop();
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(jumpToTop);
    // Keyboard and screen-reader users land in the new content, not back in the
    // page chrome. Skip the first paint so we don't steal initial focus, and
    // preventScroll so focusing can't fight the jump-to-top above.
    if (!firstRoute && typeof content.focus === "function") {
      content.focus({ preventScroll: true });
    }
    firstRoute = false;
  });

  return {
    navigate,
    destroy: () => {
      router.stop();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pagehide", onPageHide);
      palette.element.remove();
    },
  };
}

// Exposed for unit tests.
export { renderHome, renderAbout, renderTileView, renderAllTools, renderReadout, renderReport };
