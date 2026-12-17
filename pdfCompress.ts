import { PDFDocument } from 'pdf-lib';
import { pdfjsLib, describePdfError, renderPageToCanvas, disposePdfDocument } from './pdfjs';

export type CompressionLevel = 'low' | 'recommended' | 'high';

export interface CompressResult {
  blob: Blob;
  fileName: string;
  originalSize: number;
  compressedSize: number;
  reduction: number;
  level: CompressionLevel;
  strategy: 'structural' | 'rasterized';
  pageCount: number;
}

export interface CompressProgress {
  (value: number, stage: string): void;
}

interface LevelConfig {
  scale: number;
  quality: number;
  grayscale: boolean;
  label: string;
}

const LEVELS: Record<CompressionLevel, LevelConfig> = {
  low: { scale: 1.5, quality: 0.85, grayscale: false, label: 'Low' },
  recommended: { scale: 1.5, quality: 0.6, grayscale: false, label: 'Recommended' },
  high: { scale: 1.5, quality: 0.3, grayscale: false, label: 'High' },
};

function stripMetadata(doc: PDFDocument) {
  try {
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setProducer('QuickTools');
    doc.setCreator('QuickTools');
  } catch {
    // metadata is optional
  }
}

/**
 * Strategy 1 — structural optimization. Loads and re-saves the PDF with pdf-lib,
 * clearing document metadata. pdf-lib performs a full rewrite, which drops some
 * unused objects. No rasterization: text stays selectable, vectors untouched.
 */
async function structuralCompress(file: File): Promise<Uint8Array> {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false, updateMetadata: false });
  stripMetadata(doc);
  return doc.save({ useObjectStreams: true, addDefaultPage: false });
}

/**
 * Strategy 2 — page rasterization with PDF.js + canvas + JPEG re-encoding.
 * Text becomes non-selectable. Only used when the user explicitly opts in
 * after being warned about the quality trade-off.
 */
async function rasterizeCompress(
  file: File,
  config: LevelConfig,
  onProgress?: CompressProgress
): Promise<Uint8Array> {
  const bytes = await file.arrayBuffer();
  let pdf;
  try {
    pdf = await pdfjsLib.getDocument({ data: bytes.slice(0) }).promise;
  } catch (err) {
    throw new Error(describePdfError(err, file.name));
  }

  const out = await PDFDocument.create();
  const canvas = document.createElement('canvas');

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    await renderPageToCanvas(page, canvas, config.scale);
    const dataUrl = canvas.toDataURL('image/jpeg', config.quality);
    const jpegBytes = await (await fetch(dataUrl)).arrayBuffer();
    const img = await out.embedJpg(jpegBytes);
    const original = page.getViewport({ scale: 1 });
    const p = out.addPage([original.width, original.height]);
    p.drawImage(img, { x: 0, y: 0, width: original.width, height: original.height });
    onProgress?.(i / pdf.numPages, `Processing page ${i} of ${pdf.numPages}...`);
  }

  disposePdfDocument(pdf);
  stripMetadata(out);
  return out.save({ useObjectStreams: true });
}

export async function compressPdf(
  file: File,
  level: CompressionLevel,
  allowRasterization: boolean,
  onProgress?: CompressProgress
): Promise<CompressResult> {
  if (level === 'low') {
    // Low: structural optimization only — quality is the priority.
    let outBytes: Uint8Array;
    try {
      outBytes = await structuralCompress(file);
    } catch (err) {
      throw new Error(describePdfError(err, file.name));
    }
    const blob = new Blob([outBytes as BlobPart], { type: 'application/pdf' });
    const originalSize = file.size;
    const compressedSize = blob.size;
    return {
      blob,
      fileName: file.name,
      originalSize,
      compressedSize,
      reduction: ((originalSize - compressedSize) / originalSize) * 100,
      level,
      strategy: 'structural',
      pageCount: 0,
    };
  }

  // Recommended / High: try structural first; only rasterize if the user allowed it.
  let structuralBytes: Uint8Array;
  try {
    structuralBytes = await structuralCompress(file);
  } catch (err) {
    throw new Error(describePdfError(err, file.name));
  }

  const structuralBlob = new Blob([structuralBytes as BlobPart], { type: 'application/pdf' });
  const bestStructural = structuralBlob.size < file.size ? structuralBlob : null;

  const raster = allowRasterization ? await rasterizeCompress(file, LEVELS[level], onProgress) : null;
  const rasterBlob = raster ? new Blob([raster as BlobPart], { type: 'application/pdf' }) : null;

  let winner: { blob: Blob; strategy: 'structural' | 'rasterized' } | null = null;
  if (rasterBlob && (!bestStructural || rasterBlob.size < bestStructural.size)) {
    winner = { blob: rasterBlob, strategy: 'rasterized' };
  } else if (bestStructural) {
    winner = { blob: bestStructural, strategy: 'structural' };
  }

  if (!winner) {
    // Even re-saving made it bigger — be honest, offer nothing fake.
    const blob = structuralBlob;
    const compressedSize = blob.size;
    return {
      blob,
      fileName: file.name,
      originalSize: file.size,
      compressedSize,
      reduction: ((file.size - compressedSize) / file.size) * 100,
      level,
      strategy: 'structural',
      pageCount: 0,
    };
  }

  const compressedSize = winner.blob.size;
  return {
    blob: winner.blob,
    fileName: file.name,
    originalSize: file.size,
    compressedSize,
    reduction: ((file.size - compressedSize) / file.size) * 100,
    level,
    strategy: winner.strategy,
    pageCount: 0,
  };
}

export async function countPdfPages(file: File): Promise<number> {
  const bytes = await file.arrayBuffer();
  try {
    const pdf = await pdfjsLib.getDocument({ data: bytes.slice(0) }).promise;
    const count = pdf.numPages;
    disposePdfDocument(pdf);
    return count;
  } catch (err) {
    throw new Error(describePdfError(err, file.name));
  }
}
