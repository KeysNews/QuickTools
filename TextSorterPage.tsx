import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, Trash2, Download, ClipboardPaste, Undo2, ArrowDownWideNarrow, RotateCcw, ArrowDownUp } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';
import { countWords, sortModeInfo, sortText, type DuplicateHandling, type SortMode, type SortOptions, type SortScope } from '@/lib/textSort';

const sortModes: SortMode[] = ['az', 'za', 'numAsc', 'numDesc', 'lengthAsc', 'lengthDesc', 'random', 'reverse'];

const localeOptions: Array<{ id: string; label: string }> = [
  { id: 'en', label: 'English (default)' },
  { id: 'pt', label: 'Portuguese' },
  { id: 'es', label: 'Spanish' },
  { id: 'fr', label: 'French' },
  { id: 'de', label: 'German' },
];

export function TextSorterPage({ tool }: { tool: Tool }) {
  const [input, setInput] = useState('');
  const [options, setOptions] = useState<SortOptions>({
    mode: 'az',
    scope: 'lines',
    caseSensitive: false,
    locale: 'en',
    duplicates: 'keep',
    removeEmptyLines: false,
  });
  const [processed, setProcessed] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<Array<{ input: string; processed: string | null }>>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hasText = input.length > 0;

  const flash = useCallback((id: string) => {
    setCopied(id);
    window.setTimeout(() => setCopied(null), 1500);
  }, []);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 2500);
  }, []);

  const pasteFromClipboard = useCallback(async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) {
        setInput(t);
        setProcessed(null);
      }
    } catch {
      // Clipboard read permission denied; user can paste manually.
    }
  }, []);

  const patch = useCallback((p: Partial<SortOptions>) => {
    setOptions((prev) => ({ ...prev, ...p }));
    setProcessed(null);
  }, []);

  const live = useMemo(() => (hasText ? sortText(input, options) : null), [input, options, hasText]);
  const previewText = processed ?? live?.text ?? '';
  const stats = live?.stats;
  const activeMode = sortModeInfo[options.mode].label;
  const direction = sortModeInfo[options.mode].direction;

  const runSort = useCallback(() => {
    if (!hasText || !live) return;
    setUndoStack((prev) => [...prev, { input, processed }]);
    setProcessed(live.text);
    if (live.text === input) {
      showNotice('The text is already in the requested order — nothing changed.');
    } else {
      showNotice(`Text sorted — ${activeMode} (${direction}). Undo is available.`);
    }
  }, [hasText, live, input, processed, activeMode, direction, showNotice]);

  const replaceOriginal = useCallback(() => {
    if (processed === null) return;
    setUndoStack((prev) => [...prev, { input, processed: null }]);
    setInput(processed);
    setProcessed(null);
    showNotice('Original text replaced with the sorted result. Undo is available.');
  }, [processed, input, showNotice]);

  const undo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setInput(last.input);
      setProcessed(last.processed);
      return prev.slice(0, -1);
    });
  }, []);

  const resetSettings = useCallback(() => {
    setOptions({ mode: 'az', scope: 'lines', caseSensitive: false, locale: 'en', duplicates: 'keep', removeEmptyLines: false });
    setProcessed(null);
  }, []);

  const clearAll = useCallback(() => {
    setInput('');
    setProcessed(null);
    setUndoStack([]);
  }, []);

  const copyProcessed = useCallback(async () => {
    if (previewText === '') return;
    try {
      await navigator.clipboard.writeText(previewText);
      flash('copy');
    } catch {
      setCopied(null);
    }
  }, [previewText, flash]);

  const downloadTxt = useCallback(() => {
    if (previewText === '') return;
    const blob = new Blob([previewText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sorted-text.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flash('download');
  }, [previewText, flash]);

  const faqs: ToolFAQEntry[] = [
    {
      question: 'How are accented Portuguese, Spanish or French words sorted?',
      answer:
        'Locale-aware comparison (Intl.Collator): with the Portuguese locale, "água" sorts next to "avo" instead of after "z"; Spanish "ñ" and French "ç" are treated the same way. The English locale is the default and still sorts Portuguese text correctly by base letter.',
    },
    {
      question: 'Does capitalization affect sorting?',
      answer:
        'By default, no: case-insensitive sorting treats "apple" and "Apple" as equal. Switch to case-sensitive comparison and uppercase letters sort before lowercase (all "A" entries before all "a" entries).',
    },
    {
      question: 'How does word sorting handle punctuation and spacing?',
      answer:
        'In "Sort Words" mode the text is split on any run of whitespace, so punctuation stays attached to its word and "life," sorts before "life". Extra spacing is dropped because words are rejoined with single spaces; line structure is flattened in this mode.',
    },
    {
      question: 'Are equal items kept in their original order?',
      answer:
        'Yes. Sorting is stable: lines with the same key (same first word, same length…) always keep their original relative order, except in Random shuffle where order is intentionally mixed.',
    },
    {
      question: 'How are non-numeric lines handled in numerical sorting?',
      answer:
        'Lines starting with a number (decimals and negatives included) sort by that number; lines without a number go after (ascending) or before (descending) all numeric lines, keeping their original relative order among themselves.',
    },
    {
      question: 'Is my text uploaded anywhere?',
      answer: 'No. Everything runs instantly in your browser — your text never leaves your device.',
    },
  ];

  const originalLineCount = input === '' ? 0 : input.split('\n').length;

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Paste your list or text — each line becomes one item by default.',
        'Pick a sorting mode, then adjust case sensitivity, locale, duplicates and empty lines to your needs.',
        'Switch to "Sort Words" if you want individual words sorted instead of lines — punctuation stays attached to each word.',
        'Press "Sort Text", then copy, download, replace the original, or undo if the result is not what you expected.',
      ]}
      privacyNote="Your text is processed directly in your browser. It is not uploaded to our servers and nothing is stored."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="ts-input" className="text-sm font-semibold text-ink-900 dark:text-white">
                    Original text
                  </label>
                  <span className="text-xs text-ink-400 dark:text-slate-500">{input.length.toLocaleString()} chars · {originalLineCount.toLocaleString()} lines</span>
                </div>
                <textarea
                  id="ts-input"
                  value={input}
                  onChange={(e) => { setInput(e.target.value); setProcessed(null); }}
                  placeholder="Paste lines to sort — one item per line works best."
                  rows={10}
                  className="w-full resize-y rounded-xl border border-line bg-white px-4 py-3 font-mono text-sm leading-relaxed text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button onClick={pasteFromClipboard} className="btn-secondary !px-3 !py-2 text-xs">
                    <ClipboardPaste className="h-3.5 w-3.5" /> Paste text
                  </button>
                  <button onClick={clearAll} disabled={!hasText} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                    <Trash2 className="h-3.5 w-3.5" /> Clear all
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-sm font-semibold text-ink-900 dark:text-white">Sorted result</span>
                  {stats && <span className="text-xs text-ink-400 dark:text-slate-500">{stats.finalLines.toLocaleString()} lines</span>}
                </div>
                <textarea
                  value={previewText}
                  readOnly
                  rows={10}
                  aria-label="Sorted text preview"
                  className={`w-full resize-y rounded-xl border px-4 py-3 font-mono text-sm leading-relaxed outline-none ${hasText ? 'border-line bg-surface text-ink-900 dark:border-night-700 dark:bg-night-800/60 dark:text-white' : 'border-dashed border-line bg-surface/60 text-ink-300 dark:border-night-700 dark:bg-night-800/40 dark:text-slate-600'}`}
                  placeholder="The sorted result will appear here."
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button onClick={copyProcessed} disabled={!hasText} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                    {copied === 'copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied === 'copy' ? 'Copied!' : 'Copy result'}
                  </button>
                  <button onClick={downloadTxt} disabled={!hasText} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                    {copied === 'download' ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                    {copied === 'download' ? 'Saved!' : 'Download .txt'}
                  </button>
                  <button onClick={replaceOriginal} disabled={processed === null} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                    <ArrowDownUp className="h-3.5 w-3.5" /> Replace original
                  </button>
                </div>
              </div>
            </div>

            <fieldset className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <legend className="px-1 text-sm font-semibold text-ink-900 dark:text-white">Sorting</legend>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-medium text-ink-900 dark:text-slate-200">Scope:</span>
                {(['lines', 'words'] as SortScope[]).map((s) => (
                  <button key={s} onClick={() => patch({ scope: s })} className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${options.scope === s ? 'bg-primary-600 text-white' : 'border border-line bg-white text-ink-600 hover:border-primary-300 dark:border-night-700 dark:bg-night-800 dark:text-slate-300'}`}>
                    {s === 'lines' ? 'Sort Lines' : 'Sort Words'}
                  </button>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {sortModes.map((m) => (
                  <button
                    key={m}
                    onClick={() => patch({ mode: m })}
                    className={`rounded-xl border p-3 text-left transition-colors ${options.mode === m ? 'border-primary-500 bg-primary-50 dark:border-primary-500 dark:bg-primary-500/10' : 'border-line bg-surface hover:border-primary-300 dark:border-night-700 dark:bg-night-800'}`}
                  >
                    <span className="block text-sm font-semibold text-ink-900 dark:text-white">{sortModeInfo[m].label}</span>
                  </button>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3 text-sm dark:border-night-700 dark:bg-night-800">
                  <span className="font-medium text-ink-900 dark:text-slate-200">Case-sensitive comparison</span>
                  <input type="checkbox" checked={options.caseSensitive} onChange={(e) => patch({ caseSensitive: e.target.checked })} className="h-4 w-4 accent-primary-600" />
                </label>
                <label className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3 text-sm dark:border-night-700 dark:bg-night-800">
                  <span className="font-medium text-ink-900 dark:text-slate-200">Remove empty lines</span>
                  <input type="checkbox" checked={options.removeEmptyLines} onChange={(e) => patch({ removeEmptyLines: e.target.checked })} className="h-4 w-4 accent-primary-600" />
                </label>
                <label className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3 text-sm dark:border-night-700 dark:bg-night-800">
                  <span className="font-medium text-ink-900 dark:text-slate-200">Duplicates</span>
                  <select value={options.duplicates} onChange={(e) => patch({ duplicates: e.target.value as DuplicateHandling })} className="rounded-lg border border-line bg-white px-2 py-1.5 text-sm text-ink-900 outline-none focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white">
                    <option value="keep">Keep all entries</option>
                    <option value="removeExact">Remove exact duplicates</option>
                    <option value="removeIgnoreCase">Remove duplicates (ignore case)</option>
                  </select>
                </label>
                <label className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3 text-sm dark:border-night-700 dark:bg-night-800">
                  <span className="font-medium text-ink-900 dark:text-slate-200">Sort locale</span>
                  <select value={options.locale} onChange={(e) => patch({ locale: e.target.value })} className="rounded-lg border border-line bg-white px-2 py-1.5 text-sm text-ink-900 outline-none focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white">
                    {localeOptions.map((l) => (
                      <option key={l.id} value={l.id}>{l.label}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mt-3 flex items-center justify-end">
                <button onClick={resetSettings} className="text-xs font-medium text-ink-400 transition-colors hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400">
                  <RotateCcw className="mr-1 inline h-3 w-3" /> Reset settings
                </button>
              </div>
            </fieldset>

            <div className="flex flex-wrap gap-2">
              <button onClick={runSort} disabled={!hasText} className="btn-primary !px-4 !py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50">
                <ArrowDownWideNarrow className="h-4 w-4" /> Sort Text
              </button>
              <button onClick={undo} disabled={undoStack.length === 0} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                <Undo2 className="h-3.5 w-3.5" /> Undo last operation
              </button>
            </div>

            {notice && (
              <div role="status" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink-600 dark:border-night-700 dark:bg-night-800 dark:text-slate-300">
                {notice}
              </div>
            )}

            {stats && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {[
                  { label: 'Original lines', value: stats.originalLines.toLocaleString() },
                  { label: 'Final lines', value: stats.finalLines.toLocaleString() },
                  { label: 'Original words', value: stats.originalWords.toLocaleString() },
                  { label: 'Duplicates removed', value: stats.duplicatesRemoved.toLocaleString() },
                  { label: 'Mode', value: `${activeMode} (${direction})` },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border border-line bg-surface p-3 text-center dark:border-night-700 dark:bg-night-800">
                    <p className="truncate text-lg font-bold text-ink-900 dark:text-white" title={s.value}>{s.value}</p>
                    <p className="mt-0.5 text-[11px] text-ink-500 dark:text-slate-400">{s.label}</p>
                  </div>
                ))}
              </div>
            )}

            {!hasText && (
              <div className="rounded-xl border border-dashed border-line bg-surface/60 px-4 py-8 text-center dark:border-night-700 dark:bg-night-800/40">
                <p className="text-sm font-medium text-ink-500 dark:text-slate-400">Paste some text above to begin.</p>
                <p className="mt-1 text-xs text-ink-400 dark:text-slate-500">The sorted preview and statistics update instantly as you type or change options.</p>
              </div>
            )}
          </div>
        </div>
      }
    />
  );
}
