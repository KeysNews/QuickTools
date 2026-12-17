export interface CleanerOptions {
  normalizeBreaks: boolean;
  trimLines: boolean;
  collapseSpaces: boolean;
  tabsToSpaces: boolean;
  normalizeWhitespace: boolean;
  removeEmptyLines: boolean;
  collapseEmptyLines: boolean;
  removeControlChars: boolean;
  removeInvisible: boolean;
  normalizeUnicode: boolean;
  removeSpecialChars: boolean;
  specialChars: string;
  normalizeQuotes: boolean;
  normalizeDashes: boolean;
  collapsePunctuation: boolean;
}

export const cleanerDefaults: CleanerOptions = {
  normalizeBreaks: false,
  trimLines: false,
  collapseSpaces: false,
  tabsToSpaces: false,
  normalizeWhitespace: false,
  removeEmptyLines: false,
  collapseEmptyLines: false,
  removeControlChars: false,
  removeInvisible: false,
  normalizeUnicode: false,
  removeSpecialChars: false,
  specialChars: '',
  normalizeQuotes: false,
  normalizeDashes: false,
  collapsePunctuation: false,
};

export type CleanerPresetId = 'basic' | 'spaces' | 'paragraphs' | 'emptyLines' | 'copied' | 'custom';

export const cleanerPresets: Array<{ id: CleanerPresetId; label: string; description: string; options: CleanerOptions }> = [
  {
    id: 'basic',
    label: 'Basic Cleanup',
    description: 'Line breaks, edge spaces, repeated spaces, hidden junk characters.',
    options: { ...cleanerDefaults, normalizeBreaks: true, trimLines: true, collapseSpaces: true, removeControlChars: true, removeInvisible: true, normalizeUnicode: true },
  },
  {
    id: 'spaces',
    label: 'Remove Extra Spaces',
    description: 'Trim each line and collapse repeated spaces and tabs.',
    options: { ...cleanerDefaults, trimLines: true, collapseSpaces: true, tabsToSpaces: true },
  },
  {
    id: 'paragraphs',
    label: 'Clean Paragraphs',
    description: 'Tidy spacing inside lines while keeping one blank line between paragraphs.',
    options: { ...cleanerDefaults, normalizeBreaks: true, trimLines: true, collapseSpaces: true, collapseEmptyLines: true },
  },
  {
    id: 'emptyLines',
    label: 'Remove Empty Lines',
    description: 'Drop every blank line and trim each remaining line.',
    options: { ...cleanerDefaults, normalizeBreaks: true, trimLines: true, removeEmptyLines: true },
  },
  {
    id: 'copied',
    label: 'Clean Copied Text',
    description: 'Full cleanup for text pasted from PDFs, chats and websites.',
    options: { ...cleanerDefaults, normalizeBreaks: true, trimLines: true, collapseSpaces: true, tabsToSpaces: true, removeControlChars: true, removeInvisible: true, normalizeUnicode: true, normalizeQuotes: true, normalizeDashes: true, collapsePunctuation: true },
  },
  {
    id: 'custom',
    label: 'Custom Settings',
    description: 'Your own combination of cleaning options.',
    options: { ...cleanerDefaults },
  },
];

export interface CleanStats {
  originalChars: number;
  cleanedChars: number;
  originalLines: number;
  cleanedLines: number;
  charsRemoved: number;
  emptyLinesRemoved: number;
  whitespaceFixes: number;
}

