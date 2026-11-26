/**
 * Audit-release: mechanically verify the family invariants before any release
 * (BUILD-SPEC.md §10). It is the last gate — CI runs `npm run audit` after the
 * build, and a violation fails the build so a regression can never ship.
 *
 * The checks are pure functions of file contents (so they are unit-tested with
 * synthetic inputs); the CLI at the bottom reads the real files and exits
 * non-zero on any violation.
 *
 * Invariants:
 *   1. The Worker's Content-Security-Policy keeps `connect-src 'none'` for pages.
 *   2. The built index.html loads no cross-origin resources (everything is
 *      same-origin/relative; the CSP enforces this at runtime too).
 *   3. Every shipped dataset rule resolves to a non-empty citation (§9).
 *   4. No sensitive input is persisted: localStorage is touched only by the
 *      theme/locale boundary (theme.ts), never by a financial tile.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * 0. The build under audit must BE the build of this tree.
 *
 * Every other check here reads `dist/`, and nothing checked whether `dist/` was
 * the output of the code beside it. `npm run audit` on a stale build prints
 * "✓ Release audit passed" about an artifact three commits old — the exact
 * shape of failure this file exists to prevent, in the file that exists to
 * prevent it. It was not hypothetical: on 2026-09-02 two runs certified a
 * `dist/` predating the session's changes and reported the eager shell at
 * 271.3 kB with 8.7 kB free, while the tree it was standing in built to 275.2 kB
 * with 4.8 kB free. The headroom in that budget is a few kilobytes wide, so
 * "passed" was being said about a number wrong by most of it.
 *
 * CI is unaffected — it builds in a fresh checkout and then audits — which is
 * precisely why nothing caught this. The person running the launch checklist by
 * hand is the one who gets the wrong answer.
 *
 * mtimes rather than hashes: a build is not reproducible byte-for-byte across
 * machines, and the question here is only "did the build happen after the last
 * edit", which a timestamp answers exactly. A `git checkout` restamps the files
 * it touches, so switching branches without rebuilding is correctly flagged.
 */
export function checkBuildIsCurrent(
  newestSourceMs: number,
  builtMs: number | null,
  newestSourcePath: string,
): string[] {
  if (builtMs === null) return []; // The missing-dist violation is reported at its own check.
  if (builtMs >= newestSourceMs) return [];
  return [
    `dist/ is older than the sources it is being audited against — ${newestSourcePath} is newer ` +
      "than the build. Run `npm run build` first; every check below reads dist/.",
  ];
}

/** 1. The page CSP must keep connect-src locked to 'none'. */
export function checkCsp(workerSource: string): string[] {
  return /connect-src 'none'/.test(workerSource)
    ? []
    : ["worker CSP no longer sets connect-src 'none' for pages"];
}

/** 2. The built index.html must not load any cross-origin resource.
 *
 * A self-referential absolute URL on the production origin (enklayve.com) is
 * same-origin at runtime and permitted by the CSP's `'self'`, so it is allowed:
 * the SEO surface (Phase 11) needs an absolute `<link rel="canonical">` and
 * og:url/og:image, and those are metadata a crawler reads, not resources the
 * page fetches. Any other origin (a CDN font, a third-party script) is still
 * flagged. The host mirrors SITE_ORIGIN in scripts/sitemap.ts; it is inlined
 * here to keep this a pure function of the HTML. */
export function checkIndexHtml(html: string): string[] {
  const violations: string[] = [];
  const crossOrigin = /\b(?:src|href)\s*=\s*"https?:\/\/(?!enklayve\.com[/"])/gi;
  const matches = html.match(crossOrigin);
  if (matches) {
    violations.push(`index.html references cross-origin resources: ${matches.join(", ")}`);
  }
  return violations;
}

/** 3. Every dataset shard must carry a non-empty citation (no orphan numbers). */
export function checkProvenance(shards: { name: string; json: unknown }[]): string[] {
  const violations: string[] = [];
  for (const { name, json } of shards) {
    const citation = (json as { citation?: { sourceUrl?: string; sourceDocument?: string } })
      .citation;
    if (!citation?.sourceUrl?.trim() || !citation?.sourceDocument?.trim()) {
      violations.push(`dataset ${name} is missing a complete citation`);
    }
  }
  return violations;
}

/** Citation-style names stay short enough to read in a hover tooltip; the long
 * "why this value / transcription" prose belongs in `sourceNote`, which the
 * readout report renders where it can wrap (SPEC-3-citations §2). This gate
 * keeps the convention from silently regressing as new jurisdictions land. */
export const SOURCE_DOCUMENT_MAX = 160;
export function checkCitationLength(shards: { name: string; json: unknown }[]): string[] {
  const violations: string[] = [];
  for (const { name, json } of shards) {
    const doc = (json as { citation?: { sourceDocument?: string } }).citation?.sourceDocument;
    if (typeof doc === "string" && doc.length > SOURCE_DOCUMENT_MAX) {
      violations.push(
        `dataset ${name} sourceDocument is ${doc.length} chars (max ${SOURCE_DOCUMENT_MAX}); move the rationale into sourceNote`,
      );
    }
  }
  return violations;
}

/**
 * The advice line a tier-2 or tier-3 tile must carry (SPEC-4 §3.3, gated per
 * §7.2). Matched loosely — the tile has to say its output is not a
 * determination somebody official makes, not use one exact sentence, so the
 * house voice stays free to vary.
 *
 * **§3.3 names four domains and this list saw one of them.** The rule is that a
 * Pillar 4 tool "is not legal, tax, medical-billing, or benefits-eligibility
 * determination", and the markers matched `legal|financial|tax` and the bare
 * phrase "not advice" — so a tile stating the line in the benefits-eligibility
 * or medical-billing form the spec itself prescribes failed the gate. That is
 * not hypothetical and it is the wrong way round: the Benefit Cliff Explorer's
 * copy already reads "not an eligibility determination. Only the agency that
 * runs a program decides who qualifies", which is a better sentence than any of
 * the eight that pass, and it would have failed this check the day the tile went
 * to tier 2. A gate that pushes correct copy toward a narrower phrasing to
 * satisfy a regex is worse than no gate.
 *
 * The other half of the finding: `/\bnot advice\b/i` had never matched a single
 * tile. All eight say "not legal or financial advice", with words between, so
 * the list was one regex wearing the look of two. It stays — a tile may yet say
 * it plainly — but `tests/build/auditRelease.test.ts` now exercises every marker
 * in the list, so a marker that matches nothing at all is a failure rather than
 * decoration.
 *
 * The domains are read out of SPEC-4 §3.3 by that test rather than trusted here,
 * so a fifth domain added to the spec fails loudly instead of going unchecked.
 */
export const ADVICE_MARKERS = [
  // "not legal, tax, or financial advice" — the form every shipping tile uses.
  /not\s+(legal|financial|tax|medical)\b/i,
  // "not an eligibility determination" — benefits eligibility, §3.3's fourth.
  /not\s+(?:an?\s+|your\s+)?(?:benefits?[-\s]?)?eligibility\s+determination\b/i,
  // "not a medical-billing determination" — §3.3's third, stated as a noun.
  /not\s+(?:an?\s+)?medical[-\s]?billing\s+determination\b/i,
  // The plainest form there is.
  /\bnot advice\b/i,
];

/** The minimal shape this check needs; avoids importing the DOM-bound tile type. */
export interface AuditTile {
  id: string;
  pillar: string;
  harmTier?: 1 | 2 | 3;
  channels?: { label: string; url: string }[];
  how?: string;
}

/**
 * 5. The Pillar 4 admission bar (SPEC-4 §3.2, §7.2).
 *
 * Unlike the checks above, this one runs from the **test suite**, not the CLI:
 * the CLI executes under plain `node`, which cannot resolve the extensionless
 * TypeScript module graph the tile registry is built from. The gate is no
 * weaker for it — `tests/build/auditRelease.test.ts` applies it to the real
 * catalog and CI runs `npm run test` — and keeping the function here holds all
 * the release invariants in one readable place.
 *
 * Being wrong in "rough"
 * costs a household its housing, its wages, or a benefit it was owed, so the
 * tier is a machine-checked field rather than a convention that quietly rots:
 *
 *  - every `pillar: "rough"` tile declares a harm tier;
 *  - a tier-3 (rights-adjacent) tile names at least one free channel to act
 *    through, because a screener with no route out is a dead end; and
 *  - a tier-2 or tier-3 tile carries the advice line in its "how" block.
 */
