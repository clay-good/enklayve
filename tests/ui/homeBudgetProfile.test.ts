import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { renderHome } from "../../src/ui/shell";
import { loadBundledData, type BundledData } from "../../src/data/browser";
import { SituationStore } from "../../src/profile/situation";

/**
 * The home budget is a writer of My Situation, and it is the only one that is
 * not a tile.
 *
 * `profileWrites.test.ts` pins every tile that writes a shared field to the
 * label of the control it came from, and it derives that roster from the tile
 * registry — which is why it never had anything to say about the front door.
 * The home budget asks for income, filing status, state and the mandatory
 * county, the same four every tax tile asks for, and shared none of them: a
 * reader who filled it in retyped their income in the first tool they opened,
 * and a reader arriving from Take-Home was met by a stranger's $5,000 a month.
 *
 * The two halves below are the halves that can go wrong. Reading is the easy
 * one. Writing is not: the widget opens on built-in defaults, so the rule is
 * that a control writes its own field and only its own field, and nothing is
 * written until a person moves something.
 */
let data: BundledData;
beforeAll(async () => {
  data = await loadBundledData();
});

afterEach(() => {
  document.body.replaceChildren();
});

function mountHome(profile: SituationStore): HTMLElement {
  const root = document.createElement("main");
  renderHome(root, () => {}, data, profile);
  document.body.append(root);
  return root;
}

const input = (root: HTMLElement, label: string): HTMLInputElement =>
  root.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
const select = (root: HTMLElement, label: string): HTMLSelectElement =>
  root.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;

