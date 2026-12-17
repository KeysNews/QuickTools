import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, RotateCcw, Calculator, Percent, Info, Scale } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';
import {
  calcSimpleInterest,
  calcFinalAmount,
  calcPrincipalFromAmount,
  calcRate,
  calcDuration,
  simpleModes,
  simpleErrorMessages,
  durationUnits,
  toYears,
  formatMoney,
  formatPercent,
  round,
  currencies,
  type SimpleMode,
  type SimpleResult,
  type DurationUnit,
} from '@/lib/simpleInterestCalc';

const modeOrder: SimpleMode[] = ['interest', 'finalAmount', 'principal', 'rate', 'duration'];

export function SimpleInterestCalculatorPage({ tool }: { tool: Tool }) {
  const [mode, setMode] = useState<SimpleMode>('interest');
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [principal, setPrincipal] = useState('');
  const [rate, setRate] = useState('');
  const [durationValue, setDurationValue] = useState('');
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('years');
  const [finalAmount, setFinalAmount] = useState('');
  const [withComparison, setWithComparison] = useState(true);
  const [result, setResult] = useState<SimpleResult | null>(null);
  const [copied, setCopied] = useState(false);

  const currency = currencies.find((c) => c.code === currencyCode) ?? currencies[0];
  const info = simpleModes[mode];

  const clearResult = useCallback(() => setResult(null), []);

  const flash = useCallback(() => {
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }, []);

  const changeMode = useCallback((m: SimpleMode) => {
    setMode(m);
    setResult(null);
  }, []);

  const reset = useCallback(() => {
    setPrincipal('');
    setRate('');
    setDurationValue('');
    setDurationUnit('years');
    setFinalAmount('');
    setResult(null);
  }, []);

  const runCalculate = useCallback(() => {
    const input = { principal, rate, durationValue, durationUnit, finalAmount };
    if (mode === 'interest' || mode === 'finalAmount') setResult(calcSimpleInterest(input));
    else if (mode === 'principal') setResult(calcPrincipalFromAmount(input));
    else if (mode === 'rate') setResult(calcRate(input));
    else setResult(calcDuration(input));
  }, [mode, principal, rate, durationValue, durationUnit, finalAmount]);

  const summary = useMemo(() => (result?.ok ? result : null), [result]);

  const copyResult = useCallback(async () => {
    if (!summary) return;
    const unit = durationUnits.find((u) => u.id === durationUnit)?.label.toLowerCase() ?? durationUnit;
    const text = [
      'Simple interest calculation (I = P × r × t)',
      ...(summary.principal !== null ? [`Principal: ${formatMoney(summary.principal, currency)}`] : []),
      ...(summary.rate !== null ? [`Annual rate: ${formatPercent(summary.rate)}`] : []),
      ...(summary.years !== null ? [`Duration: ${round(summary.years, 4)} years (${round(summary.years * 12, 2)} months)`] : []),
      ...(summary.interest !== null ? [`Interest: ${formatMoney(summary.interest, currency)}`] : []),
      ...(summary.finalAmount !== null ? [`Final amount: ${formatMoney(summary.finalAmount, currency)}`] : []),
      `Duration entered: ${durationValue} ${unit} (months ÷ 12, days ÷ 365).`,
      'Simple interest only — no compounding.',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      flash();
    } catch {
      setCopied(false);
    }
  }, [summary, currency, durationUnit, durationValue, flash]);

  // Optional comparison: same principal, nominal annual rate and duration,
  // compounded annually (so the annual rate applies directly).
  const comparison = useMemo(() => {
    if (!summary || !withComparison) return null;
    const p = summary.principal;
    const r = summary.rate;
    const t = summary.years;
    if (p === null || r === null || t === null || p <= 0 || t <= 0) return null;
    const simpleFinal = p * (1 + (r / 100) * t);
    const compoundFinal = p * (1 + r / 100) ** t;
    return {
      simpleFinal,
      simpleInterest: simpleFinal - p,
      compoundFinal,
      compoundInterest: compoundFinal - p,
      difference: compoundFinal - simpleFinal,
    };
  }, [summary, withComparison]);

  const faqs: ToolFAQEntry[] = [
    {
      question: 'What is the difference between simple and compound interest?',
      answer:
        'Simple interest is always calculated only on the original principal: 1,000 at 10% earns 100 every year, forever. Compound interest is calculated on the balance, so interest itself earns interest: the same 1,000 at 10% compounded annually reaches 1,331 after 3 years instead of 1,300. The comparison section on this page shows the difference for your own numbers.',
    },
    {
      question: 'How are months and days converted?',
      answer:
        'One documented convention throughout: months are 1/12 of a year and days are 1/365 of a year. So 6 months = 0.5 years and 365 days = 1 year. The tool never mixes conventions silently — the steps show the converted time in years.',
    },
    {
      question: 'How do I calculate the interest amount?',
      answer:
        'Interest = principal × rate × time. For 1,000 at 5% for 2 years: 1,000 × 0.05 × 2 = 100, giving a final amount of 1,100. The first mode computes this for any values you enter.',
    },
    {
      question: 'Does the currency selector convert between currencies?',
      answer:
        'No. It only changes the display format ($, €, £, Kz, R$…). The maths is identical — this tool never converts currencies or uses exchange rates.',
    },
    {
      question: 'Why is a negative rate or duration rejected?',
      answer:
        'Simple interest models growth from a principal. A final amount below the principal would need negative interest, and the formulas for rate and duration divide by principal × time, which must stay positive — so inconsistent combinations are rejected with an explanation instead of showing nonsense.',
    },
    {
      question: 'Do my numbers get stored or sent anywhere?',
      answer: 'No. Every calculation runs instantly in your browser — nothing is sent to or saved on any server.',
    },
  ];

  const educational: Array<{ title: string; formula: string; example: string }> = [
    { title: 'What simple interest means', formula: 'Interest is earned only on the original principal', example: '1,000 at 10% earns 100 in year 1, 100 in year 2, 100 in year 10 — always 100.' },
    { title: 'The interest formula', formula: 'I = P × r × t', example: 'P = 1,000, r = 5% (0.05), t = 2 years → I = 1,000 × 0.05 × 2 = 100.' },
    { title: 'The final amount', formula: 'A = P × (1 + r × t)', example: '1,000 × (1 + 0.05 × 2) = 1,000 × 1.10 = 1,100.' },
    { title: 'Solving backwards', formula: 'P = A ÷ (1 + r × t) · r = (A − P) ÷ (P × t) · t = (A − P) ÷ (P × r)', example: 'A = 1,100 at 5% for 2 years → P = 1,100 ÷ 1.10 = 1,000.' },
    { title: 'Simple vs compound', formula: 'Simple grows linearly, compound grows on itself', example: '1,000 at 10%: simple 3 years → 1,300; compounded annually → 1,331.' },
  ];

  const inputCls = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';
  const labelCls = 'mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400';

  const headline =
    summary === null
      ? ''
      : mode === 'principal'
        ? summary.principal !== null
          ? formatMoney(summary.principal, currency)
          : ''
        : summary.finalAmount !== null
          ? formatMoney(summary.finalAmount, currency)
          : '';

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Pick a calculation mode — interest, final amount, principal, rate or duration — and the fields adapt.',
        'Enter the values you know. Choose the duration unit (years, months or days) and the display currency (formatting only).',
        'Press Calculate: the interest and final amount are highlighted, with every formula step shown.',
        'Enable the comparison to see how much more the same terms would earn with compound interest (annual compounding).',
      ]}
      privacyNote="Your calculations are performed directly in your browser. Nothing is sent to or stored on our servers."
      faqs={faqs}
      educational={educational}
      educationalTitle="How Simple Interest Works"
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            <fieldset className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <legend className="px-1 text-sm font-semibold text-ink-900 dark:text-white">Calculation mode</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                {modeOrder.map((m) => (
                  <button
                    key={m}
                    onClick={() => changeMode(m)}
                    className={`rounded-xl border p-3 text-left transition-colors ${mode === m ? 'border-primary-500 bg-primary-50 dark:border-primary-500 dark:bg-primary-500/10' : 'border-line bg-surface hover:border-primary-300 dark:border-night-700 dark:bg-night-800'}`}
                  >
                    <span className="block text-sm font-semibold text-ink-900 dark:text-white">{simpleModes[m].label}</span>
                    <span className="mt-0.5 block text-xs text-ink-400 dark:text-slate-500">{simpleModes[m].question}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <p className="mb-3 text-sm font-semibold text-ink-900 dark:text-white">{info.question}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(mode === 'interest' || mode === 'finalAmount' || mode === 'rate' || mode === 'duration') && (
                  <div>
                    <label htmlFor="si-principal" className={labelCls}>Initial principal</label>
                    <input id="si-principal" type="text" inputMode="decimal" value={principal} onChange={(e) => { setPrincipal(e.target.value); clearResult(); }} placeholder="e.g. 1000" className={inputCls} />
                  </div>
                )}
                {(mode === 'interest' || mode === 'finalAmount' || mode === 'principal' || mode === 'duration') && (
                  <div>
                    <label htmlFor="si-rate" className={labelCls}>Annual interest rate (%)</label>
                    <input id="si-rate" type="text" inputMode="decimal" value={rate} onChange={(e) => { setRate(e.target.value); clearResult(); }} placeholder="e.g. 5" className={inputCls} />
                  </div>
                )}
                {mode !== 'duration' && (
                  <div>
                    <label htmlFor="si-duration" className={labelCls}>Duration</label>
                    <div className="flex gap-2">
                      <input id="si-duration" type="text" inputMode="decimal" value={durationValue} onChange={(e) => { setDurationValue(e.target.value); clearResult(); }} placeholder="e.g. 2" className={inputCls} />
                      <select aria-label="Duration unit" value={durationUnit} onChange={(e) => { setDurationUnit(e.target.value as DurationUnit); clearResult(); }} className={`${inputCls} !w-28`}>
                        {durationUnits.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
                      </select>
                    </div>
                  </div>
                )}
                {(mode === 'principal' || mode === 'rate' || mode === 'duration') && (
                  <div>
                    <label htmlFor="si-final" className={labelCls}>Final amount</label>
                    <input id="si-final" type="text" inputMode="decimal" value={finalAmount} onChange={(e) => { setFinalAmount(e.target.value); clearResult(); }} placeholder="e.g. 1100" className={inputCls} />
                  </div>
                )}
                <div>
                  <label htmlFor="si-currency" className={labelCls}>Currency (display format only — no conversion)</label>
                  <select id="si-currency" value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value)} className={inputCls}>
                    {currencies.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name} ({c.symbol})</option>)}
                  </select>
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
                {simpleErrorMessages[result.error]}
              </div>
            )}

            {summary && (
              <>
                <div className="rounded-xl border border-primary-200 bg-primary-50 p-5 dark:border-primary-500/40 dark:bg-primary-500/10">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">
                        {mode === 'principal' ? 'Required principal' : 'Final amount'}
                      </p>
                      <p className="mt-1 text-4xl font-bold tracking-tight text-ink-900 dark:text-white">{headline}</p>
                    </div>
                    <button onClick={copyResult} className="btn-secondary !px-3 !py-2 text-xs">
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? 'Copied!' : 'Copy result'}
                    </button>
                  </div>

                  <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-primary-200/60 pt-3 text-sm sm:grid-cols-2 lg:grid-cols-4 dark:border-primary-500/20">
                    {summary.principal !== null && <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Principal</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.principal, currency)}</dd></div>}
                    {summary.rate !== null && <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Annual rate</dt><dd className="text-ink-600 dark:text-slate-400">{formatPercent(summary.rate)}</dd></div>}
                    {summary.years !== null && <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Duration</dt><dd className="text-ink-600 dark:text-slate-400">{round(summary.years, 4)} years ({round(summary.years * 12, 2)} months)</dd></div>}
                    {summary.interest !== null && <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Interest</dt><dd className="font-semibold text-emerald-700 dark:text-emerald-400">{formatMoney(summary.interest, currency)}</dd></div>}
                  </dl>

                  {summary.steps.length > 0 && (
                    <ol className="mt-4 space-y-1 border-t border-primary-200/60 pt-3 text-xs leading-relaxed text-ink-500 dark:border-primary-500/20 dark:text-slate-400">
                      {summary.steps.map((s, i) => <li key={i}>{s}</li>)}
                    </ol>
                  )}

                  {summary.note && (
                    <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-surface px-3 py-2 text-xs leading-relaxed text-ink-500 dark:bg-night-800 dark:text-slate-400">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {summary.note}
                    </p>
                  )}
                </div>

                <label className="flex items-center gap-2 text-sm font-medium text-ink-700 dark:text-slate-300">
                  <input type="checkbox" checked={withComparison} onChange={(e) => setWithComparison(e.target.checked)} className="h-4 w-4 rounded border-line text-primary-600 focus:ring-primary-500" />
                  Compare with compound interest (same principal, rate and duration, compounded annually)
                </label>

                {comparison && (
                  <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-900 dark:text-white">
                      <Scale className="h-4 w-4 text-primary-600 dark:text-primary-400" /> Simple vs compound — same {formatMoney(comparison.simpleFinal - comparison.simpleInterest, currency)}, same rate, same duration
                    </h3>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl bg-surface p-3 dark:bg-night-800">
                        <p className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-slate-400">Simple interest</p>
                        <p className="mt-1 text-2xl font-bold text-ink-900 dark:text-white">{formatMoney(comparison.simpleInterest, currency)}</p>
                        <p className="mt-1 text-xs text-ink-500 dark:text-slate-400">Final amount {formatMoney(comparison.simpleFinal, currency)} — interest only on the original principal.</p>
                      </div>
                      <div className="rounded-xl bg-surface p-3 dark:bg-night-800">
                        <p className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-slate-400">Compound interest (annual)</p>
                        <p className="mt-1 text-2xl font-bold text-ink-900 dark:text-white">{formatMoney(comparison.compoundInterest, currency)}</p>
                        <p className="mt-1 text-xs text-ink-500 dark:text-slate-400">Final amount {formatMoney(comparison.compoundFinal, currency)} — interest also earns interest.</p>
                      </div>
                      <div className="rounded-xl bg-primary-50 p-3 dark:bg-primary-500/10">
                        <p className="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">Difference</p>
                        <p className="mt-1 text-2xl font-bold text-ink-900 dark:text-white">{formatMoney(comparison.difference, currency)}</p>
                        <p className="mt-1 text-xs text-ink-500 dark:text-slate-400">How much more compounding earns over the same term.</p>
                      </div>
                    </div>
                    <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-ink-500 dark:text-slate-400">
                      <Percent className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Simple interest is calculated only on the original principal; compound interest includes previously accumulated interest, so it grows faster.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      }
    />
  );
}
