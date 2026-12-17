/**
 * Salary calculator — 5 modes over gross/net/hourly/increase maths.
 * Deductions are always user-configured: the tool never ships hardcoded
 * tax rates and never presents a flat-percentage estimate as an official
 * payroll calculation.
 */
import { currencies, formatMoney, formatPercent, round, type Currency } from './profitMarginCalc';

export type SalaryMode = 'grossToNet' | 'netToGross' | 'hourly' | 'annualToPeriod' | 'increase';

export interface SalaryModeInfo {
  label: string;
  question: string;
}

export const salaryModes: Record<SalaryMode, SalaryModeInfo> = {
  grossToNet: { label: 'Gross to net', question: 'What is the net salary after deductions?' },
  netToGross: { label: 'Net to gross', question: 'What gross salary achieves this net?' },
  hourly: { label: 'Hourly salary', question: 'What do these hours earn per day, week, month and year?' },
  annualToPeriod: { label: 'Annual to period', question: 'What is the equivalent salary per period?' },
  increase: { label: 'Salary increase', question: 'What does this raise produce?' },
};

export type PaymentFrequency = 'hourly' | 'daily' | 'weekly' | 'biweekly' | 'twiceMonthly' | 'monthly' | 'quarterly' | 'annually';

export const paymentFrequencies: { id: PaymentFrequency; label: string; periodsPerYear: number }[] = [
  { id: 'hourly', label: 'Hourly', periodsPerYear: 2080 }, // 40 h/week × 52 weeks — only a display basis, never assumed silently
  { id: 'daily', label: 'Daily', periodsPerYear: 260 }, // 5 working days × 52 weeks
  { id: 'weekly', label: 'Weekly', periodsPerYear: 52 },
  { id: 'biweekly', label: 'Biweekly (every 2 weeks)', periodsPerYear: 26 },
  { id: 'twiceMonthly', label: 'Twice monthly (24 payments)', periodsPerYear: 24 },
  { id: 'monthly', label: 'Monthly', periodsPerYear: 12 },
  { id: 'quarterly', label: 'Quarterly', periodsPerYear: 4 },
  { id: 'annually', label: 'Annually', periodsPerYear: 1 },
];

export function periodsPerYear(freq: PaymentFrequency): number {
  return paymentFrequencies.find((f) => f.id === freq)!.periodsPerYear;
}

export interface Deductions {
  /** Income tax, % of gross. */
  taxPercent: string;
  /** Social security, % of gross. */
  socialSecurityPercent: string;
  /** Other percentage-based deductions, % of gross. */
  otherPercent: string;
  /** Fixed deductions per payslip, in currency. */
  fixedAmount: string;
}

export const emptyDeductions: Deductions = {
  taxPercent: '',
  socialSecurityPercent: '',
  otherPercent: '',
  fixedAmount: '',
};

export type SalaryError =
  | 'empty'
  | 'invalid'
  | 'negativeValue'
  | 'percentOver100'
  | 'percentTotalOver100'
  | 'zeroHours'
  | 'nonPositiveRate';

export const salaryErrorMessages: Record<SalaryError, string> = {
  empty: 'Enter a value in every required field to calculate.',
  invalid: 'One of the values is not a valid number. Use digits, an optional decimal point or comma.',
  negativeValue: 'Salaries, rates, hours and deductions cannot be negative.',
  percentOver100: 'A single percentage deduction cannot be 100% or more — nothing would remain to be paid.',
  percentTotalOver100:
    'The percentage deductions add up to 100% or more, so no gross salary could ever reach this net amount. Lower the percentages.',
  zeroHours: 'The hourly rate basis needs hours greater than 0 to convert earnings.',
  nonPositiveRate: 'The hourly rate must be greater than 0 to convert earnings.',
};

