/**
 * VAT calculation logic — 4 modes: add VAT, remove VAT, VAT amount, VAT rate.
 * Currencies affect formatting only; no conversion, no hardcoded jurisdictional rates.
 */

export type VatMode = 'add' | 'remove' | 'amount' | 'rate';

export interface VatModeInfo {
  label: string;
  question: string;
}

export const vatModes: Record<VatMode, VatModeInfo> = {
  add: {
    label: 'Add VAT',
    question: 'What will the price be with VAT added?',
  },
  remove: {
    label: 'Remove VAT',
    question: 'What is the net price behind a VAT-inclusive price?',
  },
  amount: {
    label: 'VAT amount',
    question: 'How much VAT is charged on a net price?',
  },
  rate: {
    label: 'VAT rate',
    question: 'What VAT rate separates these two prices?',
  },
};

export interface Currency {
  code: string;
  name: string;
  symbol: string;
}

export const currencies: Currency[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'AOA', name: 'Angolan Kwanza', symbol: 'Kz' },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
];

export type VatError =
  | 'empty'
  | 'invalid'
  | 'negativePrice'
  | 'negativeRate'
  | 'rateOver100'
  | 'zeroNet'
  | 'grossLowerThanNet'
  | 'negativeResult';

export const vatErrorMessages: Record<VatError, string> = {
  empty: 'Enter a value in every field to calculate.',
  invalid: 'One of the values is not a valid number. Use digits, an optional decimal point or comma.',
  negativePrice: 'Prices cannot be negative. Enter 0 or a positive amount.',
  negativeRate: 'The VAT rate cannot be negative.',
  rateOver100: 'A VAT rate above 100% is not valid for these calculations.',
  zeroNet: 'The net price must be greater than 0 to derive a VAT rate from two prices.',
  grossLowerThanNet: 'The gross price cannot be lower than the net price — VAT always increases a price.',
  negativeResult: 'The VAT-inclusive price cannot be lower than 0.',
};

