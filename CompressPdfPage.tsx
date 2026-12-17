import { useCallback, useMemo, useState } from 'react';
import { Play, Minimize2, FileDown, Download } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { FileList, type UploadedFileItem } from '@/components/tools/workspace/FileList';
import { ProcessingIndicator } from '@/components/tools/workspace/ProcessingIndicator';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import { compressPdf, type CompressionLevel, type CompressResult } from '@/lib/pdfCompress';
import type { Tool } from '@/data/tools';

const ACCEPT = 'application/pdf';

const LEVEL_OPTIONS: Array<{ id: CompressionLevel; label: string; description: string }> = [
  {
    id: 'low',
    label: 'Low Compression',
    description: 'Prioritises document quality. Applies conservative optimization — text stays selectable and vector graphics are untouched.',
  },
  {
    id: 'recommended',
    label: 'Recommended Compression',
    description: 'Balances file size and visual quality. Best choice for most documents.',
  },
  {
    id: 'high',
    label: 'High Compression',
    description: 'Prioritises reducing file size with stronger optimization. Warning: image quality may be noticeably reduced.',
  },
];

const faqs: ToolFAQEntry[] = [
  {
    question: 'How much smaller will my PDF be?',
    answer:
      'It depends entirely on the file. PDFs that already contain optimized images may see little or no reduction — the tool always shows the real measured result, even when the file ends up the same size or slightly larger.',
  },
  {
    question: 'Will my text stay selectable?',
    answer:
      'When the structural strategy is used, yes — text and vectors are preserved exactly. When image rasterization is used, pages become images and text is no longer selectable. The result always tells you which strategy was applied.',
  },
  {
    question: 'What is the difference between the compression levels?',
    answer:
      'Low applies only conservative, lossless-style optimization. Recommended and High progressively apply stronger image re-encoding (when image rasterization is enabled), trading some image quality for smaller files.',
  },
  {
    question: 'Are my files uploaded anywhere?',
    answer:
      'No. All compression runs locally in your browser. Your PDF is never sent to any server.',
  },
];

interface FileState {
  item: UploadedFileItem;
  pageCount: number | null;
  inspectError: string | null;
}