export interface SalaryResultOk {
  ok: true;
  mode: SalaryMode;
  /** Amount in the salary input's own frequency, before deductions. */
  gross: number | null;
  net: number | null;
  tax: number | null;
  socialSecurity: number | null;
  otherPercentAmount: number | null;
  fixedAmount: number | null;
  totalDeductions: number | null;
  /** Total deductions as a share of gross, in %. */
  effectiveDeductionPercent: number | null;
  /** Hourly-mode breakdown (per day/week/month/year). */
  earnings: { daily: number; weekly: biweeklyNever; monthly: number; annual: number } | null;
  /** Period conversions for annualToPeriod / grossToNet display. */
  periodAmounts: { frequency: PaymentFrequency; amount: number }[] | null;
  /** Increase mode: old, amount, new, percentage difference. */
  increase: { old: number; amount: number; new: number; percent: number } | null;
  steps: string[];
  note?: string;
}

// Internal placeholder type to keep the shape honest (never used as a value).
type biweeklyNever = number;

export interface SalaryResultError {
  ok: false;
  error: SalaryError;
}

export type SalaryResult = SalaryResultOk | SalaryResultError;

export interface GrossToNetInput {
  amount: string;
  frequency: PaymentFrequency;
  deductions: Deductions;
  /** Hours worked per week — used only to convert the amount to an hourly basis. */
  hoursPerWeek: string;
  /** Optional: annual working weeks (defaults to 52 via frequency table). */
}

export interface NetToGrossInput {
  net: string;
  frequency: PaymentFrequency;
  deductions: Deductions;
}

export interface HourlyInput {
  hourlyRate: string;
  hoursPerDay: string;
  daysPerWeek: string;
  weeksPerYear: string;
}

export interface AnnualInput {
  annual: string;
  frequency: PaymentFrequency;
  hoursPerWeek: string;
  daysPerWeek: string;
}

export interface IncreaseInput {
  current: string;
  percent: string;
  fixed: string;
}

function parseNum(raw: string): { value: number } | 'empty' | 'invalid' | 'negative' {
  const cleaned = raw.trim().replace(',', '.');
  if (cleaned === '') return 'empty';
  if (/^-/.test(cleaned)) return 'negative';
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return 'invalid';
  return { value: Number(cleaned) };
}

function baseError(value: { value: number } | 'empty' | 'invalid' | 'negative'): SalaryResultError | null {
  if (value === 'empty') return { ok: false, error: 'empty' };
  if (value === 'invalid') return { ok: false, error: 'invalid' };
  if (value === 'negative') return { ok: false, error: 'negativeValue' };
  return null;
}

function percentOrError(raw: string): { value: number } | SalaryResultError {
  const parsed = parseNum(raw === '' ? '0' : raw);
  const err = baseError(parsed);
  if (err) return err;
  const value = (parsed as { value: number }).value;
  if (value >= 100) return { ok: false as const, error: 'percentOver100' as const };
  return { value };
}

function sumPercentDeductions(d: Deductions): { tax: number; social: number; other: number; total: number } | SalaryResultError {
  const tax = percentOrError(d.taxPercent);
  if ('error' in tax) return tax;
  const social = percentOrError(d.socialSecurityPercent);
  if ('error' in social) return social;
  const other = percentOrError(d.otherPercent);
  if ('error' in other) return other;
  return { tax: tax.value, social: social.value, other: other.value, total: tax.value + social.value + other.value };
}

function fixedOrError(raw: string): { value: number } | SalaryResultError {
  const parsed = parseNum(raw === '' ? '0' : raw);
  const err = baseError(parsed);
  if (err) return err;
  return { value: (parsed as { value: number }).value };
}

const assumptionsNote =
  'Flat-percentage estimate with user-configured deductions. Real payroll may include progressive tax brackets, allowances, exemptions and jurisdiction-specific rules — this is not an official payroll calculation.';

