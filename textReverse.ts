export type ReverseMode = 'all' | 'eachWord' | 'wordOrder' | 'lines' | 'lineChars' | 'sentences';

export interface ReverseOptions {
  preserveLineBreaks: boolean;
  preservePunctuation: boolean;
}

export interface ReverseStats {
  originalChars: number;
  processedChars: number;
  originalWords: number;
  processedWords: number;
}

export const reverseModeInfo: Record<ReverseMode, { label: string; description: string }> = {
  all: {
    label: 'All characters',
    description: 'Reverses the entire text character by character, including line order (slooTkciuQ).',
  },
  eachWord: {
    label: 'Each word',
    description: 'Reverses the letters inside every word while keeping word order and punctuation in place.',
  },
  wordOrder: {
    label: 'Word order',
    description: 'Keeps every word intact but reverses their order. Punctuation attached to a word travels with it ("life," stays "life,").',
  },
  lines: {
    label: 'Line order',
    description: 'Reverses the order of the lines; the contents of each line are untouched.',
  },
  lineChars: {
    label: "Each line's characters",
    description: 'Reverses characters within each line while the lines keep their original order.',
  },
  sentences: {
    label: 'Sentence order',
    description: 'Reverses the order of sentences (detected by . ! ? …), keeping each sentence\'s text intact.',
  },
};

const segmenterCtor = (Intl as unknown as { Segmenter?: new (o: { granularity: 'grapheme' }) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter;

export function graphemes(s: string): string[] {
  if (segmenterCtor) {
    const seg = new segmenterCtor({ granularity: 'grapheme' });
    const out: string[] = [];
    for (const part of seg.segment(s)) out.push(part.segment);
    return out;
  }
  return Array.from(s);
}

function reverseString(s: string): string {
  return graphemes(s).reverse().join('');
}

function countWords(text: string): number {
  const m = text.match(/[\p{L}\p{N}]+/gu);
  return m ? m.length : 0;
}

function splitSentences(text: string): string[] {
  return text.match(/[^.!?…]+[.!?…]*["'\u2019\u201D)\]]*\s*/g) ?? [];
}

export function reverseText(input: string, mode: ReverseMode, o: ReverseOptions): { text: string; stats: ReverseStats } {
  let text: string;

  switch (mode) {
    case 'all':
      text = o.preserveLineBreaks
        ? input.split('\n').map(reverseString).join('\n')
        : reverseString(input);
      break;
    case 'eachWord':
      text = o.preservePunctuation
        ? input.replace(/[\p{L}\p{N}]+/gu, (w) => reverseString(w))
        : input.replace(/[\p{L}\p{N}]+[^\s\p{L}\p{N}]*/gu, (w) => reverseString(w));
      break;
    case 'wordOrder': {
      const parts = input.split(/(\s+)/);
      const words = parts.filter((p) => p !== '' && !/^\s+$/.test(p));
      const reversed = words.reverse();
      let i = 0;
      text = parts.map((p) => (p === '' || /^\s+$/.test(p) ? p : reversed[i++])).join('');
      break;
    }
    case 'lines':
      text = input.split('\n').reverse().join('\n');
      break;
    case 'lineChars':
      text = input.split('\n').map(reverseString).join('\n');
      break;
    case 'sentences': {
      const sentences = splitSentences(input)
        .map((s) => s.trim())
        .filter((s) => s !== '');
      text = sentences.reverse().join(' ');
      break;
    }
  }

  return {
    text,
    stats: {
      originalChars: input.length,
      processedChars: text.length,
      originalWords: countWords(input),
      processedWords: countWords(text),
    },
  };
}
