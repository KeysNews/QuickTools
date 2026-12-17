import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, RotateCcw, Calculator } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';
import { calculate, calcErrorMessages, formatNumber, percentageModes, type CalcResult, type PercentageMode } from '@/lib/percentageCalc';

const modeOrder: PercentageMode[] = ['of', 'isWhatPercentOf', 'increase', 'decrease', 'add', 'subtract'];

const decimalsOptions = [0, 1, 2, 3, 4];

export function PercentageCalculatorPage({ tool }: { tool: Tool }) {
  const [mode, setMode] = useState<PercentageMode>('of');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [decimals, setDecimals] = useState(2);
  const [result, setResult] = useState<CalcResult | null>(null);
  const [copied, setCopied] = useState(false);

  const info = percentageModes[mode];

  const flash = useCallback(() => {
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }, []);

  const inputs = useMemo(() => {
    const map: Record<'a' | 'b', { value: string; set: (v: string) => void }> = {
      a: { value: a, set: setA },
      b: { value: b, set: setB },
    };
    return info.inputs.map((f) => ({ ...f, ...map[f.id] }));
  }, [info, a, b]);

  const runCalculate = useCallback(() => {
    setResult(calculate(mode, a, b, decimals));
  }, [mode, a, b, decimals]);

  const reset = useCallback(() => {
    setA('');
    setB('');
    setResult(null);
  }, []);

  const changeMode = useCallback((m: PercentageMode) => {
    setMode(m);
    setResult(null);
  }, []);

  const copyResult = useCallback(async () => {
    if (!result?.ok) return;
    try {
      await navigator.clipboard.writeText(result.display);
      flash();
    } catch {
      setCopied(false);
    }
  }, [result, flash]);

  const faqs: ToolFAQEntry[] = [
    {
      question: 'How do I calculate a percentage of a number?',
      answer: 'Multiply the number by the percentage and divide by 100. For example, 20% of 500 = 500 × 20 / 100 = 100.',
    },
    {
      question: 'What is the difference between percentage increase and decrease?',
      answer:
        'Both compare a starting value to an ending value: increase is (new − old) / old × 100, decrease is (old − new) / old × 100. If you pick the "wrong" direction, the tool tells you the change was actually the opposite — the maths never lies, only the label does.',
    },
    {
      question: 'Why can\'t I divide by zero?',
      answer:
        'Percentage change and "what percentage" questions divide by the starting value. When it is 0 there is no meaningful answer — going from 0 to anything is an infinite change, not a percentage. Enter a non-zero starting value.',
    },
    {
      question: 'Can I use decimals and negative numbers?',
      answer:
        'Yes, both fields accept decimals (0.5 or 0,5) and negatives where the maths makes sense, such as a price change from −10 to 10, which is a 200% increase.',
    },
    {
      question: 'Do my numbers get stored or sent anywhere?',
      answer: 'No. Every calculation runs instantly in your browser — nothing is sent or saved.',
    },
  ];

  const educational: Array<{ title: string; formula: string; example: string }> = [
    { title: 'Percentage of a number', formula: '(X / 100) × Y', example: 'What is 20% of 500? → (20 / 100) × 500 = 100' },
    { title: 'What percentage one number is of another', formula: '(X / Y) × 100', example: '50 is what % of 200? → (50 / 200) × 100 = 25%' },
    { title: 'Percentage increase', formula: '((Y − X) / X) × 100', example: 'From 80 to 100 → ((100 − 80) / 80) × 100 = 25%' },
    { title: 'Percentage decrease', formula: '((X − Y) / X) × 100', example: 'From 100 to 80 → ((100 − 80) / 100) × 100 = 20%' },
    { title: 'Add a percentage', formula: 'Y + (Y × X / 100)', example: '500 + 20% → 500 + 100 = 600' },
    { title: 'Subtract a percentage', formula: 'Y − (Y × X / 100)', example: '500 − 20% → 500 − 100 = 400' },
  ];

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Pick one of the six calculation modes — the question and the input fields adapt automatically.',
        'Enter your two numbers and press Calculate (decimals and negatives are accepted).',
        'See the result, the exact formula used and a one-line explanation; choose how many decimals to show.',
        'Copy the result or reset the fields to start a new calculation.',
      ]}
      privacyNote="Your calculations are performed directly in your browser. Nothing is sent to or stored on our servers."
      faqs={faqs}
      educational={educational}
      educationalTitle="How to Calculate Percentages"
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
                    <span className="block text-sm font-semibold text-ink-900 dark:text-white">{percentageModes[m].label}</span>
                    <span className="mt-0.5 block text-xs text-ink-400 dark:text-slate-500">{percentageModes[m].question}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <p className="mb-3 text-sm font-semibold text-ink-900 dark:text-white">{info.question}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {inputs.map((f) => (
                  <div key={f.id}>
                    <label htmlFor={`pc-${f.id}`} className="mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400">{f.label}</label>
                    <input
                      id={`pc-${f.id}`}
                      type="text"
                      inputMode="decimal"
                      value={f.value}
                      onChange={(e) => { f.set(e.target.value); setResult(null); }}
                      placeholder={f.placeholder}
                      className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white"
                    />
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold text-ink-500 dark:text-slate-400">Decimals:</span>
                {decimalsOptions.map((d) => (
                  <button key={d} onClick={() => setDecimals(d)} className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${decimals === d ? 'bg-primary-600 text-white' : 'border border-line bg-white text-ink-600 hover:border-primary-300 dark:border-night-700 dark:bg-night-800 dark:text-slate-300'}`}>
                    {d}
                  </button>
                ))}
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
                {calcErrorMessages[result.error]}
              </div>
            )}

            {result?.ok && (
              <div className="rounded-xl border border-primary-200 bg-primary-50 p-5 dark:border-primary-500/40 dark:bg-primary-500/10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">Result</p>
                    <p className="mt-1 text-3xl font-bold tracking-tight text-ink-900 dark:text-white">{result.display}</p>
                  </div>
                  <button onClick={copyResult} className="btn-secondary !px-3 !py-2 text-xs">
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied!' : 'Copy result'}
                  </button>
                </div>
                <dl className="mt-4 space-y-1.5 border-t border-primary-200/60 pt-3 text-sm dark:border-primary-500/20">
                  <div className="flex flex-wrap gap-2">
                    <dt className="font-semibold text-ink-700 dark:text-slate-300">Formula:</dt>
                    <dd className="font-mono text-ink-600 dark:text-slate-400">{result.formula}</dd>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <dt className="font-semibold text-ink-700 dark:text-slate-300">Meaning:</dt>
                    <dd className="text-ink-600 dark:text-slate-400">{result.explanation}</dd>
                  </div>
                </dl>
              </div>
            )}
          </div>
        </div>
      }
    />
  );
}
