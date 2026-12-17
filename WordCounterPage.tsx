import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, Trash2, RotateCcw } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import type { Tool } from '@/data/tools';

interface TextStats {
  words: number;
  charsWithSpaces: number;
  charsNoSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  avgWordLength: number;
  avgWordsPerSentence: number;
}

interface WordFrequency {
  word: string;
  count: number;
}

// Reading ≈ 238 words/min, speaking ≈ 150 words/min (documented averages).
const READING_WPM = 238;
const SPEAKING_WPM = 150;
const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'of', 'at', 'by', 'for', 'with', 'about', 'into', 'to', 'from', 'in', 'on', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'it', 'its', 'this', 'that', 'these', 'those', 'as', 'so', 'not', 'no',
]);

function formatTime(totalMinutes: number): string {
  if (totalMinutes < 1) return '< 1 min';
  const mins = Math.round(totalMinutes);
  if (mins < 60) return `~${mins} min`;
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  return rest === 0 ? `~${hours} h` : `~${hours} h ${rest} min`;
}

function computeStats(text: string): TextStats {
  const trimmed = text.trim();

  const wordMatches = trimmed.match(/[\p{L}\p{N}]+(?:['\u2019-][\p{L}\p{N}]+)*$/gmu) ?? trimmed.match(/[\p{L}\p{N}]+/gmu) ?? [];
  const words = wordMatches.length;

  const sentences = trimmed ? (trimmed.match(/[^.!?…]+[.!?…]+(\s|$)|[^.!?…]+$/gu) ?? []).filter((s) => s.trim().length > 0).length : 0;

  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;

  const lines = text === '' ? 0 : text.split('\n').length;

  const charsWithSpaces = text.length;
  const charsNoSpaces = text.replace(/\s/g, '').length;

  const totalLetters = wordMatches.reduce((sum, w) => sum + w.length, 0);
  const avgWordLength = words > 0 ? totalLetters / words : 0;
  const avgWordsPerSentence = sentences > 0 ? words / sentences : 0;

  return { words, charsWithSpaces, charsNoSpaces, sentences, paragraphs, lines, avgWordLength, avgWordsPerSentence };
}

function topWords(text: string, excludeStopWords: boolean, limit: number): WordFrequency[] {
  const words = (text.toLowerCase().match(/[\p{L}\p{N}]+/gmu) ?? []) as string[];
  const counts = new Map<string, number>();
  for (const w of words) {
    if (excludeStopWords && STOP_WORDS.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, limit);
}

function longestWord(text: string): string | null {
  const words = text.match(/[\p{L}\p{N}]+/gmu) ?? [];
  let best: string | null = null;
  for (const w of words) {
    if (!best || w.length > best.length) best = w;
  }
  return best;
}

export function WordCounterPage({ tool }: { tool: Tool }) {
  const [text, setText] = useState('');
  const [excludeStop, setExcludeStop] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);

  const stats = useMemo(() => computeStats(text), [text]);
  const frequent = useMemo(() => (stats.words > 0 ? topWords(text, excludeStop, 10) : []), [text, excludeStop, stats.words]);
  const longest = useMemo(() => longestWord(text), [text]);

  const readingTime = stats.words / READING_WPM;
  const speakingTime = stats.words / SPEAKING_WPM;

  const copyText = useCallback(
    async (value: string, id: string) => {
      try {
        await navigator.clipboard.writeText(value);
        setCopied(id);
        window.setTimeout(() => setCopied(null), 1500);
      } catch {
        setCopied(null);
      }
    },
    []
  );

  const statsSummary = [
    `Words: ${stats.words}`,
    `Characters (with spaces): ${stats.charsWithSpaces}`,
    `Characters (no spaces): ${stats.charsNoSpaces}`,
    `Sentences: ${stats.sentences}`,
    `Paragraphs: ${stats.paragraphs}`,
    `Lines: ${stats.lines}`,
    `Average word length: ${stats.avgWordLength.toFixed(1)}`,
    `Average words per sentence: ${stats.avgWordsPerSentence.toFixed(1)}`,
    `Estimated reading time: ${formatTime(readingTime)} (at ${READING_WPM} words/min)`,
    `Estimated speaking time: ${formatTime(speakingTime)} (at ${SPEAKING_WPM} words/min)`,
  ].join('\n');

  const hasText = text.trim().length > 0;

  const primaryStats = [
    { label: 'Words', value: stats.words.toLocaleString() },
    { label: 'Characters', value: stats.charsWithSpaces.toLocaleString() },
    { label: 'Characters (no spaces)', value: stats.charsNoSpaces.toLocaleString() },
    { label: 'Sentences', value: stats.sentences.toLocaleString() },
  ];

  const secondaryStats = [
    { label: 'Paragraphs', value: stats.paragraphs.toLocaleString() },
    { label: 'Lines', value: stats.lines.toLocaleString() },
    { label: 'Avg word length', value: stats.avgWordLength.toFixed(1) },
    { label: 'Avg words / sentence', value: stats.avgWordsPerSentence.toFixed(1) },
    { label: 'Reading time', value: formatTime(readingTime) },
    { label: 'Speaking time', value: formatTime(speakingTime) },
  ];

  const faqs: ToolFAQEntry[] = [
    {
      question: 'How are words counted?',
      answer:
        'A word is any run of letters or numbers (including accented and non-Latin characters), optionally joined by an apostrophe or hyphen — so "don\'t" and "state-of-the-art" each count as one word. Punctuation alone never counts as a word.',
    },
    {
      question: 'How are sentences, paragraphs and lines counted?',
      answer:
        'Sentences are segments ending with ., ! or ?. Paragraphs are blocks of text separated by one or more empty lines. Lines are the number of line breaks plus one when there is any text.',
    },
    {
      question: 'How accurate are the reading and speaking times?',
      answer:
        `They are estimates based on documented averages of ${READING_WPM} words per minute for silent reading and ${SPEAKING_WPM} words per minute for speaking. Actual times vary with the reader, the language and the text difficulty.`,
    },
    {
      question: 'Is my text uploaded anywhere?',
      answer: 'No. All statistics are computed instantly in your browser — your text never leaves your device.',
    },
  ];

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Type or paste your text into the editor — statistics update live as you write.',
        'Check the cards for words, characters, sentences, paragraphs, reading and speaking time.',
        'Review the most frequent words and the longest word; stop words can be excluded.',
        'Copy your text, copy the statistics summary, or clear everything to start over.',
      ]}
      privacyNote="Your text is analysed directly in your browser. It is not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {primaryStats.map((s) => (
                <div key={s.label} className="rounded-xl border border-line bg-surface p-4 text-center dark:border-night-700 dark:bg-night-800">
                  <p className="text-2xl font-bold tracking-tight text-ink-900 dark:text-white">{s.value}</p>
                  <p className="mt-0.5 text-xs font-medium text-ink-500 dark:text-slate-400">{s.label}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {secondaryStats.map((s) => (
                <div key={s.label} className="rounded-xl border border-line bg-white p-3 text-center dark:border-night-700 dark:bg-night-800">
                  <p className="text-base font-semibold text-ink-900 dark:text-white">{s.value}</p>
                  <p className="mt-0.5 text-xs text-ink-500 dark:text-slate-400">{s.label}</p>
                </div>
              ))}
            </div>

            <div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type or paste your text here. Statistics update instantly as you write — words, characters, sentences, reading time and more."
                rows={10}
                className="w-full resize-y rounded-xl border border-line bg-white px-4 py-3 text-sm leading-relaxed text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white"
                aria-label="Text to analyse"
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button onClick={() => copyText(text, 'text')} disabled={!hasText} className="btn-secondary flex-1 disabled:cursor-not-allowed disabled:opacity-50">
                {copied === 'text' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied === 'text' ? 'Copied!' : 'Copy text'}
              </button>
              <button onClick={() => copyText(statsSummary, 'stats')} disabled={!hasText} className="btn-secondary flex-1 disabled:cursor-not-allowed disabled:opacity-50">
                {copied === 'stats' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied === 'stats' ? 'Copied!' : 'Copy statistics'}
              </button>
              <button onClick={() => { setText(''); setCopied(null); }} disabled={!hasText} className="btn-secondary flex-1 disabled:cursor-not-allowed disabled:opacity-50">
                <Trash2 className="h-4 w-4" />
                Clear text
              </button>
            </div>

            {hasText && (
              <section className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Most frequent words</h3>
                    <label className="flex items-center gap-1.5 text-xs text-ink-500 dark:text-slate-400">
                      <input type="checkbox" checked={excludeStop} onChange={(e) => setExcludeStop(e.target.checked)} className="h-3.5 w-3.5 accent-primary-600" />
                      Exclude common stop words
                    </label>
                  </div>
                  {frequent.length === 0 ? (
                    <p className="mt-2 text-xs text-ink-400 dark:text-slate-500">No words remain after excluding stop words.</p>
                  ) : (
                    <ul className="mt-3 space-y-1.5">
                      {frequent.map((w) => (
                        <li key={w.word} className="flex items-center gap-2 text-xs">
                          <span className="w-full truncate rounded bg-surface px-2 py-1 font-mono text-ink-900 dark:bg-night-800 dark:text-slate-200">{w.word}</span>
                          <span className="shrink-0 font-semibold text-ink-500 dark:text-slate-400">×{w.count}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
                  <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Longest word</h3>
                  {longest ? (
                    <p className="mt-2 break-all rounded bg-surface px-2 py-1 font-mono text-sm text-ink-900 dark:bg-night-800 dark:text-slate-200">
                      {longest} <span className="text-xs text-ink-400 dark:text-slate-500">({longest.length} characters)</span>
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-ink-400 dark:text-slate-500">No words found yet.</p>
                  )}
                  <p className="mt-3 text-xs leading-relaxed text-ink-400 dark:text-slate-500">
                    Reading and speaking times are estimates based on documented averages ({READING_WPM} and {SPEAKING_WPM} words per minute). Actual times vary by reader and language.
                  </p>
                  <button onClick={() => { setText(''); setExcludeStop(true); setCopied(null); }} className="btn-secondary mt-3 !px-3 !py-2 text-xs">
                    <RotateCcw className="h-3.5 w-3.5" /> Reset analysis
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>
      }
    />
  );
}
