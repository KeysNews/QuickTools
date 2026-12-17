import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, Trash2, Download, ClipboardPaste, Undo2, ArrowLeftRight, RotateCcw, ArrowDownUp } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';
import { graphemes, reverseModeInfo, reverseText, type ReverseMode, type ReverseOptions } from '@/lib/textReverse';

export function TextReverserPage({ tool }: { tool: Tool }) {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<ReverseMode>('all');
  const [preserveLineBreaks, setPreserveLineBreaks] = useState(false);
  const [preservePunctuation, setPreservePunctuation] = useState(false);
  const [undoStack, setUndoStack] = useState<Array<{ input: string; processed: string | null }>>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [processed, setProcessed] = useState<string | null>(null);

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

  const options: ReverseOptions = useMemo(
    () => ({ preserveLineBreaks, preservePunctuation }),
    [preserveLineBreaks, preservePunctuation]
  );

  const live = useMemo(() => (hasText ? reverseText(input, mode, options) : null), [input, mode, options, hasText]);
  const previewText = processed ?? live?.text ?? '';

  const apply = useCallback(() => {
    if (!hasText || !live) return;
    setUndoStack((prev) => [...prev, { input, processed }]);
    setProcessed(live.text);
    showNotice(`Text reversed — mode: ${reverseModeInfo[mode].label}. Undo is available.`);
  }, [hasText, live, input, processed, mode, showNotice]);

  const replaceOriginal = useCallback(() => {
    if (processed === null) return;
    setUndoStack((prev) => [...prev, { input, processed: null }]);
    setInput(processed);
    setProcessed(null);
    showNotice('Original text replaced with the reversed version. Undo is available.');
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
    setMode('all');
    setPreserveLineBreaks(false);
    setPreservePunctuation(false);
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
    a.download = 'reversed-text.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flash('download');
  }, [previewText, flash]);

  const stats = live?.stats;
  const activeMode = reverseModeInfo[mode].label;

  const faqs: ToolFAQEntry[] = [
    {
      question: 'Are emojis and accented characters safe to reverse?',
      answer:
        'Yes. Reversal is grapheme-aware (using Intl.Segmenter): an emoji like 👍 or an accented letter like ã counts as one character and never breaks into fragments, even though it is made of several internal Unicode pieces.',
    },
    {
      question: 'How are sentences detected?',
      answer:
        'Sentences are split on ".", "!", "?" and "…" followed by any closing quotes or brackets. It is a simple heuristic: abbreviations like "e.g." or "Dr." are treated as sentence ends, and decimal numbers ("3.14") can split mid-number. For best results with such text, use one of the other modes.',
    },
    {
      question: 'What does "preserve punctuation" change in word reversal?',
      answer:
        'With it on, only letters and digits inside a word are reversed — trailing punctuation such as "life," stays "life,". With it off, a word plus its attached punctuation is reversed as one block, becoming ",efil".',
    },
    {
      question: 'What does "preserve line breaks" change in full reversal?',
      answer:
        'With it on, characters are reversed within each line and lines keep their order. With it off, the entire text — line breaks included — is reversed, so lines come out in reverse order with their characters flipped.',
    },
    {
      question: 'Is my text uploaded anywhere?',
      answer: 'No. Everything runs instantly in your browser — your text never leaves your device.',
    },
  ];

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Paste or type your text in the original text area.',
        'Choose a reversal mode — each mode has a short explanation of exactly what it flips.',
        'The preview updates instantly as you type or change modes; press "Reverse Text" to apply it.',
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
                  <label htmlFor="tr-input" className="text-sm font-semibold text-ink-900 dark:text-white">
                    Original text
                  </label>
                  <span className="text-xs text-ink-400 dark:text-slate-500">{input.length.toLocaleString()} chars · {graphemes(input).length.toLocaleString()} visible</span>
                </div>
                <textarea
                  id="tr-input"
                  value={input}
                  onChange={(e) => { setInput(e.target.value); setProcessed(null); }}
                  placeholder="Paste text here — QuickTools, olá mundo, emojis 👍, anything…"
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
                  <span className="text-sm font-semibold text-ink-900 dark:text-white">{showOriginal ? 'Original text' : 'Reversed preview'}</span>
                  {stats && <span className="text-xs text-ink-400 dark:text-slate-500">{stats.processedChars.toLocaleString()} chars · {stats.processedWords.toLocaleString()} words</span>}
                </div>
                <textarea
                  value={showOriginal ? input : previewText}
                  readOnly
                  rows={10}
                  aria-label={showOriginal ? 'Original text preview' : 'Reversed text preview'}
                  className={`w-full resize-y rounded-xl border px-4 py-3 font-mono text-sm leading-relaxed outline-none ${hasText ? 'border-line bg-surface text-ink-900 dark:border-night-700 dark:bg-night-800/60 dark:text-white' : 'border-dashed border-line bg-surface/60 text-ink-300 dark:border-night-700 dark:bg-night-800/40 dark:text-slate-600'}`}
                  placeholder="The reversed result will appear here."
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
                  <button onClick={() => setShowOriginal((s) => !s)} disabled={!hasText} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                    <ArrowLeftRight className="h-3.5 w-3.5" /> {showOriginal ? 'Show reversed' : 'Show original'}
                  </button>
                </div>
              </div>
            </div>

            <fieldset className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
              <legend className="px-1 text-sm font-semibold text-ink-900 dark:text-white">Reversal mode</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {(Object.keys(reverseModeInfo) as ReverseMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => { setMode(m); setProcessed(null); }}
                    className={`rounded-xl border p-3 text-left transition-colors ${mode === m ? 'border-primary-500 bg-primary-50 dark:border-primary-500 dark:bg-primary-500/10' : 'border-line bg-surface hover:border-primary-300 dark:border-night-700 dark:bg-night-800'}`}
                  >
                    <span className="block text-sm font-semibold text-ink-900 dark:text-white">{reverseModeInfo[m].label}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-ink-400 dark:text-slate-500">{reverseModeInfo[m].description}</span>
                  </button>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-700 dark:text-slate-300">
                  <input type="checkbox" checked={preserveLineBreaks} onChange={(e) => { setPreserveLineBreaks(e.target.checked); setProcessed(null); }} className="h-4 w-4 accent-primary-600" />
                  Preserve line breaks (full reversal)
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-700 dark:text-slate-300">
                  <input type="checkbox" checked={preservePunctuation} onChange={(e) => { setPreservePunctuation(e.target.checked); setProcessed(null); }} className="h-4 w-4 accent-primary-600" />
                  Preserve punctuation (word reversal)
                </label>
                <button onClick={resetSettings} className="ml-auto text-xs font-medium text-ink-400 transition-colors hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400">
                  <RotateCcw className="mr-1 inline h-3 w-3" /> Reset settings
                </button>
              </div>
            </fieldset>

            <div className="flex flex-wrap gap-2">
              <button onClick={apply} disabled={!hasText} className="btn-primary !px-4 !py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50">
                <ArrowLeftRight className="h-4 w-4" /> Reverse Text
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
                  { label: 'Original chars', value: stats.originalChars.toLocaleString() },
                  { label: 'Processed chars', value: stats.processedChars.toLocaleString() },
                  { label: 'Original words', value: stats.originalWords.toLocaleString() },
                  { label: 'Processed words', value: stats.processedWords.toLocaleString() },
                  { label: 'Active mode', value: activeMode },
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
                <p className="mt-1 text-xs text-ink-400 dark:text-slate-500">The reversed preview and statistics update instantly as you type.</p>
              </div>
            )}
          </div>
        </div>
      }
    />
  );
}
