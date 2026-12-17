/**
 * Loan calculator — fixed-rate amortizing loan model.
 * Four modes: repayment, total interest, affordability, loan term.
 * All amounts run through a real amortization schedule so displayed totals
 * and the schedule always agree (final payment absorbs rounding).
 */
import { currencies, formatMoney, formatPercent, round, type Currency } from './profitMarginCalc';

export type LoanMode = 'repayment' | 'totalInterest' | 'affordability' | 'loanTerm';

export interface LoanModeInfo {
  label: string;
  question: string;
}

export const loanModes: Record<LoanMode, LoanModeInfo> = {
  repayment: {
    label: 'Loan repayment',
    question: 'What is the periodic payment for this loan?',
  },
  totalInterest: {
    label: 'Total interest',
    question: 'How much interest does this loan cost in total?',
  },
  affordability: {
    label: 'Loan affordability',
    question: 'How much can I borrow for a given periodic budget?',
  },
  loanTerm: {
    label: 'Loan term',
    question: 'How long does it take to repay this loan?',
  },
};

export type PaymentFrequency = 'monthly' | 'quarterly' | 'annually';

export const paymentFrequencies: { id: PaymentFrequency; label: string; perYear: number }[] = [
  { id: 'monthly', label: 'Monthly', perYear: 12 },
  { id: 'quarterly', label: 'Quarterly', perYear: 4 },
  { id: 'annually', label: 'Annually', perYear: 1 },
];

export function periodsPerYear(freq: PaymentFrequency): number {
  return paymentFrequencies.find((f) => f.id === freq)!.perYear;
}

export type TermUnit = 'months' | 'years';

export type LoanError =
  | 'empty'
  | 'invalid'
  | 'negativeValue'
  | 'nonPositiveTerm'
  | 'nonPositivePayment'
  | 'insufficientPayment'
  | 'tooManyPayments';

export const loanErrorMessages: Record<LoanError, string> = {
  empty: 'Enter a value in every field to calculate.',
  invalid: 'One of the values is not a valid number. Use digits, an optional decimal point or comma.',
  negativeValue: 'Loan amounts, rates, payments and fees cannot be negative.',
  nonPositiveTerm: 'The loan term must be greater than zero.',
  nonPositivePayment: 'The periodic payment must be greater than zero.',
  insufficientPayment:
    'This payment cannot amortize the loan: it does not even cover the interest charged each period, so the balance would keep growing. Increase the payment to repay the loan.',
  tooManyPayments: 'This loan would need more than 10,000 payments. Increase the payment or shorten the term.',
};

/**
 * Parses an amount, distinguishing empty / invalid / negative so the UI can
 * show an accurate message. Accepts ',' as a decimal separator.
 */
export function parseAmount(raw: string): { value: number } | 'empty' | 'invalid' | 'negative' {
  const cleaned = raw.trim().replace(',', '.');
  if (cleaned === '') return 'empty';
  if (/^-/.test(cleaned)) return 'negative';
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return 'invalid';
  return { value: Number(cleaned) };
}

export const MAX_PAYMENTS = 10000;

export interface ScheduleRow {
  /** 1-based payment number. */
  index: number;
  payment: number;
  principalPart: number;
  interestPart: number;
  balance: number;
  /** Payment date, when a start date is provided. */
  date?: string;
}

export function addPeriods(start: Date, count: number, freq: PaymentFrequency): Date {
  const d = new Date(start.getTime());
  const months = count * (12 / periodsPerYear(freq));
  d.setMonth(d.getMonth() + months);
  return d;
}

export interface LoanResultOk {
  ok: true;
  /** Principal (borrowed amount, or max borrowable in affordability mode). */
  principal: number;
  /** Periodic payment (input in loanTerm mode, result otherwise). */
  payment: number;
  rate: number;
  frequency: PaymentFrequency;
  /** Total number of payments (may be fractional before schedule rounding). */
  numPayments: number;
  /** Interest-only periodic rate. */
  periodicRate: number;
  totalRepaid: number;
  totalInterest: number;
  /** One-off fees, reported separately — never mixed into interest. */
  fees: number;
  /** Total cost of the loan: repayments + fees. */
  totalCostOfLoan: number;
  schedule: ScheduleRow[];
  steps: string[];
  note?: string;
}

export interface LoanResultError {
  ok: false;
  error: LoanError;
}

export type LoanResult = LoanResultOk | LoanResultError;

export interface LoanInput {
  principal: string;
  annualRate: string;
  termValue: string;
  termUnit: TermUnit;
  payment: string;
  frequency: PaymentFrequency;
  /** One-off fees (arrangement, admin...). Reported separately, excluded from interest. */
  fees: string;
}

