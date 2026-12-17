import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, RotateCcw, Calculator, Info } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import {
  addVat, removeVat, vatAmount, vatRate, vatModes, currencies, vatErrorMessages,
  vatRatePresets, defaultVatRate, formatMoney, formatPercent, round,
  type VatMode, type VatResult,
} from '@/lib/vatCalc';
import type { Tool } from '@/data/tools';

const modeOrder: VatMode[] = ['add', 'remove', 'amount', 'rate'];

export function VatCalculatorPage({ tool }: { tool: Tool }) {
  const [mode, setMode] = useState<VatMode>('add');
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [priceA, setPriceA] = useState('');
  const [priceB, setPriceB] = useState('');
  const [rate, setRate] = useState(String(defaultVatRate));
  const [result, setResult] = useState<VatResult | null>(null);
  const [copied, setCopied] = useState(false);

  const currency = currencies.find((c) => c.code === currencyCode) ?? currencies[0];
  const info = vatModes[mode];

  const runCalculate = useCallback(() => {
    if (mode === 'add' || mode === 'amount') setResult(addVat(priceA, rate));
    else if (mode === 'remove') setResult(removeVat(priceA, rate));
    else setResult(vatRate(priceA, priceB));
  }, [mode, priceA, priceB, rate]);

  const reset = useCallback(() => {
    setPriceA('');
    setPriceB('');
    setRate(String(defaultVatRate));
    setResult(null);
  }, []);

  const changeMode = useCallback((m: VatMode) => {
    setMode(m);
    setResult(null);
  }, []);

  const copyResult = useCallback(async () => {
    if (!result?.ok) return;
    const f = (n: number | null) => (n === null ? '—' : formatMoney(n, currency));
    const parts: string[] = [];
    if (result.net !== null) parts.push(`Net: ${f(result.net)}`);
    if (result.rate !== null) parts.push(`VAT rate: ${formatPercent(result.rate)}`);
    if (result.vat !== null) parts.push(`VAT amount: ${f(result.vat)}`);
    if (result.gross !== null) parts.push(`Gross: ${f(result.gross)}`);
    try {
      await navigator.clipboard.writeText(parts.join(' | '));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }, [result, currency]);

  const summary = useMemo(() => (result?.ok ? result : null), [result]);

  const faqs: ToolFAQEntry[] = [
    {
      question: 'Are the country presets here the current legal rates?',
      answer:
        'No — the presets are general reference points to save typing, not verified legal rates. VAT rates change and vary by product category and region. Always confirm the rate that applies to your transaction with your tax authority or advisor.',
  },
    {
      question: 'Why does removing VAT divide instead of subtracting?',
      answer:
        'Because VAT is included inside the gross price, not added on top of it. A 10,000 gross price at 14% VAT contains 10,000 ÷ 1.14 = 8,771.93 net — the VAT portion is 1,228.07. Subtracting 14% of 10,000 would give the wrong answer because the VAT was never 14% of the gross amount.',
    },
    {
      question: 'Does the currency selector convert between currencies?',
      answer:
        'No. It only changes how results are displayed ($, €, £, Kz, R$…). The maths is identical — this tool does VAT calculations only, never currency conversion.',
    },
    {
      question: 'Do my numbers get stored or sent anywhere?',
      answer: 'No. Every calculation runs instantly in your browser — nothing is sent or saved.',
    },
  ];

  const educational: Array<{ title: string; formula: string; example: string }> = [
    { title: 'What VAT is', formula: 'A percentage added to a net price on most sales', example: 'The final rule depends on your jurisdiction — rates differ by country and product.' },
    { title: 'Net vs gross', formula: 'Net = price without VAT · Gross = price with VAT included', example: 'Net 10,000 + VAT 1,400 = gross 11,400.' },
    { title: 'Adding VAT', formula: 'VAT = Net × (rate/100) · Gross = Net + VAT', example: '10,000 × 0.14 = 1,400 → gross 11,400.' },
    { title: 'Removing VAT', formula: 'Net = Gross ÷ (1 + rate/100)', example: '11,400 ÷ 1.14 = 10,000 net.' },
    { title: 'VAT amount', formula: 'VAT = Gross − Net', example: '11,400 − 10,000 = 1,400.' },
  ];

  const inputClass = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';
  const labelClass = 'mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400';

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Pick a calculation mode — the fields adapt: add VAT, remove VAT, VAT amount or VAT rate.',
        'Set the VAT rate yourself (the country buttons are optional shortcuts, not verified legal rates).',
        'Choose the display currency (formatting only — no conversion happens), enter your values and press Calculate.',
        'Copy the summary or reset the fields to start over.',
      ]}
      privacyNote="Your calculations are performed directly in your browser. Nothing is sent to or stored on our servers."
      faqs={faqs}
      educational={educational}
      educationalTitle="How VAT Calculations Work"
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            <fieldset className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <legend className="px-1 text-sm font-semibold text-ink-900 dark:text-white">Calculation mode</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {modeOrder.map((m) => (
                  <button
                    key={m}
                    onClick={() => changeMode(m)}
                    className={`rounded-xl border p-3 text-left transition-colors ${mode === m ? 'border-primary-500 bg-primary-50 dark:border-primary-500 dark:bg-primary-500/10' : 'border-line bg-surface hover:border-primary-300 dark:border-night-700 dark:bg-night-800'}`}
                  >
                    <span className="block text-sm font-semibold text-ink-900 dark:text-white">{vatModes[m].label}</span>
                    <span className="mt-0.5 block text-xs text-ink-400 dark:text-slate-500">{vatModes[m].question}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <p className="mb-3 text-sm font-semibold text-ink-900 dark:text-white">{info.question}</p>

              <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {mode !== 'rate' && (
                  <div>
                    <label htmlFor="vat-rate" className={labelClass}>VAT rate (%)</label>
                    <input id="vat-rate" type="text" inputMode="decimal" value={rate} onChange={(e) => { setRate(e.target.value); setResult(null); }} placeholder={`e.g. ${defaultVatRate}`} className={inputClass} />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {vatRatePresets.map((p) => (
                        <button
                          key={p.country}
                          onClick={() => { setRate(String(p.standardRate)); setResult(null); }}
                          className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-500 transition-colors hover:border-primary-300 hover:text-primary-700 dark:border-night-700 dark:bg-night-800 dark:text-slate-400 dark:hover:border-primary-500 dark:hover:text-primary-300"
                        >
                          {p.country} {p.standardRate}%
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-400 dark:text-slate-500">
                      <Info className="mt-0.5 h-3 w-3 shrink-0" />
                      Presets are reference shortcuts only, not verified current legal rates — type your own rate for certainty.
                    </p>
                  </div>
                )}
                <div>
                  <label htmlFor="vat-currency" className={labelClass}>Currency (display format only — no conversion)</label>
                  <select id="vat-currency" value={currencyCode} onChange={(e) => { setCurrencyCode(e.target.value); setResult(null); }} className={inputClass}>
                    {currencies.map((c) => (
                      <option key={c.code} value={c.code}>{c.code} — {c.name} ({c.symbol})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="vat-pricea" className={labelClass}>
                    {mode === 'rate' ? 'Net price (excluding VAT)' : mode === 'remove' ? 'Gross price (including VAT)' : 'Net price (excluding VAT)'}
                  </label>
                  <input id="vat-pricea" type="text" inputMode="decimal" value={priceA} onChange={(e) => { setPriceA(e.target.value); setResult(null); }} placeholder="e.g. 10000" className={inputClass} />
                </div>
                {mode === 'rate' && (
                  <div>
                    <label htmlFor="vat-priceb" className={labelClass}>Gross price (including VAT)</label>
                    <input id="vat-priceb" type="text" inputMode="decimal" value={priceB} onChange={(e) => { setPriceB(e.target.value); setResult(null); }} placeholder="e.g. 11400" className={inputClass} />
                  </div>
                )}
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
                {vatErrorMessages[result.error]}
              </div>
            )}

            {summary && (
              <div className="rounded-xl border border-primary-200 bg-primary-50 p-5 dark:border-primary-500/40 dark:bg-primary-500/10">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">
                      {mode === 'rate' ? 'VAT rate' : mode === 'remove' ? 'Net price' : 'Gross price'}
                    </p>
                    <p className="mt-1 text-4xl font-bold tracking-tight text-ink-900 dark:text-white">
                      {mode === 'rate' && summary.rate !== null && formatPercent(summary.rate)}
                      {mode === 'remove' && summary.net !== null && formatMoney(summary.net, currency)}
                      {mode !== 'rate' && mode !== 'remove' && summary.gross !== null && formatMoney(summary.gross, currency)}
                    </p>
                  </div>
                  <button onClick={copyResult} className="btn-secondary !px-3 !py-2 text-xs">
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied!' : 'Copy result'}
                  </button>
                </div>

                <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-primary-200/60 pt-3 text-sm sm:grid-cols-3 dark:border-primary-500/20">
                  <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Net price</dt><dd className="text-ink-600 dark:text-slate-400">{summary.net !== null ? formatMoney(summary.net, currency) : '—'}</dd></div>
                  <div><dt className="font-semibold text-ink-700 dark:text-slate-300">VAT rate</dt><dd className="text-ink-600 dark:text-slate-400">{summary.rate !== null ? formatPercent(summary.rate) : '—'}</dd></div>
                  <div><dt className="font-semibold text-ink-700 dark:text-slate-300">VAT amount</dt><dd className="font-semibold text-emerald-700 dark:text-emerald-400">{summary.vat !== null ? formatMoney(summary.vat, currency) : '—'}</dd></div>
                </dl>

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
