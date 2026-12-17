import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, RotateCcw, Calculator, Wallet, Info, AlertTriangle } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';
import {
  grossToNet,
  netToGross,
  hourlySalary,
  annualToPeriod,
  salaryIncrease,
  salaryModes,
  salaryErrorMessages,
  paymentFrequencies,
  emptyDeductions,
  formatMoney,
  formatPercent,
  round,
  currencies,
  type SalaryMode,
  type SalaryResult,
  type PaymentFrequency,
  type Deductions,
} from '@/lib/salaryCalc';

const modeOrder: SalaryMode[] = ['grossToNet', 'netToGross', 'hourly', 'annualToPeriod', 'increase'];

export function SalaryCalculatorPage({ tool }: { tool: Tool }) {
  const [mode, setMode] = useState<SalaryMode>('grossToNet');
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [amount, setAmount] = useState('');
  const [net, setNet] = useState('');
  const [frequency, setFrequency] = useState<PaymentFrequency>('monthly');
  const [deductions, setDeductions] = useState<Deductions>(emptyDeductions);
  const [hourlyRate, setHourlyRate] = useState('');
  const [hoursPerDay, setHoursPerDay] = useState('8');
  const [daysPerWeek, setDaysPerWeek] = useState('5');
  const [weeksPerYear, setWeeksPerYear] = useState('52');
  const [annual, setAnnual] = useState('');
  const [current, setCurrent] = useState('');
  const [increasePercent, setIncreasePercent] = useState('');
  const [increaseFixed, setIncreaseFixed] = useState('');
  const [result, setResult] = useState<SalaryResult | null>(null);
  const [copied, setCopied] = useState(false);

  const currency = currencies.find((c) => c.code === currencyCode) ?? currencies[0];
  const info = salaryModes[mode];

  const setDeduction = useCallback((key: keyof Deductions, value: string) => {
    setDeductions((prev) => ({ ...prev, [key]: value }));
    setResult(null);
  }, []);

  const flash = useCallback(() => {
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }, []);

  const changeMode = useCallback((m: SalaryMode) => {
    setMode(m);
    setResult(null);
  }, []);

  const reset = useCallback(() => {
    setAmount('');
    setNet('');
    setFrequency('monthly');
    setDeductions(emptyDeductions);
    setHourlyRate('');
    setHoursPerDay('8');
    setDaysPerWeek('5');
    setWeeksPerYear('52');
    setAnnual('');
    setCurrent('');
    setIncreasePercent('');
    setIncreaseFixed('');
    setResult(null);
  }, []);

  const runCalculate = useCallback(() => {
    if (mode === 'grossToNet') setResult(grossToNet({ amount, frequency, deductions, hoursPerWeek: '' }));
    else if (mode === 'netToGross') setResult(netToGross({ net, frequency, deductions }));
    else if (mode === 'hourly') setResult(hourlySalary({ hourlyRate, hoursPerDay, daysPerWeek, weeksPerYear }));
    else if (mode === 'annualToPeriod') setResult(annualToPeriod({ annual, frequency, hoursPerWeek: hoursPerDay === '' ? '' : '40', daysPerWeek }));
    else setResult(salaryIncrease({ current, percent: increasePercent, fixed: increaseFixed }));
  }, [mode, amount, frequency, deductions, net, hourlyRate, hoursPerDay, daysPerWeek, weeksPerYear, annual, current, increasePercent, increaseFixed]);

  const summary = useMemo(() => (result?.ok ? result : null), [result]);

  const copyResult = useCallback(async () => {
    if (!summary) return;
    const parts: string[] = ['Salary calculation — flat-percentage estimate, not an official payroll calculation'];
    if (summary.mode === 'grossToNet' || summary.mode === 'netToGross') {
      parts.push(
        `Gross: ${formatMoney(summary.gross ?? 0, currency)}`,
        `Income tax: ${formatMoney(summary.tax ?? 0, currency)}`,
        `Social security: ${formatMoney(summary.socialSecurity ?? 0, currency)}`,
        `Other deductions: ${formatMoney((summary.otherPercentAmount ?? 0) + (summary.fixedAmount ?? 0), currency)}`,
        `Total deductions: ${formatMoney(summary.totalDeductions ?? 0, currency)} (${formatPercent(summary.effectiveDeductionPercent ?? 0)})`,
        `Net: ${formatMoney(summary.net ?? 0, currency)}`,
      );
    } else if (summary.earnings) {
      parts.push(
        `Daily: ${formatMoney(summary.earnings.daily, currency)}`,
        `Weekly: ${formatMoney(summary.earnings.weekly, currency)}`,
        `Monthly average: ${formatMoney(summary.earnings.monthly, currency)}`,
        `Annual: ${formatMoney(summary.earnings.annual, currency)}`,
      );
    } else if (summary.periodAmounts) {
      parts.push(...summary.periodAmounts.map((p) => `${paymentFrequencies.find((f) => f.id === p.frequency)?.label ?? p.frequency}: ${formatMoney(p.amount, currency)}`));
    } else if (summary.increase) {
      parts.push(
        `Old salary: ${formatMoney(summary.increase.old, currency)}`,
        `Increase: ${formatMoney(summary.increase.amount, currency)} (${formatPercent(summary.increase.percent)})`,
        `New salary: ${formatMoney(summary.increase.new, currency)}`,
      );
    }
    try {
      await navigator.clipboard.writeText(parts.join('\n'));
      flash();
    } catch {
      setCopied(false);
    }
  }, [summary, currency, flash]);

  const faqs: ToolFAQEntry[] = [
    {
      question: 'Are the tax and social security percentages official?',
      answer:
        'No. Every percentage comes from you — the tool ships no country tax rates at all. Real payroll calculations may include progressive tax brackets, allowances, exemptions, contributions and jurisdiction-specific rules, so this flat-percentage estimate will not match an official payslip in most countries.',
    },
    {
      question: 'What is the difference between biweekly and twice-monthly?',
      answer:
        'Biweekly means every 2 weeks — 26 payments a year. Twice monthly means 2 payments a month on fixed dates — 24 payments a year. The same annual salary divided biweekly pays slightly more per payment (annual ÷ 26 vs annual ÷ 24); the results show both so the difference is visible.',
    },
    {
      question: 'How is the monthly amount from hourly wages calculated?',
      answer:
        'Daily = rate × hours/day; weekly = daily × days/week; annual = weekly × weeks/year; monthly = annual ÷ 12. The monthly figure is an annual average — real calendar months have different working days. The assumptions you enter (8 h/day, 5 days/week, 52 weeks/year by default) drive everything.',
    },
    {
      question: 'Why is the net salary negative or zero?',
      answer:
        'If the percentages and fixed deductions you enter exceed the gross salary, the net goes negative — the tool shows a clear warning instead of hiding it. It does not silently clamp the result to zero.',
    },
    {
      question: 'Does the currency selector convert between currencies?',
      answer:
        'No. It only changes the display format ($, €, £, Kz, R$…). The maths is identical — this tool never converts currencies or uses exchange rates.',
    },
    {
      question: 'Do my numbers get stored or sent anywhere?',
      answer: 'No. Every calculation runs instantly in your browser — nothing is sent to or saved on any server.',
    },
  ];

  const educational: Array<{ title: string; formula: string; example: string }> = [
    { title: 'Gross salary', formula: 'Everything before deductions', example: 'A monthly gross of 3,000 is what the contract states, before tax or contributions.' },
    { title: 'Net salary', formula: 'Net = gross − deductions', example: '3,000 − 15% tax (450) − 10% social security (300) = 2,250 net.' },
    { title: 'Payroll deductions', formula: 'Tax + social security + other % + fixed', example: 'Percentages apply to gross; fixed amounts (union fees, insurance) subtract as-is.' },
    { title: 'Hourly to annual', formula: 'Annual = rate × h/day × days/week × weeks/year', example: '10/h × 8 × 5 × 52 = 20,800 per year, a monthly average of 1,733.33.' },
    { title: 'Biweekly vs twice-monthly', formula: '26 payments vs 24 payments', example: '52,000/year: biweekly pays 2,000; twice-monthly pays 2,166.67 — different splits of the same total.' },
  ];

  const inputCls = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';
  const labelCls = 'mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400';

  const deductionInputs = (
    <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-line bg-surface p-3 sm:grid-cols-2 dark:border-night-700 dark:bg-night-800">
      <div>
        <label htmlFor="sc-tax" className={labelCls}>Income tax (% of gross)</label>
        <input id="sc-tax" type="text" inputMode="decimal" value={deductions.taxPercent} onChange={(e) => setDeduction('taxPercent', e.target.value)} placeholder="e.g. 15" className={inputCls} />
      </div>
      <div>
        <label htmlFor="sc-ss" className={labelCls}>Social security (% of gross)</label>
        <input id="sc-ss" type="text" inputMode="decimal" value={deductions.socialSecurityPercent} onChange={(e) => setDeduction('socialSecurityPercent', e.target.value)} placeholder="e.g. 10" className={inputCls} />
      </div>
      <div>
        <label htmlFor="sc-other" className={labelCls}>Other percentage deductions (% of gross)</label>
        <input id="sc-other" type="text" inputMode="decimal" value={deductions.otherPercent} onChange={(e) => setDeduction('otherPercent', e.target.value)} placeholder="e.g. 2" className={inputCls} />
      </div>
      <div>
        <label htmlFor="sc-fixed" className={labelCls}>Fixed deductions (per payslip)</label>
        <input id="sc-fixed" type="text" inputMode="decimal" value={deductions.fixedAmount} onChange={(e) => setDeduction('fixedAmount', e.target.value)} placeholder="e.g. 50" className={inputCls} />
      </div>
      <p className="flex items-start gap-1.5 text-xs leading-relaxed text-ink-500 sm:col-span-2 dark:text-slate-400">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        All percentages are entered manually by you — the tool ships no tax rates and nothing is verified for any country. Real payroll may use progressive brackets, allowances and exemptions.
      </p>
    </div>
  );

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Pick a mode: gross to net, net to gross, hourly salary, annual to period or salary increase.',
        'Enter your salary values, payment frequency and — in gross/net modes — your own deduction percentages.',
        'Press Calculate: the net salary (or the headline result) is shown with the full deduction breakdown.',
        'Copy the summary or reset everything. Currency changes the display format only.',
      ]}
      privacyNote="Your calculations are performed directly in your browser. Nothing is sent to or stored on our servers."
      faqs={faqs}
      educational={educational}
      educationalTitle="Understanding Gross and Net Salary"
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
                    <span className="block text-sm font-semibold text-ink-900 dark:text-white">{salaryModes[m].label}</span>
                    <span className="mt-0.5 block text-xs text-ink-400 dark:text-slate-500">{salaryModes[m].question}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <p className="mb-3 text-sm font-semibold text-ink-900 dark:text-white">{info.question}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(mode === 'grossToNet' || mode === 'netToGross') && (
                  <div>
                    <label htmlFor="sc-amount" className={labelCls}>{mode === 'grossToNet' ? 'Gross salary (per payment)' : 'Desired net salary (per payment)'}</label>
                    <input id="sc-amount" type="text" inputMode="decimal" value={mode === 'grossToNet' ? amount : net} onChange={(e) => { mode === 'grossToNet' ? setAmount(e.target.value) : setNet(e.target.value); setResult(null); }} placeholder="e.g. 3000" className={inputCls} />
                  </div>
                )}
                {mode !== 'hourly' && mode !== 'annualToPeriod' && mode !== 'increase' && (
                  <div>
                    <label htmlFor="sc-freq" className={labelCls}>Payment frequency</label>
                    <select id="sc-freq" value={frequency} onChange={(e) => { setFrequency(e.target.value as PaymentFrequency); setResult(null); }} className={inputCls}>
                      {paymentFrequencies.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </select>
                  </div>
                )}
                {mode === 'hourly' && (
                  <>
                    <div>
                      <label htmlFor="sc-rate" className={labelCls}>Hourly rate</label>
                      <input id="sc-rate" type="text" inputMode="decimal" value={hourlyRate} onChange={(e) => { setHourlyRate(e.target.value); setResult(null); }} placeholder="e.g. 10" className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="sc-hpd" className={labelCls}>Hours per day</label>
                      <input id="sc-hpd" type="text" inputMode="decimal" value={hoursPerDay} onChange={(e) => { setHoursPerDay(e.target.value); setResult(null); }} className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="sc-dpw" className={labelCls}>Days per week</label>
                      <input id="sc-dpw" type="text" inputMode="decimal" value={daysPerWeek} onChange={(e) => { setDaysPerWeek(e.target.value); setResult(null); }} className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="sc-wpy" className={labelCls}>Weeks per year</label>
                      <input id="sc-wpy" type="text" inputMode="decimal" value={weeksPerYear} onChange={(e) => { setWeeksPerYear(e.target.value); setResult(null); }} className={inputCls} />
                    </div>
                  </>
                )}
                {mode === 'annualToPeriod' && (
                  <div>
                    <label htmlFor="sc-annual" className={labelCls}>Annual gross salary</label>
                    <input id="sc-annual" type="text" inputMode="decimal" value={annual} onChange={(e) => { setAnnual(e.target.value); setResult(null); }} placeholder="e.g. 52000" className={inputCls} />
                  </div>
                )}
                {mode === 'annualToPeriod' && (
                  <div>
                    <label htmlFor="sc-dpw2" className={labelCls}>Working days per week (for the daily equivalent)</label>
                    <input id="sc-dpw2" type="text" inputMode="decimal" value={daysPerWeek} onChange={(e) => { setDaysPerWeek(e.target.value); setResult(null); }} className={inputCls} />
                  </div>
                )}
                {mode === 'increase' && (
                  <>
                    <div>
                      <label htmlFor="sc-current" className={labelCls}>Current salary</label>
                      <input id="sc-current" type="text" inputMode="decimal" value={current} onChange={(e) => { setCurrent(e.target.value); setResult(null); }} placeholder="e.g. 2000" className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="sc-incpct" className={labelCls}>Increase percentage (%)</label>
                      <input id="sc-incpct" type="text" inputMode="decimal" value={increasePercent} onChange={(e) => { setIncreasePercent(e.target.value); setResult(null); }} placeholder="e.g. 5" className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="sc-incfix" className={labelCls}>Or fixed increase amount</label>
                      <input id="sc-incfix" type="text" inputMode="decimal" value={increaseFixed} onChange={(e) => { setIncreaseFixed(e.target.value); setResult(null); }} placeholder="e.g. 100" className={inputCls} />
                    </div>
                  </>
                )}
                <div>
                  <label htmlFor="sc-currency" className={labelCls}>Currency (display format only — no conversion)</label>
                  <select id="sc-currency" value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value)} className={inputCls}>
                    {currencies.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name} ({c.symbol})</option>)}
                  </select>
                </div>
              </div>

              {(mode === 'grossToNet' || mode === 'netToGross') && deductionInputs}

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
                {salaryErrorMessages[result.error]}
              </div>
            )}

            {summary && (
              <div className="rounded-xl border border-primary-200 bg-primary-50 p-5 dark:border-primary-500/40 dark:bg-primary-500/10">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">
                      {summary.mode === 'hourly' ? 'Annual earnings (gross)' : summary.mode === 'annualToPeriod' ? 'Monthly equivalent' : summary.mode === 'increase' ? 'New salary' : 'Net salary'}
                    </p>
                    <p className="mt-1 text-4xl font-bold tracking-tight text-ink-900 dark:text-white">
                      {summary.mode === 'hourly' && summary.earnings && formatMoney(summary.earnings.annual, currency)}
                      {summary.mode === 'annualToPeriod' && summary.periodAmounts && formatMoney(summary.periodAmounts[0]?.amount ?? 0, currency)}
                      {summary.mode === 'increase' && summary.increase && formatMoney(summary.increase.new, currency)}
                      {(summary.mode === 'grossToNet' || summary.mode === 'netToGross') && formatMoney(summary.net ?? 0, currency)}
                    </p>
                    {(summary.mode === 'grossToNet' || summary.mode === 'netToGross') && (
                      <p className="mt-1 text-sm font-medium text-ink-600 dark:text-slate-300">
                        From a gross of {formatMoney(summary.gross ?? 0, currency)} — effective deductions {formatPercent(summary.effectiveDeductionPercent ?? 0)}
                      </p>
                    )}
                  </div>
                  <button onClick={copyResult} className="btn-secondary !px-3 !py-2 text-xs">
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied!' : 'Copy result'}
                  </button>
                </div>

                {(summary.mode === 'grossToNet' || summary.mode === 'netToGross') && (
                  <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-primary-200/60 pt-3 text-sm sm:grid-cols-2 lg:grid-cols-3 dark:border-primary-500/20">
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Gross salary</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.gross ?? 0, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Income tax</dt><dd className="text-ink-600 dark:text-slate-400">−{formatMoney(summary.tax ?? 0, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Social security</dt><dd className="text-ink-600 dark:text-slate-400">−{formatMoney(summary.socialSecurity ?? 0, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Other % deductions</dt><dd className="text-ink-600 dark:text-slate-400">−{formatMoney(summary.otherPercentAmount ?? 0, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Fixed deductions</dt><dd className="text-ink-600 dark:text-slate-400">−{formatMoney(summary.fixedAmount ?? 0, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Total deductions</dt><dd className="font-semibold text-amber-700 dark:text-amber-400">−{formatMoney(summary.totalDeductions ?? 0, currency)}</dd></div>
                  </dl>
                )}

                {summary.earnings && (
                  <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-primary-200/60 pt-3 text-sm sm:grid-cols-2 lg:grid-cols-4 dark:border-primary-500/20">
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Daily</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.earnings.daily, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Weekly</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.earnings.weekly, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Monthly average</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.earnings.monthly, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Annual</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.earnings.annual, currency)}</dd></div>
                  </dl>
                )}

                {summary.periodAmounts && (
                  <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-primary-200/60 pt-3 text-sm sm:grid-cols-2 lg:grid-cols-3 dark:border-primary-500/20">
                    {summary.periodAmounts.map((p) => (
                      <div key={p.frequency}>
                        <dt className="font-semibold text-ink-700 dark:text-slate-300">{paymentFrequencies.find((f) => f.id === p.frequency)?.label ?? p.frequency}</dt>
                        <dd className="text-ink-600 dark:text-slate-400">{formatMoney(p.amount, currency)}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                {summary.increase && (
                  <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-primary-200/60 pt-3 text-sm sm:grid-cols-3 dark:border-primary-500/20">
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Old salary</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.increase.old, currency)}</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Increase</dt><dd className="font-semibold text-emerald-700 dark:text-emerald-400">+{formatMoney(summary.increase.amount, currency)} ({formatPercent(summary.increase.percent)})</dd></div>
                    <div><dt className="font-semibold text-ink-700 dark:text-slate-300">New salary</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.increase.new, currency)}</dd></div>
                  </dl>
                )}

                {summary.net !== null && summary.net < 0 && (
                  <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-500/10 dark:text-red-300">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    The deductions you configured exceed the gross salary — the net is negative and cannot be paid as-is.
                  </p>
                )}

                {summary.steps.length > 0 && (
                  <ol className="mt-4 space-y-1 border-t border-primary-200/60 pt-3 text-xs leading-relaxed text-ink-500 dark:border-primary-500/20 dark:text-slate-400">
                    {summary.steps.map((s, i) => <li key={i}>{s}</li>)}
                  </ol>
                )}

                {summary.note && (
                  <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-ink-500 dark:text-slate-400">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {summary.note}
                  </p>
                )}
              </div>
            )}

            <p className="flex items-start gap-1.5 rounded-lg bg-surface px-3 py-2 text-xs leading-relaxed text-ink-500 dark:bg-night-800 dark:text-slate-400">
              <Wallet className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Flat-percentage estimates with your own configured deductions — not an official payroll calculation. Real payrolls may include progressive tax brackets, allowances, exemptions and jurisdiction-specific rules.
            </p>
          </div>
        </div>
      }
    />
  );
}
