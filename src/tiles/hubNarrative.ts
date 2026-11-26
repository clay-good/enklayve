/**
 * The story each topic area tells, as data rather than markup.
 *
 * The home page leads with a strategy and the calculators are each explained in
 * their own words, and between those two there was nothing. A reader who opened
 * "Borrowing & Debt" met six calculators in a segmented control with no answer
 * to the question they actually arrived with, which is not "what does this tool
 * compute" but "what should I do first, and what is the trap here".
 *
 * So every hub carries three things. The `lede` is the point of the area in a
 * sentence or two, stated before any machinery. The `order` is the path: the
 * steps in the sequence a careful person would take, each naming the calculator
 * that answers it, because an ordered list of real links is a plan and a wall of
 * tool names is a menu. The `watchOut` is the honest part, and it is the reason
 * this file exists rather than a tagline: it names the mistake the area invites,
 * including where the popular advice is wrong.
 *
 * Rendered in two places from these strings, the way `aboutCopy.ts` is: the hub
 * view in `hub.ts` and the crawlable hub page the build emits. No figures and no
 * rates live here on purpose. A number in prose has to be bound to the shard it
 * mirrors (`proseFigures`, `proseRates`), and narrative that needs re-checking
 * every January is narrative that will be wrong by March. The calculators carry
 * the numbers; this carries the judgement.
 */

export interface HubNarrative {
  /** The point of the area, before any machinery. */
  lede: string;
  /** The path: what to do, in order, each step naming the tool that answers it. */
  order: { step: string; tool: string }[];
  /** The mistake this area invites, named plainly. */
  watchOut: string;
  /**
   * The guide that argues this area's case at length, where one exists.
   *
   * The slug and the label are both here rather than imported, because
   * `scripts/guides.ts` is a build module that renders HTML and pulls the whole
   * page shell in with it. A test holds both against the real guide list, so the
   * label cannot drift from the guide's own title and the slug cannot outlive
   * the page it names.
   */
  guide?: { slug: string; label: string };
}