export function checkHarmTier(tiles: AuditTile[]): string[] {
  const violations: string[] = [];
  for (const tile of tiles) {
    // Two separate rules. Pillar 4 must *declare* a tier — that is the
    // admission bar. But the tier rules below bind any tile that declares one,
    // whatever pillar hosts it: a rights-adjacent screener living in an older
    // hub (the EOB checker sits in Insurance & Protection, where someone
    // holding a health claim actually goes) is no less rights-adjacent for it,
    // and keying the gate on the pillar would have let it through unchecked.
    if (tile.pillar === "rough" && tile.harmTier === undefined) {
      violations.push(`tile ${tile.id} is pillar "rough" but declares no harmTier (SPEC-4 §3.2)`);
      continue;
    }
    if (tile.harmTier === undefined) continue;
    if (tile.harmTier === 3 && !tile.channels?.length) {
      violations.push(
        `tile ${tile.id} is harmTier 3 (screener-only) but names no channels to act through`,
      );
    }
    if (tile.harmTier >= 2 && !ADVICE_MARKERS.some((re) => re.test(tile.how ?? ""))) {
      violations.push(
        `tile ${tile.id} is harmTier ${tile.harmTier} but its "how" block omits the advice line`,
      );
    }
  }
  return violations;
}

/**
 * 5b. Every new tile declares a harm tier (SPEC-5 §3, §7.3).
 *
 * `checkHarmTier` binds a tile that declares a tier; declaring one was Pillar
 * 4's admission bar alone. From SPEC-5 on, every tile declares one, whatever
 * hub it joins. `legacy` is the catalog that predates the rule
 * (`scripts/tier-legacy.json`), and it may only shrink: an id there that now
 * declares a tier, or names no tile, is reported too, so a tile that gains a
 * tier leaves the list in the same change. Runs from the test suite, for the
 * reason `checkHarmTier` does.
 */
export function checkTierDeclared(tiles: AuditTile[], legacy: readonly string[]): string[] {
  const violations: string[] = [];
  const exempt = new Set(legacy);
  const byId = new Map(tiles.map((t) => [t.id, t]));
  for (const tile of byId.values()) {
    if (tile.harmTier === undefined && !exempt.has(tile.id))
      violations.push(`tile ${tile.id} declares no harmTier and is not in the legacy baseline`);
  }
  for (const id of exempt) {
    const tile = byId.get(id);
    if (!tile) violations.push(`legacy baseline names ${id}, which is not a tile; remove it`);
    else if (tile.harmTier !== undefined)
      violations.push(
        `tile ${id} now declares harmTier ${tile.harmTier}; remove it from the legacy baseline`,
      );
  }
  return violations;
}

