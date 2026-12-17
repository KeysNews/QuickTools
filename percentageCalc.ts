export type PercentageMode = 'of' | 'isWhatPercentOf' | 'increase' | 'decrease' | 'add' | 'subtract';

export interface PercentageModeInfo {
  label: string;
  question: string;
  inputs: Array<{ id: 'a' | 'b'; label: string; placeholder: string }>;
  formula: (a: string, b: string) => string;
}

export const percentageModes: Record<PercentageMode, PercentageModeInfo> = {
  of: {
    label: 'Percentage of a number',
    question: 'What is X% of Y?',
    inputs: [
      { id: 'a', label: 'Percentage (X%)', placeholder: 'e.g. 20' },
      { id: 'b', label: 'Of value (Y)', placeholder: 'e.g. 500' },
    ],
    formula: (a, b) => `(${a} / 100) × ${b}`,
  },
  isWhatPercentOf: {
    label: 'What percentage',
    question: 'X is what percentage of Y?',
    inputs: [
      { id: 'a', label: 'Value (X)', placeholder: 'e.g. 50' },
      { id: 'b', label: 'Of value (Y)', placeholder: 'e.g. 200' },
    ],
    formula: (a, b) => `(${a} / ${b}) × 100`,
  },
  increase: {
    label: 'Percentage increase',
    question: 'Percentage increase from X to Y?',
    inputs: [
      { id: 'a', label: 'From (X)', placeholder: 'e.g. 80' },
      { id: 'b', label: 'To (Y)', placeholder: 'e.g. 100' },
    ],
    formula: (a, b) => `((${b} - ${a}) / ${a}) × 100`,
  },
  decrease: {
    label: 'Percentage decrease',
    question: 'Percentage decrease from X to Y?',
    inputs: [
      { id: 'a', label: 'From (X)', placeholder: 'e.g. 100' },
      { id: 'b', label: 'To (Y)', placeholder: 'e.g. 80' },
    ],
    formula: (a, b) => `((${a} - ${b}) / ${a}) × 100`,
  },
  add: {
    label: 'Add a percentage',
    question: 'What is Y plus X%?',
    inputs: [
      { id: 'a', label: 'Value (Y)', placeholder: 'e.g. 500' },
      { id: 'b', label: 'Percentage to add (X%)', placeholder: 'e.g. 20' },
    ],
    formula: (a, b) => `${a} + (${a} × ${b} / 100)`,
  },
  subtract: {
    label: 'Subtract a percentage',
    question: 'What is Y minus X%?',
    inputs: [
      { id: 'a', label: 'Value (Y)', placeholder: 'e.g. 500' },
      { id: 'b', label: 'Percentage to subtract (X%)', placeholder: 'e.g. 20' },
    ],
    formula: (a, b) => `${a} - (${a} × ${b} / 100)`,
  },
};

export type CalcError = 'empty' | 'invalid' | 'zeroDenominator';

export const calcErrorMessages: Record<CalcError, string> = {
  empty: 'Fill in both fields to calculate.',
  invalid: 'Please enter valid numbers (decimals and negatives are allowed).',
  zeroDenominator: 'Cannot divide by zero — the starting value must not be 0 for this calculation.',
};

const errorSentinel = true;

export type CalcResult =
  | { ok: true; value: number; display: string; formula: string; explanation: string }
  | { ok: false; error: CalcError; errorSentinel: true };

function parseNum(s: string): number | null {
  const t = s.trim().replace(/,/g, '.').replace(/\s/g, '');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function formatNumber(n: number, decimals: number): string {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: decimals });
}

export function calculate(mode: PercentageMode, aRaw: string, bRaw: string, decimals: number): CalcResult {
  const a = parseNum(aRaw);
  const b = parseNum(bRaw);
  if (aRaw.trim() === '' || bRaw.trim() === '') return { ok: false, error: 'empty', errorSentinel: true };
  if (a === null || b === null) return { ok: false, error: 'invalid', errorSentinel: true };

  let value: number;
  let explanation: string;

  switch (mode) {
    case 'of': {
      value = (a / 100) * b;
      explanation = `${formatNumber(a, 4)}% of ${formatNumber(b, 4)} is ${formatNumber(value, decimals)}.`;
      break;
    }
    case 'isWhatPercentOf': {
      if (b === 0) return { ok: false, error: 'zeroDenominator', errorSentinel: true };
      value = (a / b) * 100;
      explanation = `${formatNumber(a, 4)} is ${formatNumber(value, decimals)}% of ${formatNumber(b, 4)}.`;
      break;
    }
    case 'increase': {
      if (a === 0) return { ok: false, error: 'zeroDenominator', errorSentinel: true };
      value = ((b - a) / a) * 100;
      explanation = value >= 0
        ? `From ${formatNumber(a, 4)} to ${formatNumber(b, 4)} is an increase of ${formatNumber(value, decimals)}%.`
        : `From ${formatNumber(a, 4)} to ${formatNumber(b, 4)} is actually a decrease of ${formatNumber(Math.abs(value), decimals)}%.`;
      break;
    }
    case 'decrease': {
      if (a === 0) return { ok: false, error: 'zeroDenominator', errorSentinel: true };
      value = ((a - b) / a) * 100;
      explanation = value >= 0
        ? `From ${formatNumber(a, 4)} to ${formatNumber(b, 4)} is a decrease of ${formatNumber(value, decimals)}%.`
        : `From ${formatNumber(a, 4)} to ${formatNumber(b, 4)} is actually an increase of ${formatNumber(Math.abs(value), decimals)}%.`;
      break;
    }
    case 'add': {
      value = a + (a * b) / 100;
      explanation = `${formatNumber(a, 4)} plus ${formatNumber(b, 4)}% is ${formatNumber(value, decimals)}.`;
      break;
    }
    case 'subtract': {
      value = a - (a * b) / 100;
      explanation = `${formatNumber(a, 4)} minus ${formatNumber(b, 4)}% is ${formatNumber(value, decimals)}.`;
      break;
    }
  }

  const info = percentageModes[mode];
  const isPercentUnit = mode !== 'of' && mode !== 'add' && mode !== 'subtract';
  const suffix = isPercentUnit ? '%' : '';

  return {
    ok: true,
    value,
    display: `${formatNumber(value, decimals)}${suffix}`,
    formula: info.formula(formatNumber(a, 4), formatNumber(b, 4)),
    explanation,
  };
}