export const HUB_NARRATIVE: Record<string, HubNarrative> = {
  "paycheck-taxes": {
    lede: "Your salary is not your money. What lands in your bank account is, and the gap between the two is the most useful number in your financial life, because everything else is paid out of it.",
    order: [
      {
        step: "Find your real take-home pay first. Every other number on this site is a share of it.",
        tool: "take-home",
      },
      {
        step: "Check your withholding. A large refund is not a win, it is a year of lending the government money at no interest.",
        tool: "w4",
      },
      {
        step: "Before you chase a raise or a second job, find out what your next dollars actually cost.",
        tool: "marginal-explorer",
      },
    ],
    watchOut:
      "A marginal rate is not an average rate. Moving into a higher bracket taxes only the dollars above the line, never the ones underneath it, so a raise cannot leave you with less. That myth has talked people out of promotions, and it is simply arithmetic that nobody showed them.",
    guide: { slug: "money-order", label: "What to do with your money, in order" },
  },

  "self-employed": {
    lede: "Nobody withholds tax for you now, so a discipline that used to be automatic is yours: take the tax out of every payment the day it arrives, and send it in four times a year.",
    order: [
      {
        step: "Work out the share of each payment that was never yours to spend, and what to pay each quarter.",
        tool: "quarterly-taxes",
      },
      {
        step: "See the self-employment tax that sits on top of income tax. You pay both halves of Social Security and Medicare now.",
        tool: "self-employment-tax",
      },
      {
        step: "Price your work backward, from the take-home you want to the rate you have to bill.",
        tool: "freelance-rate",
      },
    ],
    watchOut:
      "A contract rate is not a salary. Subtract the employer payroll tax you now cover yourself, the health insurance nobody is subsidizing, the retirement match that no longer exists and the time off nobody pays for, and a headline rate that looked like a promotion often is not one. Translate it properly before you take it.",
    guide: {
      slug: "emergency-fund",
      label: "The emergency fund is the highest-return thing you own",
    },
  },

  investing: {
    lede: "Investing is mostly arithmetic and patience. The three things that genuinely move the outcome are how much goes in, how long it stays in, and how little of it leaks away to tax and fees.",
    order: [
      {
        step: "See what steady contributions turn into over time. The number is usually larger than people guess.",
        tool: "compound-growth",
      },
      {
        step: "Know the tax before you sell rather than after. Holding past a year changes the rate you pay.",
        tool: "capital-gains",
      },
      {
        step: "If something is worth less than you paid, find out whether the loss is worth harvesting.",
        tool: "tax-loss-harvesting",
      },
    ],
    watchOut:
      "Nothing here tells you what to buy, and you should be wary of anything that does. The one cost worth obsessing over is the fee, because a fund's expense compounds exactly the way its return does, only against you. Over a working life that difference is measured in years of retirement.",
    guide: { slug: "index-funds", label: "The fee is the only part you control" },
  },

  retirement: {
    lede: "The order matters more than the instrument. Take the employer match first, because it is the only guaranteed return anyone will ever offer you, then fill the tax-advantaged room, then invest what is left in a plain brokerage account.",
    order: [
      {
        step: "Find the match you are leaving on the table, and this year's contribution room.",
        tool: "retirement-optimizer",
      },
      {
        step: "If your income is above the Roth limit, there is a legal side door, with a rule that catches people.",
        tool: "backdoor-roth",
      },
      {
        step: "Compare claiming Social Security early, at full retirement age, and at seventy.",
        tool: "social-security",
      },
      {
        step: "Once you are drawing down, see what the required distributions force you to take.",
        tool: "rmd",
      },
    ],
    watchOut:
      "Claiming Social Security early is not automatically a mistake. It is a break-even bet on how long you live and whether you need the money now, and for someone in poor health, out of work, or watching a spouse's benefit, taking it early is frequently the right answer. The break-even is yours to compute, not the internet's to assert.",
    guide: { slug: "money-order", label: "What to do with your money, in order" },
  },

  "medicare-later-life": {
    lede: "Medicare runs on deadlines, and a missed one usually costs money for the rest of your life rather than once. Learn the dates before you need them.",
    order: [
      {
        step: "See what your income makes Part B and the drug surcharge cost. It is income-tested, looking two years back.",
        tool: "medicare-irmaa",
      },
      {
        step: "If you are signing up late, find out what the penalty is and how long you carry it.",
        tool: "medicare-penalties",
      },
      {
        step: "If you still fund an HSA, find the last month you may do it before enrollment makes it a mistake.",
        tool: "hsa-medicare-timing",
      },
    ],
    watchOut:
      "The income surcharge is a cliff, not a slope. One dollar over a threshold moves you into the next tier for a whole year, so a Roth conversion or a realized gain taken without checking first can be a genuinely expensive dollar. Check the tier before you trigger the income, because afterward there is only an appeal.",
  },

  debt: {
    lede: "A debt is a rate and a date, and nothing else. Once you know both for every balance you carry, the choices stop being complicated and start being merely uncomfortable, which is a much better problem.",
    order: [
      {
        step: "List every debt, then compare the two payoff orders and what choosing momentum costs you.",
        tool: "debt-freedom",
      },
      {
        step: "On a mortgage, see what one extra payment a year actually buys in time and interest.",
        tool: "loan-amortization",
      },
      {
        step: "Before moving a balance, check whether the transfer fee eats the saving.",
        tool: "balance-transfer",
      },
    ],
    watchOut:
      "Credit cards are not the problem. A carried balance is. Paid in full every month, a card is a free short-term loan with fraud protection and a rebate attached; carried month to month, it is one of the most expensive loans available to a private person. Nothing about the card changes between those two sentences. Only the balance does, and advice that cannot tell them apart will cost a disciplined person real money in forfeited protection and rewards.",
    guide: { slug: "credit-cards", label: "Credit cards are not the problem" },
  },

  "budget-cashflow": {
    lede: "Most budgets fail because they ask you to track everything. A budget only has to answer two questions: does the month close, and where does the surplus go.",
    order: [
      {
        step: "Split your take-home into needs, wants and savings, as a starting shape rather than a rule.",
        tool: "spending-plan",
      },
      {
        step: "Lay income against bills across the month to find the days that will be tight before they are.",
        tool: "cash-flow",
      },
      {
        step: "Give every irregular expense a monthly number now, so none of them is a surprise later.",
        tool: "sinking-fund",
      },
    ],
    watchOut:
      "The fifty, thirty, twenty split is a teaching tool, not a law. In an expensive city, needs alone can take nearly all of it, and that is a fact about rent rather than a personal failing. Use the split to see where the money goes, then set targets that fit the life you actually live.",
    guide: { slug: "anti-budget", label: "The anti-budget" },
  },

  "home-purchases": {
    lede: "A house is the largest leveraged purchase most people ever make, and the mortgage payment is the smallest part of what it costs to own one.",
    order: [
      {
        step: "Find what you can afford all in, which is rarely what a lender will approve you for.",
        tool: "home-affordability",
      },
      {
        step: "Compare renting and buying over the years you honestly expect to stay put.",
        tool: "rent-vs-buy",
      },
      {
        step: "If you already own, find the date your mortgage insurance can come off.",
        tool: "pmi-end-date",
      },
    ],
    watchOut:
      "Renting is not throwing money away. Count the transaction costs on both ends, the maintenance, the property tax, the insurance and the return your down payment would have earned invested, and for a stay of a few years renting wins in a great many markets. It is also not automatically better. The answer turns on your city, your rate and how long you stay, which is precisely why this is a calculator and not a slogan.",
    guide: { slug: "rent-vs-buy", label: "Renting is not throwing money away" },
  },

  protection: {
    lede: "Insurance is not an investment. It is the thing that stops one bad week from undoing a decade, which means you want exactly enough of it, bought as cheaply as you can.",
    order: [
      {
        step: "Compare your health plans across a realistic year of care, not on the premium alone.",
        tool: "health-plan",
      },
      {
        step: "Size life cover to what your household would actually need, rather than to a multiple of your salary.",
        tool: "life-insurance",
      },
      {
        step: "Price the gap if you could not work. Disability is the risk people underinsure most.",
        tool: "disability-insurance",
      },
    ],
    watchOut:
      "The cheapest premium is rarely the cheapest year. A low-premium plan with a high deductible wins only if you stay well, which is a bet rather than a plan, and the calculators here price both sides of it. Buy the coverage that survives the bad year, then buy it as cheaply as possible.",
  },

  benefits: {
    lede: "Every year, credits and benefits that people genuinely qualified for go unclaimed, mostly by people who assumed they would not qualify. Checking costs nothing but a few minutes.",
    order: [
      {
        step: "Enter your situation once and see every program you may be eligible for.",
        tool: "screener",
      },
      {
        step: "Find your income as a share of the poverty line. It is the key most programs turn on.",
        tool: "fpl",
      },
      {
        step: "If you work and have children, check the earned income credit. It is refundable, which means it pays out even when you owe no tax.",
        tool: "eitc",
      },
    ],
    watchOut:
      "Eligibility is not approval. These tools estimate from the published federal rules; they do not decide your case, and a state agency may read a detail differently. Treat a positive result as a reason to apply, then apply, because an assumption has never once been granted.",
  },

  "benefit-cliffs": {
    lede: "For a household receiving benefits, earning more does not always mean having more. Sometimes it means noticeably less, and nothing in the system warns you before it happens.",
    order: [
      {
        step: "Sweep your income across a range and see where the edges actually fall.",
        tool: "cliff-explorer",
      },
      {
        step: "Find what your next raise is really worth once the benefits you lose are counted against it.",
        tool: "marginal-reality",
      },
      {
        step: "Before a second earner returns to work, price the childcare and the benefits that stop.",
        tool: "second-income",
      },
    ],
    watchOut:
      "A combined rate can swallow more than the raise itself, and these tools show it that way rather than tidying it up. That is a description of how the programs interact, not an argument against working: a cliff is usually a step you can plan around, or step well clear of, once somebody shows you where it is.",
    guide: { slug: "money-order", label: "What to do with your money, in order" },
  },

  "when-money-is-tight": {
    lede: "When there is not enough to go around, the order you pay in matters more than the total. Some missed bills take your housing or your car. Others take your credit score for a while and nothing else.",
    order: [
      {
        step: "Work out what to pay first, and what each unpaid bill actually does next.",
        tool: "bill-triage",
      },
      {
        step: "If work has stopped, estimate what unemployment pays each week and for how long.",
        tool: "ui-estimator",
      },
      {
        step: "Check the deadlines that decide whether you keep coverage or lose it.",
        tool: "enrollment-windows",
      },
      {
        step: "Before paying a hospital bill, find out whether you qualify to have it reduced.",
        tool: "charity-care",
      },
    ],
    watchOut:
      "Hospital financial assistance is an obligation nonprofit hospitals carry, not a favor they do you, and most people who qualify never ask. Ask before you pay, ask in writing, and ask even if a bill has already gone to collections, because many policies reach backward.",
    guide: {
      slug: "emergency-fund",
      label: "The emergency fund is the highest-return thing you own",
    },
  },

  "where-you-stand": {
    lede: "Before optimizing anything, it helps to know the two numbers that say whether you are safe: how long you could go without income, and what you own once what you owe is subtracted.",
    order: [
      {
        step: "See your cushion, your runway, your net worth and the number that would let you stop.",
        tool: "peace-of-mind",
      },
      {
        step: "If time away is the goal, find out what it costs and whether you can fund it.",
        tool: "sabbatical",
      },
    ],
    watchOut:
      "An emergency fund is not idle money doing nothing. It is what keeps a layoff from becoming credit card debt at a punishing rate, which quietly makes it one of the highest-return things most households own, however unimpressive the interest looks next to the market.",
    guide: {
      slug: "emergency-fund",
      label: "The emergency fund is the highest-return thing you own",
    },
  },
};