/** 6. localStorage may be used only by the theme/locale boundary. */
/**
 * The precached shell's gzipped budget, in kilobytes.
 *
 * This is the bytes a first-time visitor downloads before anything works, and
 * the bytes the service worker must hold for the site to run offline — the one
 * size figure that describes what a reader actually pays. It was drifting
 * unwatched: the README claimed "~180 kB gzipped" against a real 241, and Vite's
 * own 800 kB chunk warning had been tripping on *every build* for long enough
 * that it had become part of the scenery. A warning that always fires is not a
 * warning.
 *
 * So it is a gate instead. Raising this number is a deliberate act with a reason
 * attached, not something that happens by accident over six phases.
 *
 * **Raised 260 -> 265 on 2026-08-29, and here is what bought it.** Every dataset
 * shard now carries a `sourceNote` saying what its figures leave out, and every
 * result card renders them under the number — that Michigan's city income taxes
 * are outside this engine, that Pennsylvania's Tax Forgiveness can zero the tax
 * out, that a $0 state income tax says nothing about that state's sales and
 * property taxes. That is 115 kB of prose, about 19 kB gzipped, or roughly 7% of
 * what a first visit costs.
 *
 * It cannot be split out of the eager shell. `connect-src 'none'` means shards
 * are inlined at build time rather than fetched, and the manifest hash is
 * computed over the exact shard bytes — so moving the notes into a lazily
 * imported chunk would mean hashing a shard that is not the shard, which breaks
 * the integrity gate to save bytes on prose about integrity.
 *
 * The headroom left is deliberately small (~4 kB). The point of the gate is that
 * the next drift trips it too.
 *
 * **Raised 265 -> 275 on 2026-09-01, and this time the gate was doing its job.**
 * It tripped after a day of correctness work — the SALT limitation moving from a
 * constant to a cited shard field, IRC §170(p) being modelled, and both federal
 * tax tiles gaining a paragraph naming the three One Big Beautiful Bill Act
 * deductions they still do not model. The headroom went 2.0 kB -> 0.7 kB, which
 * is a build away from failing.
 *
 * Every alternative was measured before the number was touched, and the figures
 * are written down in the launch checklist rather than left as a claim:
 *
 *   - the entry chunk is 94% of the shell (248 kB gzipped of 264)
 *   - the inlined shards are 76 kB of that; minifying the committed JSON saves
 *     2.8 kB and costs the line-by-line diff readability of the files this
 *     project's entire claim rests on. A bad trade at that price.
 *   - zod and decimal.js are the two large dependencies and both are
 *     load-bearing. `Money` is exact-decimal arithmetic over decimal.js, and the
 *     zod schemas are the fail-safe itself: the SALT limitation is *required* on
 *     the federal shard precisely so a shard that cannot answer fails validation
 *     and raises the verify-before-relying banner.
 *   - /tools.html is 4.8 kB and is the one precached asset with a real argument
 *     against it, being a crawl surface the in-app All Tools view mirrors.
 *     Dropping it would have bought eight times the headroom and narrowed the
 *     offline promise, which is a worse thing to spend than 10 kB.
 *
 * So the ten kilobytes are the honest cost of the prose and provenance that were
 * added, and they buy roughly 11 kB of headroom rather than a fresh margin: the
 * gate is still meant to trip.
 *
 * **Raised 275 -> 280 on 2026-09-02, and it is the cheapest raise yet.** The
 * headroom went 1.8 kB -> 0.7 kB across a day that shipped all 92 Indiana county
 * tax rates, Detroit's city tax on a new engine capability, and the county tax
 * reaching the two tiles that answer "what does my next dollar cost". That is
 * **1.1 kB gzipped** for two mandatory local taxes covering roughly 13M people
 * and a marginal rate that had been understated by up to 3.3 points.
 *
 * Ninety-two counties cost almost nothing because they gzip almost perfectly:
 * the shard grows 10 kB on disk and the entry chunk barely moves, since every
 * row is the same four keys. That is worth knowing before the next local-tax
 * wave — Ohio's municipalities and Pennsylvania's local EIT are thousands of
 * rows, not ninety-two, and the compressor's help does not scale that far.
 *
 * The levers were re-measured rather than re-quoted, and the 2026-09-01 finding
 * stands: the entry chunk is 264 kB gzipped of the 274, the inlined shards are
 * most of it, and they cannot leave — `connect-src 'none'` inlines them at build
 * time and the manifest hash is computed over the exact shard bytes, so a lazily
 * imported copy would be hashing a shard that is not the shard. Splitting the 69
 * tiles out of the entry chunk moves bytes between chunks without moving them
 * out of the *precached* set, which is what this number measures: what the
 * service worker must hold for the site to work offline.
 *
 * Five, not ten. The gate is still meant to trip.
 *
 * **Raised 280 -> 282 on 2026-09-03, and it tripped on the rule most worth
 * spending it on.** The No Surprises tile told a patient that a notice-and-
 * consent form is their choice and that signing means paying more, and said
 * nothing about 45 CFR §149.420(b) — the list of care where the consent
 * criteria "do not apply" and the provider "will always be subject to" the
 * balance-billing prohibition. Anesthesiology, pathology, radiology,
 * neonatology, emergency medicine; assistant surgeons, hospitalists,
 * intensivists; diagnostic and lab work; anything where the facility has no
 * in-network provider who could do it; and anything an unforeseen urgent need
 * calls for mid-procedure, which survives a signature that was otherwise valid.
 * A patient handed that form at an in-network hospital was being asked to give
 * up something the form cannot take, and this page was agreeing with the form.
 *
 * Measured rather than estimated: the entry chunk went 275,346 -> 276,568 bytes
 * gzipped, so the rule and its citation cost **1.2 kB** — 0.4% of a first visit.
 * The levers were re-checked and the 2026-09-01 finding stands unchanged: the
 * entry chunk is 276.6 kB gzipped of the 280.1, the inlined shards are most of
 * it and cannot leave (`connect-src 'none'` inlines them at build time and the
 * manifest hash is computed over the exact shard bytes, so a lazily imported
 * copy would be hashing a shard that is not the shard), and splitting the tiles
 * moves bytes between chunks without moving them out of the precached set,
 * which is what this number measures.
 *
 * Two, not five. The headroom is 1.9 kB, and the gate is still meant to trip.
 *
 * **Correction, same day, and the lever list was the thing that needed it.**
 * The paragraph above first ended by saying `/tools.html` "is still 4.9 kB and
 * still the one asset with a real argument against it", and that dropping it
 * would buy four times the raise. It would buy nothing. It has not been in the
 * precache since 2026-09-01, and rule 8 below is a *gate* that keeps it out —
 * the 4.9 kB was spent two days before it was offered here as a saving.
 *
 * The paragraph claimed to have re-checked the levers and had re-quoted one,
 * which is the specific failure this comment already warns about two entries
 * up, where "~7%" and "~11%" described one quantity that had grown past both.
 * A lever list is a set of measurements with a shelf life, and a lever that a
 * gate forecloses is not a lever at all. Re-measured now: the precached shell
 * is `/`, `/index.html`, the entry chunk, the stylesheet, two icons and the web
 * manifest, and there is no fat asset left in it. Every remaining lever is
 * rejected on grounds stated above, which is the useful conclusion — the next
 * raise will not have a cheap alternative to compare itself against, and should
 * be argued on what it buys rather than on what it could have trimmed instead.
 *
 * **Raised 282 -> 283 on 2026-09-03, argued on what it buys, as promised one
 * paragraph up.** The Life-Event Sequences page asks a laid-off reader to
 * choose between COBRA and a Marketplace plan and did not say the choice is
 * hard to undo. 45 CFR §155.420(e): "Loss of coverage does not include
 * voluntary termination of coverage or other loss due to (1) Failure to pay
 * premiums on a timely basis, including COBRA continuation coverage premiums
 * prior to expiration of COBRA continuation coverage". So electing COBRA and
 * dropping it in March generally means waiting for open enrollment, while
 * running it out to the end opens a window — and so does the former employer
 * completely ceasing to pay toward the premium, under (d)(15), which is exactly
 * what happens when severance-funded COBRA runs out.
 *
 * Measured: the entry chunk went 278,360 -> 278,915 bytes gzipped, so the step
 * and its citation cost 555 bytes. That is a fifth of a kilobyte more than the
 * remaining headroom, on the page this project describes as carrying its
 * highest-harm numbers, at the moment a household is deciding.
 *
 * One, not two. The headroom is 0.6 kB, which is the smallest this has ever
 * been left, and the gate is meant to trip on the next sentence.
 *
 * **Then CI failed twice on a budget that passed locally, and the headroom was
 * the reason.** This number is measured with zlib, and zlib does not produce
 * identical output across versions. On 2026-09-03 a build measured 281.7 kB on
 * a developer machine running Node 26 and 282.0 kB on the CI runner at Node 24;
 * the next one, 281.8 against 282.2. A consistent 0.3-0.4 kB, which is nothing
 * against 282 kB and everything against the 0.2 kB of headroom that had been
 * left. Two commits went to `main` green locally and red in CI, and the number
 * that decided it was whose machine ran the check.
 *
 * Two changes. The compression level is pinned at 9 rather than defaulted,
 * which removes one source of drift — `gzipSync`'s default is not a promise.
 * And the rule that was missing: **the headroom must exceed the spread between
 * environments, or the gate is measuring the runner rather than the shell.**
 * 0.4 kB is the observed spread, so headroom below about 1 kB means the gate
 * has stopped being reproducible, whatever it says locally.
 *
 * **Raised 283 -> 284 on that finding**, which buys no new content at all — it
 * restores the margin the previous three raises each ate into, and it is the
 * first raise here that is not paying for a feature. CI is the authority on
 * this figure; a local run is an estimate that reads about 0.4 kB low.
 *
 * **Raised 284 -> 286 on 2026-09-05, because the rule two paragraphs up was
 * never enforced and lasted exactly one raise.** 284 was set from a local
 * measurement with **0.2 kB free** — half the spread it had just finished
 * describing. CI measured the same tree at **284.4** and failed, and so did
 * every commit pushed after it: three green local runs, three red builds on
 * `main`, on a number nobody had touched. The gate was reporting whose zlib ran
 * it.
 *
 * Two kilobytes, and they are not buying content. One restores real headroom
 * over the CI figure (284.5 measured there today, 2.0 kB free locally and about
 * 1.4 in CI). The other pays for the check that makes a local pass mean
 * something: {@link MIN_HEADROOM_KB} fails a build that is inside the budget by
 * less than a kilobyte, so the *next* raise set from a local reading trips here
 * rather than after the push. The levers are unchanged and every one of them is
 * still rejected on the grounds written above; this raise is argued on the gate
 * being reproducible, which is the only property that made it worth having.
 *
 * **Raised 286 -> 288 on 2026-09-05, hours later, because the check that was
 * supposed to prevent exactly this did not.** {@link MIN_HEADROOM_KB} was set
 * to one kilobyte and compared against the LOCAL figure, which is the reading
 * this comment had already established runs about half a kilobyte low. A shell
 * measuring 285.0 here has 1.0 kB of local headroom, passes, and arrives in CI
 * at 285.5 with 0.5 — under the same one-kilobyte rule, failing. Eight commits
 * went to `main` that way, green locally and red in CI, on the failure this
 * paragraph's own predecessor described one raise earlier. The rule was right
 * and it was being applied to the wrong number.
 *
 * So the check subtracts the spread before it judges (see
 * {@link MEASUREMENT_SPREAD_KB}), and a local pass now means CI passes with the
 * same margin. That costs a kilobyte of nominal budget on its own, because the
 * old 286 minus today's shell minus the spread is half a kilobyte and the rule
 * asks for one.
 *
 * The other kilobyte is content, and it is the day's argument: the Readout
 * naming the figure a second document replaced rather than replacing it in
 * silence, the Report saying it cannot size two child credits rather than
 * sizing them for a household it assumed childless, and My Plan asking about
 * the employer match — two form fields and a step that tells zero from silence
 * — rather than reporting a step satisfied that nobody had been asked about.
 * Three answers about a reader's own money that the site used to give without
 * having the input, now either asked for or declined out loud.
 *
 * The levers are unchanged and every one is still rejected on the grounds
 * written above.
 *
 * **288 → 289 on 2026-09-09**, for the two rules an I bond has that the tile
 * had only ever described. The Treasury I Bond card headlined the gross accrued
 * value and called it "Value now", while its own "How this works" paragraph —
 * and the shard's `sourceNote`, which listed both as *not modeled* — said a bond
 * cannot be cashed for twelve months and that cashing before five years gives up
 * the last three months of interest. A reader deciding whether to cash was being
 * shown a number they could not get. The headline is the redemption value now,
 * with the lock and the forfeited interest on their own lines above it.
 *
 * The bytes are three breakdown labels and a shorter explainer paragraph, which
 * is 0.3 kB gzipped — the raise is a kilobyte because the budget is stated in
 * them, and the rest is headroom this file has spent three entries explaining
 * the need for. The levers below are unchanged and all still rejected.
 *
 * **289 → 290 on 2026-09-09**, for two federal credits that were each reported
 * at a ceiling rather than an answer. §32(i) allows **no** EITC once investment
 * income passes $12,200, and §24(d)(1)(B)(i) refunds at most **15% of earned
 * income over $2,500** — the rule that binds at exactly the earnings where a
 * refundable credit is the whole point. Both figures were already written down
 * in this repo: the first in the `eitc-ctc` shard's own `sourceNote`, under
 * "Omitted", and the second in a comment in `cliffs.ts` explaining that the
 * shard carried the cap but not the phase-in and that a statutory literal would
 * not be hard-coded to fill the gap. The shard carries both now, so neither is
 * an orphan number, and a household earning $12,000 is told it can refund
 * $1,425 rather than $3,400.
 *
 * The bytes are two shard fields, two `sourceNote` sentences (inlined by
 * `connect-src 'none'` like every other shard byte), two form fields and the
 * lines that explain them. The levers below are unchanged and all still
 * rejected — and the cheapest of them, trimming `sourceNote` prose, is the one
 * this raise is partly spent on, deliberately: a citation nobody can read is
 * not a citation, and a figure the note calls omitted while the engine needs it
 * is worse.
 *
 * **290 → 291 on 2026-09-09**, the third raise in one day, which is the thing
 * worth writing down rather than the kilobyte. What spent them was not a
 * feature: it was **fourteen correctness fixes**, and the bytes went almost
 * entirely into *sentences* — a breakdown label saying which of two caps is
 * binding, a shard note saying which rules are modeled and which are not, a
 * finding naming the cliff beside the credit it ends. This budget is a gate on
 * the size of a first visit, and the thing that keeps pressing against it is
 * the site explaining itself, which is the one cost this project has already
 * decided it will pay (see the `sourceNote` paragraph below, and the README's).
 *
 * The immediate spend is the **out-of-pocket-maximum check**: `oopMax` had been
 * a declared plan parameter, extracted from every EOB, and read by nothing —
 * the deductible had a check and its twin did not exist, on the number that
 * decides when a household stops paying at all. Roughly 0.15 kB.
 *
 * The levers are still the levers, and all still rejected. What would change
 * the shape of this problem is not another kilobyte: it is the day the shard
 * notes get long enough that the offline promise and the first-visit cost
 * genuinely conflict, and the honest note to leave for that day is that the
 * three raises here were each spent on prose that the audit's own principles
 * say belongs in the shell.
 *
 * **291 → 292 on 2026-09-09**, the fourth in a day, for two local taxes that
 * needed a base of their own: the Yonkers surcharge (16.75% of the state tax,
 * named in four places and carried in none) and Ohio's municipal base, which is
 * qualifying wages rather than the state's taxable income — the old base
 * charged a Columbus retiree 2.5% on interest that ORC §718.01(C)(2)(a)
 * exempts. Trimming came first this time and got about 0.2 kB back; the notes
 * were already down to their citations.
 *
 * **Four raises in one day is itself the finding.** The gate stopped every
 * change and asked, and the answer was yes every time, which means the number
 * is now tracking growth rather than constraining it. So the useful thing to
 * write down is not another kilobyte but the question the next raise has to
 * answer: *what would make the answer no?* Two candidates, neither reached yet
 * — a raise that buys a **feature** rather than a correction, and a shell whose
 * growth in a week exceeds what a first visit on a slow connection can absorb
 * (about 300 kB is the number to argue against, not 292). Until one of those,
 * a correction that costs a sentence is the cheapest thing this project buys.
 *
 * **292 → 293 on 2026-09-09**, and this one is the clearest case of that
 * argument yet: **Arkansas cut its top rate** to 3.7% in Act 2 of the 2026
 * First Extraordinary Session, approved 6 May, and this repo was still charging
 * every Arkansas filer 3.9%. The bytes are the sentences that say so — which
 * act, which date, and the warning that DFA's own 2026 AR1000ES is stamped
 * *before* the cut and still prints the old rate, so the next person to check
 * does not "correct" the shard back. A wrong rate found by reading the statute
 * is exactly what the `sourceNote` prose is for, and it is why the previous
 * entry's test — a raise that buys a feature — has still not been met.
 *
 * **293 → 294 on 2026-09-09**, and it is worth saying what this one is NOT.
 * It buys one sentence on the Medicaid screener: thirteen of the forty-one
 * states that expanded — AR, AZ, IA, ID, IL, IN, MT, NC, NH, NM, OH, UT, VA —
 * have a **trigger law** that would end or curtail expansion coverage
 * automatically if the enhanced federal matching rate drops, with no new vote
 * required. The note already told the reader a state can change its position
 * "by ballot measure or legislation", which names the wrong mechanism for those
 * thirteen and understates the risk to the reader most exposed to it. Listing
 * the states is most of the cost and is the part that makes the sentence
 * actionable rather than atmospheric: a reader needs to know whether it is
 * theirs.
 *
 * Measured against the previous entry's test — *what would make the answer no?*
 * — this is still a correction rather than a feature, so the answer is still
 * yes. But the entry above set a second condition, a week's growth exceeding
 * what a slow first visit can absorb, with **300 kB** named as the number to
 * argue against. The shell has gone 286 → 294 in five days. Six more raises at
 * this rate reaches it, and the honest reading is that this is the last stretch
 * where a raise can be waved through on "it is only a correction". The next one
 * should come with a trim that is not a sentence somebody wrote today.
 *
 * **294 → 300 on 2026-09-09, and this is the last raise this number gets.**
 *
 * Six corrections landed that day — a state a reader could not turn off, a tool
 * that decided where they lived while they typed an income, a Medicaid tile
 * that never asked where they lived, a lower-48 SNAP figure handed to an
 * Alaskan household, a joint filer measured against §86's single base amounts,
 * and a 1099-NEC taxed as a wage — and their prose left **1.0 kB** free, which
 * is exactly the minimum this check accepts. The first test still passes:
 * every byte bought a correction and none bought a feature.
 *
 * The jump is to **300 in one step rather than another +1**, because 300 is the
 * number the two entries above named as the one to argue against, and going
 * straight to it converts a run of unargued single-kilobyte raises into one
 * argued ceiling. **There is no next entry.** A change that does not fit under
 * 300 does not get a bigger number; it gets a trim, or it does not ship.
 *
 * The previous entry asked this raise to come with a trim that is not a
 * sentence somebody wrote today, and it does not. Two trims were taken and both
 * were same-day prose (Delaware's audit trail, the 1099-NEC's note). The trim
 * that WAS found and deliberately not taken is worth recording so it can be
 * argued with rather than rediscovered: **4.3 kB across 95 `sourceNote`s is
 * date-stamped "Verified against <page> on <date>" sentences**, a fact
 * `docs/data-sources.md` already owns and `check:audits` derives staleness
 * from. Two copies of one fact can disagree, and Delaware's now do. Removing
 * them would free roughly 1.5–2 kB gzipped — but it takes prose off the screen
 * under a figure, and whether a reader is owed "a person checked this against
 * the agency's page on this date" is a question about what this site is for.
 * That deserves its own decision with its own evidence, not to be carried along
 * because somebody needed a kilobyte.
 *
 * **300 → 305 on 2026-10-19, for a feature, decided by the owner.**
 *
 * The entry above said there would be no next one, and that a change that does
 * not fit "gets a trim, or it does not ship." This is that next entry, and it
 * is written down as an exception rather than a precedent. The Unemployment
 * Insurance Estimator (SPEC-4-safety-net §B5) was un-parked on purpose: its
 * spec gates it on a per-state rule set, and the first three states — the
 * tile, its engine, and California's, Texas's and Florida's shards — measured
 * **6.4 kB**, taking the shell from 296.7 to 303.1. No trim covered it: the
 * dated-verification sentences the entry above set aside free about 0.9 kB,
 * and B5's own prose and California's 31-row schedule a kilobyte or two more.
 * Lazy-loading it would break the offline promise for the one tool a person
 * reaches for the week they lose a job. So the owner chose the raise.
 *
 * What it does not change is the rule for everything else. Corrections still
 * fit under the line or trim; this kilobyte budget was bought for a named
 * feature. New York and Pennsylvania, which B5 still needs, will need their
 * own inputs and their own bytes, and each one is an argument to make here
 * against 305 — not a reason to assume the next five.
 *
 * **305 → 308 on 2026-10-19, for New York and Pennsylvania, decided by the owner.**
 *
 * The argument the entry above asked for. The two states measured **3.3 kB**
 * (303.1 → 306.4): New York needed a low-earner divisor, a floor and
 * two-quarter averaging, and Pennsylvania its banded rate table, per-row
 * qualifying wages, credit weeks, dependents and a payment reduction — rules
 * plus the citations that say where each figure came from. The lossless trims
 * were taken first and bought **0.2 kB**: the four caveats every state shared
 * moved from the shards to the tile, and California's schedule became pairs.
 * Gzip had already seen through both. What remained could only come out of the
 * quoted sources and the "what this leaves out" lists, which are what make a
 * per-state estimate honest rather than a guess with a citation on it.
 *
 * With these five, B5 covers the five most populous states — more than a
 * third of the country — and the spec's own gate is met for them. The next state is an
 * argument against 308 with its measured cost, the same as these were; the
 * budget does not grow because a list is long.
 *
 * **308 → 311 on 2026-10-19, for Illinois, Ohio and Michigan, decided by the owner.**
 *
 * Five states were researched and three admitted: **2.8 kB** (306.2 → 309.0)
 * for Illinois's average-weekly-wage rule, Ohio's qualifying weeks and
 * dependency classes, and Michigan's dependents-before-rounding and
 * half-week duration, each with its citations. North Carolina and Georgia
 * cost nothing because they were held — each turns on a figure or rule its
 * agency does not publish where this site can cite it — which is the gate
 * working, not a saving. No lossless trim remained after the last entry's.
 *
 * Eight states now. Each further one is the same argument against 311, made
 * with its measured cost; the budget grows with what the owner decides is
 * worth shipping, not with the length of the list.
 *
 * **311 → 315 on 2026-10-19, for New Jersey, Virginia, Washington, Arizona and
 * Massachusetts, decided by the owner.**
 *
 * **4.2 kB** (309.0 → 313.2) for five states, every one admitted: the rules
 * that made each one honest rather than approximate — New Jersey's base weeks
 * and percentage dependents, Virginia's two-dimensional table, Washington's
 * hours test and weekly-wage cap, Arizona's half-dollar rounding,
 * Massachusetts's dependents outside the cap — and an hours input. The bytes
 * also bought a correctness fix every state shares: base-period wages are now
 * summed exactly, after a cent-boundary test caught a floating-point total one
 * cent over a Virginia duration line.
 *
 * Thirteen states. The argument against 315 is the same as against every
 * entry above: a measured cost, and the owner's decision that it is worth it.
 *
 * **315 → 319 on 2026-10-19, for Tennessee, Indiana, Maryland, Missouri and
 * Colorado, decided by the owner.**
 *
 * **3.4 kB** (313.2 → 316.6) for five states, every one admitted: Tennessee's
 * segmented table, Indiana's last-two-quarters test, Maryland's schedule with
 * its step-down at the top line, Missouri's operative 2011 duration, and
 * Colorado's consecutive quarters and second formula. The bytes also bought an
 * engine fix every state shares: wages with no row in a state's table are now
 * an ineligible claim, not an eligible one with no rate.
 *
 * Eighteen states. The argument against 319 is a measured cost and the
 * owner's decision, as for every entry above.
 *
 * **Not raised on 2026-10-19: the unemployment rules left the shell instead,
 * decided by the owner.** Five raises in one day, all for one feature that
 * grows with every state, is the pattern this comment warns about, so the
 * eighteen `state-ui-*` shards now load as one lazily imported chunk per
 * state, when the estimator asks for that state. Measured: **316.6 → 306.8**,
 * 9.8 kB out of the precached set.
 *
 * This is the lever the 2026-08-29 entry rejected, and the reasons it gave
 * hold for what they described, which was different. Splitting a shard's notes
 * from its figures would hash bytes that are not the shard; here each shard is
 * loaded whole and run through the same `loadDataset` gate, hash first, so an
 * altered rule set is reported by the estimator as one. The offline cost is
 * real and stated in under-the-hood.md: a state never opened online gets no
 * figure offline. It is accepted for these shards because a reader needs one
 * state, usually right after losing a job, and nothing else on the site reads
 * them.
 *
 * The budget stays at 319, leaving about 11.7 kB in CI. Lowering it to put the
 * headroom back near a kilobyte is the owner's decision, like raising it.
 *
 * **319 → 325 on 2026-10-19, for the rest of SPEC-5, decided by the owner.**
 *
 * The 11.7 kB above went to SPEC-5's Phases 27 to 29, and every tool in it was
 * measured as it landed. The shell is 316.2, with 2.3 kB free in CI. What
 * SPEC-5 has cost so far:
 *
 *   - Phase 27's six cited clocks, eager because the enrollment-windows shard
 *     every deadline reads is eager: 2.2 kB.
 *   - When PMI Ends, built eager: 3.4 kB. Moving its code and shard on demand
 *     took 1.9 back, and its how block another share of the next 1.9.
 *   - The on-demand tools after that, each its definition, hub row and import
 *     stub in the shell: Selling a Home 1.0 (before the how block moved),
 *     Cashing Out a 401(k) 1.9 (with the bundler's runtime chunk, which the
 *     precache fix made a real cost rather than a hidden one), COBRA or the
 *     Marketplace 0.9, Jointly or Separately 0.2, Medicare Premiums & IRMAA
 *     with the thirteenth hub 0.6, Medicare Penalties 0.4, the Earnings Test
 *     0.6.
 *   - Changes to tools already in the shell, which cannot load on demand:
 *     compare two states 0.3, the W-4's extra pay 0.7, the unemployment net's
 *     hook 0.5.
 *
 * So a SPEC-5 tool on the lazy pattern costs 0.2 to 0.6 kB, about 0.5 on
 * average, and the trims that pattern allows have been taken: code, shards
 * and how blocks all load on demand already, and what is left is the title,
 * description and keywords search needs before anything is opened. What
 * remains of SPEC-5 is two Phase 29 tools, two Phase 30 screeners with the
 * What Am I Owed screener's new rows, two Phase 31 tools with the screener's
 * poverty-line programs, Phase 32's extractors (inside the Readout's lazy
 * chunk, so near nothing here) and one Phase 33 tool. At the measured rate
 * that is about 5 kB, which a 1 kB minimum headroom and the 0.5 kB CI spread
 * put at 322 to 323. Six, not four: a ceiling that has to be raised again
 * mid-phase is the drift this comment has argued against since 260.
 *
 * **328 on 2026-10-25, and this one bought no features at all.** zod published
 * GHSA-mrhx-c7xc-m3w5 — memory exhausted while validating oversized
 * constrained collections — against every release below 4.6.6, with no 3.x
 * patch line to take instead, so the only fix on offer was the major move
 * `3.25.76 -> 4.6.7`. It costs **13.5 kB of eager shell**: 312.6 here and
 * 326.1 after, which is 326.6 on the heavy reading in CI. That is three
 * kilobytes of ceiling in one step, against a comment that has argued for one
 * at a time since 260, so it is worth being plain about why none of the usual
 * answers applied.
 *
 * The lazy pattern does not reach it. zod is not a feature that can wait for a
 * click: it is the validator every dataset shard passes through on the eager
 * load path, so deferring it means deferring the data, and the data is what a
 * first visit is for. Nor is it divisible — the previous raises bought tools
 * that could be counted off one by one and trimmed as they landed, while this
 * is a single dependency that either parses the shards or does not. The two
 * real alternatives were both worse. `zod/mini`'s functional API is a rewrite
 * of some three thousand lines of schema for a security patch, which is how
 * schema bugs get introduced. Dismissing the advisory was genuinely arguable —
 * there is no server, so the only input is the reader's own file in their own
 * browser, and MAX_PROFILE_ROWS already caps the one unbounded door for
 * exactly this freeze — but it was the owner's call and the owner took the
 * bytes instead, on the grounds that a known-vulnerable validator on the load
 * path is not where this app wants to be clever.
 *
 * 328 rather than 327 because MIN_HEADROOM_KB wants a kilobyte clear of CI's
 * 326.6, and a budget set from the local reading is the mistake the paragraphs
 * below spent three raises learning. That leaves 1.4 kB free in CI, which is
 * tighter than any new work should assume: the next tool pays for itself.
 *
 * And to 332 on 2026-11-26, by the owner, for two changes to the home. The
 * paragraph above said the next tool would pay for itself and this is the bill:
 * 1.0 kB, measured, for the growth projection under the budget (its markup, its
 * three cards and the honesty note beneath them) and for the static first paint
 * in index.html now carrying the app's own header and hero.
 *
 * The second of those is the reason a trim was not taken instead. That markup
 * exists so a first visit stops watching the front page rewrite itself, and the
 * only kilobyte available to cut was the thirteen topic-area descriptions in the
 * same block — the crawlable catalog, which is the one thing on the page a
 * search engine reads without running JavaScript. Trading indexable prose for
 * 1 kB on a 328 kB shell is the wrong way round.
 *
 * 332 rather than 329 deliberately. The last three raises each took exactly the
 * kilobyte in front of them and handed the next change the same wall; four
 * leaves about 3.2 kB free in CI, which is a ceiling with room under it rather
 * than a number that tracks the build. Nothing lazy was available here: both
 * additions are on the home, which is the page the shell exists to paint.
 */
