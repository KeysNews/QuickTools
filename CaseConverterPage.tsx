import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, Trash2, Download, ArrowLeftRight, ClipboardPaste, RotateCcw } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';

type CaseMode = 'upper' | 'lower' | 'sentence' | 'title' | 'capitalized' | 'alternating' | 'inverse';

// Short connecting words kept lowercase in titles (documented exception rule).
const TITLE_MINOR_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'if', 'in', 'nor', 'of', 'on', 'or', 'so', 'the', 'to', 'up', 'yet', 'with', 'from', 'into', 'over', 'vs',
]);

const MODES: Array<{ id: CaseMode; label: string; description: string }> = [
  { id: 'upper', label: 'UPPERCASE', description: 'Every letter becomes uppercase.' },
  { id: 'lower', label: 'lowercase', description: 'Every letter becomes lowercase.' },
  { id: 'sentence', label: 'Sentence case', description: 'First letter of each sentence is capitalised, the rest lowercase.' },
  { id: 'title', label: 'Title Case', description: 'Main words are capitalised; short connecting words stay lowercase.' },
  { id: 'capitalized', label: 'Capitalized Case', description: 'The first letter of every word is capitalised.' },
  { id: 'alternating', label: 'aLtErNaTiNg', description: 'Letters alternate between lowercase and uppercase.' },
  { id: 'inverse', label: 'iNVERSE cASE', description: 'The capitalisation of each letter is inverted.' },
];

function toTitleCase(text: string): string {
  return text.replace(/\p{L}[\p{L}\p{N}']*/gu, (word, offset: number) => {
    const lower = word.toLowerCase();
    const isMinor = TITLE_MINOR_WORDS.has(lower);
    const isFirstOrLast = offset === 0 || offset + word.length === text.length;
    if (isMinor && !isFirstOrLast) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
}

function toSentenceCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^\s*|[.!?…]+\s+|\n\s*)(\p{L})/gu, (_m, prefix: string, letter: string) => prefix + letter.toUpperCase())
    // Also capitalise a letter that directly follows sentence punctuation with no space ("world!nova"),
    // but only when the punctuation follows a letter, so decimals like "2.5beta" stay untouched.
    .replace(/(?<=[\p{L}][.!?…])(\p{L})/gu, (letter: string) => letter.toUpperCase());
}

function convert(text: string, mode: CaseMode): string {
  switch (mode) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'sentence':
      return toSentenceCase(text);
    case 'title':
      return toTitleCase(text);
    case 'capitalized':
      return text.replace(/\p{L}[\p{L}\p{N}']*/gu, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    case 'alternating': {
      let index = 0;
      return Array.from(text)
        .map((ch) => {
          if (!/\p{L}/u.test(ch)) return ch;
          const out = index % 2 === 0 ? ch.toLowerCase() : ch.toUpperCase();
          index++;
          return out;
        })
        .join('');
    }
    case 'inverse':
      return Array.from(text)
        .map((ch) => (ch === ch.toLowerCase() ? ch.toUpperCase() : ch.toLowerCase()))
        .join('');
  }
}

const wordCount = (t: string) => (t.trim().match(/[\p{L}\p{N}]+/gmu) ?? []).length;

