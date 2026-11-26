/**
 * The guides: the site's stance on budgeting and investing, on pages a search
 * engine can find.
 *
 * The anti-budget is what enklayve leads with, and it lived only on the home,
 * which the browser renders, so to every crawler it did not exist. These pages
 * carry it as plain HTML, each step linked to the calculator that does it. The
 * anti-budget copy is the home's own (src/ui/guideCopy.ts); the step-by-step
 * guide expands its "fund things in this order" paragraph and adds no figure
 * the home does not already state.
 */
import { SUB_TOOLS } from "../src/tiles/registry";
import { ANTI_BUDGET_TITLE, ANTI_BUDGET_SECTIONS } from "../src/ui/guideCopy";
import { escapeHtml, PAGE_STYLE, breadcrumb, INDEX_PAGE_URL } from "./tools-index";
import { toolPageUrl } from "./tool-pages";
import { SITE_ORIGIN } from "./sitemap";

export const GUIDES_INDEX_URL = "guides";

interface Step {
  heading: string;
  body: string;
  tools: string[];
}

interface Guide {
  slug: string;
  title: string;
  /** The `<title>`: subject first, brand last. */
  pageTitle: string;
  description: string;
  lede: string;
  steps: Step[];
}

const ANTI_BUDGET_TOOLS: Record<string, string[]> = {
  "": ["spending-plan", "cash-flow", "sinking-fund"],
  "Then make it automatic": ["retirement-optimizer", "take-home"],
  "Fund things in this order": ["debt-freedom", "retirement-optimizer"],
  "Just do the next thing": ["peace-of-mind"],
};