export const SHELL_GZIP_BUDGET_KB = 332;

/**
 * The headroom this gate needs to be measuring the shell rather than the runner.
 *
 * The paragraph above ends by stating this rule and nothing enforced it, so it
 * held for exactly one raise. `284` was set from a **local** measurement with
 * 0.2 kB free, and 0.2 kB is half the observed spread between Node versions: the
 * commit that set it was green on the machine that set it and **red in CI on
 * the same tree**, at 284.4 against 284.0, and so was every commit after it. A
 * gate whose verdict depends on whose zlib ran it is not a gate, and it fails in
 * the worst place — after the push, on `main`, on a number nobody changed.
 *
 * So the rule is a check now. A shell inside its budget but within a kilobyte of
 * it fails **locally**, with the reason, which is the only place that failure is
 * cheap. One kilobyte because the measured spread is 0.4-0.6 kB and a rule that
 * only just covers the spread is the same mistake again.
 */
export const MIN_HEADROOM_KB = 1;

/**
 * How much higher CI reads this number than a developer machine does.
 *
 * zlib does not produce identical output across versions, and the direction is
 * consistent: every measurement recorded here has CI heavier. 2026-09-03 saw
 * 281.7 local against 282.0, then 281.8 against 282.2; 2026-09-05 saw 285.0
 * local against 285.4 and 285.5 in three separate runs.
 *
 * The paragraph on {@link SHELL_GZIP_BUDGET_KB} that introduced
 * {@link MIN_HEADROOM_KB} stated the rule correctly — "the headroom must exceed
 * the spread between environments" — and then compared the rule against the
 * local figure, which is the one that is wrong by the spread. A shell at 285.0
 * has a kilobyte of local headroom, passes here, and lands in CI at 285.5 with
 * half of one, failing the identical rule. Eight commits went to `main` that
 * way.
 *
 * Subtracting it first is what makes a local pass a prediction rather than an
 * estimate. It is deliberately the observed spread rather than a rounder,
 * safer number: an inflated one buys a quiet margin at the cost of the budget
 * meaning what it says.
 */
