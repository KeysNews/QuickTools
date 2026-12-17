/**
 * Simple interest calculator — 5 modes solving I = P × r × t.
 * Interest is always computed on the original principal, never on
 * accumulated interest. Time conversions use one documented convention:
 * years as entered, months ÷ 12, days ÷ 365.
 */
import { currencies, formatMoney, formatPercent, round, type Currency } from './profitMarginCalc';

export type SimpleMode = 'interest' | 'finalAmount' | 'principal' | 'rate' | 'duration';

export interface SimpleModeInfo {
  label: string;
  question: string;
}

export const simpleModes: Record<SimpleMode, SimpleModeInfo> = {
  interest: { label: 'Simple interest', question: 'How much interest does this earn or cost?' },
  finalAmount: { label: 'Final amount', question: 'What is the final amount after simple interest?' },
  principal: { label: 'Principal', question: 'What principal produces this final amount?' },
  rate: { label: 'Interest rate', question: 'What annual rate produces this growth?' },
  duration: { label: 'Duration', question: 'How long until reaching this final amount?' },
};

export type DurationUnit = 'years' | 'months' | 'days';

export const durationUnits: { id: DurationUnit; label: string }[] = [
  { id: 'years', label: 'Years' },
  { id: 'months', label: 'Months' },
  { id: 'days', label: 'Days' },
];

/** Day-count convention: months are 1/12 of a year, days are 1/365 of a year. */
export function toYears(value: number, unit: DurationUnit): number {
  if (unit === 'months') return value / 12;
  if (unit === 'days') return value / 365;
  return value;
}

export type SimpleError =
  | 'empty'
  | 'invalid'
  | 'negativeValue'
  | 'zeroPrincipal'
  | 'zeroDuration'
  | 'zeroRate'
  | 'nonPositiveDenominator';

export const simpleErrorMessages: Record<SimpleError, string> = {
  empty: 'Enter a value in every required field to calculate.',
  invalid: 'One of the values is not a valid number. Use digits, an optional decimal point or comma.',
  negativeValue: 'Principal, rate and duration cannot be negative.',
  zeroPrincipal: 'The principal must be greater than 0 to derive a rate or duration.',
  zeroDuration: 'The duration must be greater than 0 to derive a rate. With a duration of 0, no interest accrues.',
  zeroRate: 'The interest rate must be greater than 0 to derive a duration. At 0% the balance never grows.',
  nonPositiveDenominator: 'This combination gives a denominator of zero or less — the inputs are inconsistent (e.g. a final amount that implies negative growth on a positive principal).',
};

export interface SimpleResultOk {
  ok: true;
  /** Missing in the solved-mode output when not applicable (e.g. null for the unknown being solved). */
  principal: number | null;
  rate: number | null;
  /** Duration in years, plus the original unit/value when provided. */
  years: number | null;
  interest: number | null;
  finalAmount: number | null;
  /** Human-readable formula trace for the UI. */
  steps: string[];
  note?: string;
}

export interface SimpleResultError {
  ok: false;
  error: SimpleError;
}

export type SimpleResult = SimpleResultOk | SimpleResultError;

export interface SimpleInput {
  principal: string;
  rate: string;
  durationValue: string;
  durationUnit: DurationUnit;
  finalAmount: string;
}

function parseNum(raw: string): { value: number } | 'empty' | 'invalid' | 'negative' {
  const cleaned = raw.trim().replace(',', '.');
  if (cleaned === '') return 'empty';
  if (/^-/.test(cleaned)) return 'negative';
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return 'invalid';
  return { value: Number(cleaned) };
}

function baseError(value: { value: number } | 'empty' | 'invalid' | 'negative'): SimpleResultError | null {
  if (value === 'empty') return { ok: false, error: 'empty' };
  if (value === 'invalid') return { ok: false, error: 'invalid' };
  if (value === 'negative') return { ok: false, error: 'negativeValue' };
  return null;
}

/** Mode A: I = P × r × t, final amount A = P + I. */
export function calcSimpleInterest(input: SimpleInput): SimpleResult {
  const pP = parseNum(input.principal);
  const errP = baseError(pP);
  if (errP) return errP;
  const principal = (pP as { value: number }).value;

  const rP = parseNum(input.rate);
  const errR = baseError(rP);
  if (errR) return errR;
  const rate = (rP as { value: number }).value;

  const dP = parseNum(input.durationValue);
  const errD = baseError(dP);
  if (errD) return errD;
  const durationValue = (dP as { value: number }).value;
  const years = toYears(durationValue, input.durationUnit);

  const interest = principal * (rate / 100) * years;
  const finalAmount = principal + interest;
  const unit = durationUnits.find((u) => u.id === input.durationUnit)!.label.toLowerCase();
  return {
    ok: true,
    principal,
    rate,
    years,
    interest,
    finalAmount,
    steps: [
      `Time in years = ${durationValue} ${unit} = ${round(years, 6)} years.`,
      `Interest = P × r × t = ${formatMoney(principal, currencies[0])} × ${rate / 100} × ${round(years, 6)} = ${formatMoney(interest, currencies[0])}`,
      `Final amount = principal + interest = ${formatMoney(finalAmount, currencies[0])}`,
    ],
    note: interest === 0 ? 'With a rate of 0% or a duration of 0, the interest is 0 and the final amount equals the principal.' : undefined,
  };
}

/** Mode B: A = P × (1 + r × t) — same math as Mode A with the amount highlighted. */
export function calcFinalAmount(input: SimpleInput): SimpleResult {
  return calcSimpleInterest(input);
}

