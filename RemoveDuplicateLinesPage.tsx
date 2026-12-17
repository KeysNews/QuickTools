import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, Trash2, Download, ClipboardPaste, Undo2, Play, RotateCcw } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';

type KeepOrder = 'first' | 'last';

interface Options {
  caseSensitive: boolean;
  ignoreEdgeSpaces: boolean;
  ignoreAllWhitespace: boolean;
  removeEmptyLines: boolean;
}

interface Result {
  text: string;
  originalLines: number;
  finalLines: number;
  duplicatesRemoved: number;
  emptyRemoved: number;
  uniqueLines: number;
  removedPercent: number;
}

function buildKey(line: string, o: Options): string {
  let key = line;
  if (o.ignoreAllWhitespace) {
    key = key.replace(/\s+/gu, ' ').trim();
  } else if (o.ignoreEdgeSpaces) {
    key = key.trim();
  }
  if (!o.caseSensitive) key = key.toLowerCase();
  return key;
}

function process(text: string, o: Options, keep: KeepOrder): Result {
  const rawLines = text.split('\n');
  const originalLines = rawLines.length;

  const emptyRemovedTotal = o.removeEmptyLines ? rawLines.filter((l) => l.trim() === '').length : 0;

  // First pass over non-empty (or all) lines to know which keys survive,
  // so "keep last" can drop earlier occurrences of keys that appear again.
  const candidates = rawLines
    .map((line, index) => ({ line, index, key: buildKey(line, o), isEmpty: line.trim() === '' }))
    .filter((c) => !(o.removeEmptyLines && c.isEmpty));

  const lastIndexByKey = new Map<string, number>();
  candidates.forEach((c, i) => lastIndexByKey.set(c.key, i));

  const seen = new Set<string>();
  const kept: Array<{ line: string; index: number }> = [];
  let duplicatesRemoved = 0;

  if (keep === 'first') {
    for (const c of candidates) {
      if (seen.has(c.key)) {
        duplicatesRemoved++;
        continue;
      }
      seen.add(c.key);
      kept.push({ line: c.line, index: c.index });
    }
  } else {
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (lastIndexByKey.get(c.key) !== i) {
        duplicatesRemoved++;
        continue;
      }
      kept.push({ line: c.line, index: c.index });
    }
  }

  kept.sort((a, b) => a.index - b.index);
  const finalText = kept.map((k) => k.line).join('\n');
  const finalLines = kept.length;
  const uniqueLines = new Set(candidates.map((c) => c.key)).size;
  const removedPercent = originalLines > 0 ? ((originalLines - finalLines) / originalLines) * 100 : 0;

  return { text: finalText, originalLines, finalLines, duplicatesRemoved, emptyRemoved: emptyRemovedTotal, uniqueLines, removedPercent };
}

