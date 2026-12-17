import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, Trash2, Download, ClipboardPaste, Undo2, Wand2, RotateCcw, ArrowDownUp } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';
import { cleanText, cleanerDefaults, cleanerPresets, type CleanerOptions, type CleanerPresetId } from '@/lib/textClean';

const optionGroups: Array<{ title: string; items: Array<{ key: keyof CleanerOptions; label: string; desc: string }> }> = [
  {
    title: 'Whitespace',
    items: [
      { key: 'trimLines', label: 'Trim edge spaces', desc: 'Remove leading/trailing spaces on every line' },
      { key: 'collapseSpaces', label: 'Collapse repeated spaces', desc: 'Multiple spaces become one' },
      { key: 'tabsToSpaces', label: 'Tabs to spaces', desc: 'Each tab run becomes a single space' },
      { key: 'normalizeWhitespace', label: 'Normalize all whitespace', desc: 'Any run of spaces/tabs becomes one space' },
    ],
  },
  {
    title: 'Lines and paragraphs',
    items: [
      { key: 'normalizeBreaks', label: 'Normalize line breaks', desc: 'Windows/Mac breaks become standard LF' },
      { key: 'removeEmptyLines', label: 'Remove empty lines', desc: 'Blank lines are dropped entirely' },
      { key: 'collapseEmptyLines', label: 'Collapse empty lines', desc: 'Multiple blanks become one (keeps paragraphs)' },
    ],
  },
  {
    title: 'Characters',
    items: [
      { key: 'removeControlChars', label: 'Remove control characters', desc: 'Non-printable characters' },
      { key: 'removeInvisible', label: 'Remove invisible characters', desc: 'Zero-width spaces, soft hyphens, bidi marks' },
      { key: 'normalizeUnicode', label: 'Unicode NFC normalization', desc: 'Equivalent accent forms become identical' },
    ],
  },
  {
    title: 'Formatting',
    items: [
      { key: 'normalizeQuotes', label: 'Normalize quotes', desc: 'Curly quotes become straight " and \'' },
      { key: 'normalizeDashes', label: 'Normalize dashes', desc: 'En/em dashes become a simple hyphen' },
      { key: 'collapsePunctuation', label: 'Collapse repeated punctuation', desc: '"!!!" and "??" become one' },
    ],
  },
];

