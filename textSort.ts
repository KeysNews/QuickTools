export type SortMode = 'az' | 'za' | 'numAsc' | 'numDesc' | 'lengthAsc' | 'lengthDesc' | 'random' | 'reverse';
export type SortScope = 'lines' | 'words';
export type DuplicateHandling = 'keep' | 'removeExact' | 'removeIgnoreCase';

export interface SortOptions {
  mode: SortMode;
  scope: SortScope;
  caseSensitive: boolean;
  locale: string;
  duplicates: DuplicateHandling;
  removeEmptyLines: boolean;
}

export interface SortStats {
  originalLines: number;
  finalLines: number;
  originalWords: number;
  duplicatesRemoved: number;
}

export const sortModeInfo: Record<SortMode, { label: string; direction: string }> = {
  az: { label: 'Alphabetical A–Z', direction: 'ascending' },
  za: { label: 'Alphabetical Z–A', direction: 'descending' },
  numAsc: { label: 'Numerical ascending', direction: 'ascending' },
  numDesc: { label: 'Numerical descending', direction: 'descending' },
  lengthAsc: { label: 'Shortest first', direction: 'ascending' },
  lengthDesc: { label: 'Longest first', direction: 'descending' },
  random: { label: 'Random shuffle', direction: 'random' },
  reverse: { label: 'Reverse order', direction: 'reversed' },
};

export function countWords(text: string): number {
  const m = text.match(/[\p{L}\p{N}]+/gu);
  return m ? m.length : 0;
}

function leadingNumber(line: string): number | null {
  const m = line.match(/-?\d+(?:\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

function dedupe(lines: string[], mode: DuplicateHandling): { lines: string[]; removed: number } {
  if (mode === 'keep') return { lines, removed: 0 };
  const seen = new Set<string>();
  const out: string[] = [];
  let removed = 0;
  for (const line of lines) {
    const key = mode === 'removeIgnoreCase' ? line.toLowerCase() : line;
    if (seen.has(key)) {
      removed++;
      continue;
    }
    seen.add(key);
    out.push(line);
  }
  return { lines: out, removed };
}

// Array.prototype.sort is stable in all modern engines, so equal keys keep their original order.
export function sortText(input: string, o: SortOptions): { text: string; stats: SortStats } {
  const originalLines = input === '' ? 0 : input.split('\n').length;
  const originalWords = countWords(input);

  if (input.trim() === '') {
    return { text: input, stats: { originalLines, finalLines: originalLines, originalWords, duplicatesRemoved: 0 } };
  }

  const afterEmpty = o.removeEmptyLines ? input.split('\n').filter((l) => l.trim() !== '') : input.split('\n');

  let removed = 0;
  let items: string[];

  if (o.scope === 'words') {
    const words = input.split(/\s+/).filter(Boolean);
    const deduped = dedupe(words, o.duplicates);
    items = deduped.lines;
    removed += deduped.removed;
  } else {
    const deduped = dedupe(afterEmpty, o.duplicates);
    items = deduped.lines;
    removed += deduped.removed;
  }

  const collator = new Intl.Collator(o.locale, {
    sensitivity: o.caseSensitive ? 'variant' : 'accent',
    numeric: true,
  });

  const mapped = items.map((item, index) => ({ item, index }));

  switch (o.mode) {
    case 'az':
      mapped.sort((a, b) => collator.compare(a.item, b.item) || a.index - b.index);
      break;
    case 'za':
      mapped.sort((a, b) => collator.compare(b.item, a.item) || a.index - b.index);
      break;
    case 'numAsc':
      mapped.sort((a, b) => ((leadingNumber(a.item) ?? Infinity) - (leadingNumber(b.item) ?? Infinity)) || collator.compare(a.item, b.item) || a.index - b.index);
      break;
    case 'numDesc':
      mapped.sort((a, b) => ((leadingNumber(b.item) ?? -Infinity) - (leadingNumber(a.item) ?? -Infinity)) || collator.compare(a.item, b.item) || a.index - b.index);
      break;
    case 'lengthAsc':
      mapped.sort((a, b) => (a.item.length - b.item.length) || a.index - b.index);
      break;
    case 'lengthDesc':
      mapped.sort((a, b) => (b.item.length - a.item.length) || a.index - b.index);
      break;
    case 'random':
      // Fisher–Yates on a copy; ties are meaningless for a shuffle.
      for (let i = mapped.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [mapped[i], mapped[j]] = [mapped[j], mapped[i]];
      }
      break;
    case 'reverse':
      mapped.sort((a, b) => b.index - a.index);
      break;
  }

  const finalItems = mapped.map((m) => m.item);
  const finalText = finalItems.join('\n');

  return {
    text: finalText,
    stats: {
      originalLines,
      finalLines: finalItems.length,
      originalWords,
      duplicatesRemoved: removed,
    },
  };
}