export const MEASUREMENT_SPREAD_KB = 0.5;

/**
 * Whether this run *is* the heavy reading rather than predicting it.
 *
 * The correction above is a prediction: it turns a developer machine's number
 * into the one CI will report. Applying it **in CI** subtracts a spread that
 * has already happened, so the same tree is judged half a kilobyte stricter
 * there than the rule says — and the verdict once again depends on where it
 * ran, which is the property both paragraphs above were written to remove.
 *
 * That is not hypothetical. On 2026-09-06 a shell measuring 286.1 here
 * reported 1.4 kB free, passed, and arrived in CI at 286.6 — a spread of
 * exactly 0.5, precisely as modelled — where the gate took the 0.5 off again,
 * found 0.9, and failed two pushes in a row on `main`. Three raises in, the
 * rule has still never been applied to the right number in both places at once.
 *
 * `CI` is set by GitHub Actions and by essentially every other runner. When it
 * is absent the correction applies and the local figure predicts CI; when it is
 * present the measurement *is* CI and stands on its own.
 */
export function measuringInCi(): boolean {
  return process.env.CI !== undefined && process.env.CI !== "" && process.env.CI !== "false";
}

/**
 * How much to add to a reading to get CI's, for wherever this is running.
 *
 * A parameter rather than a call to {@link measuringInCi} inside the two pure
 * functions below, so that their tests state which environment they are
 * describing instead of inheriting it: a check whose unit tests answer
 * differently depending on whether `CI` happens to be set is the same disease
 * one level up.
 */