export const GUIDES: Guide[] = [
  {
    slug: "anti-budget",
    title: "The anti-budget",
    pageTitle: "The Anti-Budget: A Budgeting Method That Runs on Autopay · enklayve",
    description:
      "Why most budgets fail by week three, and the one that does not: give every dollar a job before the month starts, then automate it. Free tools for each step.",
    lede:
      ANTI_BUDGET_TITLE.replace(/^The anti-budget: /, "").replace(/^./, (c) => c.toUpperCase()) +
      ", then get yourself out of the way.",
    steps: ANTI_BUDGET_SECTIONS.map((s) => ({
      heading: s.heading ?? "Why budgets fail, and what to do instead",
      body: s.body,
      tools: ANTI_BUDGET_TOOLS[s.heading ?? ""] ?? [],
    })),
  },
  {
    slug: "money-order",
    title: "What to do with your money, in order",
    pageTitle: "What to Do With Your Money, in Order: A Step-by-Step Plan · enklayve",
    description:
      "Cushion, 401(k) match, high-interest debt, a six-month fund, then invest. The order to fund things, one move at a time, with a free calculator for each step.",
    lede: "Cushion, match, debt, six-month fund, then invest, one move at a time. Find the first step you have not finished and do only that one.",
    steps: [
      {
        heading: "1. A small cushion",
        body: "Before anything else, keep a little cash between you and the next surprise, so a flat tire does not land on a credit card. It does not need to be big yet. It needs to exist.",
        tools: ["bill-triage", "sinking-fund"],
      },
      {
        heading: "2. Your full 401(k) match",
        body: "If your employer matches what you put in, put in enough to get all of it. A match is part of your pay that you only collect by asking for it, and no investment return beats free money.",
        tools: ["retirement-optimizer", "take-home"],
      },
      {
        heading: "3. High-interest debt, fast",
        body: "Clearing a 24% card is a guaranteed 24% raise, which no market promises. Pay the minimums on everything, then throw every spare dollar at the highest rate until it is gone.",
        tools: ["debt-freedom", "balance-transfer"],
      },
      {
        heading: "4. Six months of expenses",
        body: "Build the cushion into a real emergency fund: six months of expenses in a high-yield savings account. This is what lets a layoff or a medical bill be an inconvenience instead of a crisis.",
        tools: ["peace-of-mind", "sabbatical"],
      },
      {
        heading: "5. Invest, in this order",
        body: "With the foundation in place, invest: 401(k), traditional IRA, HSA, then a regular brokerage. The tax-advantaged accounts come first because what is inside them grows without a yearly tax bill. A brokerage account is for what is left once they are full.",
        tools: ["retirement-optimizer", "ira-deduction", "backdoor-roth", "compound-growth"],
      },
      {
        heading: "6. Make it automatic",
        body: "Turn on automatic contributions, put every bill on autopay, and move savings on payday. Once the plan runs on its own, it no longer depends on willpower, and willpower is what budgets run out of.",
        tools: ["spending-plan", "cash-flow"],
      },
    ],
  },

  {
    slug: "credit-cards",
    title: "Credit cards are not the problem",
    pageTitle: "Should You Use Credit Cards? The Honest Answer · enklayve",
    description:
      "Cutting them up is right for some people and expensive for everyone else. What matters is whether you carry a balance, and what to do if you already do.",
    lede: "A card paid in full is one of the best deals in consumer finance. A card carried month to month is one of the worst. The card is identical in both sentences.",
    steps: [
      {
        heading: "The advice to avoid them entirely is aimed at one person",
        body:
          "Dave Ramsey is right that credit cards wreck some households, and he is right that if spending on a card makes you spend more, the card has to go. Behavior beats arithmetic, and a plan you cannot follow is worth nothing.\n\n" +
          "Where that advice goes wrong is in being sold to everybody. Cutting up a card you pay in full every month costs you real money: the purchase protections, the fraud liability that a debit card does not carry in the same way, the rental and travel cover, and a rebate on spending you were going to do anyway. You give all of that up to solve a problem you do not have.\n\n" +
          "The honest version of the rule is narrower and more useful. If you have carried a balance in the last year, treat cards as dangerous until that is fixed. If you have not, a card is a tool, and refusing to use it is leaving money on the table for the sake of a slogan.",
        tools: ["debt-freedom", "spending-plan"],
      },
      {
        heading: "Why a carried balance is so much worse than it looks",
        body:
          "Card interest is quoted annually and charged monthly on a balance that includes last month's interest, so it compounds against you the same way investing compounds for you. At typical card rates, a balance left alone roughly doubles in a handful of years without a single new purchase.\n\n" +
          "The other half is the minimum payment, which is designed to be affordable rather than effective. Paying only the minimum on a mid-sized balance can take over a decade and cost more in interest than the original purchases.\n\n" +
          "This is why clearing card debt beats almost any investment. A card at twenty-something percent is a guaranteed, tax-free return at that rate, and the market makes no such promise.",
        tools: ["debt-freedom", "loan-amortization"],
      },
      {
        heading: "If you are carrying one now, do this",
        body:
          "Stop adding to it first, by taking the card out of your wallet and out of your saved payment details. Then pay every minimum and throw everything spare at one card until it is gone.\n\n" +
          "Which card first is a real choice and not an obvious one. Highest rate first always costs less interest. Smallest balance first more often gets finished, because clearing a whole debt is a visible win and getting out of debt is mostly a behavioral problem. Run both and pick the one you will actually complete.\n\n" +
          "A balance transfer can help, and it can also just relocate the problem and charge you a fee for the move. It is worth it only if you will clear the balance inside the promotional window.",
        tools: ["debt-freedom", "balance-transfer"],
      },
      {
        heading: "If you pay in full, use the card properly",
        body:
          "Put the card on autopay for the statement balance, not the minimum. This single setting is the difference between the good version of a credit card and the bad one, and it takes about a minute.\n\n" +
          "Then spend on it only what is already in your budget. The card is a payment method, not a source of funds. If that distinction ever stops being obvious, go back to the first section of this page.",
        tools: ["cash-flow", "spending-plan"],
      },
      {
        heading: "What the rewards are actually worth",
        body:
          "Rewards are a rebate on spending, which makes them worth having and never worth chasing. Spending more to earn a percentage back is paying most of a dollar to receive a few cents, and the card companies are counting on exactly that arithmetic error.\n\n" +
          "The one genuinely large benefit is less exciting than points: a card gives you a layer between a merchant and your bank account. A disputed charge on a card is the bank's money while it is contested. A disputed debit charge was already yours.",
        tools: ["spending-plan"],
      },
    ],
  },
  {
    slug: "rent-vs-buy",
    title: "Renting is not throwing money away",
    pageTitle: "Rent vs Buy: How to Actually Do the Math · enklayve",
    description:
      "Buying wins on a long horizon and loses on a short one. The crossover depends on your city, your rate and your down payment. Work out your own answer here.",
    lede: "Both sides of this argument are usually asserted rather than calculated. The answer is specific to your city, your rate and how long you stay, and it is a few minutes of arithmetic away.",
    steps: [
      {
        heading: "The phrase that does the damage",
        body:
          "Rent is the price of somewhere to live for a year, and it buys exactly that. Calling it money thrown away only works if you also count the money an owner throws away, and a lot of people do not.\n\n" +
          "Mortgage interest in the early years, property tax, insurance, maintenance, and the closing costs on both the purchase and the eventual sale are all gone. None of it builds equity. In the first years of a mortgage, the part of the payment that actually buys you a piece of the house is the smaller part.\n\n" +
          "The correct comparison is not rent against the mortgage payment. It is everything renting costs against everything owning costs, with the down payment's forgone investment return counted on the owning side.",
        tools: ["rent-vs-buy", "loan-amortization"],
      },
      {
        heading: "Why time on the clock decides it",
        body:
          "Buying carries a large fixed cost at each end. You pay to get in and you pay to get out, and those costs do not care how long you stayed in between. Spread over two years they are brutal. Spread over fifteen they are close to irrelevant.\n\n" +
          "That is the whole shape of the answer. There is a crossover point, in years, after which buying pulls ahead and before which renting does, and almost every genuine disagreement about renting versus buying is two people assuming different horizons.\n\n" +
          "So the first question is not about the market. It is how confident you are that you will still want to live there in several years.",
        tools: ["rent-vs-buy", "home-affordability"],
      },
      {
        heading: "The number most people leave out",
        body:
          "A down payment is not spent, it is moved, and while it is in the house it is not invested anywhere else. Over a long horizon that forgone return is one of the largest single terms in the comparison, and leaving it out is what makes buying look unbeatable.\n\n" +
          "This cuts both ways, and honestly. A mortgage is leveraged, so modest appreciation on the whole house accrues to a down payment that is a fraction of it, which is a real advantage that renting has no equivalent for. It is also why a fall in prices hurts an owner more than the headline percentage suggests.",
        tools: ["rent-vs-buy", "compound-growth"],
      },
      {
        heading: "Ramit Sethi is mostly right, and that is not the same as always",
        body:
          "The case that renting often wins is sound and underappreciated. In expensive coastal markets the gap between rent and the true cost of owning the same place has been wide enough that renting and investing the difference beats buying over a long stretch, and someone who did that is not behind.\n\n" +
          "Where it stops being right is when it becomes a rule. In much of the country the numbers are the other way around, the rent is close to the mortgage payment, and a stay of a decade makes buying clearly better. A national answer to a local question is a guess wearing a suit.\n\n" +
          "Run your own city, your own rate, and your own honest guess at how long you will stay. That is the only version of this that is worth anything.",
        tools: ["rent-vs-buy"],
      },
      {
        heading: "The part that is not arithmetic",
        body:
          "A house is also somewhere to live, and some of what people buy is not a return. Security of tenure, a landlord who cannot ask you to leave, permission to knock a wall down: those are worth paying for, and the calculator cannot price them for you.\n\n" +
          "What it can do is tell you what they cost. If buying is fifty dollars a month worse on the numbers and you want the certainty, that is an easy and entirely rational trade. If it is a thousand a month worse, you are buying something other than a home and it helps to know that before you sign.",
        tools: ["rent-vs-buy", "home-affordability", "pmi-end-date"],
      },
    ],
  },

  {
    slug: "emergency-fund",
    title: "The emergency fund is the highest-return thing you own",
    pageTitle: "Emergency Fund: How Much You Need and Where to Keep It · enklayve",
    description:
      "Cash at a modest rate looks like your worst holding. It is what stops a bad month becoming years of card debt, which makes it the best one. How much, and where.",
    lede: "The interest looks unimpressive next to the market. That is not what it is for. It is for making sure you never have to sell at the bottom or borrow at the top.",
    steps: [
      {
        heading: "What it is actually buying",
        body:
          "An emergency fund is not an investment competing with your portfolio. It is insurance, and like all insurance the premium is the return you give up for the certainty you get.\n\n" +
          "Price the alternative and it stops looking expensive. Without a fund, a transmission or a dental bill goes on a card at a punishing rate, and that interest is a guaranteed loss far larger than the yield you forfeited by holding cash. Worse, a layoff with no cushion can force you to sell investments in exactly the month everyone else is selling, turning a paper fall into a realized one.\n\n" +
          "So the honest comparison is not cash against stocks. It is cash against the specific debt you would otherwise take on, and against the risk of being a forced seller.",
        tools: ["peace-of-mind", "bill-triage"],
      },
      {
        heading: "How much, honestly",
        body:
          "Three to six months of essential expenses is the usual advice, and it is a reasonable default. The thing that makes it concrete is the word essential: this is rent, utilities, food, insurance, minimum debt payments and childcare, not your current spending.\n\n" +
          "Adjust it for how replaceable your income is. Two earners in steady work with portable skills can sit at the lower end. A single earner, commission income, a niche role, or a household where one person is caring for someone else all argue for the higher end, or beyond it.\n\n" +
          "And build it in order rather than all at once. A small cushion first, then the employer match, then high-interest debt, then the full fund. Sitting on six months of cash while carrying card debt is paying one rate to earn a much lower one.",
        tools: ["peace-of-mind", "spending-plan"],
      },
      {
        heading: "Where to keep it",
        body:
          "Somewhere boring, separate and reachable within a day or two. A high-yield savings account at a different institution from your checking is the standard answer, and it is the right one for most people: the separation adds just enough friction to stop it being spent, and nothing about it can lose value.\n\n" +
          "What it should not be is invested in anything that can fall, or locked up where reaching it costs a penalty, or sitting in your main checking account where it quietly becomes spending money.\n\n" +
          "A credit card is not an emergency fund. It is the thing an emergency fund exists to keep you away from, and the month you need it most is a plausible month for a card issuer to cut your limit.",
        tools: ["peace-of-mind", "sinking-fund"],
      },
      {
        heading: "Emergencies and known costs are different things",
        body:
          "Car tires, insurance renewals, a holiday and a new laptop are not emergencies. They are known costs with unknown dates, and paying for them out of the emergency fund is how the fund never gets rebuilt.\n\n" +
          "Give each of them its own monthly number and let it accumulate separately. The emergency fund is then reserved for the genuine shocks, which is a job loss, a medical event, or something breaking that you cannot live without.",
        tools: ["sinking-fund", "cash-flow"],
      },
      {
        heading: "What it looks like when it works",
        body:
          "Mostly, nothing happens. The fund sits there earning a modest rate for years and you occasionally wonder whether it is a waste.\n\n" +
          "Then one month you lose a job, or a parent gets ill, and the thing that happens next is an inconvenience instead of a spiral. That is the return. It arrives all at once and it is enormous, and the whole point of building it in advance is that you cannot tell in which year it will show up.",
        tools: ["peace-of-mind", "sabbatical", "ui-estimator"],
      },
    ],
  },
  {
    slug: "index-funds",
    title: "The fee is the only part you control",
    pageTitle: "Index Funds: Why Costs Matter More Than Picks · enklayve",
    description:
      "Nobody can tell you what the market will do. What anyone can tell you is what your fund charges, and over a working life that number does more damage than most bad picks.",
    lede: "Returns are unknowable and fees are published. One of those is worth spending your attention on, and it is not the one the industry talks about.",
    steps: [
      {
        heading: "Costs compound exactly like returns, pointed the other way",
        body:
          "Everyone understands that a return compounds. Fewer people apply the same arithmetic to a fee, which compounds identically and against you, on a balance that grows every year.\n\n" +
          "The effect is not a rounding error. Over several decades, the gap between a fund charging a fraction of a percent and one charging a full percent or more consumes a serious share of the final balance. Run it through the growth calculator with two different rates and the difference is usually measured in years of retirement rather than in percentages.\n\n" +
          "That is the case Jack Bogle spent his career making, and the reason it stuck is that it is arithmetic rather than a forecast.",
        tools: ["compound-growth"],
      },
      {
        heading: "Why picking winners is harder than it is sold as",
        body:
          "Active managers, in aggregate, hold the market, which means in aggregate they earn the market's return and then subtract their costs from it. That is not a slur on anyone's ability; it is accounting.\n\n" +
          "Individual managers do beat the market, and the hard part is that identifying them in advance is close to impossible. Past performance is a famously weak guide, and the funds at the top of a given decade are not reliably the funds at the top of the next one.\n\n" +
          "A broad index fund gives up the possibility of beating the market in exchange for near-certainty of matching it minus very little. For most people, most of the time, that trade has been the better one.",
        tools: ["compound-growth", "capital-gains"],
      },
      {
        heading: "Taxes are the second fee, and they are avoidable",
        body:
          "A gain you realize is a gain you pay tax on, so trading frequently in a taxable account converts returns into tax bills. Holding past a year moves a gain to a lower rate, which makes patience worth money rather than just worth praise.\n\n" +
          "The bigger lever is which account things sit in. Tax-advantaged accounts grow without a yearly tax drag, which is why the order of operations puts them ahead of a plain brokerage.\n\n" +
          "And when something does fall, a realized loss can offset gains and some ordinary income. The rule that catches people is the wash sale, which cancels the benefit if you buy the same thing back too soon.",
        tools: ["capital-gains", "tax-loss-harvesting", "retirement-optimizer"],
      },
      {
        heading: "The three things that actually move the result",
        body:
          "How much goes in, how long it stays in, and how little leaks out. That is close to the whole list, and none of the three requires predicting anything.\n\n" +
          "Time is the most powerful and the least recoverable. Starting earlier beats earning more later over any long horizon, because the early contributions are the ones that get the most years of compounding. This is the single most useful thing to know in your twenties and the most painful to learn in your fifties.\n\n" +
          "JL Collins compressed the whole strategy into roughly this: spend less than you earn, invest the surplus in a low-cost broad index fund, and avoid debt. It is unglamorous, it is hard to sell, and it is difficult to improve on.",
        tools: ["compound-growth", "retirement-optimizer", "downshift"],
      },
      {
        heading: "What this page is not",
        body:
          "This is not a recommendation to buy any particular fund, and nothing on this site tells you what to buy. There is no account here, no affiliate link and nothing to sell you, which is also why there is no portfolio advice.\n\n" +
          "What the calculators can do is show you the arithmetic on your own numbers, with the assumptions visible and adjustable, so you can see what a fee costs and what another five years of contributions buys. The decision stays yours, and anyone who tells you otherwise is selling something.",
        tools: ["compound-growth", "peace-of-mind"],
      },
    ],
  },
];

