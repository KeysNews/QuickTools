import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, Trash2, Download, ClipboardPaste, Gauge } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';

interface CharStats {
  graphemes: number;
  codePoints: number;
  withSpaces: number;
  noSpaces: number;
  noWhitespace: number;
  letters: number;
  upper: number;
  lower: number;
  digits: number;
  punctuation: number;
  symbols: number;
  whitespace: number;
  words: number;
  sentences: number;
  paragraphs: number;
}

const LIMIT_PRESETS = [50, 100, 150, 160, 280, 500, 1000];

function computeStats(text: string): CharStats {
  // Grapheme clusters = user-perceived characters (emoji with modifiers, accented
  // combining sequences); code points count each Unicode code point separately.
  const hasSegmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl;
  const seg = hasSegmenter
    ? new (Intl as unknown as { Segmenter: new (o: { granularity: 'grapheme' }) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter({ granularity: 'grapheme' })
    : null;

  const segments: string[] = [];
  if (seg) {
    for (const s of seg.segment(text)) segments.push(s.segment);
  } else {
    segments.push(...Array.from(text));
  }
  const graphemes = segments.length;
  const codePoints = Array.from(text).length;

  let letters = 0;
  let upper = 0;
  let lower = 0;
  let digits = 0;
  let punctuation = 0;
  let symbols = 0;
  let whitespace = 0;
  for (const ch of segments) {
    if (/\s/u.test(ch)) {
      whitespace++;
      continue;
    }
    if (/\p{L}/u.test(ch)) {
      letters++;
      if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) upper++;
      else if (ch === ch.toLowerCase() && ch !== ch.toUpperCase()) lower++;
      continue;
    }
    if (/\p{N}/u.test(ch)) {
      digits++;
      continue;
    }
    if (/\p{P}/u.test(ch)) {
      punctuation++;
      continue;
    }
    if (/\p{S}/u.test(ch)) {
      symbols++;
    }
  }

  const withSpaces = graphemes;
  const noSpaces = Array.from(text.replace(/ /g, '')).length;
  const noWhitespace = Array.from(text.replace(/\s/g, '')).length;

  const trimmed = text.trim();
  const words = (trimmed.match(/[\p{L}\p{N}]+/gmu) ?? []).length;
  const sentences = trimmed ? (trimmed.match(/[^.!?…]+[.!?…]+(\s|$)|[^.!?…]+$/gu) ?? []).filter((s) => s.trim().length > 0).length : 0;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;

  return { graphemes, codePoints, withSpaces, noSpaces, noWhitespace, letters, upper, lower, digits, punctuation, symbols, whitespace, words, sentences, paragraphs };
}

export function CharacterCounterPage({ tool }: { tool: Tool }) {
  const [text, setText] = useState('');
  const [limit, setLimit] = useState<number | null>(160);
  const [includeSpaces, setIncludeSpaces] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);

  const stats = useMemo(() => computeStats(text), [text]);

  const limitValue = typeof limit === 'number' && Number.isFinite(limit) && limit > 0 ? limit : null;
  const countForLimit = includeSpaces ? stats.withSpaces : stats.noSpaces;
  const remaining = limitValue === null ? null : limitValue - countForLimit;
  const overLimit = remaining !== null && remaining < 0;
  const progress = limitValue === null ? 0 : Math.min(100, (countForLimit / limitValue) * 100);

  const flash = useCallback((id: string) => {
    setCopied(id);
    window.setTimeout(() => setCopied(null), 1500);
  }, []);

  const copyText = useCallback(
    async (value: string, id: string) => {
      try {
        await navigator.clipboard.writeText(value);
        flash(id);
      } catch {
        setCopied(null);
      }
    },
    [flash]
  );

  const pasteFromClipboard = useCallback(async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setText(t);
    } catch {
      // Clipboard read permission denied; user can paste manually.
    }
  }, []);

  const downloadTxt = useCallback(() => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'text.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flash('download');
  }, [text, flash]);

  const statsSummary = [
    `Characters (graphemes, with spaces): ${stats.withSpaces}`,
    `Characters (no spaces): ${stats.noSpaces}`,
    `Characters (no whitespace): ${stats.noWhitespace}`,
    `Unicode code points: ${stats.codePoints}`,
    `Letters: ${stats.letters} (${stats.upper} uppercase, ${stats.lower} lowercase)`,
    `Numbers: ${stats.digits}`,
    `Punctuation: ${stats.punctuation}`,
    `Special symbols: ${stats.symbols}`,
    `Whitespace: ${stats.whitespace}`,
    `Words: ${stats.words}`,
    `Sentences: ${stats.sentences}`,
    `Paragraphs: ${stats.paragraphs}`,
  ].join('\n');

  const faqs: ToolFAQEntry[] = [
    {
      question: 'Why can the character count differ from what I expect?',
      answer:
        'Characters are counted as user-perceived characters (grapheme clusters). An emoji made of several symbols counts as one character, matching what social platforms count. The separate code-point figure shows the raw Unicode count when you need it.',
    },
    {
      question: 'How are letters, punctuation and symbols distinguished?',
      answer:
        'By their Unicode category: letters (\\p{L}), numbers (\\p{N}), punctuation (\\p{P}) and symbols (\\p{S}, like € or +). Spaces, tabs and line breaks are counted separately as whitespace.',
    },
    {
      question: 'Does the character limit include spaces?',
      answer:
        'You choose: by default spaces are included, but you can switch the limit check to count only characters excluding spaces. The remaining count and warning update instantly.',
    },
    {
      question: 'Is my text uploaded anywhere?',
      answer: 'No. All counting runs instantly in your browser — your text never leaves your device.',
    },
  ];

  const detailStats = [
    { label: 'Letters', value: stats.letters },
    { label: 'Uppercase', value: stats.upper },
    { label: 'Lowercase', value: stats.lower },
    { label: 'Numbers', value: stats.digits },
    { label: 'Punctuation', value: stats.punctuation },
    { label: 'Symbols', value: stats.symbols },
    { label: 'Whitespace', value: stats.whitespace },
    { label: 'Code points', value: stats.codePoints },
    { label: 'Words', value: stats.words },
    { label: 'Sentences', value: stats.sentences },
    { label: 'Paragraphs', value: stats.paragraphs },
  ];

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Type or paste your text — every statistic updates instantly as you write.',
        'Check the detailed counts: letters, numbers, punctuation, symbols, whitespace, words and more.',
        'Set a character limit (or pick a preset) to track remaining characters with a progress bar.',
        'Copy your text or statistics, or download the text as a .txt file.',
      ]}
      privacyNote="Your text is analysed directly in your browser. It is not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-line bg-surface p-4 text-center dark:border-night-700 dark:bg-night-800">
                <p className="text-2xl font-bold tracking-tight text-ink-900 dark:text-white">{stats.withSpaces.toLocaleString()}</p>
                <p className="mt-0.5 text-xs font-medium text-ink-500 dark:text-slate-400">Characters (with spaces)</p>
              </div>
              <div className="rounded-xl border border-line bg-surface p-4 text-center dark:border-night-700 dark:bg-night-800">
                <p className="text-2xl font-bold tracking-tight text-ink-900 dark:text-white">{stats.noSpaces.toLocaleString()}</p>
                <p className="mt-0.5 text-xs font-medium text-ink-500 dark:text-slate-400">Without spaces</p>
              </div>
              <div className="rounded-xl border border-line bg-surface p-4 text-center dark:border-night-700 dark:bg-night-800">
                <p className="text-2xl font-bold tracking-tight text-ink-900 dark:text-white">{stats.noWhitespace.toLocaleString()}</p>
                <p className="mt-0.5 text-xs font-medium text-ink-500 dark:text-slate-400">Without whitespace</p>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="cc-input" className="text-sm font-semibold text-ink-900 dark:text-white">
                  Your text
                </label>
                <span className="text-xs text-ink-400 dark:text-slate-500">{stats.words.toLocaleString()} words</span>
              </div>
              <textarea
                id="cc-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type or paste your text here. Character counts update instantly — including accented characters, emojis and any Unicode symbols."
                rows={8}
                className="w-full resize-y rounded-xl border border-line bg-white px-4 py-3 text-sm leading-relaxed text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button onClick={pasteFromClipboard} className="btn-secondary !px-3 !py-2 text-xs">
                  <ClipboardPaste className="h-3.5 w-3.5" /> Paste text
                </button>
                <button onClick={() => copyText(text, 'text')} disabled={!text} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                  {copied === 'text' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied === 'text' ? 'Copied!' : 'Copy text'}
                </button>
                <button onClick={() => copyText(statsSummary, 'stats')} disabled={!text} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                  {copied === 'stats' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied === 'stats' ? 'Copied!' : 'Copy statistics'}
                </button>
                <button onClick={downloadTxt} disabled={!text} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                  {copied === 'download' ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                  {copied === 'download' ? 'Saved!' : 'Download .txt'}
                </button>
                <button onClick={() => { setText(''); setCopied(null); }} disabled={!text} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              </div>
            </div>

            <fieldset className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <legend className="flex items-center gap-1.5 px-1 text-sm font-semibold text-ink-900 dark:text-white">
                <Gauge className="h-4 w-4" /> Character limit
              </legend>
              <div className="flex flex-wrap items-center gap-2">
                {LIMIT_PRESETS.map((p) => (
                  <button key={p} onClick={() => setLimit(p)} className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${limit === p ? 'bg-primary-600 text-white' : 'border border-line bg-white text-ink-600 hover:border-primary-300 dark:border-night-700 dark:bg-night-800 dark:text-slate-300'}`}>
                    {p.toLocaleString()}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  value={limit ?? ''}
                  onChange={(e) => setLimit(e.target.value === '' ? null : Number(e.target.value))}
                  placeholder="Custom"
                  className="w-24 rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink-900 outline-none focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white"
                  aria-label="Custom character limit"
                />
                <button onClick={() => setLimit(null)} disabled={limit === null} className="text-xs font-medium text-ink-400 transition-colors hover:text-red-600 disabled:opacity-40 dark:text-slate-500 dark:hover:text-red-400">
                  Reset limit
                </button>
              </div>

              <label className="mt-3 flex items-center gap-2 text-xs text-ink-500 dark:text-slate-400">
                <input type="checkbox" checked={includeSpaces} onChange={(e) => setIncludeSpaces(e.target.checked)} className="h-3.5 w-3.5 accent-primary-600" />
                Include spaces in the limit count
              </label>

              {limitValue !== null && (
                <div className="mt-3 space-y-2">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface dark:bg-night-700">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${overLimit ? 'bg-red-500' : progress > 85 ? 'bg-amber-500' : 'bg-primary-500'}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className={`text-xs font-medium ${overLimit ? 'text-red-600 dark:text-red-400' : 'text-ink-500 dark:text-slate-400'}`}>
                    {overLimit
                      ? `Limit exceeded by ${Math.abs(remaining!).toLocaleString()} character${Math.abs(remaining!) === 1 ? '' : 's'} (${countForLimit.toLocaleString()}/${limitValue.toLocaleString()}).`
                      : `${countForLimit.toLocaleString()} / ${limitValue.toLocaleString()} — ${remaining!.toLocaleString()} remaining.`}
                  </p>
                </div>
              )}
            </fieldset>

            {text.length > 0 && (
              <section>
                <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Detailed counts</h3>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {detailStats.map((s) => (
                    <div key={s.label} className="rounded-lg border border-line bg-white p-2.5 text-center dark:border-night-700 dark:bg-night-800">
                      <p className="text-sm font-semibold text-ink-900 dark:text-white">{s.value.toLocaleString()}</p>
                      <p className="text-[11px] text-ink-500 dark:text-slate-400">{s.label}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      }
    />
  );
}
