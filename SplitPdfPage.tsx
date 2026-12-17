import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Play, Plus, Trash2, CheckSquare, Square } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { ProcessingIndicator } from '@/components/tools/workspace/ProcessingIndicator';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import { describePdfError, loadPdfDocument, renderPageToCanvas, disposePdfDocument } from '@/lib/pdfjs';
import type { Tool } from '@/data/tools';

const ACCEPT = 'application/pdf';
const THUMBNAIL_LIMIT = 40;
const PAGE_WARNING_LIMIT = 500;

type SplitMode = 'pages' | 'ranges' | 'single';

interface RangeInput {
  id: string;
  start: string;
  end: string;
}

interface SplitOutput {
  name: string;
  blob: Blob;
  url: string;
  size: number;
  label: string;
}

const faqs: ToolFAQEntry[] = [
  {
    question: 'How are the output files named?',
    answer:
      'Generated files follow the pattern "document-pages-1-3.pdf" for ranges, "document-page-4.pdf" for single pages, and "document-pages-2-4-7.pdf" when extracting a custom page selection.',
  },
  {
    question: 'Is there a page limit?',
    answer:
      'There is no hard limit, but very large documents are limited by your device memory. Documents with more than 500 pages show a warning, and thumbnail previews switch to a page-number grid on very large files to keep the browser responsive.',
  },
  {
    question: 'Will page quality or order change?',
    answer:
      'No. Pages are copied into the new documents exactly as they are, in the original order, with text and vectors preserved.',
  },
  {
    question: 'Are my files uploaded anywhere?',
    answer: 'No. All splitting happens locally in your browser — files never leave your device.',
  },
];

function baseName(fileName: string): string {
  return fileName.replace(/\.pdf$/i, '');
}

function parseRange(text: string, maxPage: number): number[] {
  const result = new Set<number>();
  for (const part of text.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const rangeMatch = trimmed.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (rangeMatch) {
      const a = parseInt(rangeMatch[1], 10);
      const b = parseInt(rangeMatch[2], 10);
      if (a < 1 || b > maxPage || a > b) return [];
      for (let i = a; i <= b; i++) result.add(i);
    } else if (/^\d+$/.test(trimmed)) {
      const n = parseInt(trimmed, 10);
      if (n < 1 || n > maxPage) return [];
      result.add(n);
    } else {
      return [];
    }
  }
  return [...result].sort((a, b) => a - b);
}

function compactPageList(pages: number[]): string {
  const runs: Array<[number, number]> = [];
  for (const p of pages) {
    const last = runs[runs.length - 1];
    if (last && last[1] === p - 1) last[1] = p;
    else runs.push([p, p]);
  }
  return runs.map(([a, b]) => (a === b ? String(a) : `${a}-${b}`)).join('-');
}

function PageThumbnail({
  pdf,
  pageNumber,
  selected,
  onToggle,
}: {
  pdf: import('pdfjs-dist').PDFDocumentProxy;
  pageNumber: number;
  selected: boolean;
  onToggle: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        await renderPageToCanvas(page, canvas, 0.35);
      } catch {
        // thumbnail failure is non-fatal; the number badge is still shown
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdf, pageNumber]);

  return (
    <button
      onClick={onToggle}
      aria-pressed={selected}
      className={`group relative overflow-hidden rounded-xl border-2 bg-white transition-all duration-150 dark:bg-night-800 ${
        selected
          ? 'border-primary-600 shadow-glow dark:border-primary-400'
          : 'border-line hover:border-primary-300 dark:border-night-700 dark:hover:border-primary-500/50'
      }`}
      aria-label={`Page ${pageNumber}${selected ? ', selected' : ''}`}
    >
      <canvas ref={canvasRef} className="block h-auto w-full" />
      <span
        className={`absolute left-1.5 top-1.5 flex h-6 min-w-6 items-center justify-center rounded-lg px-1.5 text-xs font-bold ${
          selected ? 'bg-primary-600 text-white' : 'bg-white/90 text-ink-600 dark:bg-night-900/90 dark:text-slate-300'
        }`}
      >
        {pageNumber}
      </span>
      {selected && (
        <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary-600 text-white">
          <CheckSquare className="h-3 w-3" />
        </span>
      )}
    </button>
  );
}