/** Mode A: gross salary + deductions → net salary with full breakdown. */
export function grossToNet(input: GrossToNetInput): SalaryResult {
  const amountP = parseNum(input.amount);
  const errA = baseError(amountP);
  if (errA) return errA;
  const amount = (amountP as { value: number }).value;

  const percents = sumPercentDeductions(input.deductions);
  if ('error' in percents) return percents;
  const fixedP = fixedOrError(input.deductions.fixedAmount);
  if ('error' in fixedP) return fixedP;
  const fixed = (fixedP as { value: number }).value;

  const gross = amount;
  const tax = gross * (percents.tax / 100);
  const social = gross * (percents.social / 100);
  const otherPercentAmount = gross * (percents.other / 100);
  const totalDeductions = tax + social + otherPercentAmount + fixed;
  const net = gross - totalDeductions;
  const effective = gross > 0 ? (totalDeductions / gross) * 100 : 0;

  const notes: string[] = [];
  if (net < 0) notes.push(`The deductions exceed the gross salary by ${formatMoney(Math.abs(net), currencies[0])} — the net salary is negative, which cannot be paid as-is.`);

  return {
    ok: true,
    mode: 'grossToNet',
    gross,
    net,
    tax,
    socialSecurity: social,
    otherPercentAmount,
    fixedAmount: fixed,
    totalDeductions,
    effectiveDeductionPercent: effective,
    earnings: null,
    periodAmounts: null,
    increase: null,
    steps: [
      `Tax = ${formatPercent(percents.tax)} of ${formatMoney(gross, currencies[0])} = ${formatMoney(tax, currencies[0])}`,
      percents.social > 0 ? `Social security = ${formatPercent(percents.social)} = ${formatMoney(social, currencies[0])}` : '',
      percents.other > 0 ? `Other percentage deductions = ${formatPercent(percents.other)} = ${formatMoney(otherPercentAmount, currencies[0])}` : '',
      fixed > 0 ? `Fixed deductions = ${formatMoney(fixed, currencies[0])}` : '',
      `Total deductions = ${formatMoney(totalDeductions, currencies[0])} (${formatPercent(effective)} of gross)`,
      `Net = gross − deductions = ${formatMoney(gross, currencies[0])} − ${formatMoney(totalDeductions, currencies[0])} = ${formatMoney(net, currencies[0])}`,
    ].filter(Boolean),
    note: notes.length > 0 ? notes.join(' ') : undefined,
  };
}

/**
 * Mode B: desired net + deductions → required gross.
 * Gross = (net + fixed) ÷ (1 − totalPercent). Percentages ≥ 100 rejected.
 */
export function netToGross(input: NetToGrossInput): SalaryResult {
  const netP = parseNum(input.net);
  const errN = baseError(netP);
  if (errN) return errN;
  const net = (netP as { value: number }).value;

  const percents = sumPercentDeductions(input.deductions);
  if ('error' in percents) return percents;
  if (percents.total >= 100) return { ok: false, error: 'percentTotalOver100' };
  const fixedP = fixedOrError(input.deductions.fixedAmount);
  if ('error' in fixedP) return fixedP;
  const fixed = (fixedP as { value: number }).value;

  const denominator = 1 - percents.total / 100;
  const gross = (net + fixed) / denominator;
  const tax = gross * (percents.tax / 100);
  const social = gross * (percents.social / 100);
  const otherPercentAmount = gross * (percents.other / 100);
  const totalDeductions = tax + social + otherPercentAmount + fixed;
  const effective = gross > 0 ? (totalDeductions / gross) * 100 : 0;

  return {
    ok: true,
    mode: 'netToGross',
    gross,
    net,
    tax,
    socialSecurity: social,
    otherPercentAmount,
    fixedAmount: fixed,
    totalDeductions,
    effectiveDeductionPercent: effective,
    earnings: null,
    periodAmounts: null,
    increase: null,
    steps: [
      `Denominator = 1 − total % deductions = 1 − ${formatPercent(percents.total, 4)} = ${round(denominator, 6)}`,
      `Gross = (net + fixed deductions) ÷ denominator = (${formatMoney(net, currencies[0])} + ${formatMoney(fixed, currencies[0])}) ÷ ${round(denominator, 6)} = ${formatMoney(gross, currencies[0])}`,
      `Check: ${formatMoney(gross, currencies[0])} − ${formatMoney(totalDeductions, currencies[0])} in deductions = ${formatMoney(gross - totalDeductions, currencies[0])} net`,
    ],
    note: assumptionsNote,
  };
}