export function CaseConverterPage({ tool }: { tool: Tool }) {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<CaseMode>('sentence');
  const [copied, setCopied] = useState<string | null>(null);

  const output = useMemo(() => (input ? convert(input, mode) : ''), [input, mode]);
  const hasText = input.length > 0;
  const activeMode = MODES.find((m) => m.id === mode)!;

  const flash = useCallback((id: string) => {
    setCopied(id);
    window.setTimeout(() => setCopied(null), 1500);
  }, []);

  const copyOutput = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(output);
      flash('copy');
    } catch {
      setCopied(null);
    }
  }, [output, flash]);

  const pasteFromClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setInput(text);
    } catch {
      // Clipboard read permission denied; user can paste manually with Ctrl/Cmd+V.
    }
  }, []);

  const downloadTxt = useCallback(() => {
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'converted-text.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flash('download');
  }, [output, flash]);

  const swap = useCallback(() => {
    setInput(output);
    flash('swap');
  }, [output, flash]);

  const faqs: ToolFAQEntry[] = [
    {
      question: 'Which words stay lowercase in Title Case?',
      answer:
        'Short connecting words (articles, conjunctions and short prepositions like "a", "the", "of", "in", "and") remain lowercase — unless they are the first or last word of the text, which is always capitalised.',
    },
    {
      question: 'Are accented characters supported?',
      answer:
        'Yes. All conversions use Unicode-aware letter detection, so accented characters like ã, é, ç, ñ or ü are capitalised and lowercased correctly, not just A–Z.',
    },
    {
      question: 'Do numbers and punctuation change?',
      answer:
        'No. Digits, punctuation and symbols are left untouched. Only letters are affected by the transformations.',
    },
    {
      question: 'Is my text uploaded anywhere?',
      answer: 'No. All conversions run instantly in your browser — your text never leaves your device.',
    },
  ];

  const textareaClass =
    'w-full resize-y rounded-xl border border-line bg-white px-4 py-3 text-sm leading-relaxed text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Type or paste your text into the editor — the converted result appears instantly.',
        'Pick a conversion: uppercase, lowercase, sentence, title, capitalized, alternating or inverse case.',
        'Copy the result, download it as a .txt file, or replace your original text with the converted version.',
        'Live word and character counts are shown for both fields.',
      ]}
      privacyNote="Your text is transformed directly in your browser. It is not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              {MODES.map((m) => (
                <button key={m.id} onClick={() => setMode(m.id)} className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${mode === m.id ? 'bg-primary-600 text-white' : 'border border-line bg-white text-ink-600 hover:border-primary-300 dark:border-night-700 dark:bg-night-800 dark:text-slate-300'}`}>
                  {m.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-ink-400 dark:text-slate-500">
              Active: <span className="font-semibold text-ink-900 dark:text-slate-200">{activeMode.label}</span> — {activeMode.description}
            </p>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="case-input" className="text-sm font-semibold text-ink-900 dark:text-white">
                  Your text
                </label>
                <span className="text-xs text-ink-400 dark:text-slate-500">
                  {wordCount(input)} words · {input.length.toLocaleString()} characters
                </span>
              </div>
              <textarea
                id="case-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type or paste your text here. The converted result updates instantly as you write."
                rows={6}
                className={textareaClass}
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button onClick={pasteFromClipboard} className="btn-secondary !px-3 !py-2 text-xs">
                  <ClipboardPaste className="h-3.5 w-3.5" /> Paste text
                </button>
                <button onClick={() => setInput('')} disabled={!hasText} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-sm font-semibold text-ink-900 dark:text-white">
                  Result — <span className="font-normal text-ink-500 dark:text-slate-400">{activeMode.label}</span>
                </span>
                <span className="text-xs text-ink-400 dark:text-slate-500">
                  {wordCount(output)} words · {output.length.toLocaleString()} characters
                </span>
              </div>
              <textarea
                value={output}
                readOnly
                placeholder="The converted text appears here."
                rows={6}
                className={`${textareaClass} cursor-default bg-surface dark:bg-night-800/60`}
                aria-label="Converted text result"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <button onClick={copyOutput} disabled={!hasText} className="btn-secondary !px-3 !py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                {copied === 'copy' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied === 'copy' ? 'Copied!' : 'Copy result'}
              </button>
              <button onClick={downloadTxt} disabled={!hasText} className="btn-secondary !px-3 !py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                {copied === 'download' ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                {copied === 'download' ? 'Saved!' : 'Download .txt'}
              </button>
              <button onClick={swap} disabled={!hasText} className="btn-secondary !px-3 !py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                <ArrowLeftRight className="h-3.5 w-3.5" /> Use as input
              </button>
              <button onClick={() => { setInput(''); setCopied(null); }} disabled={!hasText} className="btn-secondary !px-3 !py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                <RotateCcw className="h-3.5 w-3.5" /> Reset all
              </button>
            </div>
          </div>
        </div>
      }
    />
  );
}