export function spreadToApplyKb(): number {
  return measuringInCi() ? 0 : MEASUREMENT_SPREAD_KB;
}

/** A precached asset and its gzipped size. */
export interface ShellAsset {
  path: string;
  gzipBytes: number;
}

/**
 * 8. The precache holds the app, not the crawl surfaces.
 *
 * `/tools.html` sat in the precached shell until 2026-09-01 and cost 4.8 kB
 * gzipped — about a fifth of the budget's remaining headroom — to make a page
 * available offline that the in-app All Tools view already mirrors out of the
 * shell that is precached. The sixty-eight per-tile crawl shells beside it were
 * never precached, so it was the odd case rather than the rule.
 *
 * This keeps it out. A static page is for a crawler and a reader with no
 * JavaScript; both are online by definition, and the fetch handler
 * runtime-caches the page the moment anyone opens it. `/index.html` is the
 * exception because it IS the app, and the fetch handler falls back to it for
 * every navigation.
 */
export function checkPrecacheContents(paths: readonly string[]): string[] {
  const crawlPages = paths.filter((p) => p.endsWith(".html") && p !== "/index.html");
  if (crawlPages.length === 0) return [];
  return [
    `the precache holds static crawl pages (${crawlPages.join(", ")}). They are for crawlers and ` +
      "no-JS readers, who are online; the fetch handler caches them on first use. Keep the " +
      "precache to the app shell, or change this rule deliberately and say why.",
  ];
}

/**
 * 8b. Everything the page loads before it can run is precached.
 *
 * The worker precached the entry chunk and nothing it imports, which was
 * complete only while there was nothing to import. On 2026-10-19 the third
 * on-demand tool shared enough with the entry that the bundler split a 40 kB
 * chunk out of it; the page preloaded that chunk on every visit, the worker
 * never cached it, and the shell measured 12 kB *lighter* — the budget gate
 * reading an offline break as a saving. So the page itself is the reference:
 * every module script and every `modulepreload` in the built `index.html`
 * must be in the precache.
 */
export function checkShellCoversPage(indexHtml: string, precache: readonly string[]): string[] {
  const cached = new Set(precache);
  const needed = [
    ...indexHtml.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g),
    ...indexHtml.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g),
  ].map((m) => m[1]!);
  const missing = needed.filter((p) => p.startsWith("/") && !cached.has(p));
  return missing.length === 0
    ? []
    : [
        `the page loads ${missing.join(", ")} before it can run, and the service worker does not ` +
          "precache it, so the app would not open offline. Precache the entry's static imports.",
      ];
}

/**
 * 7. The eager shell stays inside its budget. Reported with the breakdown, so a
 * failure names the chunk that grew rather than only the total.
 */
/**
 * The README's stated shell size against the shell that was actually built.
 *
 * The README carries a paragraph explaining why the shell costs what it costs,
 * and it once opened with "280 kB gzipped" while the budget had been raised to
 * 284 underneath it — two raises out of date, in the one place a reader goes to
 * understand the number.
 *
 * The unit suite held it against `SHELL_GZIP_BUDGET_KB`, on a premise that was
 * true for as long as every raise was a single kilobyte taken the moment it was
 * needed: *the shell is always just under its budget by construction, so a
 * figure far below the budget is stale.* The raise to 300 on 2026-09-09 ended
 * that. 300 is a ceiling with room under it rather than a number tracking the
 * build, so "how far under the budget" stopped being evidence of anything, and
 * a check resting on a premise its own subject has abandoned should move rather
 * than have its tolerance widened until it passes.
 *
 * So the exact comparison lives here, where the build exists and the real
 * figure is already being measured, and the unit suite keeps the half of the
 * claim that survives without a build: the README may not state a size the
 * budget forbids.
 */
export function checkReadmeShellFigure(
  readme: string,
  totalKb: number,
  toleranceKb = MEASUREMENT_SPREAD_KB + 0.5,
): string[] {
  const stated = /\*\*([\d.]+) kB gzipped\*\* across the whole precached shell/.exec(readme);
  if (!stated) return ["the README no longer states the precached shell's size"];
  const kb = Number(stated[1]);
  // Half a kilobyte of build-to-build wobble on top of the local-versus-CI
  // spread, because a doc edit per rebuild would teach people to edit the
  // number without re-measuring, which is the drift itself.
  if (Math.abs(kb - totalKb) <= toleranceKb) return [];
  return [
    `the README says the precached shell is ${kb} kB gzipped and this build measures ` +
      `${totalKb.toFixed(1)} kB. Re-measure the prose with \`npm run build && npm run audit\` ` +
      "rather than widening this tolerance.",
  ];
}

export function checkBundleBudget(
  assets: ShellAsset[],
  budgetKb: number = SHELL_GZIP_BUDGET_KB,
  spreadKb: number = spreadToApplyKb(),
): string[] {
  if (assets.length === 0)
    return ["no precached assets found, run `npm run build` before the audit"];
  const totalKb = assets.reduce((sum, a) => sum + a.gzipBytes, 0) / 1024;
  const biggest = [...assets]
    .sort((a, b) => b.gzipBytes - a.gzipBytes)
    .slice(0, 3)
    .map((a) => `${a.path} ${Math.round(a.gzipBytes / 1024)} kB`)
    .join(", ");
  if (totalKb > budgetKb)
    return [
      `the precached shell is ${totalKb.toFixed(1)} kB gzipped, over its ${budgetKb} kB budget ` +
        `(largest: ${biggest}). Trim it, or raise SHELL_GZIP_BUDGET_KB deliberately and say why.`,
    ];
  // Judge the headroom CI will have, not the one this machine has. A local
  // reading runs about MEASUREMENT_SPREAD_KB low, so comparing the rule against
  // it passes a shell that fails the identical rule after the push — which is
  // exactly what happened for eight commits on 2026-09-05.
  const ciHeadroomKb = budgetKb - totalKb - spreadKb;
  if (ciHeadroomKb < MIN_HEADROOM_KB)
    return [
      `the precached shell is ${totalKb.toFixed(1)} kB gzipped, which leaves ` +
        `${ciHeadroomKb.toFixed(1)} kB under its ${budgetKb} kB budget once the ` +
        `${spreadKb} kB CI reads heavier is taken off — less than the ` +
        `${MIN_HEADROOM_KB} kB this check needs to mean the same thing on another machine ` +
        `(largest: ${biggest}). Trim it, or raise SHELL_GZIP_BUDGET_KB deliberately and say why.`,
    ];
  return [];
}

/**
 * How many bytes of the generated chunk each source file is responsible for,
 * indexed to align with the map's own `sources`.
 *
 * **The breakdown used to rank by how long each source file is**, taken from
 * the map's `sourcesContent`, and in this codebase that is close to ranking by
 * how much prose a file carries. Measured on 2026-09-05: **64% of `src/` never
 * reaches the chunk** — comments, types and whitespace — and the ranking it
 * produced was wrong where it mattered most. `src/data/schemas.ts` came first
 * at 70.3 kB of source and is third at 12.6 kB of chunk, because 82% of it is
 * documentation and type declarations that are erased at build time.
 * `src/engine/finance.ts` fell from second to fifth. `src/ui/shell.ts`, which
 * really is the largest thing in there, was listed third.
 *
 * That is the wrong answer from a tool whose entire job is telling someone what
 * to trim when the budget is full — and on the day this was written the budget
 * had 0.3 kB left. Acting on the old ranking meant deleting documentation from
 * the file with the least to give.
 *
 * So each mapped segment is measured in the *generated* file instead: a segment
 * runs from its own column to the next segment's, and that width is charged to
 * the source it points at. The last segment on a line has no successor and is
 * charged nothing rather than guessed at, which understates every file a little
 * and all of them alike. Bytes are minified and pre-gzip, so these are shares
 * of the chunk rather than a claim about any file's compressed cost — gzip
 * prices repeated text across the whole stream, and no per-file split of it
 * would be honest.
 */
