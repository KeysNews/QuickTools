import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export async function loadPdfDocument(data: ArrayBuffer) {
  return pdfjsLib.getDocument({ data }).promise;
}

/** Frees the worker resources behind a loaded document. */
export function disposePdfDocument(doc: { loadingTask: { destroy(): Promise<void> } } | null) {
  try {
    void doc?.loadingTask.destroy();
  } catch {
    // already destroyed
  }
}

/** Renders one PDF page onto a canvas at the given scale, with a white background. */
export async function renderPageToCanvas(
  page: import('pdfjs-dist').PDFPageProxy,
  canvas: HTMLCanvasElement,
  scale: number
) {
  const viewport = page.getViewport({ scale });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your browser could not create the drawing context needed for this operation.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  page.cleanup();
}

/** Maps low-level PDF.js errors to honest, user-friendly messages. */
export function describePdfError(err: unknown, fileName: string): string {
  const name = err instanceof Error ? err.name : '';
  if (name === 'PasswordException' || name === 'InvalidPasswordException') {
    return `"${fileName}" is password-protected and cannot be processed. Remove the password and try again.`;
  }
  if (name === 'InvalidPDFException') {
    return `"${fileName}" could not be read — the file appears to be corrupted or is not a valid PDF.`;
  }
  if (name === 'MissingPDFException') {
    return `"${fileName}" seems to be empty or missing content.`;
  }
  return `"${fileName}" could not be processed. The file may be corrupted or use unsupported PDF features.`;
}

export { pdfjsLib };
