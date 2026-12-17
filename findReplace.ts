export interface SearchOptions {
  caseSensitive: boolean;
  wholeWord: boolean;
  useRegex: boolean;
}

export interface MatchInfo {
  start: number;
  end: number;
}

export const regexInputLimit = 500;
export const regexMaxMatches = 10000;
export const regexTimeBudgetMs = 400;
export class RegexTimeoutError extends Error {
  constructor() {
    super('The search took too long and was stopped. Simplify the regular expression or search a shorter text.');
    this.name = 'RegexTimeoutError';
  }
}
export const replaceAllConfirmThreshold = 100;

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildFinder(term: string, o: SearchOptions): RegExp | { error: string } {
  if (term === '') return { error: '' };
  if (o.useRegex) {
    if (term.length > regexInputLimit) {
      return { error: `Regular expressions are limited to ${regexInputLimit} characters. Simplify the expression or turn regex mode off.` };
    }
    try {
      const re = new RegExp(term, 'gdu');
      // One execution against a tiny string validates the pattern cheaply;
      // pathological patterns are further contained by the time guard in findMatches.
      re.test('QuickTools validation probe');
      re.lastIndex = 0;
      return re;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Invalid regular expression.';
      return { error: msg.replace(/^Invalid regular expression:\s*/i, 'Invalid regular expression: ') };
    }
  }
  let body = escapeRegExp(term);
  if (o.wholeWord) body = `(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])`;
  return new RegExp(body, o.caseSensitive ? 'gdu' : 'giu');
}

export function findMatches(text: string, finder: RegExp, cap: number = regexMaxMatches): MatchInfo[] {
  if (finder.global === true) finder.lastIndex = 0;
  const matches: MatchInfo[] = [];
  if (finder.global === true) {
    const deadline = Date.now() + regexTimeBudgetMs;
    let iter = 0;
    for (const m of text.matchAll(finder)) {
      if (++iter % 500 === 0 && Date.now() > deadline) throw new RegexTimeoutError();
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (m[0] === '') {
        matches.push({ start, end });
        finder.lastIndex++;
        if (finder.lastIndex > text.length) break;
      } else {
        matches.push({ start, end });
      }
      if (matches.length >= cap) break;
    }
  }
  return matches;
}

export function countMatches(text: string, term: string, o: SearchOptions): number | { error: string } {
  if (term === '') return 0;
  const finder = buildFinder(term, o);
  if ('error' in finder) return finder;
  return findMatches(text, finder).length;
}

export function replaceOne(
  text: string,
  term: string,
  replacement: string,
  occurrence: number,
  o: SearchOptions
): { text: string; count: number } | { error: string } {
  const finder = buildFinder(term, o);
  if ('error' in finder) return finder;
  const matches = findMatches(text, finder);
  if (occurrence < 0 || occurrence >= matches.length) return { text, count: 0 };
  const m = matches[occurrence];
  return { text: text.slice(0, m.start) + replacement + text.slice(m.end), count: 1 };
}

export function replaceAll(
  text: string,
  term: string,
  replacement: string,
  o: SearchOptions
): { text: string; count: number } | { error: string } {
  if (term === '') return { text, count: 0 };
  const finder = buildFinder(term, o);
  if ('error' in finder) return finder;
  try {
    // Regex mode uses native replace so group references ($1) work; the time
    // guard runs first via a capped scan. Plain mode is literal by design.
    const capped = findMatches(text, finder);
    if (capped.length === 0) return { text, count: 0 };
    if (capped.length >= regexMaxMatches) {
      if (!o.useRegex) {
        // Literal search is linear and safe — remove the cap by scanning again unlimited.
        const unlimited = findMatches(text, finder, Infinity);
        return { text: sliceReplace(text, unlimited, replacement), count: unlimited.length };
      }
      return { error: `This matches more than ${regexMaxMatches.toLocaleString()} occurrences. Narrow the pattern or process the text in parts.` };
    }
    const out = o.useRegex ? text.replace(finder, replacement) : sliceReplace(text, capped, replacement);
    return { text: out, count: capped.length };
  } catch (e) {
    if (e instanceof RegexTimeoutError) return { error: e.message };
    throw e;
  }
}

function sliceReplace(text: string, matches: MatchInfo[], replacement: string): string {
  let out = '';
  let last = 0;
  for (const m of matches) {
    out += text.slice(last, m.start) + replacement;
    last = m.end;
  }
  out += text.slice(last);
  return out;
}

export function replaceRange(
  text: string,
  term: string,
  replacement: string,
  startIdx: number,
  endIdx: number,
  o: SearchOptions
): { text: string; count: number } | { error: string } {
  const finder = buildFinder(term, o);
  if ('error' in finder) return finder;
  const matches = findMatches(text, finder);
  const inRange = matches.filter((m) => m.start >= startIdx && m.end <= endIdx);
  if (inRange.length === 0) return { text, count: 0 };
  let out = '';
  let last = 0;
  for (const m of inRange) {
    out += text.slice(last, m.start) + replacement;
    last = m.end;
  }
  out += text.slice(last);
  return { text: out, count: inRange.length };
}

export function countWords(text: string): number {
  const m = text.match(/[\p{L}\p{N}]+/gu);
  return m ? m.length : 0;
}