export function mappedBytesBySource(mapJson: string): number[] {
  let map: { mappings?: string; sources?: string[] };
  try {
    map = JSON.parse(mapJson) as { mappings?: string; sources?: string[] };
  } catch {
    return [];
  }
  const mappings = map.mappings;
  const sources = map.sources;
  if (typeof mappings !== "string" || !Array.isArray(sources)) return [];

  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const decode = (chunk: string): number[] => {
    const out: number[] = [];
    let i = 0;
    while (i < chunk.length) {
      let result = 0;
      let shift = 0;
      let cont: number;
      do {
        const digit = B64.indexOf(chunk[i++] ?? "");
        // A character outside the alphabet means this is not a mappings string
        // we understand. Stopping returns what was read rather than throwing
        // inside a report.
        if (digit < 0) return out;
        cont = digit & 32;
        result += (digit & 31) << shift;
        shift += 5;
      } while (cont);
      out.push(result & 1 ? -(result >> 1) : result >> 1);
    }
    return out;
  };

  const bytes = new Array<number>(sources.length).fill(0);
  let sourceIndex = 0;
  for (const line of mappings.split(";")) {
    const segments = line.split(",").filter(Boolean).map(decode);
    for (let k = 0; k < segments.length; k++) {
      const seg = segments[k]!;
      // A segment's first field is its column *delta* from the previous one, so
      // the next segment's delta is this one's width. No absolute column is
      // needed, and tracking one only invites it to drift.
      if (seg.length < 4) continue;
      sourceIndex += seg[1] ?? 0;
      if (sourceIndex < 0 || sourceIndex >= bytes.length) continue;
      const next = segments[k + 1];
      const width = next ? Math.max(0, next[0] ?? 0) : 0;
      bytes[sourceIndex] = (bytes[sourceIndex] ?? 0) + width;
    }
  }
  return bytes;
}

/**
 * The one line the audit prints on success: what the shell costs, what it may
 * cost, and what is left. Pure, so the wording is testable without a build.
 */
export function shellSummary(
  assets: readonly ShellAsset[],
  budgetKb: number = SHELL_GZIP_BUDGET_KB,
  spreadKb: number = spreadToApplyKb(),
): string {
  const totalKb = assets.reduce((sum, a) => sum + a.gzipBytes, 0) / 1024;
  // The headroom CI will see, not the one this machine sees. This is the line
  // people quote into the checklist and the README, and quoting the local
  // figure is how "1.8 kB free" and "1.0 kB free" came to be written down for a
  // shell that CI had half a kilobyte less room for. See MEASUREMENT_SPREAD_KB.
  const freeKb = budgetKb - totalKb - spreadKb;
  const biggest = [...assets].sort((a, b) => b.gzipBytes - a.gzipBytes)[0];
  const largest = biggest ? `, largest ${biggest.path}` : "";
  return (
    `precached shell ${totalKb.toFixed(1)} of ${budgetKb} kB gzipped, ` +
    `${freeKb.toFixed(1)} kB free in CI across ${assets.length} assets${largest}`
  );
}

/**
 * Nothing financial may persist on the device (SPEC §2 principle 8).
 *
 * This was `checkLocalStorage`, and the name is why the hole lasted: a gate
 * named after one API looked at that one API. `sessionStorage`, IndexedDB,
 * cookies and the Cache API all outlive a page the same way, and a tile writing
 * a household's income into any of them would have passed an audit whose success
 * line says "no sensitive persistence" — while the README states, flatly,
 * "auto-persisted user data: 0".
 *
 * Nothing under `src/` used any of them when this widened; it is a hole closed
 * rather than a leak stopped. The one allowance stays exactly as narrow as it
 * was: `ui/theme.ts`, and only for `localStorage`, because the locale and theme
 * preference is not financial and a reader's chosen theme flashing back to the
 * default on every visit is a worse experience than the privacy cost is real.
 * Theme is not thereby allowed IndexedDB.
 *
 * Comments are stripped before scanning, which the narrow version did not do and
 * could not afford to skip once the words widened: this file's own prose says
 * "the service worker caches the shell", and `caches` is the CacheStorage
 * global. A sentence about storage is not a write to it.
 */
const PERSISTENCE = [
  { pattern: /\blocalStorage\b/, name: "localStorage", allowed: /(^|\/)ui\/theme\.ts$/ },
  { pattern: /\bsessionStorage\b/, name: "sessionStorage", allowed: null },
  { pattern: /\bindexedDB\b|\bIDBFactory\b/, name: "IndexedDB", allowed: null },
  { pattern: /\bdocument\.cookie\b/, name: "document.cookie", allowed: null },
  { pattern: /\bcaches\b/, name: "the Cache API", allowed: null },
  { pattern: /\bnavigator\.storage\b/, name: "navigator.storage", allowed: null },
] as const;

/**
 * Source with comments removed, so prose about storage is not read as storage.
 *
 * Scanned rather than replaced, because `//` is not only a comment: it is also
 * the middle of every `https://` URL, and this repo's source is dense with them
 * — every citation carries one. Two regexes deleted from the first `//` on a
 * line to its end, so `const u = "https://example.gov/x"; localStorage.setItem(...)`
 * became `const u = "https:` and the persistence gate saw nothing. (The host in
 * that example is RFC 2606's reserved one, not a real agency's, because the
 * link sweep reads this file: a URL written to illustrate a parser is not a
 * citation, and it spent a month in the monthly report as a redirect for
 * somebody to go and fix.) A check that
 * a URL can blind is a check that passes on a broken tree, which is the shape
 * this repo has now found three times (the dead-export gate counting a test as
 * a caller, the boundary checker reading a sentence as a comparison, and this).
 *
 * String contents are kept rather than blanked: `withoutComments` is used to
 * find identifiers, and blanking a string would hide a `localStorage` written
 * as `window["localStorage"]`.
 */
export function withoutComments(source: string): string {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const c = source[i]!;
    const next = source[i + 1];
    if (c === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      i = end < 0 ? source.length : end + 2;
      continue;
    }
    if (c === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      i = end < 0 ? source.length : end;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      const quote = c;
      out += c;
      i++;
      while (i < source.length) {
        const ch = source[i]!;
        out += ch;
        i++;
        if (ch === "\\") {
          if (i < source.length) {
            out += source[i]!;
            i++;
          }
          continue;
        }
        if (ch === quote) break;
        // An unterminated ordinary string ends at the newline, so a stray quote
        // cannot swallow the rest of the file.
        if (quote !== "`" && ch === "\n") break;
      }
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

export function checkClientStorage(files: { path: string; content: string }[]): string[] {
  const violations: string[] = [];
  for (const { path, content } of files) {
    const code = withoutComments(content);
    for (const { pattern, name, allowed } of PERSISTENCE) {
      if (!pattern.test(code)) continue;
      if (allowed?.test(path)) continue;
      violations.push(
        `${path} uses ${name} (nothing financial persists; only ui/theme.ts may keep the locale/theme preference)`,
      );
    }
  }
  return violations;
}

// --- CLI ---------------------------------------------------------------------

function walk(dir: string, test: (name: string) => boolean): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p, test));
    else if (test(name)) out.push(p);
  }
  return out;
}

/**
 * Where the precached shell's bytes come from, grouped by source directory.
 *
 * The budget has about three kilobytes of headroom, so the next person to hit
 * it needs to know what is in there — and a paragraph in a comment answering
 * that goes stale the way every hand-tended figure in this repo has. This
 * reads it back out of the build's own source map instead, so the answer is a
 * command rather than a claim: `npm run audit -- --breakdown`.
 *
 * These are *source* bytes, not shipped bytes: minification and gzip do not
 * apply evenly across groups, so the numbers rank the contributors rather than
 * summing to the gzipped total. Ranking is what the question needs.
 */
export function shellBreakdown(sources: readonly string[], lengths: readonly number[]): string[] {
  const byGroup = new Map<string, number>();
  for (let i = 0; i < sources.length; i += 1) {
    const src = sources[i] ?? "";
    const len = lengths[i] ?? 0;
    let group: string;
    if (src.includes("node_modules/")) {
      group = `node_modules/${src.split("node_modules/")[1]?.split("/").slice(0, 2).join("/") ?? ""}`;
    } else if (src.endsWith(".json")) {
      // The bundled shards are the only JSON inlined here. Testing the path for
      // "/data/" instead filed all of `src/data` — the loader, the schemas, the
      // integrity gate — under "shards", which is how the first run of this
      // reported no `src/data` at all and a data figure a third too large.
      group = "data/ (bundled shards)";
    } else {
      const dir = /\/(src\/[^/]+)\//.exec(src)?.[1];
      group = dir ?? src.replace(/^.*\/(src\/[^/]+)$/, "$1");
    }
    byGroup.set(group, (byGroup.get(group) ?? 0) + len);
  }
  return [...byGroup.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([group, len]) => `${(len / 1024).toFixed(1).padStart(8)} kB  ${group}`);
}

