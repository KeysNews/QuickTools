import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, RotateCcw, Calculator, Plus, Trash2, Info } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';
import {
  calcDiscountPercent,
  calcFinalPrice,
  calcSuccessive,
  comparePrices,
  currencies,
  discountModes,
  formatMoney,
  formatPercent,
  moneyErrorMessages,
  type DiscountCalcResult,
  type DiscountMode,
} from '@/lib/discountCalc';

const modeOrder: DiscountMode[] = ['finalPrice', 'discountAmount', 'discountPercent', 'compare', 'successive'];

export function DiscountCalculatorPage({ tool }: { tool: Tool }) {
  const [mode, setMode] = useState<DiscountMode>('finalPrice');
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [original, setOriginal] = useState('');
  const [percent, setPercent] = useState('');
  const [discounted, setDiscounted] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [successivePercents, setSuccessivePercents] = useState<string[]>(['', '']);
  const [result, setResult] = useState<DiscountCalcResult | null>(null);
  const [copied, setCopied] = useState(false);

  const currency = currencies.find((c) => c.code === currencyCode) ?? currencies[0];
  const info = discountModes[mode];

  const flash = useCallback(() => {
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }, []);

  const reset = useCallback(() => {
    setOriginal('');
    setPercent('');
    setDiscounted('');
    setNewPrice('');
    setSuccessivePercents(['', '']);
    setResult(null);
  }, []);

  const changeMode = useCallback((m: DiscountMode) => {
    setMode(m);
    setResult(null);
  }, []);

  const changeCurrency = useCallback((code: string) => {
    setCurrencyCode(code);
    setResult(null);
  }, []);

  const runCalculate = useCallback(() => {
    if (mode === 'finalPrice' || mode === 'discountAmount') setResult(calcFinalPrice(original, percent));
    else if (mode === 'discountPercent') setResult(calcDiscountPercent(original, discounted));
    else if (mode === 'compare') setResult(comparePrices(original, newPrice));
    else setResult(calcSuccessive(original, successivePercents));
  }, [mode, original, percent, discounted, newPrice, successivePercents]);

  const copyResult = useCallback(async () => {
    if (!result?.ok) return;
    let text = '';
    if (result.money) {
      text = `Original: ${formatMoney(result.money.original, currency)} | Discount: ${formatPercent(result.money.percent)} | Saved: ${formatMoney(result.money.savings, currency)} | Final price: ${formatMoney(result.money.finalPrice, currency)}`;
    } else if (result.compare) {
      text = result.compare.verdict === 'same'
        ? 'Both prices are the same.'
        : `Difference: ${formatMoney(result.compare.difference, currency)} (${formatPercent(result.compare.percent)} ${result.compare.verdict === 'cheaper' ? 'cheaper' : 'more expensive'})`;
    } else if (result.successive) {
      text = `Original: ${formatMoney(result.successive.steps[0].priceBefore, currency)} | Final price: ${formatMoney(result.successive.finalPrice, currency)} | Total savings: ${formatMoney(result.successive.totalSavings, currency)} (effective ${formatPercent(result.successive.effectivePercent)})`;
    }
    try {
      await navigator.clipboard.writeText(text);
      flash();
    } catch {
      setCopied(false);
    }
  }, [result, currency, flash]);

  const setPercentAt = useCallback((idx: number, value: string) => {
    setSuccessivePercents((prev) => prev.map((p, i) => (i === idx ? value : p)));
    setResult(null);
  }, []);

  const addPercentRow = useCallback(() => {
    setSuccessivePercents((prev) => [...prev, '']);
    setResult(null);
  }, []);

  const removePercentRow = useCallback((idx: number) => {
    setSuccessivePercents((prev) => (prev.length <= 2 ? prev : prev.filter((_, i) => i !== idx)));
    setResult(null);
  }, []);

  const summary = useMemo(() => (result?.ok ? result : null), [result]);

  const faqs: ToolFAQEntry[] = [
    {
      question: 'How do I calculate a discounted price?',
      answer:
        'Multiply the original price by (1 − discount/100). For a 10,000 price at 20% off: 10,000 × 0.80 = 8,000, and you saved 2,000.',
    },
    {
      question: 'Why aren\'t two successive discounts the same as adding them?',
      answer:
        'Each discount applies to the price that is left, not to the original. 20% then 10% off 10,000 gives 10,000 × 0.80 × 0.90 = 7,200 — an effective 28% off, not 30%. The second discount is calculated on a smaller base, so the combined effect is always smaller than the sum.',
    },
    {
      question: 'Does the currency selector convert between currencies?',
      answer:
        'No. It only changes how results are displayed ($, €, £, Kz, R$…). The maths is identical — this tool does discount calculations only, never currency conversion or exchange rates.',
    },
    {
      question: 'What happens at 100% or above?',
      answer:
        '100% discount makes the price exactly 0 — that is accepted. Anything above 100% would make the final price negative, which has no meaning for prices, so the tool rejects it with a clear message instead of showing nonsense.',
    },
    {
      question: 'Do my numbers get stored or sent anywhere?',
      answer: 'No. Every calculation runs instantly in your browser — nothing is sent or saved.',
    },
  ];

  const educational: Array<{ title: string; formula: string; example: string }> = [
    { title: 'What a discount is', formula: 'Discount = part of the price you do NOT pay', example: '20% off 10,000 means you skip paying 2,000 of it.' },
    { title: 'Discount amount', formula: 'Amount = Price × (Discount / 100)', example: '10,000 × (20 / 100) = 2,000 saved' },
    { title: 'Final price', formula: 'Final = Price × (1 − Discount / 100)', example: '10,000 × 0.80 = 8,000 to pay' },
    { title: 'Successive discounts', formula: 'Final = Price × (1 − d₁/100) × (1 − d₂/100)…', example: '20% then 10%: 10,000 × 0.80 × 0.90 = 7,200' },
    { title: 'Why not just add them?', formula: '20% + 10% = 30% ≠ effective 28%', example: 'The 10% applies to 8,000, not 10,000 — so it is only 800, not 1,000.' },
  ];

  const priceInputs = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {(mode === 'finalPrice' || mode === 'discountAmount' || mode === 'discountPercent' || mode === 'compare' || mode === 'successive') && mode !== 'discountPercent' && mode !== 'compare' && (
        <div>
          <label htmlFor="dc-original" className="mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400">Original price</label>
          <input id="dc-original" type="text" inputMode="decimal" value={original} onChange={(e) => { setOriginal(e.target.value); setResult(null); }} placeholder="e.g. 10000" className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white" />
        </div>
      )}
      {(mode === 'discountPercent' || mode === 'compare') && (
        <div>
          <label htmlFor="dc-original2" className="mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400">{mode === 'compare' ? 'Original price' : 'Original price'}</label>
          <input id="dc-original2" type="text" inputMode="decimal" value={original} onChange={(e) => { setOriginal(e.target.value); setResult(null); }} placeholder="e.g. 10000" className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white" />
        </div>
      )}
      {(mode === 'finalPrice' || mode === 'discountAmount') && (
        <div>
          <label htmlFor="dc-percent" className="mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400">Discount percentage (%)</label>
          <input id="dc-percent" type="text" inputMode="decimal" value={percent} onChange={(e) => { setPercent(e.target.value); setResult(null); }} placeholder="e.g. 20" className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white" />
        </div>
      )}
      {mode === 'discountPercent' && (
        <div>
          <label htmlFor="dc-discounted" className="mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400">Discounted price</label>
          <input id="dc-discounted" type="text" inputMode="decimal" value={discounted} onChange={(e) => { setDiscounted(e.target.value); setResult(null); }} placeholder="e.g. 8000" className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white" />
        </div>
      )}
      {mode === 'compare' && (
        <div>
          <label htmlFor="dc-new" className="mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400">New price</label>
          <input id="dc-new" type="text" inputMode="decimal" value={newPrice} onChange={(e) => { setNewPrice(e.target.value); setResult(null); }} placeholder="e.g. 7500" className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white" />
        </div>
      )}
    </div>
  );

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Pick a calculation mode — the fields adapt: final price, discount amount, discount percentage, price comparison or successive discounts.',
        'Choose the display currency (formatting only — no conversion happens), enter your numbers and press Calculate.',
        'The final price is shown prominently with the discount amount and total savings.',
        'Copy the summary or reset the fields to start over.',
      ]}
      privacyNote="Your calculations are performed directly in your browser. Nothing is sent to or stored on our servers."
      faqs={faqs}
      educational={educational}
      educationalTitle="How Discount Calculations Work"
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
                    <span className="block text-sm font-semibold text-ink-900 dark:text-white">{discountModes[m].label}</span>
                    <span className="mt-0.5 block text-xs text-ink-400 dark:text-slate-500">{discountModes[m].question}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <p className="mb-3 text-sm font-semibold text-ink-900 dark:text-white">{info.question}</p>
              <div className="mb-3">
                <label htmlFor="dc-currency" className="mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400">Currency (display format only — no conversion)</label>
                <select
                  id="dc-currency"
                  value={currencyCode}
                  onChange={(e) => changeCurrency(e.target.value)}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 sm:w-64 dark:border-night-700 dark:bg-night-800 dark:text-white"
                >
                  {currencies.map((c) => (
                    <option key={c.code} value={c.code}>{c.code} — {c.name} ({c.symbol})</option>
                  ))}
                </select>
              </div>

              {mode === 'successive' ? (
                <div className="space-y-2">
                  <div>
                    <label htmlFor="dc-succ-original" className="mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400">Original price</label>
                    <input id="dc-succ-original" type="text" inputMode="decimal" value={original} onChange={(e) => { setOriginal(e.target.value); setResult(null); }} placeholder="e.g. 10000" className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 sm:w-64 dark:border-night-700 dark:bg-night-800 dark:text-white" />
                  </div>
                  {successivePercents.map((p, i) => (
                    <div key={i} className="flex items-end gap-2">
                      <div className="flex-1">
                        <label htmlFor={`dc-succ-${i}`} className="mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400">Discount {i + 1} (%), applied to the remaining price</label>
                        <input
                          id={`dc-succ-${i}`}
                          type="text"
                          inputMode="decimal"
                          value={p}
                          onChange={(e) => setPercentAt(i, e.target.value)}
                          placeholder={`e.g. ${i === 0 ? '20' : '10'}`}
                          className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white"
                        />
                      </div>
                      <button
                        onClick={() => removePercentRow(i)}
                        disabled={successivePercents.length <= 2}
                        aria-label={`Remove discount ${i + 1}`}
                        className="btn-secondary !p-2.5 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <button onClick={addPercentRow} className="btn-secondary !px-3 !py-2 text-xs">
                    <Plus className="h-3.5 w-3.5" /> Add another discount
                  </button>
                  <p className="flex items-start gap-1.5 rounded-lg bg-surface px-3 py-2 text-xs leading-relaxed text-ink-500 dark:bg-night-800 dark:text-slate-400">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Each discount is applied to the price remaining after the previous one — 20% + 10% is an effective 28% off, not 30%.
                  </p>
                </div>
              ) : (
                priceInputs
              )}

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
                {moneyErrorMessages[result.error]}
              </div>
            )}

            {summary && (
              <div className="rounded-xl border border-primary-200 bg-primary-50 p-5 dark:border-primary-500/40 dark:bg-primary-500/10">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">Final price</p>
                    <p className="mt-1 text-4xl font-bold tracking-tight text-ink-900 dark:text-white">
                      {summary.money && formatMoney(summary.money.finalPrice, currency)}
                      {summary.successive && formatMoney(summary.successive.finalPrice, currency)}
                      {summary.compare && summary.compare.verdict === 'same' && 'Same price'}
                      {summary.compare && summary.compare.verdict !== 'same' && formatMoney(summary.compare.difference, currency)}
                    </p>
                    {summary.compare && summary.compare.verdict !== 'same' && (
                      <p className="mt-1 text-sm font-medium text-ink-600 dark:text-slate-300">
                        The new price is {summary.compare.verdict === 'cheaper' ? 'cheaper' : 'more expensive'} by {formatPercent(summary.compare.percent)}
                      </p>
                    )}
                  </div>
                  <button onClick={copyResult} className="btn-secondary !px-3 !py-2 text-xs">
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied!' : 'Copy result'}
                  </button>
                </div>

                {summary.money && (
                  <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-primary-200/60 pt-3 text-sm sm:grid-cols-3 dark:border-primary-500/20">
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Original price</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.money.original, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Discount</dt><dd className="text-ink-600 dark:text-slate-400">{formatPercent(summary.money.percent)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">You save</dt><dd className="font-semibold text-emerald-700 dark:text-emerald-400">{formatMoney(summary.money.savings, currency)}</dd></div>
                  </dl>
                )}

                {summary.successive && (
                  <div className="mt-4 space-y-2 border-t border-primary-200/60 pt-3 dark:border-primary-500/20">
                    {summary.successive.steps.map((s, i) => (
                      <p key={i} className="text-sm text-ink-600 dark:text-slate-300">
                        Step {i + 1}: {formatMoney(s.priceBefore, currency)} − {formatPercent(s.discountPercent)} ({formatMoney(s.discountAmount, currency)}) = <span className="font-semibold text-ink-900 dark:text-white">{formatMoney(s.priceAfter, currency)}</span>
                      </p>
                    ))}
                    <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                      Total savings: {formatMoney(summary.successive.totalSavings, currency)} — effective discount {formatPercent(summary.successive.effectivePercent)} (the discounts add up to {formatPercent(summary.successive.naivePercent)}, but never stack linearly).
                    </p>
                  </div>
                )}

                {summary.compare && summary.compare.verdict === 'same' && (
                  <p className="mt-3 border-t border-primary-200/60 pt-3 text-sm text-ink-600 dark:border-primary-500/20 dark:text-slate-300">Both prices are exactly the same — no discount or increase.</p>
                )}
              </div>
            )}
          </div>
        </div>
      }
    />
  );
}