export function SplitPdfPage({ tool }: { tool: Tool }) {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pdfDoc, setPdfDoc] = useState<import('pdfjs-dist').PDFDocumentProxy | null>(null);
  const [mode, setMode] = useState<SplitMode>('pages');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [rangeText, setRangeText] = useState('');
  const [ranges, setRanges] = useState<RangeInput[]>([{ id: 'r1', start: '1', end: '1' }]);
  const [splitting, setSplitting] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [progressMsg, setProgressMsg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [outputs, setOutputs] = useState<SplitOutput[]>([]);
  const [zipping, setZipping] = useState(false);

  const reset = useCallback(() => {
    setFile(null);
    setPageCount(0);
    setPdfDoc(null);
    setSelected(new Set());
    setRangeText('');
    setRanges([{ id: `r-${Date.now()}`, start: '1', end: '1' }]);
    setOutputs((prev) => {
      prev.forEach((o) => URL.revokeObjectURL(o.url));
      return [];
    });
    setError(null);
  }, []);

  const clearOutputs = useCallback(() => {
    setOutputs((prev) => {
      prev.forEach((o) => URL.revokeObjectURL(o.url));
      return [];
    });
  }, []);

  const addFiles = useCallback(
    (files: File[]) => {
      setError(null);
      clearOutputs();
      const pdf = files.find((f) => f.type === ACCEPT || f.name.toLowerCase().endsWith('.pdf'));
      if (!pdf) {
        setError('Only PDF files are supported. Please select a valid PDF document.');
        return;
      }
      reset();
      setFile(pdf);
      (async () => {
        try {
          const bytes = await pdf.arrayBuffer();
          const doc = await loadPdfDocument(bytes.slice(0));
          setPageCount(doc.numPages);
          if (doc.numPages <= THUMBNAIL_LIMIT) {
            setPdfDoc(doc);
          } else {
            disposePdfDocument(doc);
          }
          if (doc.numPages > PAGE_WARNING_LIMIT) {
            setError(
              `This document has ${doc.numPages} pages. It can still be split, but very large documents may be limited by your browser's memory.`
            );
          }
        } catch (err) {
          setFile(null);
          setError(describePdfError(err, pdf.name));
        }
      })();
    },
    [clearOutputs, reset]
  );

  const validatedRanges = useMemo(() => {
    const parsed: Array<{ start: number; end: number }> = [];
    for (const r of ranges) {
      const s = parseInt(r.start, 10);
      const e = parseInt(r.end, 10);
      if (!Number.isFinite(s) || !Number.isFinite(e) || s < 1 || e < 1) return null;
      if (s > e) return null;
      if (e > pageCount) return null;
      parsed.push({ start: s, end: e });
    }
    for (let i = 0; i < parsed.length; i++)
      for (let j = i + 1; j < parsed.length; j++) {
        const a = parsed[i];
        const b = parsed[j];
        if (a.start <= b.end && b.start <= a.end) return null;
      }
    return parsed;
  }, [ranges, pageCount]);

  const selectedPages = useMemo(() => {
    if (rangeText.trim()) return parseRange(rangeText, pageCount);
    return [...selected].sort((a, b) => a - b);
  }, [rangeText, selected, pageCount]);

  const canSplit =
    !!file && pageCount > 0 && !splitting && (mode === 'single' || (mode === 'pages' ? selectedPages.length > 0 : !!validatedRanges && validatedRanges.length > 0));

  const split = useCallback(async () => {
    if (!file || !canSplit) return;
    setSplitting(true);
    setError(null);
    clearOutputs();
    setProgress(0);

    try {
      const bytes = await file.arrayBuffer();
      const source = await PDFDocument.load(bytes, { ignoreEncryption: false });
      if (source.isEncrypted) {
        throw new Error('This PDF is password-protected. Remove the password and try again.');
      }

      const jobs: Array<{ label: string; name: string; pages: number[] }> = [];
      if (mode === 'single') {
        for (let i = 1; i <= pageCount; i++) {
          jobs.push({ label: `Page ${i}`, name: `${baseName(file.name)}-page-${i}.pdf`, pages: [i] });
        }
      } else if (mode === 'ranges' && validatedRanges) {
        for (const r of validatedRanges) {
          const pages: number[] = [];
          for (let i = r.start; i <= r.end; i++) pages.push(i);
          jobs.push({
            label: `Pages ${r.start}${r.end !== r.start ? `–${r.end}` : ''}`,
            name:
              r.start === r.end
                ? `${baseName(file.name)}-page-${r.start}.pdf`
                : `${baseName(file.name)}-pages-${r.start}-${r.end}.pdf`,
            pages,
          });
        }
      } else if (mode === 'pages') {
        const pages = selectedPages;
        jobs.push({
          label: `${pages.length} selected page${pages.length === 1 ? '' : 's'}`,
          name: `${baseName(file.name)}-pages-${compactPageList(pages)}.pdf`,
          pages,
        });
      }

      const results: SplitOutput[] = [];
      for (let i = 0; i < jobs.length; i++) {
        const job = jobs[i];
        const out = await PDFDocument.create();
        const copied = await out.copyPages(source, job.pages.map((p) => p - 1));
        copied.forEach((p) => out.addPage(p));
        const saved = await out.save();
        const blob = new Blob([saved as BlobPart], { type: ACCEPT });
        results.push({ name: job.name, blob, url: URL.createObjectURL(blob), size: blob.size, label: job.label });
        setProgress((i + 1) / jobs.length);
        setProgressMsg(`Generating document ${i + 1} of ${jobs.length}...`);
      }
      setOutputs(results);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : describePdfError(err, file?.name ?? 'document');
      setError(msg);
    } finally {
      setSplitting(false);
      setProgress(null);
      setProgressMsg('');
    }
  }, [file, canSplit, mode, validatedRanges, selectedPages, pageCount, clearOutputs]);

  const downloadOne = useCallback((out: SplitOutput) => {
    const link = document.createElement('a');
    link.href = out.url;
    link.download = out.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, []);

  const downloadZip = useCallback(async () => {
    if (outputs.length === 0 || !file) return;
    setZipping(true);
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      for (const out of outputs) {
        zip.file(out.name, await out.blob.arrayBuffer());
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${baseName(file.name)}-split.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError('Could not create the ZIP file. Try downloading each document individually.');
    } finally {
      setZipping(false);
    }
  }, [outputs, file]);

  const togglePage = useCallback((n: number) => {
    setRangeText('');
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setRangeText('');
    setSelected(new Set(Array.from({ length: pageCount }, (_, i) => i + 1)));
  }, [pageCount]);

  const deselectAll = useCallback(() => {
    setRangeText('');
    setSelected(new Set());
  }, []);

  const selectViaRange = useCallback(
    (text: string) => {
      setSelected(new Set());
      setRangeText(text);
      if (text.trim()) {
        const parsed = parseRange(text, pageCount);
        if (parsed.length > 0) setSelected(new Set(parsed));
      }
    },
    [pageCount]
  );

  const showThumbs = mode === 'pages' && (pdfDoc || (file && pageCount > THUMBNAIL_LIMIT));

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add a PDF using the upload area. The tool reads the page count locally and shows page previews when practical.',
        'Choose a splitting mode: extract selected pages, split by page ranges, or extract every page separately.',
        'Press "Split PDF". New documents are generated in your browser — nothing is uploaded.',
        'Download each file individually, or grab everything at once as a ZIP.',
      ]}
      privacyNote="Your PDF files are processed directly in your browser. They are not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {splitting ? (
              <ProcessingIndicator message={progressMsg || 'Splitting PDF...'} progress={progress} />
            ) : outputs.length > 0 ? (
              <div className="space-y-4">
                <div
                  role="status"
                  className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-500/30 dark:bg-emerald-500/10"
                >
                  <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                    Done! {outputs.length} PDF document{outputs.length === 1 ? '' : 's'} generated.
                  </p>
                </div>
                <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line dark:divide-night-700 dark:border-night-700">
                  {outputs.map((out) => (
                    <li key={out.name} className="flex items-center gap-3 bg-white px-4 py-3 dark:bg-night-800">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink-900 dark:text-white">{out.name}</p>
                        <p className="text-xs text-ink-400 dark:text-slate-500">
                          {out.label} · {formatBytes(out.size)}
                        </p>
                      </div>
                      <button onClick={() => downloadOne(out)} className="btn-secondary !px-3.5 !py-2 text-xs">
                        Download
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <button onClick={downloadZip} disabled={zipping} className="btn-primary flex-1">
                    {zipping ? 'Preparing ZIP...' : `Download All as ZIP (${outputs.length} files)`}
                  </button>
                  <button onClick={reset} className="btn-secondary flex-1">
                    Split Another PDF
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
                          {formatBytes(file.size)} · {pageCount > 0 ? `${pageCount} page${pageCount === 1 ? '' : 's'}` : 'reading...'}
                        </p>
                      </div>
                      <button
                        onClick={reset}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                        aria-label="Remove document"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <fieldset>
                      <legend className="text-sm font-semibold text-ink-900 dark:text-white">Splitting mode</legend>
                      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {(
                          [
                            { id: 'pages', label: 'Selected pages', hint: 'Pick pages to extract into one PDF' },
                            { id: 'ranges', label: 'Page ranges', hint: 'Each range becomes its own PDF' },
                            { id: 'single', label: 'Every page', hint: 'One PDF per page' },
                          ] as Array<{ id: SplitMode; label: string; hint: string }>
                        ).map((opt) => (
                          <label
                            key={opt.id}
                            className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                              mode === opt.id
                                ? 'border-primary-500 bg-primary-50/60 dark:border-primary-500 dark:bg-primary-600/10'
                                : 'border-line hover:border-primary-300 dark:border-night-700 dark:hover:border-primary-500/40'
                            }`}
                          >
                            <input
                              type="radio"
                              name="split-mode"
                              value={opt.id}
                              checked={mode === opt.id}
                              onChange={() => setMode(opt.id)}
                              className="sr-only"
                            />
                            <span className="block text-sm font-semibold text-ink-900 dark:text-white">{opt.label}</span>
                            <span className="mt-0.5 block text-xs text-ink-500 dark:text-slate-400">{opt.hint}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>

                    {mode === 'pages' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button onClick={selectAll} className="btn-secondary !px-3 !py-1.5 text-xs">
                            <CheckSquare className="h-3.5 w-3.5" />
                            Select all
                          </button>
                          <button onClick={deselectAll} className="btn-secondary !px-3 !py-1.5 text-xs">
                            <Square className="h-3.5 w-3.5" />
                            Deselect all
                          </button>
                          <input
                            type="text"
                            value={rangeText}
                            onChange={(e) => selectViaRange(e.target.value)}
                            placeholder="Or type a range, e.g. 1-3, 5, 8"
                            className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white"
                            aria-label="Select pages by range"
                          />
                          <span className="text-xs font-medium text-ink-500 dark:text-slate-400">
                            {selectedPages.length} selected
                          </span>
                        </div>

                        {rangeText.trim() && selectedPages.length === 0 && (
                          <p className="text-xs text-red-600 dark:text-red-400">
                            Invalid range. Use page numbers between 1 and {pageCount}, e.g. "1-3, 5".
                          </p>
                        )}

                        {pdfDoc ? (
                          <div className="grid max-h-96 grid-cols-2 gap-3 overflow-y-auto rounded-xl border border-line p-3 sm:grid-cols-4 md:grid-cols-5 dark:border-night-700">
                            {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                              <PageThumbnail
                                key={n}
                                pdf={pdfDoc}
                                pageNumber={n}
                                selected={selected.has(n)}
                                onToggle={() => togglePage(n)}
                              />
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-ink-400 dark:text-slate-500">
                            Previews are not shown for this document size — use the range field or "Select all" above.
                          </p>
                        )}
                      </div>
                    )}

                    {mode === 'ranges' && (
                      <div className="space-y-3">
                        {ranges.map((r, i) => {
                          const s = parseInt(r.start, 10);
                          const e = parseInt(r.end, 10);
                          const invalid =
                            !Number.isFinite(s) || !Number.isFinite(e) || s < 1 || s > e || e > pageCount;
                          return (
                            <div key={r.id} className="flex items-center gap-2">
                              <span className="w-24 shrink-0 text-xs font-medium text-ink-500 dark:text-slate-400">
                                Document {i + 1}
                              </span>
                              <input
                                type="number"
                                min={1}
                                max={pageCount}
                                value={r.start}
                                onChange={(ev) => setRanges((prev) => prev.map((x) => (x.id === r.id ? { ...x, start: ev.target.value } : x)))}
                                className="w-20 rounded-lg border border-line bg-white px-2.5 py-2 text-sm text-ink-900 outline-none focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white"
                                aria-label={`Document ${i + 1} start page`}
                              />
                              <span className="text-ink-400 dark:text-slate-500">–</span>
                              <input
                                type="number"
                                min={1}
                                max={pageCount}
                                value={r.end}
                                onChange={(ev) => setRanges((prev) => prev.map((x) => (x.id === r.id ? { ...x, end: ev.target.value } : x)))}
                                className="w-20 rounded-lg border border-line bg-white px-2.5 py-2 text-sm text-ink-900 outline-none focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white"
                                aria-label={`Document ${i + 1} end page`}
                              />
                              {ranges.length > 1 && (
                                <button
                                  onClick={() => setRanges((prev) => prev.filter((x) => x.id !== r.id))}
                                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                                  aria-label={`Remove document ${i + 1}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                              {invalid && (
                                <span className="text-xs text-red-600 dark:text-red-400">invalid</span>
                              )}
                            </div>
                          );
                        })}
                        <button
                          onClick={() => setRanges((prev) => [...prev, { id: `r-${Date.now()}`, start: '1', end: '1' }])}
                          className="btn-secondary !px-3.5 !py-2 text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add range
                        </button>
                        {ranges.length > 1 && !validatedRanges && (
                          <p className="text-xs text-red-600 dark:text-red-400">
                            Check the ranges: start must not exceed end, pages must be between 1 and {pageCount}, and ranges must not overlap.
                          </p>
                        )}
                      </div>
                    )}

                    {mode === 'single' && (
                      <p className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-ink-500 dark:border-night-700 dark:bg-night-800 dark:text-slate-400">
                        This will generate {pageCount} separate PDF file{pageCount === 1 ? '' : 's'} — one per page
                        {pageCount > 20 ? '. For very large documents, generation may take a moment.' : '.'}
                      </p>
                    )}

                    <button onClick={split} disabled={!canSplit} className="btn-primary w-full sm:w-auto">
                      <Play className="h-4 w-4" />
                      Split PDF
                    </button>
                    {mode === 'pages' && selectedPages.length === 0 && (
                      <p className="text-xs text-ink-400 dark:text-slate-500">Select at least one page to continue.</p>
                    )}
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
