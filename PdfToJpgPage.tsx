import { useCallback, useMemo, useState } from 'react';
import { Play, Download, FileImage } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { ProcessingIndicator } from '@/components/tools/workspace/ProcessingIndicator';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import { loadPdfDocument, renderPageToCanvas, disposePdfDocument, describePdfError } from '@/lib/pdfjs';
import type { Tool } from '@/data/tools';

const ACCEPT = 'application/pdf';
const THUMBNAIL_LIMIT = 40;
const DPI_SCALES: Record<string, number> = { '72': 1, '150': 150 / 72, '300': 300 / 72 };

type OutputFormat = 'jpg' | 'png';

interface ImageResult {
  url: string;
  blob: Blob;
  name: string;
  pageNumber: number;
  width: number;
  height: number;
  size: number;
}

const faqs: ToolFAQEntry[] = [
  {
    question: 'What is the difference between JPG and PNG output?',
    answer:
      'JPG produces smaller files, ideal for photographs and general use, but uses lossy compression. PNG preserves sharp edges and transparency, making it better for graphics and text-heavy documents, at the cost of larger files.',
  },
  {
    question: 'Which resolution should I choose?',
    answer:
      '72 DPI suits on-screen viewing, 150 DPI is a good general default, and 300 DPI produces print-quality output. Higher resolutions and quality settings always generate larger image files — the exact size depends on each page.',
  },
  {
    question: 'Why is my output file size different from another tool?',
    answer:
      'Rendering and compression depend on the browser engine and the exact settings used. The sizes shown here are the real measured sizes of the generated files.',
  },
  {
    question: 'Are my documents uploaded anywhere?',
    answer: 'No. Rendering happens locally in your browser. Your PDF never leaves your device.',
  },
];