/** Mode C: P = A ÷ (1 + r × t). Denominator must be positive. */
export function calcPrincipalFromAmount(input: SimpleInput): SimpleResult {
  const aP = parseNum(input.finalAmount);
  const errA = baseError(aP);
  if (errA) return errA;
  const finalAmount = (aP as { value: number }).value;

  const rP = parseNum(input.rate);
  const errR = baseError(rP);
  if (errR) return errR;
  const rate = (rP as { value: number }).value;

  const dP = parseNum(input.durationValue);
  const errD = baseError(dP);
  if (errD) return errD;
  const durationValue = (dP as { value: number }).value;
  const years = toYears(durationValue, input.durationUnit);

  const denominator = 1 + (rate / 100) * years;
  if (denominator <= 0) return { ok: false, error: 'nonPositiveDenominator' };

  const principal = finalAmount / denominator;
  const interest = finalAmount - principal;
  const unit = durationUnits.find((u) => u.id === input.durationUnit)!.label.toLowerCase();
  return {
    ok: true,
    principal,
    rate,
    years,
    interest,
    finalAmount,
    steps: [
      `Denominator = 1 + r × t = 1 + ${rate / 100} × ${round(years, 6)} = ${round(denominator, 8)}`,
      `Principal = A ÷ denominator = ${formatMoney(finalAmount, currencies[0])} ÷ ${round(denominator, 8)} = ${formatMoney(principal, currencies[0])}`,
      `That means ${formatMoney(interest, currencies[0])} of the final amount is interest.`,
    ],
  };
}

/** Mode D: r = (A − P) ÷ (P × t), returned as a percentage. */
export function calcRate(input: SimpleInput): SimpleResult {
  const pP = parseNum(input.principal);
  const errP = baseError(pP);
  if (errP) return errP;
  const principal = (pP as { value: number }).value;
  if (principal === 0) return { ok: false, error: 'zeroPrincipal' };

  const aP = parseNum(input.finalAmount);
  const errA = baseError(aP);
  if (errA) return errA;
  const finalAmount = (aP as { value: number }).value;

  const dP = parseNum(input.durationValue);
  const errD = baseError(dP);
  if (errD) return errD;
  const durationValue = (dP as { value: number }).value;
  if (durationValue === 0) return { ok: false, error: 'zeroDuration' };
  const years = toYears(durationValue, input.durationUnit);

  const rate = ((finalAmount - principal) / (principal * years)) * 100;
  if (rate < 0) return { ok: false, error: 'nonPositiveDenominator' };
  const unit = durationUnits.find((u) => u.id === input.durationUnit)!.label.toLowerCase();
  return {
    ok: true,
    principal,
    rate,
    years,
    interest: finalAmount - principal,
    finalAmount,
    steps: [
      `Interest = A − P = ${formatMoney(finalAmount, currencies[0])} − ${formatMoney(principal, currencies[0])} = ${formatMoney(finalAmount - principal, currencies[0])}`,
      `Rate = interest ÷ (P × t) = ${formatMoney(finalAmount - principal, currencies[0])} ÷ (${formatMoney(principal, currencies[0])} × ${round(years, 6)}) = ${formatPercent(rate)} per year`,
    ],
    note: finalAmount < principal ? 'The final amount is below the principal — the rate comes out negative, which simple interest models do not support here.' : undefined,
  };
}

/** Mode E: t = (A − P) ÷ (P × r). Rejects zero rate and non-positive denominators. */
export function calcDuration(input: SimpleInput): SimpleResult {
  const pP = parseNum(input.principal);
  const errP = baseError(pP);
  if (errP) return errP;
  const principal = (pP as { value: number }).value;
  if (principal === 0) return { ok: false, error: 'zeroPrincipal' };

  const aP = parseNum(input.finalAmount);
  const errA = baseError(aP);
  if (errA) return errA;
  const finalAmount = (aP as { value: number }).value;

  const rP = parseNum(input.rate);
  const errR = baseError(rP);
  if (errR) return errR;
  const rate = (rP as { value: number }).value;
  if (rate === 0) return { ok: false, error: 'zeroRate' };

  const years = (finalAmount - principal) / (principal * (rate / 100));
  if (!Number.isFinite(years)) return { ok: false, error: 'nonPositiveDenominator' };
  if (years < 0) return { ok: false, error: 'nonPositiveDenominator' };
  if (years === 0) {
    return {
      ok: true,
      principal,
      rate,
      years: 0,
      interest: 0,
      finalAmount,
      steps: [`A − P = 0 — the final amount equals the principal, so there is nothing for interest to accrue.`],
      note: 'The final amount equals the principal, so the required duration is 0.',
    };
  }

  // Convert the solved years back into all three units for display.
  const steps = [
    `Interest needed = A − P = ${formatMoney(finalAmount, currencies[0])} − ${formatMoney(principal, currencies[0])} = ${formatMoney(finalAmount - principal, currencies[0])}`,
    `Time = interest ÷ (P × r) = ${formatMoney(finalAmount - principal, currencies[0])} ÷ (${formatMoney(principal, currencies[0])} × ${rate / 100}) = ${round(years, 6)} years`,
    `That is about ${round(years * 12, 2)} months or ${round(years * 365, 0)} days.`,
  ];
  return {
    ok: true,
    principal,
    rate,
    years,
    interest: finalAmount - principal,
    finalAmount,
    steps,
  };
}

export { currencies, formatMoney, formatPercent, round };
export type { Currency };