function buildSchedule(
  principal: number,
  periodicRate: number,
  payment: number,
  n: number,
  freq: PaymentFrequency,
  startDate: Date | null,
): ScheduleRow[] {
  const rows: ScheduleRow[] = [];
  let balance = principal;
  const total = Math.ceil(n - 1e-9);
  for (let i = 1; i <= total; i++) {
    const interest = balance * periodicRate;
    let principalPart = payment - interest;
    let paid = payment;
    const isLast = i === total;
    if (isLast || principalPart > balance - 1e-9) {
      // Final payment absorbs rounding so the balance lands exactly on 0.
      principalPart = balance;
      paid = balance + interest;
    }
    balance = round(balance - principalPart, 10);
    if (balance < 1e-6) balance = 0;
    const row: ScheduleRow = { index: i, payment: paid, principalPart, interestPart: interest, balance };
    if (startDate) row.date = addPeriods(startDate, i, freq).toISOString().slice(0, 10);
    rows.push(row);
    if (balance === 0) break;
  }
  return rows;
}

function summarize(
  principal: number,
  payment: number,
  rate: number,
  freq: PaymentFrequency,
  numPayments: number,
  periodicRate: number,
  fees: number,
  schedule: ScheduleRow[],
  steps: string[],
  note?: string,
): LoanResultOk {
  const totalRepaid = schedule.reduce((s, r) => s + r.payment, 0);
  const totalInterest = schedule.reduce((s, r) => s + r.interestPart, 0);
  return {
    ok: true,
    principal,
    payment,
    rate,
    frequency: freq,
    numPayments,
    periodicRate,
    totalRepaid,
    totalInterest,
    fees,
    totalCostOfLoan: totalRepaid + fees,
    schedule,
    steps,
    note,
  };
}

function baseError(
  value: { value: number } | 'empty' | 'invalid' | 'negative',
): LoanResultError | null {
  if (value === 'empty') return { ok: false, error: 'empty' };
  if (value === 'negative') return { ok: false, error: 'negativeValue' };
  if (value === 'invalid') return { ok: false, error: 'invalid' };
  return null;
}

/** Converts term + unit + frequency into the total number of payments. */
export function termToPayments(termValue: number, unit: TermUnit, freq: PaymentFrequency): number {
  const totalMonths = unit === 'years' ? termValue * 12 : termValue;
  return totalMonths / (12 / periodsPerYear(freq));
}

function validateRate(raw: string): { value: number } | LoanResultError {
  const parsed = parseAmount(raw);
  const err = baseError(parsed);
  if (err) return err;
  return { value: (parsed as { value: number }).value };
}

/**
 * Mode A & B: principal + rate + term → periodic payment, totals and schedule.
 * Mode B reuses the same math with the interest highlighted by the UI.
 */
export function calcRepayment(input: LoanInput, mode: LoanMode = 'repayment'): LoanResult {
  const principalP = parseAmount(input.principal);
  const errP = baseError(principalP);
  if (errP) return errP;
  const principal = (principalP as { value: number }).value;

  const rateR = validateRate(input.annualRate);
  if (!('value' in rateR)) return rateR;
  const rate = rateR.value;

  const termP = parseAmount(input.termValue);
  const errT = baseError(termP);
  if (errT) return errT;
  const termValue = (termP as { value: number }).value;
  if (termValue <= 0) return { ok: false, error: 'nonPositiveTerm' };

  const feesP = parseAmount(input.fees === '' ? '0' : input.fees);
  const errF = baseError(feesP);
  if (errF) return errF;
  const fees = (feesP as { value: number }).value;

  const m = periodsPerYear(input.frequency);
  const periodicRate = rate / 100 / m;
  const n = termToPayments(termValue, input.termUnit, input.frequency);
  if (n <= 0) return { ok: false, error: 'nonPositiveTerm' };
  if (n > MAX_PAYMENTS) return { ok: false, error: 'tooManyPayments' };

  const payment =
    periodicRate === 0 ? principal / n : (principal * periodicRate) / (1 - (1 + periodicRate) ** -n);

  const schedule = buildSchedule(principal, periodicRate, payment, n, input.frequency, null);
  const steps = [
    `Periodic rate = ${rate}% ÷ ${m} = ${round(periodicRate * 100, 6)}% per payment period.`,
    periodicRate === 0
      ? `Zero interest: payment = principal ÷ number of payments = ${formatMoney(principal, currencies[0])} ÷ ${n}.`
      : `Payment = P × r ÷ (1 − (1 + r)^−n) = ${formatMoney(principal, currencies[0])} × ${round(periodicRate, 8)} ÷ (1 − (1 + ${round(periodicRate, 8)})^−${round(n, 4)}).`,
    `The loan is repaid in ${schedule.length} payment${schedule.length === 1 ? '' : 's'}.`,
  ];
  const note =
    mode === 'totalInterest'
      ? 'Total interest is everything paid above the borrowed amount — it excludes any fees entered separately.'
      : undefined;
  return summarize(principal, payment, rate, input.frequency, n, periodicRate, fees, schedule, steps, note);
}

/**
 * Mode C: affordable periodic payment + rate + term → maximum borrowable principal.
 */
