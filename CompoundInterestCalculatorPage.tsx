import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, RotateCcw, Calculator, Download, TrendingUp, Info } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';
import { downloadTextFile } from '@/lib/files';
import {
  calcCompound,
  simpleVsCompound,
  growthToCsv,
  compoundErrorMessages,
  compoundingFrequencies,
  contributionFrequencies,
  contributionTimings,
  formatMoney,
  round,
  currencies,
  type CompoundResult,
  type CompoundingFrequency,
  type ContributionFrequency,
  type ContributionTiming,
} from '@/lib/compoundCalc';

export function CompoundInterestCalculatorPage({ tool }: { tool: Tool }) {
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [principal, setPrincipal] = useState('');
  const [annualRate, setAnnualRate] = useState('');
  const [durationValue, setDurationValue] = useState('');
  const [durationUnit, setDurationUnit] = useState<'years' | 'months'>('years');
  const [compounding, setCompounding] = useState('monthly');
  const [contribution, setContribution] = useState('');
  const [contributionFrequency, setContributionFrequency] = useState('monthly');
  const [contributionTiming, setContributionTiming] = useState('end');
  const [withContributions, setWithContributions] = useState(false);
  const [result, setResult] = useState<CompoundResult | null>(null);
  const [copied, setCopied] = useState(false);

  const currency = currencies.find((c) => c.code === currencyCode) ?? currencies[0];

  const clearResult = useCallback(() => setResult(null), []);

  const flash = useCallback(() => {
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }, []);

  const reset = useCallback(() => {
    setPrincipal('');
    setAnnualRate('');
    setDurationValue('');
    setDurationUnit('years');
    setCompounding('monthly');
    setContribution('');
    setContributionFrequency('monthly');
    setContributionTiming('end');
    setWithContributions(false);
    setResult(null);
  }, []);

  const runCalculate = useCallback(() => {
    setResult(calcCompound({
      principal,
      annualRate,
      durationValue,
      durationUnit,
      compounding: compounding as CompoundingFrequency,
      contribution: withContributions ? contribution : '',
      contributionFrequency: contributionFrequency as ContributionFrequency,
      contributionTiming: contributionTiming as ContributionTiming,
    }));
  }, [principal, annualRate, durationValue, durationUnit, compounding, withContributions, contribution, contributionFrequency, contributionTiming]);

  const summary = useMemo(() => (result?.ok ? result : null), [result]);

  const copyResult = useCallback(async () => {
    if (!summary) return;
    const text = [
      'Compound interest projection (mathematical, not guaranteed)',
      `Initial principal: ${formatMoney(summary.principal, currency)}`,
      `Nominal annual rate: ${round(summary.annualRate, 2)}% (${summary.compounding} compounding)`,
      `Effective annual rate: ${round(summary.effectiveAnnualRate, 2)}%`,
      `Total contributed: ${formatMoney(summary.totalContributed, currency)}`,
      `Total invested: ${formatMoney(summary.totalInvested, currency)}`,
      `Interest earned: ${formatMoney(summary.interestEarned, currency)}`,
      `Final balance: ${formatMoney(summary.finalBalance, currency)}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      flash();
    } catch {
      setCopied(false);
    }
  }, [summary, currency, flash]);

  const exportCsv = useCallback(() => {
    if (!summary || summary.growth.length === 0) return;
    downloadTextFile(growthToCsv(summary.growth), 'compound-growth-projection.csv', 'text/csv');
  }, [summary]);

  // Simple vs compound comparison on the same terms.
  const comparison = useMemo(() => {
    if (!summary) return null;
    const perYear = { daily: 365, weekly: 52, monthly: 12, quarterly: 4, semiannually: 2, annually: 1 }[summary.compounding];
    const years = summary.growth.length / perYear;
    return simpleVsCompound(summary.principal, summary.annualRate, Math.max(years, 1));
  }, [summary]);

  const investedShare = summary && summary.finalBalance > 0
    ? summary.totalInvested / summary.finalBalance
    : null;

  const faqs: ToolFAQEntry[] = [
    {
      question: 'What is the difference between simple and compound interest?',
      answer:
        'Simple interest is always calculated on the original principal: 1,000 at 10% for 3 years earns 100 every year, 300 in total. Compound interest is calculated on the balance, so interest itself earns interest: the same 1,000 at 10% compounded annually grows to 1,331 — 331 in interest.',
    },
    {
      question: 'Why does compounding frequency change the result?',
      answer:
        'The more often interest is added, the sooner it starts earning interest itself. 1,000 at 10% for one year gives 1,100 compounded annually but about 1,104.71 compounded monthly. The effective annual rate shown with the results captures this difference.',
    },
    {
      question: 'What is the difference between the nominal and effective rate?',
      answer:
        'The nominal rate is the stated annual rate (e.g. 10%). The effective annual rate is what you actually earn in a year once compounding is taken into account (10% compounded monthly ≈ 10.47%). The results show both, clearly labelled.',
    },
    {
      question: 'How are regular contributions handled?',
      answer:
        'Contributions are applied period by period at the chosen frequency and timing — either at the beginning (they earn interest from that same period) or at the end (they start earning from the next period). They are never simply added at the end without interest.',
    },
    {
      question: 'Does the currency selector convert between currencies?',
      answer:
        'No. It only changes the display format ($, €, £, Kz, R$…). The maths is identical — this tool never converts currencies or uses exchange rates.',
    },
    {
      question: 'Are these results guaranteed?',
      answer:
        'No. The projection is a mathematical calculation of compound growth at a constant rate. Real investments fluctuate, fees reduce returns, and taxes may apply — actual results will differ.',
    },
    {
      question: 'Do my numbers get stored or sent anywhere?',
      answer: 'No. Every calculation runs instantly in your browser — nothing is sent to or saved on any server.',
    },
  ];

  const educational: Array<{ title: string; formula: string; example: string }> = [
    { title: 'Compound interest', formula: 'A = P × (1 + r/m)^(m×t)', example: '1,000 at 10% annually for 1 year → 1,000 × 1.10 = 1,100.' },
    { title: 'Simple interest (contrast)', formula: 'A = P × (1 + r×t)', example: '1,000 at 10% for 3 years simple → 1,300; compounded → 1,331.' },
    { title: 'Compounding frequency', formula: 'Periodic rate = annual rate ÷ m', example: '10% monthly = 0.8333% per month; 12 compounding steps per year instead of 1.' },
    { title: 'Regular contributions', formula: 'Each deposit grows from the moment it is applied', example: '100 per month at 1% monthly: the first deposit compounds 12 times, the last one not at all.' },
    { title: 'Invested vs interest', formula: 'Interest = final balance − total invested', example: 'Total invested 2,200, final 2,395.08 → 195.08 earned purely from interest.' },
  ];

  const inputCls = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';
  const labelCls = 'mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400';

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Enter the initial investment, annual rate and duration, then choose how often interest compounds.',
        'Optionally enable regular contributions with their frequency and timing (beginning or end of each period).',
        'Choose the display currency (formatting only — no conversion) and press Calculate.',
        'The final balance is shown prominently, with the growth chart, the projection table, CSV export and copy.',
      ]}
      privacyNote="Your calculations are performed directly in your browser. Nothing is sent to or stored on our servers."
      faqs={faqs}
      educational={educational}
      educationalTitle="Understanding Compound Interest"
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="ci-principal" className={labelCls}>Initial investment (principal)</label>
                  <input id="ci-principal" type="text" inputMode="decimal" value={principal} onChange={(e) => { setPrincipal(e.target.value); clearResult(); }} placeholder="e.g. 1000" className={inputCls} />
                </div>
                <div>
                  <label htmlFor="ci-rate" className={labelCls}>Annual interest rate (%) — nominal</label>
                  <input id="ci-rate" type="text" inputMode="decimal" value={annualRate} onChange={(e) => { setAnnualRate(e.target.value); clearResult(); }} placeholder="e.g. 10" className={inputCls} />
                </div>
                <div>
                  <label htmlFor="ci-duration" className={labelCls}>Investment duration</label>
                  <div className="flex gap-2">
                    <input id="ci-duration" type="text" inputMode="decimal" value={durationValue} onChange={(e) => { setDurationValue(e.target.value); clearResult(); }} placeholder="e.g. 5" className={inputCls} />
                    <select aria-label="Duration unit" value={durationUnit} onChange={(e) => { setDurationUnit(e.target.value as 'years' | 'months'); clearResult(); }} className={`${inputCls} !w-28`}>
                      <option value="years">Years</option>
                      <option value="months">Months</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="ci-comp" className={labelCls}>Compounding frequency</label>
                  <select id="ci-comp" value={compounding} onChange={(e) => { setCompounding(e.target.value); clearResult(); }} className={inputCls}>
                    {compoundingFrequencies.map((f) => <option key={f.id} value={f.id}>{f.label} ({f.perYear}/year)</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="ci-currency" className={labelCls}>Currency (display format only — no conversion)</label>
                  <select id="ci-currency" value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value)} className={inputCls}>
                    {currencies.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name} ({c.symbol})</option>)}
                  </select>
                </div>
              </div>

              <label className="mt-4 flex items-center gap-2 text-sm font-medium text-ink-700 dark:text-slate-300">
                <input type="checkbox" checked={withContributions} onChange={(e) => { setWithContributions(e.target.checked); clearResult(); }} className="h-4 w-4 rounded border-line text-primary-600 focus:ring-primary-500" />
                Include regular contributions
              </label>

              {withContributions && (
                <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-line bg-surface p-3 sm:grid-cols-3 dark:border-night-700 dark:bg-night-800">
                  <div>
                    <label htmlFor="ci-contrib" className={labelCls}>Contribution amount</label>
                    <input id="ci-contrib" type="text" inputMode="decimal" value={contribution} onChange={(e) => { setContribution(e.target.value); clearResult(); }} placeholder="e.g. 100" className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="ci-contribfreq" className={labelCls}>Contribution frequency</label>
                    <select id="ci-contribfreq" value={contributionFrequency} onChange={(e) => { setContributionFrequency(e.target.value); clearResult(); }} className={inputCls}>
                      {contributionFrequencies.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ci-contribtime" className={labelCls}>Contribution timing</label>
                    <select id="ci-contribtime" value={contributionTiming} onChange={(e) => { setContributionTiming(e.target.value); clearResult(); }} className={inputCls}>
                      {contributionTimings.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                  </div>
                </div>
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
                {compoundErrorMessages[result.error]}
              </div>
            )}

            {summary && (
              <>
                <div className="rounded-xl border border-primary-200 bg-primary-50 p-5 dark:border-primary-500/40 dark:bg-primary-500/10">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">Final balance (projected)</p>
                      <p className="mt-1 text-4xl font-bold tracking-tight text-ink-900 dark:text-white">{formatMoney(summary.finalBalance, currency)}</p>
                      <p className="mt-1 text-sm font-medium text-ink-600 dark:text-slate-300">{summary.nominalNote}</p>
                    </div>
                    <div className="flex gap-2">
                      {summary.growth.length > 0 && (
                        <button onClick={exportCsv} className="btn-secondary !px-3 !py-2 text-xs">
                          <Download className="h-3.5 w-3.5" /> CSV
                        </button>
                      )}
                      <button onClick={copyResult} className="btn-secondary !px-3 !py-2 text-xs">
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? 'Copied!' : 'Copy result'}
                      </button>
                    </div>
                  </div>

                  <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-primary-200/60 pt-3 text-sm sm:grid-cols-2 lg:grid-cols-4 dark:border-primary-500/20">
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Initial principal</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.principal, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Total contributions</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.totalContributed, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Total invested</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.totalInvested, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Interest earned</dt><dd className="font-semibold text-emerald-700 dark:text-emerald-400">{formatMoney(summary.interestEarned, currency)}</dd></div>
                  </dl>

                  {investedShare !== null && summary.interestEarned > 0 && (
                    <div className="mt-4">
                      <div className="flex h-4 overflow-hidden rounded-full">
                        <div className="bg-primary-500" style={{ width: `${investedShare * 100}%` }} title="Invested capital" />
                        <div className="bg-emerald-400" style={{ width: `${(1 - investedShare) * 100}%` }} title="Interest earned" />
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-4 text-xs text-ink-600 dark:text-slate-300">
                        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-primary-500" /> Invested {formatMoney(summary.totalInvested, currency)} ({round(investedShare * 100, 1)}%)</span>
                        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Interest {formatMoney(summary.interestEarned, currency)} ({round((1 - investedShare) * 100, 1)}%)</span>
                      </div>
                    </div>
                  )}
                </div>

                {comparison && (
                  <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-900 dark:text-white">
                      <TrendingUp className="h-4 w-4 text-primary-600 dark:text-primary-400" /> Simple vs compound interest — same {formatMoney(summary.principal, currency)}, same rate, same duration
                    </h3>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-surface p-3 dark:bg-night-800">
                        <p className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-slate-400">Simple interest</p>
                        <p className="mt-1 text-2xl font-bold text-ink-900 dark:text-white">{formatMoney(comparison.simple, currency)}</p>
                        <p className="mt-1 text-xs text-ink-500 dark:text-slate-400">P × (1 + r × t) — interest never compounds.</p>
                      </div>
                      <div className="rounded-xl bg-primary-50 p-3 dark:bg-primary-500/10">
                        <p className="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">Compound interest (annual)</p>
                        <p className="mt-1 text-2xl font-bold text-ink-900 dark:text-white">{formatMoney(comparison.compound, currency)}</p>
                        <p className="mt-1 text-xs text-ink-500 dark:text-slate-400">P × (1 + r)^t — interest earns interest.</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
                  <div className="flex h-40 items-end gap-1" role="img" aria-label="Growth chart: invested capital versus interest earned over time">
                    {summary.growth.map((g) => {
                      const max = summary.finalBalance || 1;
                      const investedPct = (g.startBalance + g.contributions) / max * 100;
                      const interestPct = Math.max(g.endBalance - g.startBalance - g.contributions, 0) / max * 100;
                      return (
                        <div key={g.index} className="group relative flex-1" style={{ minWidth: 4 }}>
                          <div className="flex h-40 flex-col justify-end">
                            <div className="w-full bg-emerald-400/80 transition-colors group-hover:bg-emerald-300" style={{ height: `${interestPct}%` }} />
                            <div className="w-full bg-primary-500/80 transition-colors group-hover:bg-primary-400" style={{ height: `${investedPct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-4 text-xs text-ink-600 dark:text-slate-300">
                    <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-primary-500" /> Invested capital</span>
                    <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Accumulated interest</span>
                  </div>
                  <p className="mt-2 text-xs text-ink-500 dark:text-slate-400">
                    Chart derived from the projection table below — each bar is one {summary.growth.length > 0 ? summary.growth[0].label.split(' ')[0].toLowerCase() : 'period'} group.
                  </p>
                </div>

                {summary.growth.length > 0 && (
                  <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
                    <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Growth projection</h3>
                    <div className="mt-3 max-h-96 overflow-auto rounded-xl border border-line dark:border-night-700">
                      <table className="w-full min-w-[560px] text-xs">
                        <thead className="sticky top-0 bg-surface text-left font-semibold text-ink-700 dark:bg-night-800 dark:text-slate-300">
                          <tr>
                            <th className="px-3 py-2">Period</th>
                            <th className="px-3 py-2">Starting balance</th>
                            <th className="px-3 py-2">Contributions</th>
                            <th className="px-3 py-2">Interest earned</th>
                            <th className="px-3 py-2">Ending balance</th>
                          </tr>
                        </thead>
                        <tbody className="text-ink-600 dark:text-slate-400">
                          {summary.growth.map((g) => (
                            <tr key={g.index} className="border-t border-line/60 dark:border-night-700/60">
                              <td className="px-3 py-1.5">{g.label}</td>
                              <td className="px-3 py-1.5">{formatMoney(g.startBalance, currency)}</td>
                              <td className="px-3 py-1.5">{formatMoney(g.contributions, currency)}</td>
                              <td className="px-3 py-1.5">{formatMoney(g.interest, currency)}</td>
                              <td className="px-3 py-1.5">{formatMoney(g.endBalance, currency)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <ul className="mt-3 space-y-1 text-xs leading-relaxed text-ink-500 dark:text-slate-400">
                      {summary.assumptions.map((a, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <Info className="mt-0.5 h-3 w-3 shrink-0" /> {a}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="flex items-start gap-1.5 rounded-lg bg-surface px-3 py-2 text-xs leading-relaxed text-ink-500 dark:bg-night-800 dark:text-slate-400">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  This projection is a mathematical calculation of compound growth at a constant rate — not investment advice, not a guaranteed return. Real investments fluctuate and fees or taxes are not modelled.
                </p>
              </>
            )}
          </div>
        </div>
      }
    />
  );
}