/** Mode C: hourly rate + schedule → daily/weekly/monthly/annual earnings. */
export function hourlySalary(input: HourlyInput): SalaryResult {
  const rateP = parseNum(input.hourlyRate);
  const errR = baseError(rateP);
  if (errR) return errR;
  const rate = (rateP as { value: number }).value;
  if (rate === 0) return { ok: false, error: 'nonPositiveRate' };

  const hP = parseNum(input.hoursPerDay === '' ? '0' : input.hoursPerDay);
  const errH = baseError(hP);
  if (errH) return errH;
  const hoursPerDay = (hP as { value: number }).value;

  const dP = parseNum(input.daysPerWeek === '' ? '0' : input.daysPerWeek);
  const errD = baseError(dP);
  if (errD) return errD;
  const daysPerWeek = (dP as { value: number }).value;

  const wP = parseNum(input.weeksPerYear === '' ? '0' : input.weeksPerYear);
  const errW = baseError(wP);
  if (errW) return errW;
  const weeksPerYear = (wP as { value: number }).value;

  if (hoursPerDay === 0 || daysPerWeek === 0 || weeksPerYear === 0) {
    return { ok: false, error: 'zeroHours' };
  }

  const daily = rate * hoursPerDay;
  const weekly = daily * daysPerWeek;
  const annual = weekly * weeksPerYear;
  // Monthly average: annual ÷ 12 — states the assumption that months are equal.
  const monthly = annual / 12;

  return {
    ok: true,
    mode: 'hourly',
    gross: annual,
    net: null,
    tax: null,
    socialSecurity: null,
    otherPercentAmount: null,
    fixedAmount: null,
    totalDeductions: null,
    effectiveDeductionPercent: null,
    earnings: { daily, weekly, monthly, annual },
    periodAmounts: null,
    increase: null,
    steps: [
      `Daily = rate × hours/day = ${formatMoney(rate, currencies[0])} × ${hoursPerDay} = ${formatMoney(daily, currencies[0])}`,
      `Weekly = daily × days/week = ${formatMoney(daily, currencies[0])} × ${daysPerWeek} = ${formatMoney(weekly, currencies[0])}`,
      `Annual = weekly × weeks/year = ${formatMoney(weekly, currencies[0])} × ${weeksPerYear} = ${formatMoney(annual, currencies[0])}`,
      `Monthly average = annual ÷ 12 (assumes every month is equal — actual months have different working days) = ${formatMoney(monthly, currencies[0])}`,
    ],
    note: 'Monthly earnings are an annual average, not a per-calendar-month payroll amount. No deductions are applied in this mode.',
  };
}

