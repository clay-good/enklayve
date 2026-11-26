/**
 * Why each calculator matters, for the page a search engine indexes.
 *
 * A tool page already carried what the tool is (`description`), what it covers
 * (`keywords`) and how it works (`how`). All three answer questions about the
 * machinery. None answers the question somebody arriving from a search actually
 * has, which is whether this is worth their next ten minutes and what the trap
 * is. So every page now opens with a sentence or two of that, above the fold and
 * above the mechanics.
 *
 * Build-time only, imported by `scripts/tool-pages.ts` and by nothing the
 * browser loads. Eighty-four notes is several kilobytes gzipped, and the
 * precached shell is what every first visit pays for; the in-app reader is
 * already inside a hub whose own story loads with it (`src/tiles/hubNarrative.ts`)
 * and under a calculator that explains itself at length. The crawl page is the
 * surface with the gap, so the prose goes where the gap is.
 *
 * No figures and no rates, for the reason `hubNarrative.ts` gives: a number in
 * prose has to be bound to the shard it mirrors, and guidance that needs
 * re-checking every January is guidance that will be wrong by March. These say
 * why the thing matters. The calculator says what it costs.
 */

export const TOOL_NARRATIVE: Record<string, string> = {
  // --- Paycheck & Taxes ---
  "take-home":
    "Two job offers with the same salary can land very differently once state tax, any local tax and the benefits you actually use are counted. This is the number worth comparing offers on, and the number everything else in a budget is paid out of.",
  w4: "Withholding is the one tax lever you can still pull in the middle of a year. If last April brought either a large refund or an unpleasant bill, the fix is a corrected W-4 now rather than a resolution next spring.",
  "hourly-salary":
    "Converting a rate to a salary is arithmetic. Converting it honestly means counting the unpaid time off and the overtime that may or may not materialize, which is where two jobs at the same headline rate stop being the same job.",
  "federal-income-tax":
    "Your effective rate and your marginal rate answer different questions, and most arguments about tax are two people confidently using different ones. Seeing both against your own income settles it in about a minute.",
  "filing-jointly-vs-separately":
    "Filing separately usually costs a couple more, and the exceptions are specific rather than vague: income-driven student loan payments, large uninsured medical bills, or a spouse whose tax affairs you have a reason not to join. It is worth checking rather than assuming in either direction.",
  "marginal-explorer":
    "Before taking overtime, a bonus or a second job, it is worth knowing what share of it never reaches you. The answer is almost never the single bracket people quote at each other.",
  "paycheck-optimizer":
    "A dollar into a pre-tax account costs your paycheck less than a dollar, because the tax comes off first. Seeing the size of that gap is the thing that most often persuades somebody to raise their contribution.",
  "amt-screener":
    "The alternative minimum tax catches far fewer households than it once did, and the ones it still catches are usually the ones who had no idea it existed. A screen now is considerably cheaper than a surprise in April.",
  "gift-tax":
    "Almost nobody actually owes gift tax. What most people need is the per-recipient amount each year that requires no paperwork whatsoever, and the fact that going above it generally costs a form rather than a payment.",

  // --- Self-Employed & 1099 ---
  "self-employment-tax":
    "As an employee you paid half of Social Security and Medicare and your employer quietly paid the other half. Working for yourself, you pay both, and this is the line that surprises first-year freelancers most.",
  "quarterly-taxes":
    "The failure mode of self-employment is not undercharging. It is spending money that was always the government's and discovering it in April, so the useful habit is skimming each payment the day it arrives.",
  "freelance-rate":
    "Pricing forward from what competitors charge is how freelancers end up earning less than they did on payroll. Pricing backward from the take-home you need, through tax and unbillable hours, gives a rate you can actually live on.",
  "contract-vs-salary":
    "A contract rate and a salary are not comparable until the rate has had the employer payroll tax, the health insurance, the retirement match and the paid time off subtracted from it. Translated properly, a great many rate offers turn out to be pay cuts.",
  "se-retirement":
    "Self-employment comes with the largest tax-advantaged retirement room most people will ever have access to, and it is the benefit freelancers most often leave entirely unused because nobody set it up for them.",

  // --- Investing ---
  "capital-gains":
    "The difference between selling just before and just after the one-year mark can be the largest single-day decision in a portfolio, because the rate changes rather than the amount. Check before you sell, not after.",
  "cost-basis":
    "Which shares you sell is a choice, not a default, and it changes the tax on an identical sale. Telling your broker which lots to use is a few clicks that most people never make.",
  "tax-loss-harvesting":
    "A loss on paper is useless; a realized loss offsets gains and some ordinary income. The catch is the wash-sale rule, which quietly cancels the benefit if you buy back too soon.",
  "child-tax":
    "A child with investment income is taxed on an unusual schedule that climbs to the parents' rate, which is the rule custodial accounts run into. It is worth understanding before funding one, not after.",
  "compound-growth":
    "This is the arithmetic that makes starting early worth more than earning more later. It is also the arithmetic that shows why a fund's fee is not a rounding error: it compounds exactly as the return does, in the other direction.",
  "trump-account":
    "A new kind of account for children arrives with rules nobody has internalized yet, including what portion of it is taxable when the child reaches adulthood. Worth reading before contributing rather than afterward.",
  "savings-bond":
    "An I bond pays a rate that moves with inflation, which makes it unusual and makes its value genuinely hard to work out by hand. There is also a minimum holding period and a penalty window, and both are easy to trip over.",
  inflation:
    "Comparing a salary, a price or a settlement across years without adjusting for inflation produces a confidently wrong answer. This is the adjustment, from the published index rather than a rule of thumb.",

  // --- Retirement ---
  "retirement-optimizer":
    "The employer match is the only guaranteed, immediate return anybody will offer you, and leaving part of it unclaimed is the most common expensive mistake in American personal finance. Start here before anything else in this area.",
  "roth-ladder":
    "Retiring before the usual age does not have to mean paying a penalty to reach your own money. A conversion ladder is the standard route around it, and it runs on a five-year clock per conversion that has to be started in advance.",
  "backdoor-roth":
    "Earning too much to contribute to a Roth directly does not close the door, but the pro-rata rule catches people who have a traditional IRA sitting elsewhere and turns a clean move into a taxable one.",
  "ira-deduction":
    "Whether a traditional IRA contribution is deductible depends on your income and on whether a workplace plan covers either spouse. Contributing first and discovering the answer later is the usual order, and the wrong one.",
  rmd: "Once required distributions start they are not optional, and the penalty for missing one is severe relative to the amount. Knowing the schedule a year ahead is what keeps it a calendar item instead of a letter.",
  "retirement-drawdown":
    "Accumulating is the simple half. Deciding what to sell, in what order, while required distributions and tax brackets both apply, is the half that decides whether the money lasts.",
  "retirement-cash-out":
    "Cashing out a retirement account when changing jobs feels like receiving a windfall and is usually paying one. The penalty is the visible cost; the tax and the lost decades of growth are the larger ones.",
  "social-security":
    "Claiming age is the single largest irreversible financial decision most retirees make, and the difference between the earliest and latest options is substantial for the rest of your life. It is a break-even calculation, not a moral one.",
  "social-security-tax":
    "Many people are surprised that Social Security can be taxable at all. How much of it is depends on a provisional income formula that counts things you would not expect, including tax-exempt interest.",
  downshift:
    "There is a point after which the money already invested will reach your target on its own, and anything further is genuinely optional. Knowing where that point sits turns saving from an open-ended obligation into a finish line.",

  // --- Medicare & Later Life ---
  "medicare-irmaa":
    "Medicare premiums are income-tested on a return from two years earlier, which means a one-off capital gain or Roth conversion can raise your premiums long after you have forgotten about it. The thresholds are cliffs, not slopes.",
  "medicare-penalties":
    "The late enrollment penalties are permanent, not one-off, which makes them unlike almost any other deadline in personal finance. Checking the dates costs nothing; missing them costs every month thereafter.",
  "hsa-medicare-timing":
    "Enrolling in Medicare ends your ability to contribute to an HSA, and the enrollment is backdated in a way that catches people who contributed in good faith. There is a last safe month, and it is worth knowing it.",
  "ss-earnings-test":
    "Working while claiming Social Security before full retirement age holds some of the benefit back, which many people hear as losing it. It is largely returned later through a recalculated benefit, and that distinction matters a great deal.",
  "ss-spousal-survivor":
    "A spouse can often claim on the higher earner's record, and a survivor's benefit is frequently the larger decision of the two. Both are commonly left unclaimed simply because nobody mentioned they existed.",
  "ssi-estimate":
    "Supplemental Security Income is tested on income and on resources, and the resource limits are far lower than most people assume. It is worth knowing where you stand before an inheritance or a settlement arrives.",
  "medicare-savings":
    "There are federal programs that pay Medicare premiums and sharply reduce drug costs for people under certain income and savings limits, and participation is well below eligibility. Checking takes a few minutes.",

  // --- Borrowing & Debt ---
  "debt-freedom":
    "The snowball clears the smallest balance first and the avalanche clears the dearest first. The avalanche always costs less interest and the snowball more often gets finished, so the right answer depends on which failure is likelier for you.",
  "loan-amortization":
    "Early mortgage payments are mostly interest, which is why one extra payment a year shortens the loan by far more than it looks like it should. Seeing the schedule is what makes that concrete.",
  refinance:
    "A lower rate is not automatically a saving. Closing costs have to be earned back before anything improves, and refinancing resets the clock, so a lower payment can still mean paying more in total.",
  "auto-loan":
    "Car financing is quoted as a monthly payment because the monthly payment is the number easiest to make look small by stretching the term. The total of payments is the honest figure, and it is rarely volunteered.",
  "balance-transfer":
    "A promotional rate only helps if you clear the balance before it ends, and the transfer fee is paid up front either way. Done deliberately it saves real money; drifted into, it relocates the problem and charges you for the move.",
  "student-loan-payment":
    "Federal student loan repayment was rewritten recently, plans are closing, and the plan you are on may not exist much longer. Some moves between plans are hard to undo, so this is worth understanding before choosing.",

  // --- Budgeting & Cash Flow ---
  "spending-plan":
    "A split like fifty, thirty, twenty is useful not because the numbers are correct but because it makes you name which category a purchase is in. The argument about whether something is a need is the part that does the work.",
  "cash-flow":
    "Most overdrafts are not a shortage of money over a month, they are a mismatch of timing within it. Laying the bills against the paydays finds the tight days while there is still time to move one.",
  "sinking-fund":
    "Car tires, insurance renewals and holidays are not emergencies; they are known costs with unknown dates. Giving each a monthly number is the difference between a plan and a recurring crisis.",

  // --- Home & Big Purchases ---
  "home-affordability":
    "The amount a lender will approve and the amount you can comfortably carry are different numbers, and the gap between them is where most regret about a house purchase lives. This computes the second one.",
  "rent-vs-buy":
    "Buying wins on a long enough horizon and loses on a short one, and the crossover depends on your city, your rate and the return your down payment would otherwise earn. Anyone who answers this without asking those is guessing.",
  "pmi-end-date":
    "Mortgage insurance protects the lender and is paid by you, and it comes off on dates set by federal law rather than by whether anybody at the bank remembers. Knowing the dates is how you stop paying it on time.",
  "home-sale-gain":
    "A large part of the profit on selling a home you lived in can be excluded from tax, subject to conditions about how long and how recently it was your residence. Those conditions are exactly where the expensive surprises are.",
  "college-cost":
    "College costs rise faster than general prices, so projecting with ordinary inflation understates the target. Starting from the real number, however unwelcome, is what makes the monthly figure achievable.",

  // --- Insurance & Protection ---
  "health-plan":
    "The plan with the lowest premium is the cheapest only if you stay well. Pricing both plans across a realistic year of care, including the year that goes badly, is the whole point of open enrollment.",
  "cobra-vs-marketplace":
    "COBRA keeps the plan you know and charges the full unsubsidized cost of it. A marketplace plan may cost a fraction of that once the premium credit applies, and the enrollment window for making the choice is short.",
  "eob-checker":
    "An explanation of benefits is not a bill, and medical billing error rates are high enough that checking the arithmetic is time well spent. Federal surprise-billing rules may also apply, which changes what you owe entirely.",
  "life-insurance":
    "A multiple of salary is a sales heuristic, not an answer. What a household actually needs depends on the debts that would remain, the years of income to replace and the costs that end along with you.",
  "disability-insurance":
    "You are considerably more likely to be unable to work for a stretch than to die during your working years, and far fewer people insure that risk. It is the most commonly underbought cover in a typical financial plan.",
  "umbrella-liability":
    "Umbrella cover is unusually cheap per dollar of protection because the events it covers are rare and ruinous. It is sized against what you have to lose, which is why net worth rather than income is the input.",
  "estate-checklist":
    "Beneficiary designations on retirement accounts and insurance policies override whatever a will says, and they are routinely left pointing at an ex-spouse. This is the half-hour of admin with the highest stakes per minute.",

  // --- Benefits & Aid ---
  screener:
    "Most people who miss out on benefits do so because they assumed they earned too much to qualify. Entering your situation once and letting the published rules answer is a better method than assuming.",
  fpl: "Your income as a share of the federal poverty line is the single number that most benefit programs turn on, which makes it the most useful thing to know before applying for any of them.",
  eitc: "The earned income credit is refundable, meaning it pays out even when no tax is owed, and it is among the largest transfers available to working households with children. A meaningful share of eligible people never claim it.",
  ctc: "The child credit has a refundable portion, so a household owing no tax can still receive money. Whether you get the full amount depends on earned income in a way that is not obvious from the headline figure.",
  "aca-ptc":
    "Marketplace premiums are quoted before the credit, which is why the sticker price frightens people away from plans they could afford. The credit is calculated from income against a published table.",
  "savers-credit":
    "There is a credit for retirement contributions by lower and middle income households, and it is one of the least claimed in the tax code, largely because the people eligible for it are not told it exists.",
  "dependent-care":
    "Childcare costs can come back either through a tax credit or through a workplace spending account, and you generally cannot use both for the same dollars. Which one wins depends on your income and your employer's plan.",
  snap: "Food assistance has a gross income test and a net income test, and deductions for housing and childcare mean many households that fail the first pass the second. Being over the gross line is not the end of the question.",
  medicaid:
    "Medicaid eligibility depends heavily on whether your state expanded it, which means identical households qualify in one state and not in the next. Checking your own state's threshold is the only reliable approach.",
  "fafsa-sai":
    "The Student Aid Index is the number colleges use to decide aid, and it is not what you can afford. Estimating it early changes which schools are worth applying to, while that decision is still open.",
  pell: "The Pell Grant does not have to be repaid, and eligibility follows mechanically from the Student Aid Index. Estimating it before choosing where to apply is worth more than estimating it afterward.",
  "education-credits":
    "Two education credits exist and you cannot claim both for the same student in the same year. One is worth more but is limited to the early undergraduate years, so the right choice changes as a student progresses.",

  // --- Benefit Cliffs ---
  "cliff-explorer":
    "For a household on benefits, income and resources do not move together in a straight line. There are points where earning slightly more leaves you measurably worse off, and almost nothing in the system tells you where they are.",
  "marginal-reality":
    "A raise can be taxed, phase out a credit and reduce a benefit at the same time, and the combined effect is frequently larger than any rate quoted in a tax table. This is what the raise is actually worth.",
  "second-income":
    "The second earner's wage is often the one that pays for childcare, pushes the household into higher tax and ends a benefit, all at once. Priced properly, part-time sometimes beats full-time, and that is a real finding rather than a defeat.",

  // --- When Money Is Tight ---
  "bill-triage":
    "Not all missed payments are equal. Some end in eviction or a repossessed car within weeks and others in a lower credit score and a phone call, and knowing which is which is what makes a short month survivable.",
  "life-events":
    "A job loss, a death, a divorce or a new baby each start several clocks at once, and the expensive mistakes are nearly always missed deadlines rather than bad decisions. These are the sequences, in order.",
  "enrollment-windows":
    "Most benefit and coverage deadlines are counted from an event rather than fixed in the calendar, and they are unforgiving once passed. Counting them from your own date is the point of this one.",
  "ui-estimator":
    "Unemployment benefits vary enormously between states in both amount and duration, so general advice is close to useless. Knowing roughly what yours pays, and for how long, is what makes a runway calculation real.",
  garnishment:
    "Federal law caps what a wage garnishment can take, and many states protect more than the federal floor. A garnishment taking more than the limit is not unusual, and knowing the ceiling is how you contest it.",
  "charity-care":
    "Nonprofit hospitals are obliged to run financial assistance programs, and most people who qualify never apply because nobody tells them. Asking before paying, in writing, is frequently worth a large share of the bill.",
  "free-filing":
    "Paid tax preparation is sold hard to people who are legally entitled to file for nothing. Knowing which free route you qualify for is worth the few minutes it takes to check.",

  // --- Where You Stand ---
  "peace-of-mind":
    "Before optimizing anything, it is worth knowing how many months you could go without income and what you are worth once debts are subtracted. Those two numbers decide which of your financial worries are real.",
  sabbatical:
    "A career break is usually treated as something to want rather than something to cost out. Pricing it properly turns it into a savings target with a date, which is a far better position than hoping.",
};