export function calcAffordability(input: LoanInput): LoanResult {
  const paymentP = parseAmount(input.payment);
  const errPay = baseError(paymentP);
  if (errPay) return errPay;
  const payment = (paymentP as { value: number }).value;
  if (payment <= 0) return { ok: false, error: 'nonPositivePayment' };

  const rateR = validateRate(input.annualRate);
  if (!('value' in rateR)) return rateR;
  const rate = rateR.value;

  const termP = parseAmount(input.termValue);
  const errT = baseError(termP);
  if (errT) return errT;
  const termValue = (termP as { value: number }).value;
  if (termValue <= 0) return { ok: false, error: 'nonPositiveTerm' };

  const feesP = parseAmount(input.fees === '' ? '0' : input.fees);
  const errF = baseError(feesP);
  if (errF) return errF;
  const fees = (feesP as { value: number }).value;

  const m = periodsPerYear(input.frequency);
  const periodicRate = rate / 100 / m;
  const n = termToPayments(termValue, input.termUnit, input.frequency);
  if (n <= 0) return { ok: false, error: 'nonPositiveTerm' };
  if (n > MAX_PAYMENTS) return { ok: false, error: 'tooManyPayments' };

  const principal =
    periodicRate === 0
      ? payment * n
      : (payment * (1 - (1 + periodicRate) ** -n)) / periodicRate;

  const schedule = buildSchedule(principal, periodicRate, payment, n, input.frequency, null);
  const steps = [
    `Periodic rate = ${rate}% ÷ ${m} = ${round(periodicRate * 100, 6)}% per payment period.`,
    periodicRate === 0
      ? `Zero interest: principal = payment × number of payments = ${formatMoney(payment, currencies[0])} × ${n}.`
      : `Principal = payment × (1 − (1 + r)^−n) ÷ r with r = ${round(periodicRate, 8)} and n = ${round(n, 4)}.`,
  ];
  return summarize(principal, payment, rate, input.frequency, n, periodicRate, fees, schedule, steps);
}

/**
 * Mode D: principal + periodic payment + rate → number of payments needed.
 * Rejects payments that cannot cover the periodic interest.
 */
export function calcLoanTerm(input: LoanInput): LoanResult {
  const principalP = parseAmount(input.principal);
  const errP = baseError(principalP);
  if (errP) return errP;
  const principal = (principalP as { value: number }).value;

  const paymentP = parseAmount(input.payment);
  const errPay = baseError(paymentP);
  if (errPay) return errPay;
  const payment = (paymentP as { value: number }).value;
  if (payment <= 0) return { ok: false, error: 'nonPositivePayment' };

  const rateR = validateRate(input.annualRate);
  if (!('value' in rateR)) return rateR;
  const rate = rateR.value;

  const feesP = parseAmount(input.fees === '' ? '0' : input.fees);
  const errF = baseError(feesP);
  if (errF) return errF;
  const fees = (feesP as { value: number }).value;

  const m = periodsPerYear(input.frequency);
  const periodicRate = rate / 100 / m;

  if (principal === 0) {
    const schedule: ScheduleRow[] = [];
    return summarize(
      0, payment, rate, input.frequency, 0, periodicRate, fees, schedule,
      ['The loan amount is 0 — there is nothing to repay.'],
      'A loan of 0 needs no payments.',
    );
  }

  let n: number;
  if (periodicRate === 0) {
    n = principal / payment;
  } else {
    const base = 1 - (principal * periodicRate) / payment;
    if (base <= 0) return { ok: false, error: 'insufficientPayment' };
    n = -Math.log(base) / Math.log(1 + periodicRate);
  }
  if (!Number.isFinite(n) || n <= 0) return { ok: false, error: 'insufficientPayment' };
  if (n > MAX_PAYMENTS) return { ok: false, error: 'tooManyPayments' };

  const schedule = buildSchedule(principal, periodicRate, payment, n, input.frequency, null);
  const steps = [
    `Periodic rate = ${rate}% ÷ ${m} = ${round(periodicRate * 100, 6)}% per payment period.`,
    periodicRate === 0
      ? `Zero interest: number of payments = principal ÷ payment = ${formatMoney(principal, currencies[0])} ÷ ${formatMoney(payment, currencies[0])}.`
      : `n = −ln(1 − P×r÷payment) ÷ ln(1 + r) with P×r = ${formatMoney(principal * periodicRate, currencies[0])} interest per period.`,
  ];
  const note = periodicRate > 0
    ? 'A payment only slightly above the periodic interest stretches the loan over many payments.'
    : undefined;
  return summarize(principal, payment, rate, input.frequency, n, periodicRate, fees, schedule, steps, note);
}

/** CSV export of the amortization schedule — real data from the computed rows. */
export function scheduleToCsv(schedule: ScheduleRow[], includeDates: boolean): string {
  const header = includeDates
    ? 'Payment,Date,Payment amount,Principal,Interest,Remaining balance'
    : 'Payment,Payment amount,Principal,Interest,Remaining balance';
  const lines = schedule.map((r) => {
    const cells = [r.index, ...(includeDates ? [r.date ?? ''] : []), r.payment.toFixed(2), r.principalPart.toFixed(2), r.interestPart.toFixed(2), r.balance.toFixed(2)];
    return cells.join(',');
  });
  return [header, ...lines].join('\n');
}

export { currencies, formatMoney, formatPercent, round };
export type { Currency };