export function TextCleanerPage({ tool }: { tool: Tool }) {
  const [input, setInput] = useState('');
  const [cleaned, setCleaned] = useState<string | null>(null);
  const [options, setOptions] = useState<CleanerOptions>({ ...cleanerDefaults });
  const [activePreset, setActivePreset] = useState<CleanerPresetId>('basic');
  const [specialChars, setSpecialChars] = useState('');
  const [removeSpecialChars, setRemoveSpecialChars] = useState(false);
  const [undoStack, setUndoStack] = useState<Array<{ input: string; cleaned: string | null }>>([]);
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
        setCleaned(null);
      }
    } catch {
      // Clipboard read permission denied; user can paste manually.
    }
  }, []);

  const toggle = useCallback((key: keyof CleanerOptions) => {
    setActivePreset('custom');
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const applyPreset = useCallback((id: CleanerPresetId) => {
    const preset = cleanerPresets.find((p) => p.id === id);
    if (!preset) return;
    if (id === 'custom') {
      setOptions({ ...cleanerDefaults });
      setRemoveSpecialChars(false);
      setSpecialChars('');
    } else {
      setOptions({ ...preset.options });
      setRemoveSpecialChars(false);
      setSpecialChars('');
    }
    setActivePreset(id);
  }, []);

  const result = useMemo(() => {
    if (cleaned !== null) return cleaned;
    return null;
  }, [cleaned]);

  const liveStats = useMemo(() => {
    if (!hasText) return null;
    return cleanText(input, { ...options, removeSpecialChars: removeSpecialChars && options.removeSpecialChars, specialChars }).stats;
  }, [input, options, removeSpecialChars, specialChars, hasText]);

  const runClean = useCallback(() => {
    if (!hasText) return;
    const { text, stats } = cleanText(input, { ...options, removeSpecialChars, specialChars });
    setUndoStack((prev) => [...prev, { input, cleaned }]);
    setCleaned(text);
    if (stats.charsRemoved === 0 && stats.emptyLinesRemoved === 0 && stats.whitespaceFixes === 0) {
      showNotice('Nothing to clean with the current options — the text already matches them.');
    } else {
      showNotice(`Cleaned ${stats.charsRemoved.toLocaleString()} characters, ${stats.emptyLinesRemoved} empty lines and ${stats.whitespaceFixes} whitespace spots.`);
    }
  }, [input, hasText, options, removeSpecialChars, specialChars, cleaned, showNotice]);

  const replaceOriginal = useCallback(() => {
    if (cleaned === null) return;
    setUndoStack((prev) => [...prev, { input, cleaned: null }]);
    setInput(cleaned);
    setCleaned(null);
    showNotice('Original text replaced with the cleaned version. Undo is available.');
  }, [cleaned, input, showNotice]);

  const undo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setInput(last.input);
      setCleaned(last.cleaned);
      return prev.slice(0, -1);
    });
  }, []);

  const resetSettings = useCallback(() => {
    setOptions({ ...cleanerDefaults });
    setRemoveSpecialChars(false);
    setSpecialChars('');
    setActivePreset('custom');
  }, []);

  const clearAll = useCallback(() => {
    setInput('');
    setCleaned(null);
    setUndoStack([]);
  }, []);

  const copyCleaned = useCallback(async () => {
    if (cleaned === null) return;
    try {
      await navigator.clipboard.writeText(cleaned);
      flash('copy');
    } catch {
      setCopied(null);
    }
  }, [cleaned, flash]);

  const downloadTxt = useCallback(() => {
    if (cleaned === null) return;
    const blob = new Blob([cleaned], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cleaned-text.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flash('download');
  }, [cleaned, flash]);

  const faqs: ToolFAQEntry[] = [
    {
      question: 'Will cleaning change my accented letters (á, ç, õ…)?',
      answer:
        'No. Accented letters, punctuation and symbols are preserved by default. NFC normalization only converts different Unicode spellings of the same character (for example, "e" + combining accent versus the single pre-composed "é") into one consistent form — the letter you see does not change.',
    },
    {
      question: 'What counts as an invisible character?',
      answer:
        'Zero-width spaces, soft hyphens, word-joiners and bidirectional marks copied from websites, PDFs and chats. They are invisible but can break searches and comparisons. Only truly invisible, safe-to-remove characters are targeted — regular spaces are never touched by this option.',
    },
    {
      question: 'What is the difference between removing and collapsing empty lines?',
      answer:
        '"Remove empty lines" deletes every blank line. "Collapse empty lines" keeps a single blank line between paragraphs but turns two or more consecutive blanks into one.',
    },
    {
      question: 'Does cleaning change capitalization or word order?',
      answer: 'Never. Text Cleaner only touches whitespace, line breaks, hidden characters and (optionally) quote/dash characters. Your words and their capitalization stay exactly as written.',
    },
    {
      question: 'Is my text uploaded anywhere?',
      answer: 'No. All cleaning runs instantly in your browser — nothing is sent to or stored on any server.',
    },
  ];

  const originalLineCount = input === '' ? 0 : input.split('\n').length;

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Paste or type your messy text in the original text area.',
        'Pick a preset (Basic Cleanup, Remove Extra Spaces…) or switch to Custom and tick individual options.',
        'The live preview shows exactly what the cleaned text will look like; press "Clean Text" to apply it.',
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
                  <label htmlFor="tc-input" className="text-sm font-semibold text-ink-900 dark:text-white">
                    Original text
                  </label>
                  <span className="text-xs text-ink-400 dark:text-slate-500">{input.length.toLocaleString()} chars · {originalLineCount.toLocaleString()} lines</span>
                </div>
                <textarea
                  id="tc-input"
                  value={input}
                  onChange={(e) => { setInput(e.target.value); setCleaned(null); }}
                  placeholder="Paste messy text here — copied from PDFs, chats, websites…"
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
                  <span className="text-sm font-semibold text-ink-900 dark:text-white">Cleaned preview</span>
                  {liveStats && <span className="text-xs text-ink-400 dark:text-slate-500">{liveStats.cleanedChars.toLocaleString()} chars · {liveStats.cleanedLines.toLocaleString()} lines</span>}
                </div>
                <textarea
                  value={cleaned ?? (hasText ? input.replace(/\n{3,}/g, '\n\n') : '')}
                  readOnly
                  rows={10}
                  aria-label="Cleaned text preview"
                  className={`w-full resize-y rounded-xl border px-4 py-3 font-mono text-sm leading-relaxed outline-none ${cleaned !== null || hasText ? 'border-line bg-surface text-ink-900 dark:border-night-700 dark:bg-night-800/60 dark:text-white' : 'border-dashed border-line bg-surface/60 text-ink-300 dark:border-night-700 dark:bg-night-800/40 dark:text-slate-600'}`}
                  placeholder="The cleaned result will appear here."
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button onClick={copyCleaned} disabled={cleaned === null} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                    {copied === 'copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied === 'copy' ? 'Copied!' : 'Copy result'}
                  </button>
                  <button onClick={downloadTxt} disabled={cleaned === null} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                    {copied === 'download' ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                    {copied === 'download' ? 'Saved!' : 'Download .txt'}
                  </button>
                  <button onClick={replaceOriginal} disabled={cleaned === null} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                    <ArrowDownUp className="h-3.5 w-3.5" /> Replace original
                  </button>
                </div>
              </div>
            </div>

            <fieldset className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <legend className="px-1 text-sm font-semibold text-ink-900 dark:text-white">Presets</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {cleanerPresets.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => applyPreset(p.id)}
                    className={`rounded-xl border p-3 text-left transition-colors ${activePreset === p.id ? 'border-primary-500 bg-primary-50 dark:border-primary-500 dark:bg-primary-500/10' : 'border-line bg-surface hover:border-primary-300 dark:border-night-700 dark:bg-night-800'}`}
                  >
                    <span className="block text-sm font-semibold text-ink-900 dark:text-white">{p.label}</span>
                    <span className="mt-0.5 block text-xs text-ink-400 dark:text-slate-500">{p.description}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <legend className="px-1 text-sm font-semibold text-ink-900 dark:text-white">Cleaning options {activePreset === 'custom' && <span className="text-xs font-normal text-primary-600 dark:text-primary-400">(custom)</span>}</legend>
              <div className="space-y-4">
                {optionGroups.map((g) => (
                  <div key={g.title}>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-400 dark:text-slate-500">{g.title}</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {g.items.map((item) => (
                        <label key={item.key} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line bg-surface p-3 text-sm transition-colors hover:border-primary-300 dark:border-night-700 dark:bg-night-800">
                          <input
                            type="checkbox"
                            checked={options[item.key] as boolean}
                            onChange={() => toggle(item.key)}
                            className="mt-0.5 h-4 w-4 accent-primary-600"
                          />
                          <span>
                            <span className="block font-medium text-ink-900 dark:text-slate-200">{item.label}</span>
                            <span className="block text-xs text-ink-400 dark:text-slate-500">{item.desc}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-400 dark:text-slate-500">Optional</p>
                  <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-3 text-sm dark:border-night-700 dark:bg-night-800">
                    <label className="flex cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={removeSpecialChars}
                        onChange={(e) => { setRemoveSpecialChars(e.target.checked); setActivePreset('custom'); }}
                        className="h-4 w-4 accent-primary-600"
                      />
                      <span className="font-medium text-ink-900 dark:text-slate-200">Remove selected special characters</span>
                    </label>
                    <input
                      type="text"
                      value={specialChars}
                      onChange={(e) => { setSpecialChars(e.target.value); setActivePreset('custom'); }}
                      placeholder="Type characters to remove, e.g. *#_~ (letters, accents and punctuation are never auto-removed)"
                      disabled={!removeSpecialChars}
                      className="w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 disabled:opacity-50 dark:border-night-700 dark:bg-night-800 dark:text-white"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-end">
                  <button onClick={resetSettings} className="text-xs font-medium text-ink-400 transition-colors hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400">
                    <RotateCcw className="mr-1 inline h-3 w-3" /> Reset all settings
                  </button>
                </div>
              </div>
            </fieldset>

            <div className="flex flex-wrap gap-2">
              <button onClick={runClean} disabled={!hasText} className="btn-primary !px-4 !py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50">
                <Wand2 className="h-4 w-4" /> Clean Text
              </button>
              <button onClick={undo} disabled={undoStack.length === 0} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                <Undo2 className="h-3.5 w-3.5" /> Undo last change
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
                  { label: 'Cleaned chars', value: liveStats.cleanedChars },
                  { label: 'Original lines', value: liveStats.originalLines },
                  { label: 'Cleaned lines', value: liveStats.cleanedLines },
                  { label: 'Chars removed', value: liveStats.charsRemoved },
                  { label: 'Whitespace fixes', value: liveStats.whitespaceFixes },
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
                <p className="mt-1 text-xs text-ink-400 dark:text-slate-500">Pick a preset or choose your own options — the preview and statistics update instantly.</p>
              </div>
            )}
          </div>
        </div>
      }
    />
  );
}