/** Accepts both '.' and ',' as decimal separators. */
export function parseNum(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (cleaned === '') return null;
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** Rounds half-away-from-zero to `decimals`, eliminating float artifacts. */
export function round(n: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((n + Number.EPSILON) * factor) / factor;
}

export function formatMoney(n: number, currency: Currency, decimals = 2): string {
  const r = round(n, decimals);
  const fixed = r.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${currency.symbol}${grouped}${decPart ? `.${decPart}` : ''}`;
}

export function formatPercent(n: number, decimals = 2): string {
  return `${round(n, decimals)}%`;
}

export interface VatFields {
  /** Net / gross / rate inputs, interpreted per mode. */
  priceA: string;
  priceB: string;
  rate: string;
}

export interface VatResultOk {
  ok: true;
  net: number | null;
  gross: number | null;
  vat: number | null;
  rate: number | null;
  /** Human-readable formula trace for the UI. */
  steps: string[];
  /** Extra explanation for special cases (zero amounts etc.). */
  note?: string;
}

export interface VatResultError {
  ok: false;
  error: VatError;
}

export type VatResult = VatResultOk | VatResultError;

/** Mode A: net price + rate → VAT amount + gross price. */
export function addVat(netRaw: string, rateRaw: string): VatResult {
  const net = parseNum(netRaw);
  if (netRaw.trim() === '') return { ok: false, error: 'empty' };
  if (net === null) return { ok: false, error: 'invalid' };
  if (net < 0) return { ok: false, error: 'negativePrice' };
  const rate = parseNum(rateRaw);
  if (rateRaw.trim() === '') return { ok: false, error: 'empty' };
  if (rate === null) return { ok: false, error: 'invalid' };
  if (rate < 0) return { ok: false, error: 'negativeRate' };
  if (rate > 100) return { ok: false, error: 'rateOver100' };

  const vat = net * (rate / 100);
  const gross = net + vat;
  const note = net === 0 ? 'A net price of 0 means the VAT amount is also 0 — nothing to add.' : undefined;
  return {
    ok: true,
    net,
    gross,
    vat,
    rate,
    steps: [
      `VAT = ${formatMoney(net, currencies[0])} × (${rate}/100) = ${formatMoney(vat, currencies[0])}`,
      `Gross = net + VAT = ${formatMoney(net, currencies[0])} + ${formatMoney(vat, currencies[0])} = ${formatMoney(gross, currencies[0])}`,
    ],
    note,
  };
}

/** Mode B: gross price + rate → net price + VAT amount. */
export function removeVat(grossRaw: string, rateRaw: string): VatResult {
  const gross = parseNum(grossRaw);
  if (grossRaw.trim() === '') return { ok: false, error: 'empty' };
  if (gross === null) return { ok: false, error: 'invalid' };
  if (gross < 0) return { ok: false, error: 'negativePrice' };
  const rate = parseNum(rateRaw);
  if (rateRaw.trim() === '') return { ok: false, error: 'empty' };
  if (rate === null) return { ok: false, error: 'invalid' };
  if (rate < 0) return { ok: false, error: 'negativeRate' };
  if (rate > 100) return { ok: false, error: 'rateOver100' };

  const net = gross / (1 + rate / 100);
  const vat = gross - net;
  return {
    ok: true,
    net,
    gross,
    vat,
    rate,
    steps: [
      `Net = gross ÷ (1 + ${rate}/100) = ${formatMoney(gross, currencies[0])} ÷ ${1 + rate / 100} = ${formatMoney(net, currencies[0])}`,
      `VAT = gross − net = ${formatMoney(gross, currencies[0])} − ${formatMoney(net, currencies[0])} = ${formatMoney(vat, currencies[0])}`,
    ],
  };
}

/** Mode C: net price + rate → VAT amount only (same math as add, focused display). */
export function vatAmount(netRaw: string, rateRaw: string): VatResult {
  return addVat(netRaw, rateRaw);
}

/** Mode D: net + gross → implied VAT rate. */
export function vatRate(netRaw: string, grossRaw: string): VatResult {
  const net = parseNum(netRaw);
  if (netRaw.trim() === '') return { ok: false, error: 'empty' };
  if (net === null) return { ok: false, error: 'invalid' };
  if (net < 0) return { ok: false, error: 'negativePrice' };
  const gross = parseNum(grossRaw);
  if (grossRaw.trim() === '') return { ok: false, error: 'empty' };
  if (gross === null) return { ok: false, error: 'invalid' };
  if (gross < 0) return { ok: false, error: 'negativePrice' };
  if (net === 0) return { ok: false, error: 'zeroNet' };
  if (gross < net) return { ok: false, error: 'grossLowerThanNet' };

  const rate = ((gross - net) / net) * 100;
  return {
    ok: true,
    net,
    gross,
    vat: gross - net,
    rate,
    steps: [
      `Rate = ((gross − net) ÷ net) × 100 = ((${formatMoney(gross, currencies[0])} − ${formatMoney(net, currencies[0])}) ÷ ${formatMoney(net, currencies[0])}) × 100 = ${formatPercent(rate)}`,
    ],
  };
}

/** Editable country presets — clearly informational, user-overridable. */
export interface VatRatePreset {
  country: string;
  standardRate: number;
}

// Standard rates as general reference points only — not verified as legally current.
export const vatRatePresets: VatRatePreset[] = [
  { country: 'Angola', standardRate: 14 },
  { country: 'Brazil', standardRate: 17 },
  { country: 'South Africa', standardRate: 15 },
  { country: 'United Kingdom', standardRate: 20 },
  { country: 'Germany', standardRate: 19 },
  { country: 'France', standardRate: 20 },
  { country: 'Portugal', standardRate: 23 },
  { country: 'Custom rate', standardRate: 0 },
];

export const defaultVatRate = 14;
