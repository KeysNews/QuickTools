import { useCallback, useState } from 'react';
import { Copy, Check, Trash2, Download, ClipboardPaste, Undo2, Play, RotateCcw, ArrowDownUp } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';
import { removeExtraSpaces, spaceAdvanced, spaceBasic, spaceDefaults, type SpaceOptions, type SpaceMode, type TabsMode } from '@/lib/textClean';

const modeDescriptions: Record<SpaceMode, string> = {
  basic: 'Collapses repeated spaces and trims the start/end of every line. Paragraph structure and line breaks are untouched.',
  advanced: 'Normalizes all whitespace (spaces and tabs become single spaces), removes unnecessary empty lines and reduces excessive line breaks while keeping paragraph separation.',
  custom: 'Choose each operation individually — safe for code, tables and pre-formatted text when you only pick what you need.',
};

const tabsModeLabels: Record<TabsMode, string> = {
  keep: 'Keep tabs',
  collapse: 'Collapse repeated tabs',
  toSpace: 'Tabs to single space',
};

export function RemoveExtraSpacesPage({ tool }: { tool: Tool }) {
  const [input, setInput] = useState('');
  const [processed, setProcessed] = useState<string | null>(null);
  const [mode, setMode] = useState<SpaceMode>('basic');
  const [options, setOptions] = useState<SpaceOptions>({ ...spaceBasic, collapseSpaces: false, trimLeading: false, trimTrailing: false });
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

  const applyMode = useCallback((m: SpaceMode) => {
    setMode(m);
    if (m === 'basic') setOptions({ ...spaceBasic });
    else if (m === 'advanced') setOptions({ ...spaceAdvanced });
    else setOptions({ ...spaceDefaults });
    setProcessed(null);
  }, []);

  const toggle = useCallback((key: keyof SpaceOptions) => {
    setMode('custom');
    setOptions((prev) => {
      if (key === 'tabsMode') return prev;
      return { ...prev, [key]: !prev[key] };
    });
  }, []);

  const setTabs = useCallback((t: TabsMode) => {
    setMode('custom');
    setOptions((prev) => ({ ...prev, tabsMode: t }));
  }, []);

  const runProcess = useCallback(() => {
    if (!hasText) return;
    const { text, stats } = removeExtraSpaces(input, options);
    setUndoStack((prev) => [...prev, { input, processed }]);
    setProcessed(text);
    if (stats.spacesRemoved === 0 && stats.tabsNormalized === 0 && stats.emptyLinesRemoved === 0) {
      showNotice('Nothing to fix with the current options — the text already matches them.');
    } else {
      showNotice(`${stats.spacesRemoved.toLocaleString()} spaces removed, ${stats.tabsNormalized.toLocaleString()} tabs normalized, ${stats.emptyLinesRemoved} empty lines removed.`);
    }
  }, [input, hasText, options, processed, showNotice]);

  const replaceOriginal = useCallback(() => {
    if (processed === null) return;
    setUndoStack((prev) => [...prev, { input, processed: null }]);
    setInput(processed);
    setProcessed(null);
    showNotice('Original text replaced with the processed version. Undo is available.');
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

  const resetOptions = useCallback(() => {
    setMode('custom');
    setOptions({ ...spaceDefaults });
    setProcessed(null);
  }, []);

  const clearAll = useCallback(() => {
    setInput('');
    setProcessed(null);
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
    a.download = 'processed-text.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flash('download');
  }, [processed, flash]);

  const liveStats = hasText ? removeExtraSpaces(input, options).stats : null;

  const faqs: ToolFAQEntry[] = [
    {
      question: 'Will my paragraph structure be destroyed?',
      answer:
        'No. Line breaks are never converted into spaces. Basic mode leaves paragraphs and line structure completely untouched. Advanced mode only reduces runs of MORE than one empty line down to a single one, keeping paragraph separation.',
    },
    {
      question: 'Is this safe for code, tables and aligned text?',
      answer:
        'Use Custom mode for that. It lets you trim edges or collapse spaces without touching tabs, so indentation and column alignment stay intact. Basic and Advanced modes change internal spacing, so avoid them for pre-formatted text.',
    },
    {
      question: 'What does "Normalize whitespace" do exactly?',
      answer:
        'Within each line, every run of whitespace characters (spaces, tabs, non-breaking spaces) becomes one single regular space. It never joins lines together — line breaks are always preserved.',
    },
    {
      question: 'Are non-breaking spaces removed too?',
      answer:
        'Only when "Normalize whitespace" is on: non-breaking spaces inside a run become regular spaces. A lone non-breaking space between two words is kept as-is in other modes to avoid changing meaning.',
    },
    {
      question: 'Is my text uploaded anywhere?',
      answer: 'No. Everything runs instantly in your browser — your text never leaves your device.',
    },
  ];

  const originalLineCount = input === '' ? 0 : input.split('\n').length;

  const toggles: Array<{ key: keyof SpaceOptions; label: string; desc: string }> = [
    { key: 'collapseSpaces', label: 'Remove repeated spaces', desc: '"QuickTools    makes" becomes "QuickTools makes"' },
    { key: 'trimLeading', label: 'Remove leading spaces', desc: 'Spaces at the start of each line' },
    { key: 'trimTrailing', label: 'Remove trailing spaces', desc: 'Spaces at the end of each line' },
    { key: 'normalizeWhitespace', label: 'Normalize whitespace', desc: 'Any run of spaces/tabs becomes one space' },
    { key: 'removeEmptyLines', label: 'Remove empty lines', desc: 'Blank lines are dropped entirely' },
    { key: 'collapseLineBreaks', label: 'Reduce excessive line breaks', desc: 'Multiple blanks become one (keeps paragraphs)' },
  ];

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Paste or type your text in the original text area.',
        'Choose a mode: Basic (safe, spaces only), Advanced (full normalization) or Custom (pick individual operations — ideal for code and tables).',
        'The preview and statistics update instantly; press "Process Text" to apply the result.',
        'Copy, download the result, replace the original with it, or undo if the result is not what you expected.',
      ]}
      privacyNote="Your text is processed directly in your browser. It is not uploaded to our servers and nothing is stored."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="res-input" className="text-sm font-semibold text-ink-900 dark:text-white">
                    Original text
                  </label>
                  <span className="text-xs text-ink-400 dark:text-slate-500">{input.length.toLocaleString()} chars · {originalLineCount.toLocaleString()} lines</span>
                </div>
                <textarea
                  id="res-input"
                  value={input}
                  onChange={(e) => { setInput(e.target.value); setProcessed(null); }}
                  placeholder="Paste text with messy spacing here…"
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
                  <span className="text-sm font-semibold text-ink-900 dark:text-white">Processed preview</span>
                  {liveStats && <span className="text-xs text-ink-400 dark:text-slate-500">{liveStats.finalChars.toLocaleString()} chars · {liveStats.finalLines.toLocaleString()} lines</span>}
                </div>
                <textarea
                  value={processed ?? (hasText ? input : '')}
                  readOnly
                  rows={10}
                  aria-label="Processed text preview"
                  className={`w-full resize-y rounded-xl border px-4 py-3 font-mono text-sm leading-relaxed outline-none ${hasText ? 'border-line bg-surface text-ink-900 dark:border-night-700 dark:bg-night-800/60 dark:text-white' : 'border-dashed border-line bg-surface/60 text-ink-300 dark:border-night-700 dark:bg-night-800/40 dark:text-slate-600'}`}
                  placeholder="The processed result will appear here."
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button onClick={copyProcessed} disabled={processed === null} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                    {copied === 'copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied === 'copy' ? 'Copied!' : 'Copy result'}
                  </button>
                  <button onClick={downloadTxt} disabled={processed === null} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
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
              <legend className="px-1 text-sm font-semibold text-ink-900 dark:text-white">Mode</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(['basic', 'advanced', 'custom'] as SpaceMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => applyMode(m)}
                    className={`rounded-xl border p-3 text-left transition-colors ${mode === m ? 'border-primary-500 bg-primary-50 dark:border-primary-500 dark:bg-primary-500/10' : 'border-line bg-surface hover:border-primary-300 dark:border-night-700 dark:bg-night-800'}`}
                  >
                    <span className="block text-sm font-semibold capitalize text-ink-900 dark:text-white">{m}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-500 dark:text-slate-400">{modeDescriptions[mode]}</p>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {toggles.map((t) => (
                  <label key={t.key} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line bg-surface p-3 text-sm transition-colors hover:border-primary-300 dark:border-night-700 dark:bg-night-800">
                    <input
                      type="checkbox"
                      checked={options[t.key] as boolean}
                      onChange={() => toggle(t.key)}
                      className="mt-0.5 h-4 w-4 accent-primary-600"
                    />
                    <span>
                      <span className="block font-medium text-ink-900 dark:text-slate-200">{t.label}</span>
                      <span className="block text-xs text-ink-400 dark:text-slate-500">{t.desc}</span>
                    </span>
                  </label>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="text-sm font-medium text-ink-900 dark:text-slate-200">Tabs:</span>
                {(['keep', 'collapse', 'toSpace'] as TabsMode[]).map((t) => (
                  <button key={t} onClick={() => setTabs(t)} className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${options.tabsMode === t ? 'bg-primary-600 text-white' : 'border border-line bg-white text-ink-600 hover:border-primary-300 dark:border-night-700 dark:bg-night-800 dark:text-slate-300'}`}>
                    {tabsModeLabels[t]}
                  </button>
                ))}
                <button onClick={resetOptions} className="ml-auto text-xs font-medium text-ink-400 transition-colors hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400">
                  <RotateCcw className="mr-1 inline h-3 w-3" /> Reset options
                </button>
              </div>
            </fieldset>

            <div className="flex flex-wrap gap-2">
              <button onClick={runProcess} disabled={!hasText} className="btn-primary !px-4 !py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50">
                <Play className="h-4 w-4" /> Process Text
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

            {liveStats && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: 'Original chars', value: liveStats.originalChars },
                  { label: 'Final chars', value: liveStats.finalChars },
                  { label: 'Original lines', value: liveStats.originalLines },
                  { label: 'Final lines', value: liveStats.finalLines },
                  { label: 'Spaces removed', value: liveStats.spacesRemoved },
                  { label: 'Tabs normalized', value: liveStats.tabsNormalized },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border border-line bg-surface p-3 text-center dark:border-night-700 dark:bg-night-800">
                    <p className="text-lg font-bold text-ink-900 dark:text-white">{s.value.toLocaleString()}</p>
                    <p className="mt-0.5 text-[11px] text-ink-500 dark:text-slate-400">{s.label}</p>
                  </div>
                ))}
              </div>
            )}

            {!hasText && (
              <div className="rounded-xl border border-dashed border-line bg-surface/60 px-4 py-8 text-center dark:border-night-700 dark:bg-night-800/40">
                <p className="text-sm font-medium text-ink-500 dark:text-slate-400">Paste some text above to begin.</p>
                <p className="mt-1 text-xs text-ink-400 dark:text-slate-500">The processed result and statistics will appear here after you press "Process Text".</p>
              </div>
            )}
          </div>
        </div>
      }
    />
  );
}
