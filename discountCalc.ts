export type DiscountMode = 'finalPrice' | 'discountAmount' | 'discountPercent' | 'compare' | 'successive';

export interface DiscountModeInfo {
  label: string;
  question: string;
}

export const discountModes: Record<DiscountMode, DiscountModeInfo> = {
  finalPrice: { label: 'Discounted price', question: 'What is the final price after a discount?' },
  discountAmount: { label: 'Discount amount', question: 'How much money is the discount worth?' },
  discountPercent: { label: 'Discount percentage', question: 'What percentage off is the discounted price?' },
  compare: { label: 'Compare two prices', question: 'Is the new price cheaper or more expensive?' },
  successive: { label: 'Successive discounts', question: 'What do two or more discounts in a row really give?' },
};

export interface Currency {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
}

export const currencies: Currency[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2 },
  { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2 },
  { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2 },
  { code: 'AOA', symbol: 'Kz', name: 'Angolan Kwanza', decimals: 2 },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', decimals: 2 },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', decimals: 2 },
];

export type MoneyError = 'empty' | 'invalid' | 'negativePrice' | 'negativePercent' | 'percentOver100' | 'zeroOriginal';

export const moneyErrorMessages: Record<MoneyError, string> = {
  empty: 'Fill in all fields to calculate.',
  invalid: 'Please enter valid numbers (decimals are allowed).',
  negativePrice: 'Prices cannot be negative.',
  negativePercent: 'Discount percentages cannot be below 0%.',
  percentOver100: 'A discount cannot exceed 100% — that would turn the price negative.',
  zeroOriginal: 'The original price must be greater than 0 for this calculation.',
};

export interface MoneyResult {
  finalPrice: number;
  savings: number;
  original: number;
  percent: number;
}

export interface CompareResult {
  difference: number;
  percent: number;
  verdict: 'cheaper' | 'moreExpensive' | 'same';
}

export interface SuccessiveStep {
  priceBefore: number;
  discountPercent: number;
  discountAmount: number;
  priceAfter: number;
}

export interface SuccessiveResult {
  steps: SuccessiveStep[];
  finalPrice: number;
  totalSavings: number;
  effectivePercent: number;
  naivePercent: number;
}

export type DiscountCalcResult =
  | { ok: true; money?: MoneyResult; compare?: CompareResult; successive?: SuccessiveResult }
  | { ok: false; error: MoneyError };

function parseNum(s: string): number | null {
  const t = s.trim().replace(/,/g, '.').replace(/\s/g, '');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function formatMoney(n: number, currency: Currency): string {
  if (!Number.isFinite(n)) return '—';
  // Round-half-away-from-zero at currency precision avoids float display artifacts like 7.199999...
  const factor = 10 ** currency.decimals;
  const rounded = Math.round((n + Number.EPSILON) * factor) / factor;
  return `${currency.symbol}${rounded.toLocaleString('en-US', { minimumFractionDigits: currency.decimals, maximumFractionDigits: currency.decimals })}`;
}

export function formatPercent(n: number, decimals = 2): string {
  const rounded = Math.round((n + Number.EPSILON) * 10 ** decimals) / 10 ** decimals;
  return `${rounded.toLocaleString('en-US', { maximumFractionDigits: decimals })}%`;
}

function validatePrice(raw: string): { ok: true; value: number } | { ok: false; error: MoneyError } {
  const n = parseNum(raw);
  if (raw.trim() === '') return { ok: false, error: 'empty' };
  if (n === null) return { ok: false, error: 'invalid' };
  if (n < 0) return { ok: false, error: 'negativePrice' };
  return { ok: true, value: n };
}

function validatePercent(raw: string): { ok: true; value: number } | { ok: false; error: MoneyError } {
  const n = parseNum(raw);
  if (raw.trim() === '') return { ok: false, error: 'empty' };
  if (n === null) return { ok: false, error: 'invalid' };
  if (n < 0) return { ok: false, error: 'negativePercent' };
  if (n > 100) return { ok: false, error: 'percentOver100' };
  return { ok: true, value: n };
}

export function calcFinalPrice(originalRaw: string, percentRaw: string): DiscountCalcResult {
  const p = validatePrice(originalRaw);
  if (!p.ok) return p;
  const d = validatePercent(percentRaw);
  if (!d.ok) return d;
  const savings = p.value * (d.value / 100);
  return { ok: true, money: { finalPrice: p.value - savings, savings, original: p.value, percent: d.value } };
}

export function calcDiscountPercent(originalRaw: string, discountedRaw: string): DiscountCalcResult {
  const o = validatePrice(originalRaw);
  if (!o.ok) return o;
  const dd = validatePrice(discountedRaw);
  if (!dd.ok) return dd;
  if (o.value === 0) {
    if (dd.value === 0) return { ok: false, error: 'zeroOriginal' };
    return { ok: false, error: 'zeroOriginal' };
  }
  const savings = o.value - dd.value;
  return { ok: true, money: { finalPrice: dd.value, savings: Math.max(0, savings), original: o.value, percent: (savings / o.value) * 100 } };
}

export function comparePrices(originalRaw: string, newRaw: string): DiscountCalcResult {
  const o = validatePrice(originalRaw);
  if (!o.ok) return o;
  const n = validatePrice(newRaw);
  if (!n.ok) return n;
  const difference = n.value - o.value;
  if (o.value === 0) {
    if (difference === 0) return { ok: true, compare: { difference: 0, percent: 0, verdict: 'same' } };
    return { ok: false, error: 'zeroOriginal' };
  }
  const percent = (difference / o.value) * 100;
  return {
    ok: true,
    compare: {
      difference: Math.abs(difference),
      percent: Math.abs(percent),
      verdict: difference < 0 ? 'cheaper' : difference > 0 ? 'moreExpensive' : 'same',
    },
  };
}

export function calcSuccessive(originalRaw: string, percents: string[]): DiscountCalcResult {
  const o = validatePrice(originalRaw);
  if (!o.ok) return o;
  if (o.value === 0) return { ok: false, error: 'zeroOriginal' };
  const cleaned = percents.filter((p) => p.trim() !== '');
  if (cleaned.length === 0) return { ok: false, error: 'empty' };
  const values: number[] = [];
  for (const raw of cleaned) {
    const d = validatePercent(raw);
    if (!d.ok) return d;
    values.push(d.value);
  }
  const steps: SuccessiveStep[] = [];
  let price = o.value;
  for (const pct of values) {
    const amount = price * (pct / 100);
    steps.push({ priceBefore: price, discountPercent: pct, discountAmount: amount, priceAfter: price - amount });
    price -= amount;
  }
  const totalSavings = o.value - price;
  return {
    ok: true,
    successive: {
      steps,
      finalPrice: price,
      totalSavings,
      // Round the effective percentage at display precision to avoid float noise (27.9999…).
      effectivePercent: Math.round((totalSavings / o.value) * 100 * 1e6) / 1e6,
      naivePercent: values.reduce((s, v) => s + v, 0),
    },
  };
}
