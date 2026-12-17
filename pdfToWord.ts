/**
 * PDF → Word (.doc) conversion.
 *
 * Produces a Word-compatible HTML document (.doc). Microsoft Word, LibreOffice
 * and Pages open this format natively. This is real text extraction — no OCR:
 * a scanned PDF has no text layer, so an empty result is reported honestly.
 */

export interface PdfToWordPage {
  page: number;
  text: string;
}

export interface PdfToWordResult {
  pages: PdfToWordPage[];
  blob: Blob;
  totalChars: number;
  /** True when no text at all was extracted (likely a scanned/image-only PDF). */
  empty: boolean;
}

const PAGE_BREAK = '<br clear="all" style="mso-special-character:line-break;page-break-before:always">';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildDocHtml(pages: PdfToWordPage[], fileName: string): string {
  const title = fileName.replace(/\.[^.]+$/, '');
  const body = pages
    .map((p) => {
      const lines = p.text.split('\n').map((line) => escapeHtml(line));
      // Consecutive blank lines collapse to one empty paragraph, like Word would show.
      const paragraphs: string[] = [];
      let prevBlank = false;
      for (const line of lines) {
        const blank = line.trim() === '';
        if (blank && prevBlank) continue;
        paragraphs.push(blank ? '<p>&nbsp;</p>' : `<p>${line}</p>`);
        prevBlank = blank;
      }
      return `<div>${paragraphs.join('\n')}</div>`;
    })
    .join(PAGE_BREAK);

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; }
  p { margin: 0 0 8pt 0; }
</style>
</head>
<body>${body}</body>
</html>`;
}

/** Extracts the text layer of every page and packages it as a Word-compatible .doc. */
export async function convertPdfToWord(file: File): Promise<PdfToWordResult> {
  const { loadPdfDocument, disposePdfDocument } = await import('./pdfjs');

  const bytes = await file.arrayBuffer();
  const doc = await loadPdfDocument(bytes.slice(0));
  try {
    const pages: PdfToWordPage[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let lastY: number | undefined;
      let line = '';
      const lines: string[] = [];
      for (const item of content.items) {
        if (!('str' in item)) continue;
        const str = item.str;
        if (str === '' && item.hasEOL) {
          lines.push(line);
          line = '';
          lastY = undefined;
          continue;
        }
        // pdf.js items that come from different lines report different transform Y.
        const y = item.transform[5];
        if (lastY !== undefined && Math.abs(y - lastY) > 2) {
          lines.push(line);
          line = str;
        } else {
          // Items on the same line may need a separator when the PDF encodes
          // each glyph run separately without a trailing space.
          if (line !== '' && !line.endsWith(' ') && !str.startsWith(' ')) {
            line += str === ',' || str === '.' || str === ';' || str === ':' || str === '!' || str === '?' ? '' : ' ';
          }
          line += str;
        }
        lastY = y;
      }
      if (line !== '') lines.push(line);
      page.cleanup();
      pages.push({ page: i, text: lines.join('\n') });
    }

    const totalChars = pages.reduce((s, p) => s + p.text.length, 0);
    const html = buildDocHtml(pages, file.name);
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    return { pages, blob, totalChars, empty: totalChars === 0 };
  } finally {
    disposePdfDocument(doc);
  }
}