/** Mode D: annual salary → monthly/weekly/daily/hourly equivalents. */
export function annualToPeriod(input: AnnualInput): SalaryResult {
  const aP = parseNum(input.annual);
  const errA = baseError(aP);
  if (errA) return errA;
  const annual = (aP as { value: number }).value;

  const hP = parseNum(input.hoursPerWeek === '' ? '0' : input.hoursPerWeek);
  const errH = baseError(hP);
  if (errH) return errH;
  const hoursPerWeek = (hP as { value: number }).value;

  const dP = parseNum(input.daysPerWeek === '' ? '0' : input.daysPerWeek);
  const errD = baseError(dP);
  if (errD) return errD;
  const daysPerWeek = (dP as { value: number }).value;

  const monthly = annual / 12;
  const weekly = annual / 52;
  const biweekly = annual / 26;
  const twiceMonthly = annual / 24;
  const daily = daysPerWeek > 0 ? annual / (daysPerWeek * 52) : null;
  const hourly = hoursPerWeek > 0 ? annual / (hoursPerWeek * 52) : null;

  const steps = [
    `Monthly = annual ÷ 12 = ${formatMoney(monthly, currencies[0])}`,
    `Weekly = annual ÷ 52 = ${formatMoney(weekly, currencies[0])}`,
    `Biweekly = annual ÷ 26 — not the same as twice-monthly: annual ÷ 24 = ${formatMoney(twiceMonthly, currencies[0])}`,
    ...(daily !== null ? [`Daily = annual ÷ (${daysPerWeek} days/week × 52) = ${formatMoney(daily, currencies[0])}`] : []),
    ...(hourly !== null ? [`Hourly = annual ÷ (${hoursPerWeek} h/week × 52) = ${formatMoney(hourly, currencies[0])}`] : []),
  ];

  return {
    ok: true,
    mode: 'annualToPeriod',
    gross: annual,
    net: null,
    tax: null,
    socialSecurity: null,
    otherPercentAmount: null,
    fixedAmount: null,
    totalDeductions: null,
    effectiveDeductionPercent: null,
    earnings: null,
    periodAmounts: [
      { frequency: 'monthly', amount: monthly },
      { frequency: 'weekly', amount: weekly },
      { frequency: 'biweekly', amount: biweekly },
      { frequency: 'twiceMonthly', amount: twiceMonthly },
      ...(daily !== null ? [{ frequency: 'daily' as const, amount: daily }] : []),
      ...(hourly !== null ? [{ frequency: 'hourly' as const, amount: hourly }] : []),
    ],
    increase: null,
    steps,
    note: 'No deductions are applied in this mode — these are gross conversions of the same annual amount.',
  };
}

/** Mode E: current salary + % or fixed raise → new salary and difference. */
export function salaryIncrease(input: IncreaseInput): SalaryResult {
  const curP = parseNum(input.current);
  const errC = baseError(curP);
  if (errC) return errC;
  const current = (curP as { value: number }).value;

  const hasPercent = input.percent.trim() !== '';
  const hasFixed = input.fixed.trim() !== '';
  if (!hasPercent && !hasFixed) return { ok: false, error: 'empty' };

  let percent = 0;
  let fixed = 0;
  if (hasPercent) {
    const pP = percentOrError(input.percent);
    if ('error' in pP) return pP;
    percent = (pP as { value: number }).value;
  }
  if (hasFixed) {
    const fP = fixedOrError(input.fixed);
    if ('error' in fP) return fP;
    fixed = (fP as { value: number }).value;
  }

  const amount = current * (percent / 100) + fixed;
  const newSalary = current + amount;
  const percentDifference = current > 0 ? (amount / current) * 100 : 0;

  return {
    ok: true,
    mode: 'increase',
    gross: current,
    net: null,
    tax: null,
    socialSecurity: null,
    otherPercentAmount: null,
    fixedAmount: null,
    totalDeductions: null,
    effectiveDeductionPercent: null,
    earnings: null,
    periodAmounts: null,
    increase: { old: current, amount, new: newSalary, percent: percentDifference },
    steps: [
      hasPercent ? `Percentage increase = ${formatPercent(percent)} of ${formatMoney(current, currencies[0])} = ${formatMoney(current * (percent / 100), currencies[0])}` : '',
      hasFixed ? `Fixed increase = ${formatMoney(fixed, currencies[0])}` : '',
      `New salary = ${formatMoney(current, currencies[0])} + ${formatMoney(amount, currencies[0])} = ${formatMoney(newSalary, currencies[0])}`,
      `Percentage difference = ${formatPercent(percentDifference)}`,
    ].filter(Boolean),
    note: hasPercent && hasFixed ? 'Both a percentage and a fixed increase were applied and added together.' : undefined,
  };
}

/** Convenience: convert one amount between payment frequencies (gross maths only). */
export function convertFrequency(amount: number, from: PaymentFrequency, to: PaymentFrequency): number {
  const annual = amount * periodsPerYear(from);
  return annual / periodsPerYear(to);
}

export { currencies, formatMoney, formatPercent, round };
export type { Currency };