export function CompressPdfPage({ tool }: { tool: Tool }) {
  const [fileState, setFileState] = useState<FileState | null>(null);
  const [level, setLevel] = useState<CompressionLevel>('recommended');
  const [allowRaster, setAllowRaster] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [progressStage, setProgressStage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompressResult | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);

  const addFiles = useCallback((files: File[]) => {
    setError(null);
    setResult(null);
    const pdf = files.find((f) => f.type === ACCEPT || f.name.toLowerCase().endsWith('.pdf'));
    if (!pdf) {
      setError('Only PDF files are supported. Please select a valid PDF document.');
      return;
    }
    const item: UploadedFileItem = { id: `${pdf.name}-${pdf.size}-${Date.now()}`, file: pdf };
    setFileState({ item, pageCount: null, inspectError: null });
    // Inspect page count asynchronously.
    import('@/lib/pdfCompress').then(({ countPdfPages }) =>
      countPdfPages(pdf)
        .then((pageCount) => setFileState((prev) => (prev && prev.item.id === item.id ? { ...prev, pageCount } : prev)))
        .catch(() =>
          setFileState((prev) => (prev && prev.item.id === item.id ? { ...prev, inspectError: 'Could not read page count — the file may be corrupted.' } : prev))
        )
    );
  }, []);

  const removeFile = useCallback(() => {
    setFileState(null);
    setResult(null);
    setError(null);
  }, []);

  const compress = useCallback(async () => {
    if (!fileState || compressing) return;
    setCompressing(true);
    setError(null);
    setResult(null);
    setProgress(0);
    setProgressStage('Reading document...');

    try {
      const res = await compressPdf(fileState.item.file, level, allowRaster, (value, stage) => {
        setProgress(value);
        setProgressStage(stage);
      });
      if (resultUrl) URL.revokeObjectURL(resultUrl);
      setResult(res);
      setResultUrl(URL.createObjectURL(res.blob));
      if (res.compressedSize >= res.originalSize) {
        setError(
          'This PDF is already well optimized. The processed file was not smaller than the original — no download was forced. Try "Recommended" or "High" with image rasterization for image-heavy documents.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while compressing. Please try again.');
    } finally {
      setCompressing(false);
      setProgress(null);
      setProgressStage('');
    }
  }, [fileState, compressing, level, allowRaster, resultUrl]);

  const download = useCallback(() => {
    if (!result || !resultUrl) return;
    const link = document.createElement('a');
    link.href = resultUrl;
    const base = result.fileName.replace(/\.pdf$/i, '');
    link.download = `${base}-compressed.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, [result, resultUrl]);

  const reset = useCallback(() => {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setFileState(null);
    setResult(null);
    setResultUrl(null);
    setError(null);
    setAllowRaster(false);
  }, [resultUrl]);

  const disabled = !fileState || compressing;
  const singleFile = useMemo(() => fileState ? [fileState.item] : [], [fileState]);

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add a PDF using the upload area — drag and drop or click to browse. Only valid PDF files are accepted.',
        'Choose a compression level. "Recommended" suits most documents; enable image rasterization for image-heavy PDFs (text will become non-selectable).',
        'Press "Compress PDF". Everything runs locally in your browser.',
        'Compare the real original and compressed sizes, then download the result or start a new operation.',
      ]}
      privacyNote="Your PDF files are processed directly in your browser. They are not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {compressing ? (
              <ProcessingIndicator
                message={progressStage || 'Compressing PDF...'}
                progress={progress != null ? progress : undefined}
              />
            ) : result ? (
              <div className="space-y-5">
                <div className="rounded-2xl border border-line bg-surface p-5 dark:border-night-700 dark:bg-night-800">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-ink-900 dark:text-white">Compression result</p>
                    <span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-700 dark:bg-primary-600/10 dark:text-primary-400">
                      {LEVEL_OPTIONS.find((l) => l.id === result.level)?.label}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-xl bg-white p-4 text-center dark:bg-night-700">
                      <p className="text-xs font-medium uppercase tracking-wide text-ink-400 dark:text-slate-500">Original</p>
                      <p className="mt-1 text-lg font-bold text-ink-900 dark:text-white">{formatBytes(result.originalSize)}</p>
                    </div>
                    <div className="rounded-xl bg-white p-4 text-center dark:bg-night-700">
                      <p className="text-xs font-medium uppercase tracking-wide text-ink-400 dark:text-slate-500">Compressed</p>
                      <p className="mt-1 text-lg font-bold text-ink-900 dark:text-white">{formatBytes(result.compressedSize)}</p>
                    </div>
                    <div className="rounded-xl bg-white p-4 text-center dark:bg-night-700">
                      <p className="text-xs font-medium uppercase tracking-wide text-ink-400 dark:text-slate-500">Difference</p>
                      <p
                        className={`mt-1 text-lg font-bold ${
                          result.reduction > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : result.reduction < 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-ink-500 dark:text-slate-400'
                        }`}
                      >
                        {result.reduction > 0 ? '-' : ''}
                        {formatBytes(Math.abs(result.originalSize - result.compressedSize))}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col items-center gap-1 rounded-xl px-4 py-3 text-center">
                    {result.reduction > 0 ? (
                      <>
                        <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                          {result.reduction.toFixed(1)}% smaller
                        </p>
                        <p className="text-xs text-ink-400 dark:text-slate-500">
                          Strategy used: {result.strategy === 'rasterized' ? 'image rasterization' : 'structural optimization'} —
                          {result.strategy === 'rasterized' && ' text is no longer selectable in this output.'}
                        </p>
                      </>
                    ) : result.reduction === 0 ? (
                      <p className="text-sm font-medium text-ink-500 dark:text-slate-400">
                        The file size stayed the same. No reduction was achieved.
                      </p>
                    ) : (
                      <p className="text-sm font-medium text-red-600 dark:text-red-400">
                        The processed file came out {Math.abs(result.reduction).toFixed(1)}% larger. No size reduction was
                        achieved — this PDF was already well optimized.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button onClick={download} className="btn-primary flex-1" disabled={result.compressedSize >= result.originalSize}>
                    <Download className="h-4 w-4" />
                    Download Compressed PDF
                  </button>
                  <button onClick={reset} className="btn-secondary flex-1">
                    Compress Another PDF
                  </button>
                </div>

                {result.compressedSize >= result.originalSize && (
                  <p className="text-center text-xs text-ink-400 dark:text-slate-500">
                    Download is disabled because the processed file is not smaller than the original.
                  </p>
                )}
              </div>
            ) : (
              <>
                {!fileState && (
                  <FileUploader
                    accept={ACCEPT}
                    onFiles={addFiles}
                    label="Browse PDFs"
                    hint="Only PDF files are accepted. Files stay on your device."
                  />
                )}

                {fileState && (
                  <>
                    <FileList
                      items={singleFile}
                      onRemove={removeFile}
                      onClearAll={removeFile}
                      accept={ACCEPT}
                    />
                    {fileState.inspectError && (
                      <p className="text-xs text-amber-600 dark:text-amber-400">{fileState.inspectError}</p>
                    )}
                    {fileState.pageCount != null && (
                      <p className="text-xs text-ink-400 dark:text-slate-500">
                        {fileState.pageCount} page{fileState.pageCount === 1 ? '' : 's'} detected.
                      </p>
                    )}
                  </>
                )}

                <fieldset>
                  <legend className="text-sm font-semibold text-ink-900 dark:text-white">Compression level</legend>
                  <div className="mt-3 space-y-2.5">
                    {LEVEL_OPTIONS.map((opt) => (
                      <label
                        key={opt.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                          level === opt.id
                            ? 'border-primary-500 bg-primary-50/60 dark:border-primary-500 dark:bg-primary-600/10'
                            : 'border-line hover:border-primary-300 dark:border-night-700 dark:hover:border-primary-500/40'
                        }`}
                      >
                        <input
                          type="radio"
                          name="compression-level"
                          value={opt.id}
                          checked={level === opt.id}
                          onChange={() => setLevel(opt.id)}
                          className="mt-0.5 h-4 w-4 accent-primary-600"
                        />
                        <span>
                          <span className="block text-sm font-semibold text-ink-900 dark:text-white">{opt.label}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-ink-500 dark:text-slate-400">
                            {opt.description}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4 dark:border-night-700">
                  <input
                    type="checkbox"
                    checked={allowRaster}
                    onChange={(e) => setAllowRaster(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-primary-600"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-ink-900 dark:text-white">
                      Allow image rasterization (for image-heavy PDFs)
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-ink-500 dark:text-slate-400">
                      Converts each page to an image to achieve real size reductions. Trade-off: text becomes
                      non-selectable and sharpness may drop on zoom. Never applied without your explicit consent.
                    </span>
                  </span>
                </label>

                <div className="flex flex-col gap-2">
                  <button onClick={compress} disabled={disabled} className="btn-primary w-full sm:w-auto">
                    <Play className="h-4 w-4" />
                    Compress PDF
                  </button>
                  {!fileState && (
                    <p className="text-xs text-ink-400 dark:text-slate-500">Select a PDF to begin.</p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      }
    />
  );
}