/**
 * What vite reads to produce `dist/`, and nothing else.
 *
 * `tests/` and `docs/` are deliberately outside it: editing a test does not make
 * a build stale, and a gate that fires on an edit it does not depend on is one
 * people learn to work around by rebuilding for no reason.
 */
const BUILD_INPUTS = ["src", "data", "public", "worker", "index.html", "vite.config.ts"];

/** The newest mtime across the build's inputs, and which file carries it. */
function newestBuildInput(root: string): { mtimeMs: number; path: string } {
  let newest = { mtimeMs: 0, path: "(nothing)" };
  const consider = (p: string): void => {
    const ms = statSync(p).mtimeMs;
    if (ms > newest.mtimeMs) newest = { mtimeMs: ms, path: p.slice(root.length + 1) };
  };
  for (const entry of BUILD_INPUTS) {
    const p = join(root, entry);
    try {
      if (statSync(p).isDirectory()) for (const f of walk(p, () => true)) consider(f);
      else consider(p);
    } catch {
      // An optional input this checkout does not have.
    }
  }
  return newest;
}

/** When the build ran, read off the one file every build rewrites. */
function distBuiltMs(root: string): number | null {
  try {
    return statSync(join(root, "dist", "index.html")).mtimeMs;
  } catch {
    return null;
  }
}

/** Every asset the built service worker precaches, with its gzipped size. */
function precachedAssets(root: string): ShellAsset[] {
  let sw: string;
  try {
    sw = readFileSync(join(root, "dist", "sw.js"), "utf8");
  } catch {
    return [];
  }
  const match = /const PRECACHE = (\[[\s\S]*?\]);/.exec(sw);
  if (!match?.[1]) return [];
  const paths = JSON.parse(match[1]) as string[];
  const assets: ShellAsset[] = [];
  for (const p of paths) {
    try {
      assets.push({
        path: p,
        // Level pinned rather than defaulted. `gzipSync`'s default has been
        // level 6 for a long time and is not a promise; a budget the compressor
        // can move is not a budget. See SHELL_GZIP_BUDGET_KB for the residual
        // variance this does *not* remove.
        gzipBytes: gzipSync(readFileSync(join(root, "dist", p)), { level: 9 }).length,
      });
    } catch {
      // "/" is an alias for index.html and has no file of its own.
    }
  }
  return assets;
}

function runCli(): void {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const violations: string[] = [];

  // 0. Is dist/ the build of this tree at all?
  const newest = newestBuildInput(root);
  violations.push(...checkBuildIsCurrent(newest.mtimeMs, distBuiltMs(root), newest.path));

  // 1. CSP.
  violations.push(...checkCsp(readFileSync(join(root, "worker", "index.ts"), "utf8")));

  // 2. Built index.html (build must have run first).
  const indexPath = join(root, "dist", "index.html");
  try {
    violations.push(...checkIndexHtml(readFileSync(indexPath, "utf8")));
  } catch {
    violations.push("dist/index.html not found, run `npm run build` before the audit");
  }

  // 3. Provenance for every dataset shard.
  const dataDir = join(root, "data");
  const shards = readdirSync(dataDir)
    .filter((n) => n.endsWith(".json") && n !== "manifest.json")
    .map((n) => ({ name: n, json: JSON.parse(readFileSync(join(dataDir, n), "utf8")) as unknown }));
  violations.push(...checkProvenance(shards));
  violations.push(...checkCitationLength(shards));

  // 4. localStorage boundary.
  const tsFiles = walk(join(root, "src"), (n) => n.endsWith(".ts")).map((p) => ({
    path: p.slice(root.length + 1).replace(/\\/g, "/"),
    content: readFileSync(p, "utf8"),
  }));
  violations.push(...checkClientStorage(tsFiles));

  // 5. The eager shell's byte budget — what a first visit actually costs, and
  // what is allowed to be in it at all.
  const shell = precachedAssets(root);
  violations.push(...checkPrecacheContents(shell.map((a) => a.path)));
  violations.push(
    ...checkShellCoversPage(
      readFileSync(join(root, "dist", "index.html"), "utf8"),
      shell.map((a) => a.path),
    ),
  );
  violations.push(...checkBundleBudget(shell));
  violations.push(
    ...checkReadmeShellFigure(
      readFileSync(join(root, "docs", "under-the-hood.md"), "utf8"),
      shell.reduce((sum, a) => sum + a.gzipBytes, 0) / 1024,
    ),
  );

  if (violations.length > 0) {
    console.error("✗ Release audit failed:");
    for (const v of violations) console.error(`  - ${v}`);
    process.exit(1);
  }
  console.log(
    "✓ Release audit passed: CSP, no cross-origin loads, provenance, citation length, no sensitive persistence, shell size budget.",
  );
  // Say the number even when it passes. The headroom here is deliberately a few
  // kilobytes, and a gate that only speaks when it fails means the first time
  // anyone learns how close it was is the build that broke — which is how the
  // README came to claim 180 kB against a real 241.
  console.log(`  ${shellSummary(shell)}`);
  if (process.argv.includes("--breakdown")) {
    for (const line of shellBreakdownFromBuild(root)) console.log(`  ${line}`);
  }
}

/** Read the entry chunk's source map and rank what is inside it. */
function shellBreakdownFromBuild(root: string): string[] {
  const dir = join(root, "dist", "assets");
  let map: { sources?: string[]; sourcesContent?: (string | null)[] };
  let raw = "";
  try {
    const name = readdirSync(dir).find((n) => n.startsWith("index-") && n.endsWith(".js.map"));
    if (!name) return ["(no entry source map; build with sourcemap enabled to see the breakdown)"];
    raw = readFileSync(join(dir, name), "utf8");
    map = JSON.parse(raw) as typeof map;
  } catch {
    return ["(no entry source map; run `npm run build` first)"];
  }
  const sources = map.sources ?? [];
  // Generated bytes, not source length — see `mappedBytesBySource` for the
  // ranking that measure produced and why it pointed at the wrong file.
  const lines = shellBreakdown(sources, mappedBytesBySource(raw));

  // The shards are `?raw` imports, so the bundler inlines them as string
  // literals in the generated code and they appear in no source map at all —
  // the largest single thing in the chunk, invisible to the tool that exists to
  // say what is in the chunk. They are measured off disk instead, and labelled,
  // because a breakdown that silently omits its biggest entry is worse than
  // none.
  let shardBytes = 0;
  let noteBytes = 0;
  try {
    const dir = join(root, "data");
    for (const name of readdirSync(dir)) {
      if (!name.endsWith(".json")) continue;
      const raw = readFileSync(join(dir, name), "utf8");
      shardBytes += Buffer.byteLength(raw);
      noteBytes += sourceNoteBytes(raw);
    }
  } catch {
    return lines;
  }
  lines.push(
    `${(shardBytes / 1024).toFixed(1).padStart(8)} kB  data/*.json (inlined verbatim; not in the source map)`,
    `${(noteBytes / 1024).toFixed(1).padStart(8)} kB    ...of which sourceNote prose` +
      ` (${Math.round((noteBytes / Math.max(1, shardBytes)) * 100)}% of the shards)`,
  );
  return lines;
}

/**
 * How many bytes of a shard are `sourceNote` prose.
 *
 * Split out because the shards are the largest thing in the shell and half of
 * that is sentences rather than figures — 124.6 kB of 323 raw on 2026-09-01,
 * which compresses to about 41.6 of the 78.6 kB gzipped the datasets cost, or
 * roughly 15% of the whole precached shell. Nobody had that number, and the
 * budget paragraph that ranked the candidates for trimming did not include it.
 *
 * It is measured rather than trimmed, and the reason is the integrity gate: the
 * loader recomputes each shard's sha256 over its exact bytes (BUILD-SPEC.md
 * §7.1), so the notes have to be inside the bytes that are hashed. Moving them
 * to a lazily imported chunk would mean hashing something other than the file
 * that is committed, which trades the guarantee this site is built on for
 * kilobytes. `connect-src 'none'` also forbids fetching them later.
 *
 * So the number's use is honesty about where the budget goes, and about what
 * the next raise is buying: citations a reader can read offline.
 */
export function sourceNoteBytes(raw: string): number {
  let total = 0;
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const v of value) walk(v);
    } else if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) {
        if (k === "sourceNote" && typeof v === "string") total += Buffer.byteLength(v);
        else walk(v);
      }
    }
  };
  try {
    walk(JSON.parse(raw));
  } catch {
    return 0;
  }
  return total;
}

// Run only as a CLI (not when imported by tests). import.meta.main is not yet
// universal, so compare argv instead.
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  runCli();
}
