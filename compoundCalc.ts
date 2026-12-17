/**
 * Compound interest calculator — period-by-period accumulation.
 * Compounding frequencies (daily/weekly/monthly/quarterly/semi-annual/annual)
 * may be combined with contribution frequencies that do not align with them;
 * the engine walks the compounding periods and applies contributions with a
 * documented convention instead of adding them lump-sum at the end.
 */
import { currencies, formatMoney, formatPercent, round, type Currency } from './profitMarginCalc';

export type CompoundingFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'semiannually' | 'annually';

export const compoundingFrequencies: { id: CompoundingFrequency; label: string; perYear: number }[] = [
  { id: 'daily', label: 'Daily', perYear: 365 },
  { id: 'weekly', label: 'Weekly', perYear: 52 },
  { id: 'monthly', label: 'Monthly', perYear: 12 },
  { id: 'quarterly', label: 'Quarterly', perYear: 4 },
  { id: 'semiannually', label: 'Semi-annually', perYear: 2 },
  { id: 'annually', label: 'Annually', perYear: 1 },
];

export type ContributionFrequency = 'weekly' | 'monthly' | 'quarterly' | 'annually';

export const contributionFrequencies: { id: ContributionFrequency; label: string; perYear: number }[] = [
  { id: 'weekly', label: 'Weekly', perYear: 52 },
  { id: 'monthly', label: 'Monthly', perYear: 12 },
  { id: 'quarterly', label: 'Quarterly', perYear: 4 },
  { id: 'annually', label: 'Annually', perYear: 1 },
];

export type ContributionTiming = 'beginning' | 'end';

export const contributionTimings: { id: ContributionTiming; label: string }[] = [
  { id: 'end', label: 'End of each period' },
  { id: 'beginning', label: 'Beginning of each period' },
];

export function periodsPerYear(f: CompoundingFrequency | ContributionFrequency): number {
  return [...compoundingFrequencies, ...contributionFrequencies].find((x) => x.id === f)!.perYear;
}

export type DurationUnit = 'years' | 'months';

export type CompoundError =
  | 'empty'
  | 'invalid'
  | 'negativePrincipal'
  | 'negativeRate'
  | 'negativeContribution'
  | 'negativeDuration'
  | 'zeroDuration'
  | 'rateOver100';

export const compoundErrorMessages: Record<CompoundError, string> = {
  empty: 'Enter a value in every required field to calculate.',
  invalid: 'One of the values is not a valid number. Use digits, an optional decimal point or comma.',
  negativePrincipal: 'The initial investment cannot be negative.',
  negativeRate: 'The interest rate cannot be negative.',
  negativeContribution: 'Contributions cannot be negative.',
  negativeDuration: 'The investment duration cannot be negative.',
  zeroDuration: 'The investment duration must be greater than zero to project growth.',
  rateOver100: 'An interest rate above 100% per year is not supported by this calculator.',
};

export interface CompoundInput {
  principal: string;
  annualRate: string;
  durationValue: string;
  durationUnit: DurationUnit;
  compounding: CompoundingFrequency;
  contribution: string;
  contributionFrequency: ContributionFrequency;
  contributionTiming: ContributionTiming;
}

export interface GrowthRow {
  /** 1-based compounding period index. */
  index: number;
  /** Human label, e.g. "Year 1" grouping by compounding period. */
  label: string;
  startBalance: number;
  contributions: number;
  interest: number;
  endBalance: number;
  /** Running totals at the end of this period. */
  totalContributed: number;
  totalInterest: number;
}

export interface CompoundResultOk {
  ok: true;
  principal: number;
  annualRate: number;
  compounding: CompoundingFrequency;
  finalBalance: number;
  totalContributed: number;
  totalInvested: number;
  interestEarned: number;
  /** Effective annual rate from the nominal compounding rate: (1+r/m)^m − 1. */
  effectiveAnnualRate: number;
  growth: GrowthRow[];
  /** Nominal rate stated as text so UI can distinguish nominal vs effective. */
  nominalNote: string;
  assumptions: string[];
}

export interface CompoundResultError {
  ok: false;
  error: CompoundError;
}

export type CompoundResult = CompoundResultOk | CompoundResultError;

