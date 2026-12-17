import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Check, Trash2, Download, ClipboardPaste, Undo2, History, ChevronUp, ChevronDown, Replace, ReplaceAll, TextSelect, Search, X } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';
import {
  buildFinder,
  findMatches,
  replaceAll,
  replaceOne,
  replaceRange,
  replaceAllConfirmThreshold,
  regexTimeBudgetMs,
  RegexTimeoutError,
  regexInputLimit,
  countWords,
  type SearchOptions,
} from '@/lib/findReplace';

type Outcome = { text: string; count: number } | null;

export function FindAndReplacePage({ tool }: { tool: Tool }) {
  const [input, setInput] = useState('');
  const [term, setTerm] = useState('');
  const [replacement, setReplacement] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [current, setCurrent] = useState(0);
  const [processed, setProcessed] = useState<string | null>(null);
  const [lastOutcome, setLastOutcome] = useState<Outcome>(null);
  const [undoStack, setUndoStack] = useState<Array<{ input: string; processed: string | null; outcome: Outcome }>>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [searchError, setSearchError] = useState('');
  const previewRef = useRef<HTMLDivElement>(null);

  const hasText = input.length > 0;

  const options: SearchOptions = useMemo(
    () => ({ caseSensitive, wholeWord, useRegex }),
    [caseSensitive, wholeWord, useRegex]
  );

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
        setLastOutcome(null);
        setUndoStack([]);
      }
    } catch {
      // Clipboard read permission denied; user can paste manually.
    }
  }, []);

  const finder = useMemo(() => buildFinder(term, { caseSensitive, wholeWord, useRegex: false }), [term, caseSensitive, wholeWord]);

  const finderAll = useMemo(() => buildFinder(term, options), [term, options]);

  const searchErrorAll = useRegex && term !== '' && 'error' in finderAll ? (finderAll as { error: string }).error : '';

  useEffect(() => {
    setSearchError(searchErrorAll);
  }, [searchErrorAll]);

  const matches = useMemo(() => {
    if (!hasText || term === '' || (useRegex && searchErrorAll)) return [];
    try {
      return findMatches(input, finderAll as RegExp);
    } catch (e) {
      if (e instanceof RegexTimeoutError) setSearchError(e.message);
      return [];
    }
  }, [input, term, finderAll, hasText, useRegex, searchErrorAll]);

  useEffect(() => {
    setCurrent(0);
    setConfirmAll(false);
  }, [term, caseSensitive, wholeWord, useRegex, input]);

  const goTo = useCallback((idx: number) => {
    if (matches.length === 0) return;
    const next = ((idx % matches.length) + matches.length) % matches.length;
    setCurrent(next);
    const el = previewRef.current?.querySelector(`[data-match="${next}"]`);
    el?.scrollIntoView({ block: 'center' });
  }, [matches.length]);

  const applyOutcome = useCallback((o: Outcome, message: string) => {
    if (!o) return;
    setUndoStack((prev) => [...prev, { input, processed, outcome: lastOutcome }]);
    setInput(o.text);
    setProcessed(o.text);
    setLastOutcome(o);
    showNotice(message);
  }, [input, processed, lastOutcome, showNotice]);

  const doReplaceOne = useCallback(() => {
    if (matches.length === 0) return;
    try {
      const r = replaceOne(input, term, replacement, current, options);
      if ('error' in r) { setSearchError(r.error); return; }
      if (r.count === 0) { showNotice('No match selected to replace.'); return; }
      applyOutcome(r, `Replaced 1 occurrence (${current + 1} of ${matches.length}).`);
    } catch (e) {
      if (e instanceof RegexTimeoutError) setSearchError(e.message);
    }
  }, [matches.length, input, term, replacement, current, options, applyOutcome, showNotice]);

  const doReplaceAll = useCallback(() => {
    if (term === '' || matches.length === 0) return;
    try {
      const r = replaceAll(input, term, replacement, options);
      if ('error' in r) { setSearchError(r.error); return; }
      if (r.count === 0) { showNotice('No occurrences found to replace.'); return; }
      applyOutcome(r, `Replaced ${r.count.toLocaleString()} occurrence${r.count === 1 ? '' : 's'}.`);
      setConfirmAll(false);
    } catch (e) {
      if (e instanceof RegexTimeoutError) setSearchError(e.message);
    }
  }, [input, term, replacement, options, applyOutcome, showNotice, matches.length]);

  const requestReplaceAll = useCallback(() => {
    if (matches.length === 0) { showNotice('No occurrences found to replace.'); return; }
    if (matches.length > replaceAllConfirmThreshold) setConfirmAll(true);
    else doReplaceAll();
  }, [matches.length, doReplaceAll, showNotice]);

  const doReplaceSelection = useCallback(() => {
    const el = previewRef.current;
    if (!el) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !el.contains(sel.anchorNode)) {
      showNotice('Select text in the original preview first, then use "Replace in selection".');
      return;
    }
    const range = sel.getRangeAt(0);
    const start = countCharsBefore(el, range.startContainer, range.startOffset);
    const end = countCharsBefore(el, range.endContainer, range.endOffset);
    try {
      const r = replaceRange(input, term, replacement, start, end, options);
      if ('error' in r) { setSearchError(r.error); return; }
      if (r.count === 0) { showNotice('No matches inside the selected text.'); return; }
      applyOutcome(r, `Replaced ${r.count.toLocaleString()} occurrence${r.count === 1 ? '' : 's'} in selection.`);
    } catch (e) {
      if (e instanceof RegexTimeoutError) setSearchError(e.message);
    }
  }, [input, term, replacement, options, applyOutcome, showNotice]);

  const undo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setInput(last.input);
      setProcessed(last.processed);
      setLastOutcome(last.outcome);
      return prev.slice(0, -1);
    });
  }, []);

  const restoreOriginal = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const first = prev[0];
      setInput(first.input);
      setProcessed(null);
      setLastOutcome(null);
      return [];
    });
  }, []);

  const resetSearch = useCallback(() => {
    setTerm('');
    setReplacement('');
    setCaseSensitive(false);
    setWholeWord(false);
    setUseRegex(false);
    setConfirmAll(false);
  }, []);

  const clearAll = useCallback(() => {
    setInput('');
    setTerm('');
    setReplacement('');
    setProcessed(null);
    setLastOutcome(null);
    setUndoStack([]);
  }, []);

  const copyProcessed = useCallback(async () => {
    if (processed === null) return;
    try {
      await navigator.clipboard.writeText(processed);
      flash('copy');
    } catch {
      setCopied(null);
    }
  }, [processed, flash]);

  const downloadTxt = useCallback(() => {
    if (processed === null) return;
    const blob = new Blob([processed], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'replaced-text.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flash('download');
  }, [processed, flash]);

  const originalWords = useMemo(() => countWords(input), [input]);
  const shownText = processed ?? input;

  const faqs: ToolFAQEntry[] = [
    {
      question: 'What is regular expression (regex) mode?',
      answer:
        'An advanced feature for power users: patterns like "\\d+" match any number, "\\s{2,}" matches repeated whitespace. It is clearly labelled as advanced, expressions are validated before use with an understandable error message, and a safety time limit stops pathological patterns. If in doubt, keep regex mode off — normal search treats your text literally.',
    },
    {
      question: 'Does whole word matching change anything else?',
      answer:
        'No. With "Whole word" on, searching "art" matches the standalone word "art" but not the "art" inside "artist" or "start". Line breaks and paragraph structure are never altered by search itself — only by the replacement you type.',
    },
    {
      question: 'How does "Replace in selection" work?',
      answer:
        'Select a portion of text in the original preview with the mouse or keyboard, then press "Replace in selection": only matches inside the highlighted part are replaced, and the rest of the text is left untouched.',
    },
    {
      question: 'What happens with an empty replacement field?',
      answer:
        'That simply deletes the found text. Replacing " QuickTools" with nothing removes it — the match count in the statistics reflects exactly how many occurrences were removed.',
    },
    {
      question: 'Is my text uploaded anywhere?',
      answer: 'No. Everything runs instantly in your browser — your text never leaves your device.',
    },
  ];

  const buildPreview = () => {
    if (term === '' || matches.length === 0) return shownText;
    const parts: Array<{ text: string; match: number | null }> = [];
    let last = 0;
    matches.forEach((m, i) => {
      if (m.start > last) parts.push({ text: shownText.slice(last, m.start), match: null });
      parts.push({ text: shownText.slice(m.start, m.end), match: i });
      last = m.end;
    });
    if (last < shownText.length) parts.push({ text: shownText.slice(last), match: null });

    return parts.map((p, i) =>
      p.match === null ? (
        <span key={i}>{p.text}</span>
      ) : (
        <mark
          key={i}
          data-match={p.match}
          className={`rounded px-0.5 ${p.match === current ? 'bg-amber-300 text-ink-900 dark:bg-amber-400/80 dark:text-ink-900' : 'bg-amber-100 text-ink-700 dark:bg-amber-400/25 dark:text-amber-100'}`}
        >
          {p.text}
        </mark>
      )
    );
  };

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Paste or type your text in the original text area.',
        'Type what to find — matches are highlighted with live position (2 of 7) and counts. Use the arrow buttons to move between them.',
        'Type the replacement, then replace the current occurrence, the whole selection, or all occurrences. Replacing more than 100 at once asks for confirmation first.',
        'Copy, download the result, replace the original with it, undo the last replacement, or restore the original text entirely.',
      ]}
      privacyNote="Your text is processed directly in your browser. It is not uploaded to our servers and nothing is stored."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="fr-input" className="text-sm font-semibold text-ink-900 dark:text-white">
                    Original text
                  </label>
                  <span className="text-xs text-ink-400 dark:text-slate-500">{input.length.toLocaleString()} chars · {originalWords.toLocaleString()} words</span>
                </div>
                <textarea
                  id="fr-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Paste your text here — paragraphs, accented characters and emojis all supported."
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
                  <span className="text-sm font-semibold text-ink-900 dark:text-white">{processed !== null ? 'Processed text' : 'Original preview (with highlights)'}</span>
                  {processed !== null && <span className="text-xs text-ink-400 dark:text-slate-500">{processed.length.toLocaleString()} chars · {countWords(processed).toLocaleString()} words</span>}
                </div>
                <div
                  ref={previewRef}
                  role="region"
                  aria-label={processed !== null ? 'Processed text preview' : 'Original text preview with highlighted matches'}
                  className={`h-52 w-full overflow-y-auto whitespace-pre-wrap rounded-xl border px-4 py-3 font-mono text-sm leading-relaxed ${hasText ? 'border-line bg-surface text-ink-900 dark:border-night-700 dark:bg-night-800/60 dark:text-white' : 'border-dashed border-line bg-surface/60 text-ink-300 dark:border-night-700 dark:bg-night-800/40 dark:text-slate-600'}`}
                >
                  {hasText ? buildPreview() : 'The preview will appear here.'}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button onClick={copyProcessed} disabled={processed === null} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                    {copied === 'copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied === 'copy' ? 'Copied!' : 'Copy result'}
                  </button>
                  <button onClick={downloadTxt} disabled={processed === null} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                    {copied === 'download' ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                    {copied === 'download' ? 'Saved!' : 'Download .txt'}
                  </button>
                  <button
                    onClick={() => { if (processed !== null) { setInput(processed); setProcessed(null); setLastOutcome(null); showNotice('Original text replaced with the processed version. Undo and Restore are available.'); } }}
                    disabled={processed === null}
                    className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Replace original
                  </button>
                </div>
              </div>
            </div>

            <fieldset className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <legend className="px-1 text-sm font-semibold text-ink-900 dark:text-white">Find and replace</legend>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="fr-term" className="mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400">Find</label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400 dark:text-slate-500" />
                    <input
                      id="fr-term"
                      type="text"
                      value={term}
                      onChange={(e) => setTerm(e.target.value)}
                      placeholder="Search for…"
                      className="w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-9 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white"
                    />
                    {term !== '' && (
                      <button onClick={() => setTerm('')} aria-label="Clear search" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-400 transition-colors hover:text-ink-600 dark:text-slate-500 dark:hover:text-slate-300">
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label htmlFor="fr-repl" className="mb-1 block text-xs font-semibold text-ink-500 dark:text-slate-400">Replace with <span className="font-normal">(empty = delete matches)</span></label>
                  <input
                    id="fr-repl"
                    type="text"
                    value={replacement}
                    onChange={(e) => setReplacement(e.target.value)}
                    placeholder="Replacement text…"
                    className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button onClick={() => goTo(current - 1)} disabled={matches.length === 0} aria-label="Previous match" className="btn-secondary !p-2 disabled:cursor-not-allowed disabled:opacity-50">
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button onClick={() => goTo(current + 1)} disabled={matches.length === 0} aria-label="Next match" className="btn-secondary !p-2 disabled:cursor-not-allowed disabled:opacity-50">
                  <ChevronDown className="h-4 w-4" />
                </button>
                <span className="text-sm font-medium tabular-nums text-ink-700 dark:text-slate-300" aria-live="polite">
                  {matches.length === 0 ? (term === '' ? 'Type to search' : 'No matches') : `${current + 1} of ${matches.length}`}
                </span>

                <label className="ml-2 flex cursor-pointer items-center gap-2 text-sm text-ink-700 dark:text-slate-300">
                  <input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} className="h-4 w-4 accent-primary-600" />
                  Case sensitive
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-700 dark:text-slate-300" title={useRegex ? 'Handled by the regular expression itself' : ''}>
                  <input type="checkbox" checked={wholeWord && !useRegex} onChange={(e) => setWholeWord(e.target.checked)} disabled={useRegex} className="h-4 w-4 accent-primary-600" />
                  Whole word
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800 ring-1 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/30">
                  <input type="checkbox" checked={useRegex} onChange={(e) => { setUseRegex(e.target.checked); if (!e.target.checked) setWholeWord(false); }} className="h-4 w-4 accent-amber-600" />
                  Regular expression (advanced)
                </label>
                {useRegex && term.length > regexInputLimit && <span className="text-xs text-red-600 dark:text-red-400">Regex limited to {regexInputLimit} characters.</span>}
              </div>

              {searchError && (
                <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                  {searchError}
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={doReplaceOne} disabled={matches.length === 0} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                  <Replace className="h-3.5 w-3.5" /> Replace current
                </button>
                <button onClick={doReplaceSelection} disabled={matches.length === 0} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                  <TextSelect className="h-3.5 w-3.5" /> Replace in selection
                </button>
                <button onClick={requestReplaceAll} disabled={matches.length === 0} className="btn-primary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                  <ReplaceAll className="h-3.5 w-3.5" /> Replace all ({matches.length.toLocaleString()})
                </button>
              </div>

              {confirmAll && (
                <div role="alertdialog" aria-label="Confirm replace all" className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-400/40 dark:bg-amber-400/10">
                  <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                    This will replace {matches.length.toLocaleString()} occurrences at once. Continue?
                  </p>
                  <button onClick={doReplaceAll} className="btn-primary !px-3 !py-1.5 text-xs">Yes, replace all</button>
                  <button onClick={() => setConfirmAll(false)} className="btn-secondary !px-3 !py-1.5 text-xs">Cancel</button>
                </div>
              )}
            </fieldset>

            <div className="flex flex-wrap gap-2">
              <button onClick={undo} disabled={undoStack.length === 0} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                <Undo2 className="h-3.5 w-3.5" /> Undo last replacement
              </button>
              <button onClick={restoreOriginal} disabled={undoStack.length === 0} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                <History className="h-3.5 w-3.5" /> Restore original text
              </button>
              <button onClick={resetSearch} className="btn-secondary !px-3 !py-2 text-xs">
                Reset search settings
              </button>
            </div>

            {notice && (
              <div role="status" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink-600 dark:border-night-700 dark:bg-night-800 dark:text-slate-300">
                {notice}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Matches found', value: matches.length.toLocaleString() },
                { label: 'Replacements made', value: (lastOutcome?.count ?? 0).toLocaleString() },
                { label: 'Original chars', value: input.length.toLocaleString() },
                { label: 'Final chars', value: (processed ?? input).length.toLocaleString() },
                { label: 'Original words', value: originalWords.toLocaleString() },
                { label: 'Final words', value: countWords(processed ?? input).toLocaleString() },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-line bg-surface p-3 text-center dark:border-night-700 dark:bg-night-800">
                  <p className="text-lg font-bold text-ink-900 dark:text-white">{s.value}</p>
                  <p className="mt-0.5 text-[11px] text-ink-500 dark:text-slate-400">{s.label}</p>
                </div>
              ))}
            </div>

            {!hasText && (
              <div className="rounded-xl border border-dashed border-line bg-surface/60 px-4 py-8 text-center dark:border-night-700 dark:bg-night-800/40">
                <p className="text-sm font-medium text-ink-500 dark:text-slate-400">Paste some text above to begin.</p>
                <p className="mt-1 text-xs text-ink-400 dark:text-slate-500">Matches are highlighted live as you type the search term.</p>
              </div>
            )}
          </div>
        </div>
      }
    />
  );
}

function countCharsBefore(root: Node, node: Node, offset: number): number {
  if (node === root) return offset;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let total = 0;
  let n = walker.nextNode();
  while (n) {
    if (n === node) return total + offset;
    total += (n.textContent ?? '').length;
    n = walker.nextNode();
  }
  return total;
}
