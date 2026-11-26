/**
 * The "Why enklayve" copy, as data rather than markup.
 *
 * This page is the site's argument — free, private, shows its work — and it
 * lived only inside the app, at the fragment route `#/about`. A fragment is not
 * a URL a search engine can index, so the one page that explains what the site
 * is and why it is free was invisible to every crawler. It is now rendered in
 * two places from these strings: the in-app view in shell.ts, and the static,
 * crawlable `/about.html` the build emits (scripts/about-page.ts).
 *
 * Data, not DOM, so neither renderer can quietly say something the other does
 * not.
 */

/**
 * The opening line of the page.
 *
 * Rewritten 2026-11-26 for plainer words. The old version was not wrong, it was
 * just written the way a company writes: "Almost all of them want your email,
 * your data, your attention, or your money." Four abstractions in a row, and a
 * reader has to assemble the picture themselves.
 */
export const ABOUT_LEDE =
  "There are a thousand money apps and a hundred money gurus. Nearly all of them want " +
  "something from you first: your email, your data, or a subscription. This one wants " +
  "nothing. Here is what that buys you.";

/**
 * The six claims the site makes for itself.
 *
 * Shortened and de-jargoned 2026-11-26. "Deterministic", "reproducible from
 * public data" and "dark patterns" are all precise and all industry words; the
 * page they sit on is read by somebody trying to work out whether their pay stub
 * is safe here. Each claim now leads with the thing itself and explains second,
 * in sentences short enough to read on a phone. Nothing was softened: every
 * promise below is the same promise, and each is enforced somewhere — the
 * privacy one by `connect-src 'none'` in worker/index.ts, which is a browser
 * rule rather than a pledge.
 */
export const ABOUT_POINTS: { title: string; body: string }[] = [
  {
    title: "Free, forever",
    body: "No account. No ads. No cookie banner. No paid tier waiting behind the good part. The money celebrities charge for this; we think knowing where you stand should be free, the way a library is free.",
  },
  {
    title: "Truly private",
    body: "Your numbers never leave your device, because there is nowhere for them to go. This site is not allowed to send data anywhere — the browser itself blocks it. So nothing here can leak, be sold, or be fed to a model.",
  },
  {
    title: "Shows its work",
    body: "Every figure comes with the arithmetic and a link to the actual law or table it follows. You never have to trust a personality, or us. You can check it yourself.",
  },
  {
    title: "Genuinely useful",
    body: "What you really take home, what you owe, the credits and benefits you may be missing, how fast your debt clears, and what to do next. One calm place instead of nine browser tabs.",
  },
  {
    title: "No tricks",
    body: "No streaks, no guilt, no countdowns, no notifications nagging you back. Nothing here is built to keep you here. Get your answer and go live your life.",
  },
  {
    title: "Built to last",
    body: "The code is open and the numbers come from public sources anyone can look up. It works with the internet off, installs like an app, and will give the same honest answer years from now.",
  },
];

/** Where the rules it encodes apply, and where they do not yet. */
export const WHERE_IT_WORKS =
  "enklayve covers U.S. federal and state taxes and benefits today. Support for more places, " +
  "starting with Europe, India, China, and Russia, is on the roadmap as we learn each one's " +
  "rules properly. We would rather be right than everywhere.";

/** Trusted U.S. resources to learn the public rules behind the numbers. */
export const US_RESOURCES: { label: string; url: string }[] = [
  { label: "IRS, federal taxes", url: "https://www.irs.gov/" },
  { label: "USA.gov, federal benefits", url: "https://www.usa.gov/benefit-finder" },
  { label: "HealthCare.gov, ACA marketplace", url: "https://www.healthcare.gov/" },
  {
    label: "Consumer Financial Protection Bureau",
    url: "https://www.consumerfinance.gov/consumer-tools/",
  },
  { label: "Social Security Administration", url: "https://www.ssa.gov/" },
  { label: "Federal Student Aid (FAFSA)", url: "https://studentaid.gov/" },
];
