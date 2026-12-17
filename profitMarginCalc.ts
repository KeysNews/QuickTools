/**
 * Profit margin / markup calculation — 5 modes.
 * Margin and markup are kept strictly separate: margin divides by selling price,
 * markup divides by cost price. They are never treated as interchangeable.
 */

export type MarginMode = 'profit' | 'sellingPrice' | 'markup' | 'costPrice' | 'targetProfit';

export interface MarginModeInfo {
  label: string;
  question: string;
}

export const marginModes: Record<MarginMode, MarginModeInfo> = {
  profit: {
    label: 'Profit & margin',
    question: 'What profit and margin does this sale produce?',
  },
  sellingPrice: {
    label: 'Selling price',
    question: 'What selling price achieves a target profit margin?',
  },
  markup: {
    label: 'Markup',
    question: 'What markup separates cost from selling price?',
  },
  costPrice: {
    label: 'Cost price',
    question: 'What cost does this selling price allow for a target margin?',
  },
  targetProfit: {
    label: 'Target profit',
    question: 'What selling price reaches a desired profit amount?',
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

export type MarginError =
  | 'empty'
  | 'invalid'
  | 'negativeCost'
  | 'negativeSelling'
  | 'negativeMargin'
  | 'marginOver100'
  | 'zeroSelling'
  | 'zeroCost';

export const marginErrorMessages: Record<MarginError, string> = {
  empty: 'Enter a value in every field to calculate.',
  invalid: 'One of the values is not a valid number. Use digits, an optional decimal point or comma.',
  negativeCost: 'The cost price cannot be negative.',
  negativeSelling: 'The selling price cannot be negative.',
  negativeMargin: 'The profit margin cannot be negative. For a loss, compare prices in the first mode instead.',
  marginOver100: 'A profit margin must stay below 100% — 100% would mean the product costs nothing.',
  zeroSelling: 'The selling price must be greater than 0 to derive a margin from two prices.',
  zeroCost: 'The cost price must be greater than 0 to derive a markup or margin from two prices.',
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

export interface MarginResultOk {
  ok: true;
  cost: number | null;
  selling: number | null;
  /** Positive = profit, negative = loss. Null when not applicable to the mode. */
  profit: number | null;
  margin: number | null;
  markup: number | null;
  /** Human-readable formula trace for the UI. */
  steps: string[];
  note?: string;
}

export interface MarginResultError {
  ok: false;
  error: MarginError;
}

export type MarginResult = MarginResultOk | MarginResultError;

/** Mode A: cost + selling → profit (or loss), margin, markup. */
export function calcProfit(costRaw: string, sellingRaw: string): MarginResult {
  const cost = parseNum(costRaw);
  if (costRaw.trim() === '') return { ok: false, error: 'empty' };
  if (cost === null) return { ok: false, error: 'invalid' };
  if (cost < 0) return { ok: false, error: 'negativeCost' };
  const selling = parseNum(sellingRaw);
  if (sellingRaw.trim() === '') return { ok: false, error: 'empty' };
  if (selling === null) return { ok: false, error: 'invalid' };
  if (selling < 0) return { ok: false, error: 'negativeSelling' };
  if (selling === 0 && cost > 0) return { ok: false, error: 'zeroSelling' };
  if (cost === 0 && selling === 0) {
    return {
      ok: true, cost, selling, profit: 0, margin: null, markup: null,
      steps: ['Both prices are 0 — there is no profit, loss, margin or markup to calculate.'],
      note: 'Both prices are zero, so no percentages can be derived.',
    };
  }

  const profit = selling - cost;
  const isLoss = profit < 0;
  const margin = selling !== 0 ? (profit / selling) * 100 : null;
  const markup = cost !== 0 ? (profit / cost) * 100 : null;

  return {
    ok: true,
    cost,
    selling,
    profit,
    margin,
    markup,
    steps: [
      `Profit = selling − cost = ${formatMoney(selling, currencies[0])} − ${formatMoney(cost, currencies[0])} = ${formatMoney(profit, currencies[0])}`,
      ...(margin !== null ? [`Margin = (profit ÷ selling) × 100 = (${formatMoney(profit, currencies[0])} ÷ ${formatMoney(selling, currencies[0])}) × 100 = ${formatPercent(margin)}`] : []),
      ...(markup !== null ? [`Markup = (profit ÷ cost) × 100 = (${formatMoney(profit, currencies[0])} ÷ ${formatMoney(cost, currencies[0])}) × 100 = ${formatPercent(markup)}`] : []),
    ],
    note: isLoss
      ? `This is a loss: the selling price is below the cost price by ${formatMoney(Math.abs(profit), currencies[0])}.`
      : undefined,
  };
}

/** Mode B: cost + desired margin → selling price. Margin must be < 100. */
export function calcSellingPrice(costRaw: string, marginRaw: string): MarginResult {
  const cost = parseNum(costRaw);
  if (costRaw.trim() === '') return { ok: false, error: 'empty' };
  if (cost === null) return { ok: false, error: 'invalid' };
  if (cost < 0) return { ok: false, error: 'negativeCost' };
  const margin = parseNum(marginRaw);
  if (marginRaw.trim() === '') return { ok: false, error: 'empty' };
  if (margin === null) return { ok: false, error: 'invalid' };
  if (margin < 0) return { ok: false, error: 'negativeMargin' };
  if (margin >= 100) return { ok: false, error: 'marginOver100' };

  const selling = cost / (1 - margin / 100);
  const profit = selling - cost;
  return {
    ok: true,
    cost,
    selling,
    profit,
    margin,
    markup: cost !== 0 ? (profit / cost) * 100 : null,
    steps: [
      `Selling = cost ÷ (1 − margin/100) = ${formatMoney(cost, currencies[0])} ÷ ${1 - margin / 100} = ${formatMoney(selling, currencies[0])}`,
      `That is a ${formatPercent(margin)} margin: profit of ${formatMoney(profit, currencies[0])} on each sale.`,
    ],
    note: cost === 0 ? 'With a cost of 0, every selling price achieves the target margin — the formula gives 0 here.' : undefined,
  };
}

/** Mode C: cost + selling → markup amount and percentage. */
export function calcMarkup(costRaw: string, sellingRaw: string): MarginResult {
  const base = calcProfit(costRaw, sellingRaw);
  if (!base.ok) return base;
  return {
    ...base,
    steps: [
      `Markup amount = selling − cost = ${formatMoney(base.selling ?? 0, currencies[0])} − ${formatMoney(base.cost ?? 0, currencies[0])} = ${formatMoney(base.profit ?? 0, currencies[0])}`,
      ...(base.markup !== null ? [`Markup % = (markup ÷ cost) × 100 = (${formatMoney(base.profit ?? 0, currencies[0])} ÷ ${formatMoney(base.cost ?? 0, currencies[0])}) × 100 = ${formatPercent(base.markup)}`] : []),
      ...(base.margin !== null ? [`For comparison, the profit margin is ${formatPercent(base.margin)} — margin divides by the selling price, markup divides by the cost price.`] : []),
    ],
  };
}

/** Mode D: selling + desired margin → maximum cost price. */
export function calcCostPrice(sellingRaw: string, marginRaw: string): MarginResult {
  const selling = parseNum(sellingRaw);
  if (sellingRaw.trim() === '') return { ok: false, error: 'empty' };
  if (selling === null) return { ok: false, error: 'invalid' };
  if (selling < 0) return { ok: false, error: 'negativeSelling' };
  const margin = parseNum(marginRaw);
  if (marginRaw.trim() === '') return { ok: false, error: 'empty' };
  if (margin === null) return { ok: false, error: 'invalid' };
  if (margin < 0) return { ok: false, error: 'negativeMargin' };
  if (margin >= 100) return { ok: false, error: 'marginOver100' };

  const cost = selling * (1 - margin / 100);
  const profit = selling - cost;
  return {
    ok: true,
    cost,
    selling,
    profit,
    margin,
    markup: cost !== 0 ? (profit / cost) * 100 : null,
    steps: [
      `Cost = selling × (1 − margin/100) = ${formatMoney(selling, currencies[0])} × ${1 - margin / 100} = ${formatMoney(cost, currencies[0])}`,
      `At this cost, the sale produces a ${formatPercent(margin)} margin (${formatMoney(profit, currencies[0])} profit).`,
    ],
  };
}

/** Mode E: cost + desired profit amount → target selling price with margin + markup. */
export function calcTargetProfit(costRaw: string, profitRaw: string): MarginResult {
  const cost = parseNum(costRaw);
  if (costRaw.trim() === '') return { ok: false, error: 'empty' };
  if (cost === null) return { ok: false, error: 'invalid' };
  if (cost < 0) return { ok: false, error: 'negativeCost' };
  const desiredProfit = parseNum(profitRaw);
  if (profitRaw.trim() === '') return { ok: false, error: 'empty' };
  if (desiredProfit === null) return { ok: false, error: 'invalid' };

  const selling = cost + desiredProfit;
  const margin = selling !== 0 ? (desiredProfit / selling) * 100 : null;
  const markup = cost !== 0 ? (desiredProfit / cost) * 100 : null;
  return {
    ok: true,
    cost,
    selling,
    profit: desiredProfit,
    margin,
    markup,
    steps: [
      `Selling = cost + desired profit = ${formatMoney(cost, currencies[0])} + ${formatMoney(desiredProfit, currencies[0])} = ${formatMoney(selling, currencies[0])}`,
      ...(margin !== null ? [`This represents a ${formatPercent(margin)} margin and ${formatPercent(markup ?? 0)} markup.`] : []),
    ],
    note: cost === 0 && desiredProfit === 0 ? 'Cost and profit are both 0, so no percentages can be derived.' : undefined,
  };
}