const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
const INVISIBLE_RE = /[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;
const QUOTES_RE = /[\u00AB\u00BB\u2018-\u201F\u2039\u203A\u301D\u301E\uFF02\uFF07]/g;
const DASHES_RE = /[\u2012\u2013\u2014\u2015\u2212\uFE58\uFE63\uFF0D]/g;

const QUOTE_MAP: Record<string, string> = {
  '\u2018': "'",
  '\u2019': "'",
  '\u201A': "'",
  '\u201B': "'",
  '\u2039': "'",
  '\u203A': "'",
  '\uFF07': "'",
  '\u201C': '"',
  '\u201D': '"',
  '\u201E': '"',
  '\u201F': '"',
  '\u00AB': '"',
  '\u00BB': '"',
  '\u301D': '"',
  '\u301E': '"',
  '\uFF02': '"',
};

function escapeCharClass(s: string): string {
  return s.replace(/[\\\]\^\-\u0000]/g, '\\$&');
}

function countLines(t: string): number {
  return t === '' ? 0 : t.split(/\r\n|\r|\n/).length;
}

export function cleanText(input: string, o: CleanerOptions): { text: string; stats: CleanStats } {
  const originalChars = input.length;
  const originalLines = countLines(input);
  let whitespaceFixes = 0;
  let text = input;

  if (o.normalizeBreaks) {
    text = text.replace(/\r\n|\r/g, () => {
      whitespaceFixes++;
      return '\n';
    });
  }

  if (o.normalizeUnicode) text = text.normalize('NFC');
  if (o.removeControlChars) text = text.replace(CONTROL_RE, '');
  if (o.removeInvisible) text = text.replace(INVISIBLE_RE, '');
  if (o.removeSpecialChars && o.specialChars) {
    text = text.replace(new RegExp(`[${escapeCharClass(o.specialChars)}]`, 'gu'), '');
  }
  if (o.normalizeQuotes) text = text.replace(QUOTES_RE, (m) => QUOTE_MAP[m] ?? '"');
  if (o.normalizeDashes) text = text.replace(DASHES_RE, () => '-');
  if (o.collapsePunctuation) text = text.replace(/([!?.,;:])\1+/gu, '$1');

  const lines = text.split('\n');
  const processed = lines.map((line) => {
    let l = line;
    if (o.normalizeWhitespace) {
      l = l.replace(/[^\S\n]+/g, (m) => {
        whitespaceFixes++;
        return ' ';
      });
    } else {
      if (o.tabsToSpaces) {
        l = l.replace(/\t+/g, (m) => {
          whitespaceFixes += m.length;
          return ' ';
        });
      }
      if (o.collapseSpaces) {
        l = l.replace(/ {2,}/g, () => {
          whitespaceFixes++;
          return ' ';
        });
      }
    }
    if (o.trimLines) {
      const t = l.trim();
      if (t !== l) whitespaceFixes++;
      l = t;
    }
    return l;
  });

  let emptyRemoved = 0;
  let out: string[];
  const isBlank = (l: string) => l.trim() === '';

  if (o.removeEmptyLines) {
    out = processed.filter((l) => !isBlank(l));
    emptyRemoved = processed.length - out.length;
  } else if (o.collapseEmptyLines) {
    out = [];
    let prevBlank = false;
    for (const l of processed) {
      const blank = isBlank(l);
      if (blank && prevBlank) {
        emptyRemoved++;
        continue;
      }
      out.push(l);
      prevBlank = blank;
    }
    while (out.length > 0 && isBlank(out[0])) {
      out.shift();
      emptyRemoved++;
    }
    while (out.length > 0 && isBlank(out[out.length - 1])) {
      out.pop();
      emptyRemoved++;
    }
  } else {
    out = processed;
  }

  const finalText = out.join('\n');

  return {
    text: finalText,
    stats: {
      originalChars,
      cleanedChars: finalText.length,
      originalLines,
      cleanedLines: countLines(finalText),
      charsRemoved: originalChars - finalText.length,
      emptyLinesRemoved: emptyRemoved,
      whitespaceFixes,
    },
  };
}

export type TabsMode = 'keep' | 'collapse' | 'toSpace';

export interface SpaceOptions {
  collapseSpaces: boolean;
  trimLeading: boolean;
  trimTrailing: boolean;
  tabsMode: TabsMode;
  normalizeWhitespace: boolean;
  removeEmptyLines: boolean;
  collapseLineBreaks: boolean;
}

