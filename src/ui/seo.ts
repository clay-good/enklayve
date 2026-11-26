/**
 * The home's search-facing copy, shared by the app and the build.
 *
 * The home is both an app and the page a search engine ranks, and those two
 * readers used to be told different things: the tab said "enklayve" and the
 * `<title>` in index.html said "enklayve", so the one line Google shows for the
 * site carried no word anybody searches for. Someone looking for a free
 * take-home pay calculator had nothing here to match.
 *
 * Both now read these two strings — the shell sets the first as the document
 * title on the home, and the build injects it into index.html — so the tab, the
 * search result, and the social card cannot say three different things. The
 * rest of the home's head (description, social copy, structured data) is
 * rendered from the registry in scripts/home-page.ts, which is the only reader
 * that needs it and is not shipped to the browser.
 */

/**
 * The home's `<title>`. Keyword-first (that is the half a search engine weighs
 * and the half a searcher scans), brand last, and short enough that Google
 * shows all of it rather than cutting it mid-phrase.
 */
export const HOME_TITLE = "Free Personal Finance & Tax Calculators · enklayve";

/**
 * What the whole catalog covers, in the words people actually search. Shown as
 * the lede above the tool list on the home, and reused by the build on the
 * All Tools index and in the home's meta description.
 */
export const CATALOG_SUMMARY =
  "Taxes and take-home pay, self-employment and quarterly estimates, investing and " +
  "capital gains, retirement and Social Security, mortgages and debt payoff, budgeting, " +
  "home buying, insurance, benefits and credits you may be owed, and what to do when a " +
  "month does not close. No account, no ads, no upload.";

/**
 * The home's hero, shared by the app and the build.
 *
 * The static shell in `index.html` used to paint a *different page* than the one
 * the app renders a moment later: an `<h1>` about free calculators, two
 * paragraphs, and a bulleted list of every topic area, all replaced wholesale
 * the instant the bundle executed. Nothing was broken and nothing was unstyled,
 * but a first visit watched the front page rewrite itself, which reads as a
 * glitch rather than as a fast load.
 *
 * Both renderers now paint the same first screen from these two strings, so the
 * swap below them is invisible: the headline a reader sees at 200 ms is the
 * headline still there at 2 s.
 */
export const HERO_TITLE = "Your money, made simple.";

/** The line under the hero title. Shared for the same reason as {@link HERO_TITLE}. */
export const HERO_SUB =
  "Your real take-home pay, the taxes you owe, the benefits you might be missing, " +
  "and your next smart move. Free forever, truly private, and every number shows " +
  "its math, computed right here on your device, never uploaded.";