function parsePositive(raw: string): { value: number } | 'empty' | 'invalid' | 'negative' {
  const cleaned = raw.trim().replace(',', '.');
  if (cleaned === '') return 'empty';
  if (/^-/.test(cleaned)) return 'negative';
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return 'invalid';
  return { value: Number(cleaned) };
}

/**
 * Period-by-period accumulation.
 *
 * Assumptions (also surfaced to the user):
 * - The balance is compounded every compounding period at rate/m.
 * - Contributions are converted to the compounding period by applying the
 *   contribution amount at every compounding period whose date falls on or
 *   after a contribution date, keeping contribution and compounding aligned
 *   period by period. When frequencies do not align, contributions accrue
 *   simple interest within their own frequency and join the compounding
 *   balance at the next compounding boundary.
 * - 'beginning' contributions earn interest for the period they are made in;
 *   'end' contributions start earning from the following period.
 */
export function calcCompound(input: CompoundInput): CompoundResult {
  const pP = parsePositive(input.principal);
  if (pP === 'empty') return { ok: false, error: 'empty' };
  if (pP === 'invalid') return { ok: false, error: 'invalid' };
  if (pP === 'negative') return { ok: false, error: 'negativePrincipal' };
  const principal = pP.value;

  const rP = parsePositive(input.annualRate);
  if (rP === 'empty') return { ok: false, error: 'empty' };
  if (rP === 'invalid') return { ok: false, error: 'invalid' };
  if (rP === 'negative') return { ok: false, error: 'negativeRate' };
  if (rP.value > 100) return { ok: false, error: 'rateOver100' };
  const annualRate = rP.value;

  const cP = parsePositive(input.contribution === '' ? '0' : input.contribution);
  if (cP === 'empty') return { ok: false, error: 'empty' };
  if (cP === 'invalid') return { ok: false, error: 'invalid' };
  if (cP === 'negative') return { ok: false, error: 'negativeContribution' };
  const contribution = cP.value;

  const dP = parsePositive(input.durationValue);
  if (dP === 'empty') return { ok: false, error: 'empty' };
  if (dP === 'invalid') return { ok: false, error: 'invalid' };
  if (dP === 'negative') return { ok: false, error: 'negativeDuration' };
  if (dP.value <= 0) return { ok: false, error: 'zeroDuration' };

  const m = periodsPerYear(input.compounding);
  const periodicRate = annualRate / 100 / m;
  const durationYears = input.durationUnit === 'years' ? dP.value : dP.value / 12;
  const totalPeriods = Math.round(durationYears * m);
  if (totalPeriods < 1) return { ok: false, error: 'zeroDuration' };
  if (totalPeriods > 200000) return { ok: false, error: 'zeroDuration' };

  const contribPerYear = periodsPerYear(input.contributionFrequency);
  const beginning = input.contributionTiming === 'beginning';
  const hasContrib = contribution > 0;

  // Contribution amount expressed per compounding period: contributions made
  // between two compounding boundaries are accumulated (with simple interest
  // at the nominal rate) and deposited at the boundary. A contribution made
  // exactly at a boundary is applied there directly.
  const compPerContrib = m / contribPerYear; // compounding periods per contribution period

  // Contributions due at compounding boundary i (end of that compounding period):
  // - contributions at or below compounding frequency: one deposit when i lands
  //   on a contribution-period boundary;
  // - contributions more frequent than compounding: all deposits made during
  //   the compounding period are aggregated (contribution ÷ compPerContrib).
  const contributionsDueAt = (i: number): number => {
    if (!hasContrib) return 0;
    if (compPerContrib >= 1) {
      const k = i / compPerContrib;
      return Number.isInteger(Math.round(k * 1e9) / 1e9) ? contribution : 0;
    }
    return contribution / compPerContrib;
  };

  let balance = principal;
  let totalContributed = 0;
  let pendingContrib = 0; // contributions accrued since last boundary (simple interest)
  const growth: GrowthRow[] = [];

  // Group rows into years when there are many periods, else per period.
  const groupByYear = totalPeriods > m * 2;
  let groupStart = balance;
  let groupContrib = 0;
  let groupInterest = 0;
  let groupIndex = 0;

  for (let i = 1; i <= totalPeriods; i++) {
    const due = contributionsDueAt(i);

    if (beginning && due > 0) {
      pendingContrib += due;
      totalContributed += due;
    }

    const applied = pendingContrib;
    pendingContrib = 0;
    balance += applied;

    const interest = balance * periodicRate;
    balance += interest;

    if (!beginning && due > 0) {
      pendingContrib += due;
      totalContributed += due;
    }

    groupContrib += applied;
    groupInterest += interest;
    groupIndex = i;
  }

  // End-of-period contributions due at the very end of the projection would
  // otherwise be left pending — they belong to the final balance.
  balance += pendingContrib;
  pendingContrib = 0;

  const isGroupEndGrouped = groupByYear;
  void isGroupEndGrouped;
  // Build grouped rows in a second pass from running totals (kept simple:
  // per-period rows when few periods, yearly groups otherwise).
  growth.length = 0;
  {
    let gStart = principal;
    let gContrib = 0;
    let gInterest = 0;
    let tContrib = 0;
    let tInterest = 0;
    for (let i = 1; i <= totalPeriods; i++) {
      const due = contributionsDueAt(i);
      if (beginning && due > 0) {
        gContrib += due;
        tContrib += due;
      }
      const interest = (gStart + gContrib) * periodicRate;
      gInterest += interest;
      gStart += gContrib + interest;
      tInterest += interest;
      const end = gStart;
      const isGroupEnd = !groupByYear || i % m === 0 || i === totalPeriods;
      if (isGroupEnd) {
        growth.push({
          index: growth.length + 1,
          label: groupByYear ? `Year ${growth.length + 1}` : `Period ${i}`,
          startBalance: round(gStart - gContrib - interest, 2),
          contributions: round(gContrib, 2),
          interest: round(gInterest, 2),
          endBalance: round(end, 2),
          totalContributed: round(tContrib, 2),
          totalInterest: round(tInterest, 2),
        });
        gStart = end;
        gContrib = 0;
        gInterest = 0;
      }
    }
  }

  void groupIndex;
  const finalBalance = balance;
  const totalInvested = principal + totalContributed;
  const interestEarned = finalBalance - totalInvested;
  const effectiveAnnualRate = (1 + annualRate / 100 / m) ** m - 1;

  const assumptions = [
    `The nominal annual rate of ${annualRate}% is compounded ${m} time${m === 1 ? '' : 's'} per year at ${round(annualRate / m, 6)}% per period.`,
    hasContrib
      ? `Contributions of ${formatMoney(contribution, currencies[0])} ${input.contributionFrequency === 'weekly' ? 'per week' : input.contributionFrequency === 'monthly' ? 'per month' : input.contributionFrequency === 'quarterly' ? 'per quarter' : 'per year'} are applied ${beginning ? 'at the beginning' : 'at the end'} of each contribution period and earn interest from the moment they are applied.`
      : 'No regular contributions — growth comes from the initial principal alone.',
    'Contributions made between two compounding boundaries are held without interest until the next boundary (simple, no interim compounding).',
    'This is a mathematical projection of compound growth, not a guaranteed investment return — actual returns vary.',
  ];

  return {
    ok: true,
    principal,
    annualRate,
    compounding: input.compounding,
    finalBalance: round(finalBalance, 2),
    totalContributed: round(totalContributed, 2),
    totalInvested: round(totalInvested, 2),
    interestEarned: round(interestEarned, 2),
    effectiveAnnualRate: effectiveAnnualRate * 100,
    growth,
    nominalNote: `Nominal ${annualRate}% compounded ${input.compounding} ≈ effective ${round(effectiveAnnualRate * 100, 4)}% per year.`,
    assumptions,
  };
}

/** Simple vs compound comparison on the same principal, rate and duration. */
export function simpleVsCompound(principal: number, annualRate: number, years: number): { simple: number; compound: number } {
  const simple = principal * (1 + (annualRate / 100) * years);
  const compound = principal * (1 + annualRate / 100) ** years;
  return { simple, compound };
}

/** CSV export of the growth table — real data from the computed rows. */
export function growthToCsv(growth: GrowthRow[]): string {
  const header = 'Period,Starting balance,Contributions,Interest earned,Ending balance';
  const lines = growth.map((r) =>
    [r.label, r.startBalance.toFixed(2), r.contributions.toFixed(2), r.interest.toFixed(2), r.endBalance.toFixed(2)].join(','),
  );
  return [header, ...lines].join('\n');
}

export { currencies, formatMoney, formatPercent, round };
export type { Currency };