export function RemoveDuplicateLinesPage({ tool }: { tool: Tool }) {
  const [input, setInput] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [ignoreEdgeSpaces, setIgnoreEdgeSpaces] = useState(false);
  const [ignoreAllWhitespace, setIgnoreAllWhitespace] = useState(false);
  const [removeEmptyLines, setRemoveEmptyLines] = useState(false);
  const [keep, setKeep] = useState<KeepOrder>('first');
  const [result, setResult] = useState<Result | null>(null);
  const [undoStack, setUndoStack] = useState<string[]>([]);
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
      if (t) setInput(t);
    } catch {
      // Clipboard read permission denied; user can paste manually.
    }
  }, []);

  const runProcess = useCallback(() => {
    if (!hasText) return;
    const r = process(input, { caseSensitive, ignoreEdgeSpaces, ignoreAllWhitespace, removeEmptyLines }, keep);
    setUndoStack((prev) => [...prev, input]);
    setInput(r.text);
    setResult(r);
    if (r.duplicatesRemoved === 0 && r.emptyRemoved === 0) showNotice('No duplicate lines were found with the current options.');
  }, [input, hasText, caseSensitive, ignoreEdgeSpaces, ignoreAllWhitespace, removeEmptyLines, keep, showNotice]);

  const undo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setInput(last);
      setResult(null);
      return prev.slice(0, -1);
    });
  }, []);

  const resetSettings = useCallback(() => {
    setCaseSensitive(false);
    setIgnoreEdgeSpaces(false);
    setIgnoreAllWhitespace(false);
    setRemoveEmptyLines(false);
    setKeep('first');
  }, []);

  const copyProcessed = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(input);
      flash('copy');
    } catch {
      setCopied(null);
    }
  }, [input, flash]);

  const downloadTxt = useCallback(() => {
    const blob = new Blob([input], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'processed-text.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flash('download');
  }, [input, flash]);

  const liveLineCount = input === '' ? 0 : input.split('\n').length;

  const faqs: ToolFAQEntry[] = [
    {
      question: 'Which occurrence of a duplicate is kept?',
      answer:
        'You choose: "Keep first occurrence" preserves the earliest appearance of each line; "Keep last occurrence" keeps the latest one instead. Either way, the original order of the remaining lines is preserved — nothing is reordered.',
    },
    {
      question: 'How is "ignore capitalization" different from case-sensitive mode?',
      answer:
        'When capitalization is ignored (the default), "Apple", "apple" and "APPLE" all count as duplicates and only one is kept. Case-sensitive mode treats them as three different lines.',
    },
    {
      question: 'What do the whitespace options do?',
      answer:
        'Ignoring edge spaces trims spaces at the start/end of each line before comparing. Ignoring all whitespace differences also collapses multiple internal spaces or tabs to a single space, so "a  b" and "a b" are duplicates.',
    },
    {
      question: 'Are repeated empty lines also removed?',
      answer:
        'Yes — identical empty lines are duplicates like any other line, so three blank lines become one. Turn on "Remove empty lines" to drop them entirely.',
    },
    {
      question: 'Is my text uploaded anywhere?',
      answer: 'No. Everything runs instantly in your browser — your text never leaves your device.',
    },
  ];

  const optionToggles = [
    { label: 'Ignore capitalization', value: caseSensitive ? false : true, set: (v: boolean) => setCaseSensitive(!v), desc: '"Apple" and "apple" count as duplicates' },
    { label: 'Ignore edge spaces', value: ignoreEdgeSpaces, set: setIgnoreEdgeSpaces, desc: 'Leading/trailing spaces ignored when comparing' },
    { label: 'Ignore all whitespace differences', value: ignoreAllWhitespace, set: setIgnoreAllWhitespace, desc: 'Multiple spaces or tabs treated as one space' },
    { label: 'Remove empty lines', value: removeEmptyLines, set: setRemoveEmptyLines, desc: 'Empty lines are dropped entirely' },
  ];

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Paste your text — line counts update live as you type.',
        'Choose how duplicates should be identified: capitalization, edge spaces, internal whitespace or empty lines.',
        'Press "Remove Duplicates" — the original order is preserved and the kept occurrence follows your choice.',
        'Copy, download the result, or undo if the outcome is not what you expected.',
      ]}
      privacyNote="Your text is processed directly in your browser. It is not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="rdl-input" className="text-sm font-semibold text-ink-900 dark:text-white">
                  Original text
                </label>
                <span className="text-xs text-ink-400 dark:text-slate-500">{liveLineCount.toLocaleString()} lines</span>
              </div>
              <textarea
                id="rdl-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Paste lines here. Repeated lines will be removed according to your options — the original order is always preserved."
                rows={8}
                className="w-full resize-y rounded-xl border border-line bg-white px-4 py-3 font-mono text-sm leading-relaxed text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button onClick={pasteFromClipboard} className="btn-secondary !px-3 !py-2 text-xs">
                  <ClipboardPaste className="h-3.5 w-3.5" /> Paste text
                </button>
                <button onClick={() => { setInput(''); setResult(null); setUndoStack([]); }} disabled={!hasText} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                  <Trash2 className="h-3.5 w-3.5" /> Clear all
                </button>
              </div>
            </div>

            <fieldset className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <legend className="px-1 text-sm font-semibold text-ink-900 dark:text-white">Duplicate detection</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {optionToggles.map((o) => (
                  <label key={o.label} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line bg-surface p-3 text-sm transition-colors hover:border-primary-300 dark:border-night-700 dark:bg-night-800">
                    <input
                      type="checkbox"
                      checked={o.value}
                      onChange={(e) => o.set(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-primary-600"
                    />
                    <span>
                      <span className="block font-medium text-ink-900 dark:text-slate-200">{o.label}</span>
                      <span className="block text-xs text-ink-400 dark:text-slate-500">{o.desc}</span>
                    </span>
                  </label>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="text-sm font-medium text-ink-900 dark:text-slate-200">Keep:</span>
                {(['first', 'last'] as KeepOrder[]).map((k) => (
                  <button key={k} onClick={() => setKeep(k)} className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${keep === k ? 'bg-primary-600 text-white' : 'border border-line bg-white text-ink-600 hover:border-primary-300 dark:border-night-700 dark:bg-night-800 dark:text-slate-300'}`}>
                    {k === 'first' ? 'First occurrence' : 'Last occurrence'}
                  </button>
                ))}
                <button onClick={resetSettings} className="ml-auto text-xs font-medium text-ink-400 transition-colors hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400">
                  <RotateCcw className="mr-1 inline h-3 w-3" /> Reset settings
                </button>
              </div>
            </fieldset>

            <div className="flex flex-wrap gap-2">
              <button onClick={runProcess} disabled={!hasText} className="btn-primary !px-4 !py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50">
                <Play className="h-4 w-4" /> Remove Duplicates
              </button>
              <button onClick={undo} disabled={undoStack.length === 0} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                <Undo2 className="h-3.5 w-3.5" /> Undo
              </button>
            </div>

            {notice && (
              <div role="status" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink-600 dark:border-night-700 dark:bg-night-800 dark:text-slate-300">
                {notice}
              </div>
            )}

            {result && (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    { label: 'Original lines', value: result.originalLines },
                    { label: 'Final lines', value: result.finalLines },
                    { label: 'Duplicates removed', value: result.duplicatesRemoved },
                    { label: 'Empty lines removed', value: result.emptyRemoved },
                    { label: 'Unique lines', value: result.uniqueLines },
                    { label: 'Removed', value: `${result.removedPercent.toFixed(1)}%` },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl border border-line bg-surface p-3 text-center dark:border-night-700 dark:bg-night-800">
                      <p className="text-lg font-bold text-ink-900 dark:text-white">{s.value.toLocaleString()}</p>
                      <p className="mt-0.5 text-[11px] text-ink-500 dark:text-slate-400">{s.label}</p>
                    </div>
                  ))}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-sm font-semibold text-ink-900 dark:text-white">Processed text</span>
                    <span className="text-xs text-ink-400 dark:text-slate-500">{(input === '' ? 0 : input.split('\n').length).toLocaleString()} lines</span>
                  </div>
                  <textarea
                    value={input}
                    readOnly
                    rows={8}
                    className="w-full cursor-default resize-y rounded-xl border border-line bg-surface px-4 py-3 font-mono text-sm leading-relaxed text-ink-900 outline-none dark:border-night-700 dark:bg-night-800/60 dark:text-white"
                    aria-label="Processed text result"
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button onClick={copyProcessed} className="btn-secondary !px-3 !py-2 text-xs">
                      {copied === 'copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied === 'copy' ? 'Copied!' : 'Copy processed text'}
                    </button>
                    <button onClick={downloadTxt} className="btn-secondary !px-3 !py-2 text-xs">
                      {copied === 'download' ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                      {copied === 'download' ? 'Saved!' : 'Download .txt'}
                    </button>
                    <button onClick={undo} disabled={undoStack.length === 0} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                      <Undo2 className="h-3.5 w-3.5" /> Replace back (undo)
                    </button>
                  </div>
                </div>
              </>
            )}

            {!hasText && (
              <div className="rounded-xl border border-dashed border-line bg-surface/60 px-4 py-8 text-center dark:border-night-700 dark:bg-night-800/40">
                <p className="text-sm font-medium text-ink-500 dark:text-slate-400">Paste some lines above to begin.</p>
                <p className="mt-1 text-xs text-ink-400 dark:text-slate-500">The processed result and statistics will appear here after you press "Remove Duplicates".</p>
              </div>
            )}
          </div>
        </div>
      }
    />
  );
}
