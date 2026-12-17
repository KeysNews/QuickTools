/**
 * Word (.doc HTML export) → PDF conversion.
 *
 * Browsers cannot open .docx zip archives natively, so this tool accepts the
 * Word-compatible HTML that Word itself produces when saving as "Web Page,
 * Filtered". It parses headings, paragraphs and lists from the HTML and
 * renders them into a real PDF with pdf-lib.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';

export interface DocBlock {
  kind: 'heading' | 'paragraph' | 'listItem';
  text: string;
  level: number;
}

export interface WordToPdfResult {
  blob: Blob;
  blocks: DocBlock[];
  totalWords: number;
  /** Honest signal: nothing readable was found in the file. */
  empty: boolean;
}

export class WordParseError extends Error {}

/** Strips tags and decodes entities in a fragment of HTML text. */
function decodeFragment(fragment: string): string {
  return fragment
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Splits a Word HTML export into heading / paragraph / list blocks. */
export function parseDocHtml(html: string): DocBlock[] {
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  const blocks: DocBlock[] = [];

  // Match complete block elements only (h1-6, p, li). Containers like div are
  // transparent — their inner h/p/li children match on their own.
  const re = /<(h[1-6]|p|li)(\s[^>]*)?>([\s\S]*?)<\/\1>/gi;
  let tag: RegExpExecArray | null;
  while ((tag = re.exec(body))) {
    const name = tag[1].toLowerCase();
    const text = decodeFragment(tag[3]);
    if (!text) continue;
    if (name.startsWith('h')) {
      blocks.push({ kind: 'heading', text, level: Number(name[1]) });
    } else if (name === 'li') {
      blocks.push({ kind: 'listItem', text, level: 0 });
    } else {
      blocks.push({ kind: 'paragraph', text, level: 0 });
    }
  }
  return blocks;
}

const PAGE = { width: 595.28, height: 841.89, margin: 56 };
const LINE_HEIGHT = 1.45;

/** Wraps a line of text to the page width using real glyph measurements. */
function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      // Very long single word — hard-split by characters.
      if (font.widthOfTextAtSize(word, size) > maxWidth) {
        let piece = '';
        for (const ch of word) {
          if (font.widthOfTextAtSize(piece + ch, size) > maxWidth) {
            lines.push(piece);
            piece = ch;
          } else {
            piece += ch;
          }
        }
        current = piece;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Renders parsed blocks into a real, downloadable PDF. */
export async function convertWordToPdf(html: string): Promise<WordToPdfResult> {
  const blocks = parseDocHtml(html);
  const totalWords = blocks.reduce((s, b) => s + b.text.split(/\s+/).filter(Boolean).length, 0);
  if (blocks.length === 0 || totalWords === 0) {
    return { blob: new Blob(), blocks, totalWords: 0, empty: true };
  }

  const pdf = await PDFDocument.create();
  const bodyFont = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const headingSizes: Record<number, number> = { 1: 22, 2: 17, 3: 14, 4: 12.5, 5: 11.5, 6: 11 };

  // WinAnsi cannot encode all Unicode; replace the common typographic ranges.
  const sanitize = (text: string): string =>
    text
      .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
      .replace(/[\u201C\u201D\u201E]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\u2026/g, '...')
      .replace(/\u00A0/g, ' ')
      .replace(/[^\x00-\xFF]/g, '?');

  let page = pdf.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - PAGE.margin;

  const newPage = () => {
    page = pdf.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - PAGE.margin;
  };

  for (const block of blocks) {
    const isHeading = block.kind === 'heading';
    const size = isHeading ? (headingSizes[block.level] ?? 12) : 11;
    const font = isHeading ? boldFont : bodyFont;
    const lines = wrapText(sanitize(block.text), font, size, PAGE.width - PAGE.margin * 2);

    for (const line of lines) {
      if (y < PAGE.margin + size * LINE_HEIGHT) newPage();
      page.drawText(line, {
        x: PAGE.margin,
        y: y - size,
        size,
        font,
        color: rgb(0.07, 0.09, 0.15),
      });
      y -= size * LINE_HEIGHT;
    }

    y -= isHeading ? 8 : 5;
  }

  const bytes = await pdf.save();
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
  return { blob, blocks, totalWords, empty: false };
}

/** Reads a Word file and converts it. Accepts the HTML .doc format Word exports. */
export async function convertWordFileToPdf(file: File): Promise<WordToPdfResult> {
  const raw = await file.text();
  const hasHtml = /<html|<body|<p[\s>]/i.test(raw);
  if (!hasHtml) {
    throw new WordParseError(
      `"${file.name}" does not look like a Word HTML document. Save it from Word as "Web Page, Filtered" (.doc HTML) and try again — .docx is a zip archive the browser cannot open directly.`
    );
  }
  return convertWordToPdf(raw);
}