export type SpaceMode = 'basic' | 'advanced' | 'custom';

export const spaceBasic: SpaceOptions = {
  collapseSpaces: true,
  trimLeading: true,
  trimTrailing: true,
  tabsMode: 'keep',
  normalizeWhitespace: false,
  removeEmptyLines: false,
  collapseLineBreaks: false,
};

export const spaceAdvanced: SpaceOptions = {
  collapseSpaces: true,
  trimLeading: true,
  trimTrailing: true,
  tabsMode: 'toSpace',
  normalizeWhitespace: true,
  removeEmptyLines: false,
  collapseLineBreaks: true,
};

export const spaceDefaults: SpaceOptions = { ...spaceBasic, collapseSpaces: false, trimLeading: false, trimTrailing: false };

export interface SpaceStats {
  originalChars: number;
  finalChars: number;
  originalLines: number;
  finalLines: number;
  spacesRemoved: number;
  tabsNormalized: number;
  emptyLinesRemoved: number;
}

export function removeExtraSpaces(input: string, o: SpaceOptions): { text: string; stats: SpaceStats } {
  const originalChars = input.length;
  const originalLines = countLines(input);
  let spacesRemoved = 0;
  let tabsNormalized = 0;

  // Line endings are always normalized internally so \r\n and \r files are handled correctly.
  const rawLines = input.split(/\r\n|\r|\n/);

  const processed = rawLines.map((line) => {
    let l = line;
    if (o.normalizeWhitespace) {
      l = l.replace(/[^\S\n]+/g, (m) => {
        const tabs = (m.match(/\t/g) ?? []).length;
        tabsNormalized += tabs;
        const kept = 1;
        spacesRemoved += Math.max(0, m.length - tabs - kept);
        return ' ';
      });
    } else {
      if (o.tabsMode === 'collapse') {
        l = l.replace(/\t+/g, (m) => {
          tabsNormalized += m.length - 1;
          return '\t';
        });
      } else if (o.tabsMode === 'toSpace') {
        l = l.replace(/\t+/g, (m) => {
          tabsNormalized += m.length;
          return ' ';
        });
      }
      if (o.collapseSpaces) {
        l = l.replace(/ {2,}/g, (m) => {
          spacesRemoved += m.length - 1;
          return ' ';
        });
      }
      if (o.trimLeading) {
        const m = l.match(/^ +/);
        if (m) {
          spacesRemoved += m[0].length;
          l = l.slice(m[0].length);
        }
      }
      if (o.trimTrailing) {
        const m = l.match(/ +$/);
        if (m) {
          spacesRemoved += m[0].length;
          l = l.slice(0, -m[0].length);
        }
      }
    }
    return l;
  });

  let emptyRemoved = 0;
  let out: string[];
  const isBlank = (l: string) => l.trim() === '';

  if (o.removeEmptyLines) {
    out = processed.filter((l) => !isBlank(l));
    emptyRemoved = processed.length - out.length;
  } else if (o.collapseLineBreaks) {
    out = [];
    let prevBlank = false;
    for (const l of processed) {
      const blank = isBlank(l);
      if (blank && prevBlank) {
        emptyRemoved++;
        continue;
      }
      out.push(l);
      prevBlank = blank;
    }
    while (out.length > 0 && isBlank(out[0])) {
      out.shift();
      emptyRemoved++;
    }
    while (out.length > 0 && isBlank(out[out.length - 1])) {
      out.pop();
      emptyRemoved++;
    }
  } else {
    out = processed;
  }

  const finalText = out.join('\n');

  return {
    text: finalText,
    stats: {
      originalChars,
      finalChars: finalText.length,
      originalLines,
      finalLines: countLines(finalText),
      spacesRemoved,
      tabsNormalized,
      emptyLinesRemoved: emptyRemoved,
    },
  };
}