function type(field: HTMLInputElement, value: number): void {
  field.value = String(value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

function choose(field: HTMLSelectElement, value: string): void {
  field.value = value;
  field.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("the home budget and My Situation", () => {
  it("opens on what the reader already told another surface", () => {
    const profile = new SituationStore();
    profile.set("annualIncome", 85_000);
    profile.set("filingStatus", "married_jointly");
    profile.set("stateCode", "md");
    profile.set("county", "md-montgomery");
    const root = mountHome(profile);

    // The box is per-period and the profile field is annual, so the monthly
    // restatement is what a person should see.
    expect(input(root, "Income").value).toBe(String(Math.round(85_000 / 12)));
    expect(select(root, "Filing status").value).toBe("married_jointly");
    expect(select(root, "State").value).toBe("md");
    expect(
      [...root.querySelectorAll<HTMLSelectElement>("select")].some(
        (s) => s.value === "md-montgomery",
      ),
      "the county the reader gave elsewhere is not selected",
    ).toBe(true);
  });

  it("writes nothing at all until somebody moves something", () => {
    const profile = new SituationStore();
    mountHome(profile);
    expect(profile.entries()).toEqual([]);
  });

  it("each control writes its own field and no other", () => {
    const profile = new SituationStore();
    const root = mountHome(profile);

    // A living-expense row is not a statement about income, status or state.
    type(input(root, "Housing"), 2_000);
    expect(profile.get("totalMonthlyExpenses")).toBe(2_000 + 400 + 600 + 300 + 500);
    expect(profile.has("annualIncome")).toBe(false);
    expect(profile.has("filingStatus")).toBe(false);
    expect(profile.has("stateCode")).toBe(false);

    choose(select(root, "Filing status"), "head_of_household");
    expect(profile.get("filingStatus")).toBe("head_of_household");
    expect(profile.has("annualIncome")).toBe(false);

    type(input(root, "Income"), 7_000);
    expect(profile.get("annualIncome")).toBe(7_000 * 12);
  });

  /**
   * Essential spending is a different question from total spending, and the
   * budget asks the second one: its last row is "All other expenses", which is
   * the opposite of essential. My Plan's rainy-day step and two tiles read the
   * essential figure, so filling it from this total would size an emergency
   * fund around a household's discretionary spending.
   */
  it("never claims to know which of those expenses are essential", () => {
    const profile = new SituationStore();
    const root = mountHome(profile);
    type(input(root, "Food"), 700);
    type(input(root, "All other expenses"), 900);
    expect(profile.has("totalMonthlyExpenses")).toBe(true);
    expect(profile.has("essentialMonthlyExpenses")).toBe(false);
  });

  /**
   * The rounding trap. $85,000 a year prefills as $7,083 a month, and $7,083 a
   * month multiplies back out to $84,996 — so a budget that recomputed the
   * annual figure from its own box would quietly edit an income the reader
   * typed somewhere else, on an edit to an unrelated row.
   */
  it("does not shave $4 off an income it only restated", () => {
    const profile = new SituationStore();
    profile.set("annualIncome", 85_000);
    const root = mountHome(profile);

    choose(select(root, "State"), "ny");
    type(input(root, "Housing"), 1_800);
    expect(profile.get("annualIncome")).toBe(85_000);

    // Until the reader restates it here, at which point the box is the claim.
    type(input(root, "Income"), 8_000);
    expect(profile.get("annualIncome")).toBe(96_000);
  });

  it("restates the expense total when the pay frequency changes", () => {
    const profile = new SituationStore();
    const root = mountHome(profile);

    // Frequency alone, on untouched defaults, is not a claim about spending.
    choose(select(root, "How often you're paid"), "weekly");
    expect(profile.has("totalMonthlyExpenses")).toBe(false);

    type(input(root, "Housing"), 500);
    const weekly = 500 + 400 + 600 + 300 + 500;
    expect(profile.get("totalMonthlyExpenses")).toBe(Math.round((weekly * 52) / 12));

    choose(select(root, "How often you're paid"), "monthly");
    expect(profile.get("totalMonthlyExpenses")).toBe(weekly);
  });

  /**
   * The trap `seedResidenceLocal` exists for. A county is a fact about where
   * someone lives, and the id is state-scoped — "Washington" is a county in
   * Maryland, a county in Indiana, and a state — so a remembered Maryland
   * county must not arrive with a Texas reader, where it would sit in the
   * profile the budget writes back and in any link built from it.
   */
  it("does not carry a remembered county into a state that levies none", () => {
    const profile = new SituationStore();
    profile.set("stateCode", "tx");
    profile.set("county", "md-montgomery");
    const root = mountHome(profile);

    expect(
      [...root.querySelectorAll<HTMLSelectElement>("select")].some(
        (s) => s.value === "md-montgomery",
      ),
      "a Maryland county is offered to a Texas reader",
    ).toBe(false);

    type(input(root, "Housing"), 1_500);
    choose(select(root, "Filing status"), "single");
    expect(profile.get("county")).toBe("md-montgomery"); // untouched, not re-asserted
  });

  /**
   * The budget asks four questions on purpose, so it will never have a field
   * for pre-tax adjustments or for W-2 box 12. It can still *read* them, and
   * the note under the tax row is the honest half of doing so: a figure that
   * moved because of an input the widget does not show has to say which input,
   * and telling someone to go enter tips they have already entered is worse
   * than saying nothing.
   */
  it("names what it used, and stops naming what it no longer needs", () => {
    const bare = new SituationStore();
    const plain = mountHome(bare).textContent ?? "";
    expect(plain).toContain("from your income, filing status and state alone");
    expect(plain).toContain(
      "Five deductions new for 2026 — tips, overtime, car loan interest, being 65, and giving without itemizing",
    );

    document.body.replaceChildren();
    const known = new SituationStore();
    known.set("annualIncome", 85_000);
    known.set("preTaxContributions", 10_000);
    known.set("qualifiedTipsAnnual", 18_000);
    const text = mountHome(known).textContent ?? "";
    expect(text).toContain(
      "plus the $10,000 of pre-tax contributions and $18,000 of qualified tips already in My Situation",
    );
    // Overtime is still unanswered, so it stays on the list; tips leave it.
    expect(text).toContain(
      "Four deductions new for 2026 — overtime, car loan interest, being 65, and giving without itemizing",
    );
    expect(text).not.toContain("2026 — tips");
  });

  it("leaving a state leaves its county behind", () => {
    const profile = new SituationStore();
    const root = mountHome(profile);

    choose(select(root, "State"), "md");
    expect(profile.get("stateCode")).toBe("md");
    expect(profile.get("county")).toBeTruthy();

    choose(select(root, "State"), "tx");
    expect(profile.get("stateCode")).toBe("tx");
    expect(profile.get("county")).toBe("");
  });
});

/**
 * The growth projection under the budget.
 *
 * It is the one place on the home that multiplies the reader's own figures out
 * to a date, which makes it the one place a quiet arithmetic mistake would be
 * both invisible and persuasive. The three things that can go wrong are all
 * here: it has to read the investing rows rather than the whole budget, it has
 * to restate them monthly whatever the pay frequency (a reader paid weekly who
 * invests $200 a pay is not investing $200 a month), and it must not invent a
 * starting balance the budget never asked for.
 */
describe("the home budget's growth projection", () => {
  const growthValues = (root: HTMLElement): string[] =>
    [...root.querySelectorAll(".home-growth__value")].map((e) => e.textContent ?? "");
  const lede = (root: HTMLElement): string =>
    root.querySelector(".home-growth__lede")?.textContent ?? "";

  it("projects only what the investing rows hold, not the whole budget", () => {
    const root = mountHome(new SituationStore());

    type(input(root, "Retirement investments"), 500);
    type(input(root, "Brokerage"), 200);
    // Living expenses are not investments, and raising one must not move the
    // projection a dollar.
    const before = growthValues(root);
    type(input(root, "Housing"), 4_000);
    expect(growthValues(root)).toEqual(before);

    expect(lede(root)).toContain("$700 a month");
  });

  it("is the compound-growth engine's own answer, contributed from zero", () => {
    const root = mountHome(new SituationStore());
    type(input(root, "Retirement investments"), 700);
    type(input(root, "Brokerage"), 0);

    // $700 a month for ten years at 7%, compounded monthly, contributions at
    // period end: 700 × ((1.0058333…^120 − 1) / 0.0058333…).
    const r = 0.07 / 12;
    const expected = Math.round(700 * ((Math.pow(1 + r, 120) - 1) / r));
    expect(growthValues(root)[0]).toBe(
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }).format(expected),
    );

    // Contributed, not projected: thirty years of $700 and not a dollar of
    // assumed starting balance.
    const basis = [...root.querySelectorAll(".home-growth__basis")].map((e) => e.textContent ?? "");
    expect(basis[2]).toContain("$252,000");
  });

  it("restates a weekly investor's contributions monthly", () => {
    const root = mountHome(new SituationStore());
    type(input(root, "Retirement investments"), 200);
    type(input(root, "Brokerage"), 0);
    expect(lede(root)).toContain("$200 a month");

    // The same $200 a week is $867 a month, not $200.
    choose(select(root, "How often you're paid"), "weekly");
    expect(lede(root)).toContain("$867 a month");
  });

  it("asks for the investing rows rather than showing a projection of nothing", () => {
    const root = mountHome(new SituationStore());
    type(input(root, "Retirement investments"), 0);
    type(input(root, "Brokerage"), 0);
    expect(lede(root)).toContain("Fill in the investing rows above");
    expect(
      [...root.querySelectorAll(".home-growth__basis")].every((e) => e.textContent === ""),
    ).toBe(true);
  });

  it("will not compound a rate it would be dishonest to show", () => {
    const root = mountHome(new SituationStore());
    type(input(root, "Retirement investments"), 500);
    const rate = input(root, "Assumed average annual return, percent");
    expect(rate.getAttribute("max")).toBe("15");

    type(rate, 40);
    expect(lede(root)).toContain("at 15% a year");

    type(rate, -5);
    expect(lede(root)).toContain("at 0% a year");
  });
});