export function PdfToJpgPage({ tool }: { tool: Tool }) {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<'all' | 'pages'>('all');
  const [rangeText, setRangeText] = useState('');
  const [format, setFormat] = useState<OutputFormat>('jpg');
  const [dpi, setDpi] = useState<'72' | '150' | '300'>('150');
  const [quality, setQuality] = useState(85);
  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [progressMsg, setProgressMsg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ImageResult[]>([]);
  const [zipping, setZipping] = useState(false);

  const addFiles = useCallback((files: File[]) => {
    setError(null);
    setResults([]);
    const pdf = files.find((f) => f.type === ACCEPT || f.name.toLowerCase().endsWith('.pdf'));
    if (!pdf) {
      setError('Only PDF files are supported. Please select a valid PDF document.');
      return;
    }
    setFile(pdf);
    (async () => {
      try {
        const bytes = await pdf.arrayBuffer();
        const doc = await loadPdfDocument(bytes.slice(0));
        setPageCount(doc.numPages);
        disposePdfDocument(doc);
      } catch (err) {
        setFile(null);
        setError(describePdfError(err, pdf.name));
      }
    })();
  }, []);

  const clearFile = useCallback(() => {
    setFile(null);
    setPageCount(0);
    setResults((prev) => {
      prev.forEach((r) => URL.revokeObjectURL(r.url));
      return [];
    });
    setError(null);
    setRangeText('');
    setMode('all');
  }, []);

  const pagesToConvert = useMemo(() => {
    if (mode === 'all') return Array.from({ length: pageCount }, (_, i) => i + 1);
    const result = new Set<number>();
    for (const part of rangeText.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const m = trimmed.match(/^(\d+)\s*[-–]\s*(\d+)$/);
      if (m) {
        const a = parseInt(m[1], 10);
        const b = parseInt(m[2], 10);
        if (a < 1 || b > pageCount || a > b) return null;
        for (let i = a; i <= b; i++) result.add(i);
      } else if (/^\d+$/.test(trimmed)) {
        const n = parseInt(trimmed, 10);
        if (n < 1 || n > pageCount) return null;
        result.add(n);
      } else {
        return null;
      }
    }
    return result.size > 0 ? [...result].sort((a, b) => a - b) : null;
  }, [mode, rangeText, pageCount]);

  const convert = useCallback(async () => {
    const pages = pagesToConvert;
    if (!file || pages == null || pages.length === 0 || converting) return;
    setConverting(true);
    setError(null);
    setResults((prev) => {
      prev.forEach((r) => URL.revokeObjectURL(r.url));
      return [];
    });
    setProgress(0);
    setProgressMsg('Reading document...');

    try {
      const bytes = await file.arrayBuffer();
      const doc = await loadPdfDocument(bytes.slice(0));
      const base = file.name.replace(/\.pdf$/i, '');
      const canvas = document.createElement('canvas');
      const scale = DPI_SCALES[dpi];
      const ext = format === 'jpg' ? 'jpg' : 'png';
      const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
      const jpgQuality = format === 'jpg' ? quality / 100 : undefined;
      const out: ImageResult[] = [];

      for (let i = 0; i < pages.length; i++) {
        const pageNumber = pages[i];
        setProgressMsg(`Converting page ${pageNumber} (${i + 1} of ${pages.length})...`);
        const page = await doc.getPage(pageNumber);
        await renderPageToCanvas(page, canvas, scale);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, jpgQuality));
        if (!blob) throw new Error(`Page ${pageNumber} could not be converted. Try a lower resolution.`);
        const url = URL.createObjectURL(blob);
        out.push({
          url,
          blob,
          name: `${base}-page-${pageNumber}.${ext}`,
          pageNumber,
          width: canvas.width,
          height: canvas.height,
          size: blob.size,
        });
        setProgress((i + 1) / pages.length);
      }

      disposePdfDocument(doc);
      setResults(out);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : describePdfError(err, file.name));
    } finally {
      setConverting(false);
      setProgress(null);
      setProgressMsg('');
    }
  }, [file, pagesToConvert, converting, dpi, format, quality]);

  const downloadOne = useCallback((r: ImageResult) => {
    const link = document.createElement('a');
    link.href = r.url;
    link.download = r.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, []);

  const downloadZip = useCallback(async () => {
    if (results.length === 0 || !file) return;
    setZipping(true);
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      for (const r of results) {
        zip.file(r.name, await r.blob.arrayBuffer());
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${file.name.replace(/\.pdf$/i, '')}-${format}-images.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError('Could not create the ZIP file. Try downloading each image individually.');
    } finally {
      setZipping(false);
    }
  }, [results, file, format]);

  const selectClass =
    'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add a PDF using the upload area. The page count is read locally in your browser.',
        'Choose which pages to convert — all of them, or specific pages and ranges like "1-3, 5".',
        'Pick the output format (JPG or PNG), resolution and JPG quality.',
        'Press "Convert to PDF", preview each image, then download individually or as a ZIP.',
      ]}
      privacyNote="Your PDF files are processed directly in your browser. They are not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {converting ? (
              <ProcessingIndicator message={progressMsg || 'Converting...'} progress={progress} />
            ) : results.length > 0 ? (
              <div className="space-y-4">
                <div
                  role="status"
                  className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-500/30 dark:bg-emerald-500/10"
                >
                  <FileImage className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                    Done! {results.length} image{results.length === 1 ? '' : 's'} generated.
                  </p>
                </div>

                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {results.map((r) => (
                    <li key={r.name} className="card-qt overflow-hidden p-3">
                      <img src={r.url} alt={`Page ${r.pageNumber}`} className="h-36 w-full rounded-lg object-contain" />
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-ink-900 dark:text-white">{r.name}</p>
                          <p className="text-[11px] text-ink-400 dark:text-slate-500">
                            {r.width} × {r.height} · {formatBytes(r.size)}
                          </p>
                        </div>
                        <button onClick={() => downloadOne(r)} className="btn-secondary shrink-0 !px-3 !py-1.5 text-xs">
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button onClick={downloadZip} disabled={zipping} className="btn-primary flex-1">
                    {zipping ? 'Preparing ZIP...' : `Download All as ZIP (${results.length})`}
                  </button>
                  <button onClick={clearFile} className="btn-secondary flex-1">
                    Convert Another PDF
                  </button>
                </div>
              </div>
            ) : (
              <>
                {!file ? (
                  <FileUploader
                    accept={ACCEPT}
                    onFiles={addFiles}
                    label="Browse PDFs"
                    hint="Only PDF files are accepted. Files stay on your device."
                  />
                ) : (
                  <>
                    <div className="flex items-center justify-between rounded-xl border border-line px-4 py-3 dark:border-night-700">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink-900 dark:text-white">{file.name}</p>
                        <p className="text-xs text-ink-400 dark:text-slate-500">
                          {formatBytes(file.size)} · {pageCount} page{pageCount === 1 ? '' : 's'}
                        </p>
                      </div>
                      <button
                        onClick={clearFile}
                        className="shrink-0 text-xs font-medium text-ink-400 transition-colors hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400"
                      >
                        Remove
                      </button>
                    </div>

                    <fieldset>
                      <legend className="text-sm font-semibold text-ink-900 dark:text-white">Pages</legend>
                      <div className="mt-3 flex gap-4">
                        <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-900 dark:text-slate-200">
                          <input type="radio" checked={mode === 'all'} onChange={() => setMode('all')} className="h-4 w-4 accent-primary-600" />
                          All pages
                        </label>
                        <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-900 dark:text-slate-200">
                          <input type="radio" checked={mode === 'pages'} onChange={() => setMode('pages')} className="h-4 w-4 accent-primary-600" />
                          Selected pages
                        </label>
                      </div>
                      {mode === 'pages' && (
                        <div className="mt-3">
                          <input
                            type="text"
                            value={rangeText}
                            onChange={(e) => setRangeText(e.target.value)}
                            placeholder={`Pages to convert, e.g. 1-3, 5 (max ${pageCount})`}
                            className={selectClass}
                            aria-label="Pages to convert"
                          />
                          {rangeText.trim() && pagesToConvert == null && (
                            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                              Invalid pages. Use numbers between 1 and {pageCount}, e.g. "1-3, 5".
                            </p>
                          )}
                          {pagesToConvert && (
                            <p className="mt-1.5 text-xs text-ink-400 dark:text-slate-500">
                              {pagesToConvert.length} page{pagesToConvert.length === 1 ? '' : 's'} selected.
                            </p>
                          )}
                        </div>
                      )}
                    </fieldset>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <label>
                        <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Format</span>
                        <select value={format} onChange={(e) => setFormat(e.target.value as OutputFormat)} className={selectClass}>
                          <option value="jpg">JPG — smaller, great for photos</option>
                          <option value="png">PNG — sharp edges, transparency</option>
                        </select>
                      </label>
                      <label>
                        <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Resolution</span>
                        <select value={dpi} onChange={(e) => setDpi(e.target.value as typeof dpi)} className={selectClass}>
                          <option value="72">Low — 72 DPI</option>
                          <option value="150">Standard — 150 DPI</option>
                          <option value="300">High — 300 DPI</option>
                        </select>
                      </label>
                      {format === 'jpg' && (
                        <label>
                          <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">JPG quality</span>
                          <select value={quality} onChange={(e) => setQuality(Number(e.target.value))} className={selectClass}>
                            <option value={50}>50%</option>
                            <option value={70}>70%</option>
                            <option value={85}>85% (default)</option>
                            <option value={95}>95%</option>
                          </select>
                        </label>
                      )}
                    </div>

                    <p className="text-xs text-ink-400 dark:text-slate-500">
                      Higher resolutions and quality settings generate larger image files. The exact size depends on each page's content.
                    </p>

                    <button onClick={convert} disabled={converting || pagesToConvert == null || pagesToConvert.length === 0} className="btn-primary w-full sm:w-auto">
                      <Play className="h-4 w-4" />
                      Convert {mode === 'all' ? `all ${pageCount} page${pageCount === 1 ? '' : 's'}` : `${pagesToConvert?.length ?? 0} selected page${pagesToConvert?.length === 1 ? '' : 's'}`}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      }
    />
  );
}