const TITLES = new Map(SUB_TOOLS.map(({ tile }) => [tile.id, tile.title] as const));

const GUIDE_STYLE = `
      .step { margin-top: 1.75rem; }
      .step p { margin: 0.35rem 0; }
      .use { color: #5b5570; font-size: 0.95rem; }
      .open {
        display: inline-block;
        margin: 1.5rem 0 0.5rem;
        padding: 0.75rem 1.25rem;
        background: #6d28d9;
        color: #fff;
        border-radius: 8px;
      }
      .open:hover { background: #5b21b6; text-decoration: none; }
      @media (max-width: 480px) { .open { display: block; text-align: center; } }`;

export const guideUrl = (slug: string): string => `${GUIDES_INDEX_URL}/${slug}`;

function toolLinks(ids: string[]): string {
  const links = ids
    .filter((id) => TITLES.has(id))
    .map((id) => `<a href="/${toolPageUrl(id)}">${escapeHtml(TITLES.get(id)!)}</a>`);
  return links.length ? `      <p class="use">Use: ${links.join(" · ")}</p>\n` : "";
}

function page(
  title: string,
  description: string,
  canonical: string,
  jsonLd: string[],
  body: string,
): string {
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
${jsonLd.map((s) => `    <script type="application/ld+json">${s}</script>`).join("\n")}
    <style>${PAGE_STYLE}${GUIDE_STYLE}
    </style>
  </head>
  <body>
    <nav><a href="/">← enklayve home</a> · <a href="/${GUIDES_INDEX_URL}">Guides</a> · <a href="/${INDEX_PAGE_URL}">All tools</a></nav>
${body}
    <p class="note">
      Free forever, with no account and no ads. Educational information, not financial, tax,
      investment, or legal advice.
    </p>
  </body>
</html>
`;
}

/** Render one guide. */
export function renderGuide(g: Guide): string {
  const canonical = `${SITE_ORIGIN}/${guideUrl(g.slug)}`;
  const others = GUIDES.filter((o) => o.slug !== g.slug)
    .map((o) => `      <li><a href="/${guideUrl(o.slug)}">${escapeHtml(o.title)}</a></li>`)
    .join("\n");
  const steps = g.steps
    .map((s) => {
      // A step was one paragraph until 2026-11-26, which was fine for the
      // anti-budget's short sections and wrong for a guide that has to make an
      // argument: the case against a popular piece of advice does not fit in a
      // sentence, and a six-sentence block is a wall. Split on blank lines, the
      // same way a tile's "how" is split.
      const paras = s.body
        .split(/\n\n+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => `      <p>${escapeHtml(t)}</p>`)
        .join("\n");
      return (
        `    <section class="step">\n      <h2>${escapeHtml(s.heading)}</h2>\n` +
        `${paras}\n${toolLinks(s.tools)}    </section>`
      );
    })
    .join("\n");
  const article = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.title,
    description: g.description,
    url: canonical,
    isAccessibleForFree: true,
    publisher: { "@type": "Organization", name: "enklayve", url: `${SITE_ORIGIN}/` },
  });
  const crumbs = breadcrumb([
    { name: "enklayve", url: `${SITE_ORIGIN}/` },
    { name: "Guides", url: `${SITE_ORIGIN}/${GUIDES_INDEX_URL}` },
    { name: g.title, url: canonical },
  ]);
  return page(
    g.pageTitle,
    g.description,
    canonical,
    [article, crumbs],
    `    <h1>${escapeHtml(g.title)}</h1>
    <p class="lede">${escapeHtml(g.lede)}</p>
${steps}
    <a class="open" href="/">See where you stand: open the free budget →</a>
    <h2>Keep reading</h2>
    <ul class="tools">
${others}
      <li><a href="/about">Why enklayve is free and private</a></li>
    </ul>`,
  );
}

export const GUIDES_TITLE = "Personal Finance Guides: Straight Answers, No Sales Pitch · enklayve";
export const GUIDES_DESCRIPTION =
  "Credit cards, rent versus buy, emergency funds, index fund costs, and the order to fund things in. Where popular advice is wrong, with a free calculator for each step.";

/** Render the guides index. */
export function renderGuidesIndex(): string {
  const canonical = `${SITE_ORIGIN}/${GUIDES_INDEX_URL}`;
  const items = GUIDES.map(
    (g) =>
      `      <li><a href="/${guideUrl(g.slug)}">${escapeHtml(g.title)}</a>` +
      `<span class="d">, ${escapeHtml(g.description)}</span></li>`,
  ).join("\n");
  const crumbs = breadcrumb([
    { name: "enklayve", url: `${SITE_ORIGIN}/` },
    { name: "Guides", url: canonical },
  ]);
  return page(
    GUIDES_TITLE,
    GUIDES_DESCRIPTION,
    canonical,
    [crumbs],
    `    <h1>Guides</h1>
    <p class="lede">What to do with your money, and where the advice you have heard is wrong. No account, nothing to sell you, and a calculator behind every claim so you can check it.</p>
    <ul class="tools">
${items}
      <li><a href="/states">Paycheck and income tax by state</a><span class="d">, what a salary takes home in each state, with its brackets.</span></li>
    </ul>`,
  );
}

/** Every guide page plus the index, as build assets. */
export function guidePages(): { url: string; fileName: string; source: string }[] {
  return [
    { url: GUIDES_INDEX_URL, fileName: `${GUIDES_INDEX_URL}.html`, source: renderGuidesIndex() },
    ...GUIDES.map((g) => ({
      url: guideUrl(g.slug),
      fileName: `${guideUrl(g.slug)}.html`,
      source: renderGuide(g),
    })),
  ];
}
