import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, RotateCcw, Calculator, TrendingDown, Scale } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import {
  calcProfit, calcSellingPrice, calcMarkup, calcCostPrice, calcTargetProfit,
  marginModes, currencies, marginErrorMessages, formatMoney, formatPercent,
  type MarginMode, type MarginResult,
} from '@/lib/profitMarginCalc';
import type { Tool } from '@/data/tools';

const modeOrder: MarginMode[] = ['profit', 'sellingPrice', 'markup', 'costPrice', 'targetProfit'];

export function ProfitMarginCalculatorPage({ tool }: { tool: Tool }) {
  const [mode, setMode] = useState<MarginMode>('profit');
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [priceA, setPriceA] = useState('');
  const [priceB, setPriceB] = useState('');
  const [result, setResult] = useState<MarginResult | null>(null);
  const [copied, setCopied] = useState(false);

  const currency = currencies.find((c) => c.code === currencyCode) ?? currencies[0];
  const info = marginModes[mode];

  const runCalculate = useCallback(() => {
    if (mode === 'profit' || mode === 'markup') setResult(calcProfit(priceA, priceB));
    else if (mode === 'sellingPrice') setResult(calcSellingPrice(priceA, priceB));
    else if (mode === 'costPrice') setResult(calcCostPrice(priceA, priceB));
    else setResult(calcTargetProfit(priceA, priceB));
  }, [mode, priceA, priceB]);

  const reset = useCallback(() => {
    setPriceA('');
    setPriceB('');
    setResult(null);
  }, []);

  const changeMode = useCallback((m: MarginMode) => {
    setMode(m);
    setResult(null);
  }, []);

  const copyResult = useCallback(async () => {
    if (!result?.ok) return;
    const f = (n: number | null) => (n === null ? '—' : formatMoney(n, currency));
    const parts: string[] = [];
    if (result.cost !== null) parts.push(`Cost: ${f(result.cost)}`);
    if (result.selling !== null) parts.push(`Selling: ${f(result.selling)}`);
    if (result.profit !== null) parts.push(`${result.profit < 0 ? 'Loss' : 'Profit'}: ${f(Math.abs(result.profit))}`);
    if (result.margin !== null) parts.push(`Margin: ${formatPercent(result.margin)}`);
    if (result.markup !== null) parts.push(`Markup: ${formatPercent(result.markup)}`);
    try {
      await navigator.clipboard.writeText(parts.join(' | '));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }, [result, currency]);

  const summary = useMemo(() => (result?.ok ? result : null), [result]);
  const headline = useMemo(() => {
    if (!summary) return null;
    if (mode === 'sellingPrice' || mode === 'targetProfit') return { label: 'Selling price', value: summary.selling !== null ? formatMoney(summary.selling, currency) : null };
    if (mode === 'costPrice') return { label: 'Cost price', value: summary.cost !== null ? formatMoney(summary.cost, currency) : null };
    if (mode === 'markup') return { label: 'Markup', value: summary.markup !== null ? formatPercent(summary.markup) : null };
    return summary.profit !== null && summary.profit < 0
      ? { label: 'Loss', value: summary.profit !== null ? formatMoney(Math.abs(summary.profit), currency) : null }
      : { label: 'Profit', value: summary.profit !== null ? formatMoney(summary.profit, currency) : null };
  }, [summary, mode, currency]);

  const faqs: ToolFAQEntry[] = [
    {
      question: 'What is the difference between margin and markup?',
      answer:
        'Both describe the same profit, but as a share of different bases. Margin divides profit by the SELLING price; markup divides it by the COST price. A 100-cost item sold at 150 has 50 profit: 33.33% margin, 50% markup. Same sale, different percentages — they are never interchangeable.',
    },
    {
      question: 'Why can\u2019t I set a 100% margin when calculating a selling price?',
      answer:
        'A 100% margin would mean the entire selling price is profit and the product cost nothing. The formula divides by (1 − margin/100), and at 100% that divisor reaches zero — the calculation has no answer, so the tool rejects it before dividing.',
    },
    {
      question: 'Does the currency selector convert between currencies?',
      answer:
        'No. It only changes how results are displayed ($, €, £, Kz, R$…). The maths is identical — this tool never converts between currencies.',
    },
    {
      question: 'Do my numbers get stored or sent anywhere?',
      answer: 'No. Every calculation runs instantly in your browser — nothing is sent or saved.',
    },
  ];

  const educational: Array<{ title: string; formula: string; example: string }> = [
    { title: 'What profit means', formula: 'Profit = Selling − Cost', example: 'Sell at 150 what cost 100 → profit 50.' },
    { title: 'Profit margin', formula: 'Margin = (Profit ÷ Selling) × 100', example: '50 ÷ 150 × 100 = 33.33% — profit as a share of the sale.' },
    { title: 'Markup', formula: 'Markup = (Profit ÷ Cost) × 100', example: '50 ÷ 100 × 100 = 50% — profit as a share of the cost.' },
    { title: 'Why they differ', formula: 'Same profit, different denominators', example: 'A 30% markup is only a 23.08% margin: 0.30 ÷ 1.30 × 100.' },
    { title: 'Selling price from target margin', formula: 'Selling = Cost ÷ (1 − margin/100)', example: 'Cost 100, margin 25% → 100 ÷ 0.75 = 133.33.' },
    { title: 'Cost from target margin', formula: 'Cost = Selling × (1 − margin/100)', example: 'Selling 150, margin 25% → 150 × 0.75 = 112.50 max cost.' },
  ];

  const labelForA = mode === 'profit' || mode === 'markup' || mode === 'sellingPrice' || mode === 'targetProfit'
    ? 'Cost price'
    : 'Selling price';
  const labelForB = mode === 'profit' || mode === 'markup'
    ? 'Selling price'
    : 'Target profit margin (%)';

  const inputClass = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';
  const labelClass = 'mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400';

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Pick a calculation mode — the fields adapt: profit & margin, selling price from margin, markup, cost price from margin, or target profit.',
        'Enter cost and selling prices (or a target margin / profit) and press Calculate.',
        'The most important result is shown prominently, with the full breakdown and formulas below it.',
        'Copy the summary or reset the fields to start over.',
      ]}
      privacyNote="Your calculations are performed directly in your browser. Nothing is sent to or stored on our servers."
      faqs={faqs}
      educational={educational}
      educationalTitle="Understanding Profit Margin and Markup"
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            <fieldset className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <legend className="px-1 text-sm font-semibold text-ink-900 dark:text-white">Calculation mode</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {modeOrder.map((m) => (
                  <button
                    key={m}
                    onClick={() => changeMode(m)}
                    className={`rounded-xl border p-3 text-left transition-colors ${mode === m ? 'border-primary-500 bg-primary-50 dark:border-primary-500 dark:bg-primary-500/10' : 'border-line bg-surface hover:border-primary-300 dark:border-night-700 dark:bg-night-800'}`}
                  >
                    <span className="block text-sm font-semibold text-ink-900 dark:text-white">{marginModes[m].label}</span>
                    <span className="mt-0.5 block text-xs text-ink-400 dark:text-slate-500">{marginModes[m].question}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <p className="mb-3 text-sm font-semibold text-ink-900 dark:text-white">{info.question}</p>

              <div className="mb-3">
                <label htmlFor="pm-currency" className={labelClass}>Currency (display format only — no conversion)</label>
                <select id="pm-currency" value={currencyCode} onChange={(e) => { setCurrencyCode(e.target.value); setResult(null); }} className={`${inputClass} sm:w-64`}>
                  {currencies.map((c) => (
                    <option key={c.code} value={c.code}>{c.code} — {c.name} ({c.symbol})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="pm-pricea" className={labelClass}>{labelForA}</label>
                  <input id="pm-pricea" type="text" inputMode="decimal" value={priceA} onChange={(e) => { setPriceA(e.target.value); setResult(null); }} placeholder="e.g. 100" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="pm-priceb" className={labelClass}>{labelForB}</label>
                  <input id="pm-priceb" type="text" inputMode="decimal" value={priceB} onChange={(e) => { setPriceB(e.target.value); setResult(null); }} placeholder={mode === 'profit' || mode === 'markup' ? 'e.g. 150' : 'e.g. 25'} className={inputClass} />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button onClick={runCalculate} className="btn-primary !px-4 !py-2.5 text-sm">
                  <Calculator className="h-4 w-4" /> Calculate
                </button>
                <button onClick={reset} className="btn-secondary !px-3 !py-2 text-xs">
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              </div>
            </div>

            {result && !result.ok && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                {marginErrorMessages[result.error]}
              </div>
            )}

            {summary && headline && (
              <div className="rounded-xl border border-primary-200 bg-primary-50 p-5 dark:border-primary-500/40 dark:bg-primary-500/10">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className={`text-xs font-semibold uppercase tracking-wide ${summary.profit !== null && summary.profit < 0 ? 'text-red-700 dark:text-red-300' : 'text-primary-700 dark:text-primary-300'}`}>
                      {headline.label}
                    </p>
                    <p className={`mt-1 text-4xl font-bold tracking-tight ${summary.profit !== null && summary.profit < 0 ? 'text-red-700 dark:text-red-300' : 'text-ink-900 dark:text-white'}`}>
                      {headline.value}
                    </p>
                  </div>
                  <button onClick={copyResult} className="btn-secondary !px-3 !py-2 text-xs">
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied!' : 'Copy result'}
                  </button>
                </div>

                {summary.profit !== null && summary.profit < 0 && (
                  <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-500/10 dark:text-red-300">
                    <TrendingDown className="h-3.5 w-3.5 shrink-0" />
                    This is a loss — the selling price is below the cost price.
                  </p>
                )}

                <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-primary-200/60 pt-3 text-sm sm:grid-cols-3 dark:border-primary-500/20">
                  <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Cost price</dt><dd className="text-ink-600 dark:text-slate-400">{summary.cost !== null ? formatMoney(summary.cost, currency) : '—'}</dd></div>
                  <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Selling price</dt><dd className="text-ink-600 dark:text-slate-400">{summary.selling !== null ? formatMoney(summary.selling, currency) : '—'}</dd></div>
                  <div>
                    <dt className="font-semibold text-ink-700 dark:text-slate-300">{summary.profit !== null && summary.profit < 0 ? 'Loss' : 'Profit'}</dt>
                    <dd className={summary.profit !== null && summary.profit < 0 ? 'font-semibold text-red-700 dark:text-red-400' : 'font-semibold text-emerald-700 dark:text-emerald-400'}>
                      {summary.profit !== null ? formatMoney(Math.abs(summary.profit), currency) : '—'}
                    </dd>
                  </div>
                </dl>

                {(summary.margin !== null || summary.markup !== null) && (
                  <div className="mt-3 flex flex-wrap gap-3 border-t border-primary-200/60 pt-3 text-sm dark:border-primary-500/20">
                    {summary.margin !== null && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-medium text-ink-600 dark:bg-night-800 dark:text-slate-300">
                        <Scale className="h-3.5 w-3.5" /> Margin: {formatPercent(summary.margin)}
                      </span>
                    )}
                    {summary.markup !== null && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-medium text-ink-600 dark:bg-night-800 dark:text-slate-300">
                        <Scale className="h-3.5 w-3.5" /> Markup: {formatPercent(summary.markup)}
                      </span>
                    )}
                  </div>
                )}

                {summary.steps.length > 0 && (
                  <ol className="mt-3 space-y-1 border-t border-primary-200/60 pt-3 text-xs text-ink-500 dark:border-primary-500/20 dark:text-slate-400">
                    {summary.steps.map((s, i) => (
                      <li key={i}>Step {i + 1}: {s}</li>
                    ))}
                  </ol>
                )}

                {summary.note && (
                  <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-xs text-ink-500 dark:bg-night-800 dark:text-slate-400">{summary.note}</p>
                )}
              </div>
            )}
          </div>
        </div>
      }
    />
  );
}
