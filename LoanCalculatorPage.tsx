import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, RotateCcw, Calculator, Download, Landmark, Info, TrendingDown } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';
import { downloadTextFile } from '@/lib/files';
import {
  calcRepayment,
  calcAffordability,
  calcLoanTerm,
  loanModes,
  loanErrorMessages,
  paymentFrequencies,
  periodsPerYear,
  scheduleToCsv,
  formatMoney,
  formatPercent,
  round,
  currencies,
  type LoanMode,
  type LoanResult,
  type PaymentFrequency,
  type TermUnit,
} from '@/lib/loanCalc';

const modeOrder: LoanMode[] = ['repayment', 'totalInterest', 'affordability', 'loanTerm'];

export function LoanCalculatorPage({ tool }: { tool: Tool }) {
  const [mode, setMode] = useState<LoanMode>('repayment');
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [principal, setPrincipal] = useState('');
  const [annualRate, setAnnualRate] = useState('');
  const [termValue, setTermValue] = useState('');
  const [termUnit, setTermUnit] = useState<TermUnit>('years');
  const [payment, setPayment] = useState('');
  const [frequency, setFrequency] = useState<PaymentFrequency>('monthly');
  const [fees, setFees] = useState('');
  const [startDate, setStartDate] = useState('');
  const [result, setResult] = useState<LoanResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);

  const currency = currencies.find((c) => c.code === currencyCode) ?? currencies[0];
  const info = loanModes[mode];

  const clearResult = useCallback(() => setResult(null), []);

  const flash = useCallback(() => {
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }, []);

  const changeMode = useCallback((m: LoanMode) => {
    setMode(m);
    setResult(null);
  }, []);

  const reset = useCallback(() => {
    setPrincipal('');
    setAnnualRate('');
    setTermValue('');
    setTermUnit('years');
    setPayment('');
    setFrequency('monthly');
    setFees('');
    setStartDate('');
    setResult(null);
    setShowSchedule(false);
  }, []);

  const runCalculate = useCallback(() => {
    const input = { principal, annualRate, termValue, termUnit, payment, frequency, fees };
    if (mode === 'repayment' || mode === 'totalInterest') setResult(calcRepayment(input, mode));
    else if (mode === 'affordability') setResult(calcAffordability(input));
    else setResult(calcLoanTerm(input));
  }, [mode, principal, annualRate, termValue, termUnit, payment, frequency, fees]);

  const summary = useMemo(() => (result?.ok ? result : null), [result]);

  const copyResult = useCallback(async () => {
    if (!summary) return;
    const perYear = periodsPerYear(summary.frequency);
    const freqLabel = paymentFrequencies.find((f) => f.id === summary.frequency)?.label ?? 'periodic';
    const text = [
      `Loan — fixed-rate amortizing estimate (${freqLabel.toLowerCase()} payments)`,
      `Principal: ${formatMoney(summary.principal, currency)}`,
      `Annual interest rate: ${formatPercent(summary.rate)}`,
      ...(summary.numPayments > 0 ? [`Number of payments: ${summary.schedule.length} (${round(summary.numPayments, 2)} × ${freqLabel.toLowerCase()})`] : []),
      ...(summary.schedule.length > 0 ? [`Periodic payment: ${formatMoney(summary.payment, currency)}`] : []),
      `Total repaid: ${formatMoney(summary.totalRepaid, currency)}`,
      `Total interest: ${formatMoney(summary.totalInterest, currency)}`,
      ...(summary.fees > 0 ? [`Fees (separate from interest): ${formatMoney(summary.fees, currency)}`, `Total cost of loan: ${formatMoney(summary.totalCostOfLoan, currency)}`] : []),
      'Fixed-rate amortizing model — actual lender terms may differ.',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      flash();
    } catch {
      setCopied(false);
    }
  }, [summary, currency, flash]);

  const exportCsv = useCallback(() => {
    if (!summary || summary.schedule.length === 0) return;
    const csv = scheduleToCsv(summary.schedule, startDate !== '');
    downloadTextFile(csv, 'loan-amortization-schedule.csv', 'text/csv');
  }, [summary, startDate]);

  const headlineLabel =
    mode === 'affordability' ? 'Maximum borrowable' : mode === 'loanTerm' ? 'Payments needed' : 'Periodic payment';

  const headlineValue = summary
    ? mode === 'affordability'
      ? formatMoney(summary.principal, currency)
      : mode === 'loanTerm'
        ? `${summary.schedule.length} payments`
        : formatMoney(summary.payment, currency)
    : '';

  // Principal vs interest split for the visual breakdown.
  const principalShare = summary && summary.totalRepaid > 0
    ? (summary.totalRepaid - summary.totalInterest) / summary.totalRepaid
    : null;

  const faqs: ToolFAQEntry[] = [
    {
      question: 'What loan model does this calculator use?',
      answer:
        'A fixed-rate amortizing loan: equal periodic payments where each payment first covers the interest accrued that period and the rest reduces the balance. The final payment is adjusted so the balance ends exactly at zero. Variable-rate loans, interest-only periods and balloon payments are not modelled — actual lender terms may differ.',
    },
    {
      question: 'Why is the interest portion higher at the start?',
      answer:
        'Interest each period is the rate multiplied by the remaining balance, which is largest at the beginning. As payments reduce the balance, less goes to interest and more goes to principal — the schedule shows this shift payment by payment.',
    },
    {
      question: 'How is the annual rate applied to monthly payments?',
      answer:
        'The annual nominal rate is divided by the number of payments per year (12 monthly, 4 quarterly, 1 annually). This is the standard amortization convention, but note a monthly rate of annual%÷12 corresponds to a slightly higher effective annual rate.',
    },
    {
      question: 'Are fees included in the interest?',
      answer:
        'No. Fees are reported separately from interest and only added to the total cost of the loan. Real loan fee structures vary a lot, so the tool never silently mixes them into interest.',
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
    { title: 'Principal', formula: 'The amount borrowed', example: 'Borrow 10,000 and the principal is 10,000 — interest is charged on what you still owe of it.' },
    { title: 'Interest', formula: 'Interest = balance × periodic rate', example: 'At 12% annual (1% monthly) on 10,000, the first month costs 100 in interest.' },
    { title: 'Periodic payment', formula: 'Payment = P × r ÷ (1 − (1 + r)^−n)', example: '10,000 at 1% monthly over 12 months → 888.49 per month.' },
    { title: 'Monthly vs total repayment', formula: 'Total = payment × number of payments', example: '888.49 × 12 = 10,661.85 — the 661.85 above the principal is interest.' },
    { title: 'Amortization', formula: 'Principal part = payment − interest', example: 'Month 1: 888.49 − 100 = 788.49 off the balance; month 2 pays less interest on the smaller balance.' },
    { title: 'Why interest dominates early', formula: 'Interest falls as the balance falls', example: 'The balance is highest at the start, so early payments are mostly interest — this reverses over time.' },
  ];

  const inputCls = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';
  const labelCls = 'mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400';

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Pick a mode: loan repayment, total interest, loan affordability or loan term — the fields adapt.',
        'Choose the payment frequency and display currency (formatting only — no conversion), enter your numbers and press Calculate.',
        'The periodic payment is shown prominently, with total interest, total repayment and the full amortization schedule.',
        'Export the schedule as CSV or copy the repayment summary. Fees are always reported separately from interest.',
      ]}
      privacyNote="Your calculations are performed directly in your browser. Nothing is sent to or stored on our servers."
      faqs={faqs}
      educational={educational}
      educationalTitle="How Loan Calculations Work"
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            <fieldset className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <legend className="px-1 text-sm font-semibold text-ink-900 dark:text-white">Calculator mode</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {modeOrder.map((m) => (
                  <button
                    key={m}
                    onClick={() => changeMode(m)}
                    className={`rounded-xl border p-3 text-left transition-colors ${mode === m ? 'border-primary-500 bg-primary-50 dark:border-primary-500 dark:bg-primary-500/10' : 'border-line bg-surface hover:border-primary-300 dark:border-night-700 dark:bg-night-800'}`}
                  >
                    <span className="block text-sm font-semibold text-ink-900 dark:text-white">{loanModes[m].label}</span>
                    <span className="mt-0.5 block text-xs text-ink-400 dark:text-slate-500">{loanModes[m].question}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <p className="mb-3 text-sm font-semibold text-ink-900 dark:text-white">{info.question}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {mode !== 'affordability' && (
                  <div>
                    <label htmlFor="lc-principal" className={labelCls}>Loan amount (principal)</label>
                    <input id="lc-principal" type="text" inputMode="decimal" value={principal} onChange={(e) => { setPrincipal(e.target.value); clearResult(); }} placeholder="e.g. 10000" className={inputCls} />
                  </div>
                )}
                {mode === 'affordability' && (
                  <div>
                    <label htmlFor="lc-payment" className={labelCls}>Budget per payment</label>
                    <input id="lc-payment" type="text" inputMode="decimal" value={payment} onChange={(e) => { setPayment(e.target.value); clearResult(); }} placeholder="e.g. 500" className={inputCls} />
                  </div>
                )}
                <div>
                  <label htmlFor="lc-rate" className={labelCls}>Annual interest rate (%)</label>
                  <input id="lc-rate" type="text" inputMode="decimal" value={annualRate} onChange={(e) => { setAnnualRate(e.target.value); clearResult(); }} placeholder="e.g. 6" className={inputCls} />
                </div>
                {mode !== 'loanTerm' && (
                  <div>
                    <label htmlFor="lc-term" className={labelCls}>Loan term</label>
                    <div className="flex gap-2">
                      <input id="lc-term" type="text" inputMode="decimal" value={termValue} onChange={(e) => { setTermValue(e.target.value); clearResult(); }} placeholder="e.g. 5" className={inputCls} />
                      <select aria-label="Term unit" value={termUnit} onChange={(e) => { setTermUnit(e.target.value as TermUnit); clearResult(); }} className={`${inputCls} !w-28`}>
                        <option value="years">Years</option>
                        <option value="months">Months</option>
                      </select>
                    </div>
                  </div>
                )}
                {(mode === 'affordability' || mode === 'loanTerm') && (
                  <div>
                    <label htmlFor="lc-payment2" className={labelCls}>{mode === 'affordability' ? 'Payment frequency (of the budget)' : 'Periodic payment'}</label>
                    {mode === 'loanTerm' ? (
                      <input id="lc-payment2" type="text" inputMode="decimal" value={payment} onChange={(e) => { setPayment(e.target.value); clearResult(); }} placeholder="e.g. 500" className={inputCls} />
                    ) : (
                      <select id="lc-payment2" value={frequency} onChange={(e) => { setFrequency(e.target.value as PaymentFrequency); clearResult(); }} className={inputCls}>
                        {paymentFrequencies.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                      </select>
                    )}
                  </div>
                )}
                <div>
                  <label htmlFor="lc-frequency" className={labelCls}>Payment frequency</label>
                  <select id="lc-frequency" value={frequency} onChange={(e) => { setFrequency(e.target.value as PaymentFrequency); clearResult(); }} className={inputCls}>
                    {paymentFrequencies.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="lc-currency" className={labelCls}>Currency (display format only — no conversion)</label>
                  <select id="lc-currency" value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value)} className={inputCls}>
                    {currencies.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name} ({c.symbol})</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="lc-fees" className={labelCls}>One-off fees (optional, kept separate from interest)</label>
                  <input id="lc-fees" type="text" inputMode="decimal" value={fees} onChange={(e) => { setFees(e.target.value); clearResult(); }} placeholder="e.g. 150" className={inputCls} />
                </div>
                <div>
                  <label htmlFor="lc-start" className={labelCls}>First payment date (optional, for the schedule dates)</label>
                  <input id="lc-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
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
                {loanErrorMessages[result.error]}
              </div>
            )}

            {summary && (
              <div className="rounded-xl border border-primary-200 bg-primary-50 p-5 dark:border-primary-500/40 dark:bg-primary-500/10">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">{headlineLabel}</p>
                    <p className="mt-1 text-4xl font-bold tracking-tight text-ink-900 dark:text-white">{headlineValue}</p>
                    {mode === 'loanTerm' && summary.numPayments > 0 && !Number.isInteger(summary.numPayments) && (
                      <p className="mt-1 text-sm font-medium text-ink-600 dark:text-slate-300">
                        The final payment is smaller: {summary.schedule.length} full payments of {formatMoney(summary.payment, currency)} plus an adjusted final payment.
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {summary.schedule.length > 0 && (
                      <button onClick={exportCsv} className="btn-secondary !px-3 !py-2 text-xs">
                        <Download className="h-3.5 w-3.5" /> CSV
                      </button>
                    )}
                    <button onClick={copyResult} className="btn-secondary !px-3 !py-2 text-xs">
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? 'Copied!' : 'Copy summary'}
                    </button>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-primary-200/60 pt-3 text-sm sm:grid-cols-2 lg:grid-cols-4 dark:border-primary-500/20">
                  <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Principal</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.principal, currency)}</dd></div>
                  <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Total interest</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.totalInterest, currency)}</dd></div>
                  <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Total repayment</dt><dd className="text-ink-600 dark:text-slate-400">{formatMoney(summary.totalRepaid, currency)}</dd></div>
                  <div><dt className="font-semibold text-ink-700 dark:text-slate-300">Number of payments</dt><dd className="text-ink-600 dark:text-slate-400">{summary.schedule.length}</dd></div>
                </dl>

                {summary.fees > 0 && (
                  <p className="mt-2 text-sm text-ink-600 dark:text-slate-300">
                    Fees of {formatMoney(summary.fees, currency)} are kept separate: total interest is {formatMoney(summary.totalInterest, currency)}, and the total cost of the loan is {formatMoney(summary.totalCostOfLoan, currency)} (repayments + fees).
                  </p>
                )}

                {principalShare !== null && summary.totalInterest > 0 && (
                  <div className="mt-4">
                    <div className="flex h-4 overflow-hidden rounded-full">
                      <div className="bg-primary-500" style={{ width: `${principalShare * 100}%` }} title="Principal" />
                      <div className="bg-amber-400" style={{ width: `${(1 - principalShare) * 100}%` }} title="Interest" />
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-4 text-xs text-ink-600 dark:text-slate-300">
                      <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-primary-500" /> Principal {formatMoney(summary.totalRepaid - summary.totalInterest, currency)} ({round(principalShare * 100, 1)}%)</span>
                      <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Interest {formatMoney(summary.totalInterest, currency)} ({round((1 - principalShare) * 100, 1)}%)</span>
                    </div>
                  </div>
                )}

                {summary.steps.length > 0 && (
                  <ol className="mt-4 space-y-1 border-t border-primary-200/60 pt-3 text-xs leading-relaxed text-ink-500 dark:border-primary-500/20 dark:text-slate-400">
                    {summary.steps.map((s, i) => <li key={i}>{s}</li>)}
                  </ol>
                )}

                {summary.schedule.length > 0 && (
                  <div className="mt-4 border-t border-primary-200/60 pt-3 dark:border-primary-500/20">
                    <button onClick={() => setShowSchedule((v) => !v)} className="text-sm font-semibold text-primary-700 hover:underline dark:text-primary-300">
                      {showSchedule ? 'Hide' : 'View'} the full amortization schedule ({summary.schedule.length} payments)
                    </button>
                    {showSchedule && (
                      <div className="mt-3 max-h-96 overflow-auto rounded-xl border border-line dark:border-night-700">
                        <table className="w-full min-w-[560px] text-xs">
                          <thead className="sticky top-0 bg-surface text-left font-semibold text-ink-700 dark:bg-night-800 dark:text-slate-300">
                            <tr>
                              <th className="px-3 py-2">#</th>
                              {startDate !== '' && <th className="px-3 py-2">Date</th>}
                              <th className="px-3 py-2">Payment</th>
                              <th className="px-3 py-2">Principal</th>
                              <th className="px-3 py-2">Interest</th>
                              <th className="px-3 py-2">Balance</th>
                            </tr>
                          </thead>
                          <tbody className="text-ink-600 dark:text-slate-400">
                            {summary.schedule.map((r) => (
                              <tr key={r.index} className="border-t border-line/60 dark:border-night-700/60">
                                <td className="px-3 py-1.5">{r.index}</td>
                                {startDate !== '' && <td className="px-3 py-1.5">{r.date}</td>}
                                <td className="px-3 py-1.5">{formatMoney(r.payment, currency)}</td>
                                <td className="px-3 py-1.5">{formatMoney(r.principalPart, currency)}</td>
                                <td className="px-3 py-1.5">{formatMoney(r.interestPart, currency)}</td>
                                <td className="px-3 py-1.5">{formatMoney(r.balance, currency)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                <p className="mt-4 flex items-start gap-1.5 border-t border-primary-200/60 pt-3 text-xs leading-relaxed text-ink-500 dark:border-primary-500/20 dark:text-slate-400">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  This estimate uses a fixed-rate amortizing loan model. Actual lender terms, rate conventions and fees may differ.
                </p>
              </div>
            )}

            <p className="flex items-start gap-1.5 rounded-lg bg-surface px-3 py-2 text-xs leading-relaxed text-ink-500 dark:bg-night-800 dark:text-slate-400">
              <Landmark className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              All calculations run locally in your browser. Results are mathematical estimates of a fixed-rate amortizing loan — not a loan offer, and never a substitute for your lender's figures.
            </p>
          </div>
        </div>
      }
    />
  );
}
