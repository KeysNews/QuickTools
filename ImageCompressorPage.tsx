import { useCallback, useState } from 'react';
import { Play, Trash2, Download, Loader2, CheckCircle2, XCircle, Archive } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import { isSupportedImage, baseName, triggerDownload } from '@/lib/files';
import type { Tool } from '@/data/tools';

type Level = 'low' | 'recommended' | 'high';
type OutputFormat = 'original' | 'jpeg' | 'png' | 'webp';
type ResizeMode = 'none' | 'dimensions' | 'percent';

interface ImageItem {
  id: string;
  file: File;
  url: string;
  width: number;
  height: number;
}

interface CompressOutcome {
  item: ImageItem;
  status: 'done' | 'error' | 'skipped';
  message?: string;
  outUrl?: string;
  outBlob?: Blob;
  outSize?: number;
  outWidth?: number;
  outHeight?: number;
  outFormat?: string;
  reduction?: number;
}

const LEVEL_QUALITY: Record<Level, number> = { low: 0.92, recommended: 0.8, high: 0.55 };

const faqs: ToolFAQEntry[] = [
  {
    question: 'Why did my PNG get bigger instead of smaller?',
    answer:
      'PNG uses lossless compression, so re-encoding a PNG can produce a file of the same size or slightly larger — especially for already-optimized images. For real size reductions on photos, choose JPG or WebP output.',
  },
  {
    question: 'What happens to transparent areas?',
    answer:
      'Transparency is preserved when the output is PNG or WebP. If you convert a transparent image to JPG, the transparent areas are flattened onto the background colour you choose, because JPG does not support transparency.',
  },
  {
    question: 'Does the quality slider always reduce the size?',
    answer:
      'No. For JPG and WebP, lower quality usually produces smaller files. For PNG the slider has little effect because PNG is lossless. The tool always shows the real measured result.',
  },
  {
    question: 'Are my images uploaded anywhere?',
    answer: 'No. Compression runs entirely in your browser — images never leave your device.',
  },
];

function outputMime(format: OutputFormat, originalType: string): string {
  if (format === 'original') return originalType === 'image/png' ? 'image/png' : originalType === 'image/webp' ? 'image/webp' : 'image/jpeg';
  return `image/${format}`;
}

export function ImageCompressorPage({ tool }: { tool: Tool }) {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [level, setLevel] = useState<Level>('recommended');
  const [format, setFormat] = useState<OutputFormat>('original');
  const [quality, setQuality] = useState(80);
  const [resizeMode, setResizeMode] = useState<ResizeMode>('none');
  const [resizeWidth, setResizeWidth] = useState('');
  const [resizeHeight, setResizeHeight] = useState('');
  const [resizePercent, setResizePercent] = useState('50');
  const [keepRatio, setKeepRatio] = useState(true);
  const [background, setBackground] = useState('#ffffff');
  const [compressing, setCompressing] = useState(false);
  const [currentFile, setCurrentFile] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<CompressOutcome[]>([]);
  const [zipping, setZipping] = useState(false);

  const addFiles = useCallback((files: File[]) => {
    setError(null);
    setOutcomes([]);
    const valid: File[] = [];
    let rejected = 0;
    for (const f of files) {
      if (isSupportedImage(f)) valid.push(f);
      else rejected++;
    }
    if (rejected > 0) {
      setError(`${rejected} file${rejected === 1 ? ' was' : 's were'} skipped — only JPG, PNG and WebP images are supported.`);
    }
    if (valid.length === 0) return;

    for (const file of valid) {
      const url = URL.createObjectURL(file);
      const id = `${file.name}-${file.size}-${Date.now()}-${Math.random()}`;
      const img = new Image();
      img.onload = () => {
        setImages((prev) => [...prev, { id, file, url, width: img.naturalWidth, height: img.naturalHeight }]);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setError(`"${file.name}" could not be read as an image and was skipped.`);
      };
      img.src = url;
    }
  }, []);

  const removeImage = useCallback((id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((i) => i.id !== id);
    });
    setOutcomes([]);
  }, []);

  const clearAll = useCallback(() => {
    setImages((prev) => {
      prev.forEach((i) => URL.revokeObjectURL(i.url));
      return [];
    });
    setOutcomes([]);
    setError(null);
  }, []);

  const compressAll = useCallback(async () => {
    if (images.length === 0 || compressing) return;
    setCompressing(true);
    setError(null);
    setOutcomes([]);

    const targetQuality = level === 'low' ? quality / 100 : LEVEL_QUALITY[level];
    const useSlider = level !== 'low' && (format === 'jpeg' || format === 'webp' || (format === 'original' && images.every((i) => i.file.type !== 'image/png')));

    const results: CompressOutcome[] = [];

    for (let i = 0; i < images.length; i++) {
      const item = images[i];
      setCurrentFile(item.file.name);

      try {
        const bitmap = await createImageBitmap(item.file);
        let w = bitmap.width;
        let h = bitmap.height;

        // Apply optional resizing.
        if (resizeMode === 'percent') {
          const pct = Math.min(200, Math.max(1, Number(resizePercent) || 100)) / 100;
          if (pct < 1 || !Number.isFinite(pct)) {
            w = Math.round(w * pct);
            h = Math.round(h * pct);
          }
        } else if (resizeMode === 'dimensions') {
          const targetW = parseInt(resizeWidth, 10);
          const targetH = parseInt(resizeHeight, 10);
          if (keepRatio) {
            if (Number.isFinite(targetW) && targetW > 0 && targetW < w) {
              h = Math.round((targetW / w) * h);
              w = targetW;
            } else if (Number.isFinite(targetH) && targetH > 0 && targetH < h) {
              w = Math.round((targetH / h) * w);
              h = targetH;
            }
          } else {
            if (Number.isFinite(targetW) && targetW > 0) w = targetW;
            if (Number.isFinite(targetH) && targetH > 0) h = targetH;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Your browser could not create the drawing context.');

        const mime = outputMime(format, item.file.type);
        if (mime === 'image/jpeg') {
          ctx.fillStyle = background;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(bitmap, 0, 0, w, h);
        bitmap.close();

        const effQuality = useSlider ? targetQuality : level === 'high' ? 0.55 : level === 'recommended' ? 0.8 : 0.92;
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, mime, mime === 'image/png' ? undefined : effQuality)
        );
        canvas.width = 0;
        canvas.height = 0;

        if (!blob) throw new Error('Conversion failed.');
        const ext = mime.split('/')[1].replace('jpeg', 'jpg');
        const outName = `${baseName(item.file.name)}-compressed.${ext}`;
        const reduction = ((item.file.size - blob.size) / item.file.size) * 100;

        results.push({
          item,
          status: 'done',
          outBlob: blob,
          outUrl: URL.createObjectURL(blob),
          outSize: blob.size,
          outWidth: w,
          outHeight: h,
          outFormat: ext.toUpperCase(),
          reduction,
        });
      } catch (err) {
        results.push({
          item,
          status: 'error',
          message: err instanceof Error ? err.message : 'Compression failed for this image.',
        });
      }

      setOutcomes([...results]);
    }

    setCurrentFile('');
    setCompressing(false);
  }, [images, compressing, level, format, quality, resizeMode, resizeWidth, resizeHeight, resizePercent, keepRatio, background]);

  const downloadZip = useCallback(async () => {
    const done = outcomes.filter((o) => o.status === 'done' && o.outBlob);
    if (done.length === 0) return;
    setZipping(true);
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      for (const o of done) {
        zip.file(`${baseName(o.item.file.name)}-compressed.${o.outFormat?.toLowerCase()}`, await o.outBlob!.arrayBuffer());
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerDownload(URL.createObjectURL(zipBlob), 'compressed-images.zip');
    } catch {
      setError('Could not create the ZIP file. Try downloading each image individually.');
    } finally {
      setZipping(false);
    }
  }, [outcomes]);

  const downloadOne = useCallback((o: CompressOutcome) => {
    if (!o.outBlob || !o.outUrl) return;
    triggerDownload(o.outUrl, `${baseName(o.item.file.name)}-compressed.${o.outFormat?.toLowerCase()}`);
  }, []);

  const reset = useCallback(() => {
    outcomes.forEach((o) => o.outUrl && URL.revokeObjectURL(o.outUrl));
    setImages((prev) => {
      prev.forEach((i) => URL.revokeObjectURL(i.url));
      return [];
    });
    setOutcomes([]);
    setError(null);
  }, [outcomes]);

  const anyGrew = outcomes.some((o) => o.status === 'done' && (o.reduction ?? 0) <= 0);
  const selectClass =
    'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add one or more images — JPG, PNG and WebP are supported. Everything runs locally.',
        'Choose the compression level and output format. Use the quality slider for finer control with JPG/WebP.',
        'Optionally resize by dimensions or percentage. Aspect ratio is preserved by default and images are never upscaled automatically.',
        'Press "Compress Images", review the real before/after sizes, then download individually or as a ZIP.',
      ]}
      privacyNote="Your images are processed directly in your browser. They are not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {compressing ? (
              <div className="flex items-center gap-3 rounded-xl border border-primary-200 bg-primary-50 px-4 py-3 dark:border-primary-500/40 dark:bg-primary-600/10">
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary-600 dark:text-primary-400" />
                <p className="text-sm font-medium text-primary-800 dark:text-primary-300">
                  Compressing {currentFile}... ({outcomes.length + 1} of {images.length})
                </p>
              </div>
            ) : outcomes.length > 0 ? (
              <div className="space-y-4">
                <p className="text-sm font-semibold text-ink-900 dark:text-white">
                  {outcomes.filter((o) => o.status === 'done').length} of {outcomes.length} image{outcomes.length === 1 ? '' : 's'} processed
                </p>

                {anyGrew && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                    One or more images did not get smaller — this happens with already-optimized files or PNG output. The real measured sizes are shown below.
                  </div>
                )}

                <ul className="space-y-2">
                  {outcomes.map((o) => (
                    <li key={o.item.id} className="flex items-center gap-3 rounded-xl border border-line bg-white p-3 dark:border-night-700 dark:bg-night-800">
                      {o.status === 'done' && o.outUrl ? (
                        <img src={o.outUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-surface text-ink-300 dark:bg-night-700">
                          <XCircle className="h-5 w-5" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink-900 dark:text-white">{o.item.file.name}</p>
                        {o.status === 'done' ? (
                          <p className="text-xs text-ink-500 dark:text-slate-400">
                            {formatBytes(o.item.file.size)} → {formatBytes(o.outSize ?? 0)} ·{' '}
                            <span className={(o.reduction ?? 0) > 0 ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'font-semibold text-red-600 dark:text-red-400'}>
                              {(o.reduction ?? 0) > 0 ? `${o.reduction!.toFixed(1)}% smaller` : (o.reduction ?? 0) === 0 ? 'no change' : `${Math.abs(o.reduction!).toFixed(1)}% larger`}
                            </span>
                            {o.outWidth && ` · ${o.outWidth} × ${o.outHeight} · ${o.outFormat}`}
                          </p>
                        ) : (
                          <p className="text-xs text-red-600 dark:text-red-400">{o.message}</p>
                        )}
                      </div>
                      {o.status === 'done' && (
                        <button onClick={() => downloadOne(o)} className="btn-secondary shrink-0 !px-3 !py-2 text-xs">
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button onClick={downloadZip} disabled={zipping} className="btn-primary flex-1">
                    <Archive className="h-4 w-4" />
                    {zipping ? 'Preparing ZIP...' : 'Download All as ZIP'}
                  </button>
                  <button onClick={reset} className="btn-secondary flex-1">
                    Compress Another Batch
                  </button>
                </div>
              </div>
            ) : (
              <>
                {images.length === 0 ? (
                  <FileUploader
                    accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                    multiple
                    onFiles={addFiles}
                    label="Browse images"
                    hint="JPG, PNG and WebP are supported. Files stay on your device."
                  />
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-ink-900 dark:text-white">
                        {images.length} image{images.length === 1 ? '' : 's'} selected
                      </p>
                      <button onClick={clearAll} className="text-xs font-medium text-ink-400 transition-colors hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400">
                        Clear all
                      </button>
                    </div>

                    <ul className="space-y-2">
                      {images.map((img) => (
                        <li key={img.id} className="flex items-center gap-3 rounded-xl border border-line bg-white p-2.5 dark:border-night-700 dark:bg-night-800">
                          <img src={img.url} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-ink-900 dark:text-white">{img.file.name}</p>
                            <p className="text-xs text-ink-400 dark:text-slate-500">
                              {img.width} × {img.height} px · {formatBytes(img.file.size)}
                            </p>
                          </div>
                          <button
                            onClick={() => removeImage(img.id)}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                            aria-label={`Remove ${img.file.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>

                    <fieldset>
                      <legend className="text-sm font-semibold text-ink-900 dark:text-white">Compression level</legend>
                      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {(
                          [
                            { id: 'low', label: 'Low', hint: 'Prioritises visual quality' },
                            { id: 'recommended', label: 'Recommended', hint: 'Balanced quality and size' },
                            { id: 'high', label: 'High', hint: 'Prioritises smaller files' },
                          ] as Array<{ id: Level; label: string; hint: string }>
                        ).map((opt) => (
                          <label
                            key={opt.id}
                            className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                              level === opt.id
                                ? 'border-primary-500 bg-primary-50/60 dark:border-primary-500 dark:bg-primary-600/10'
                                : 'border-line hover:border-primary-300 dark:border-night-700 dark:hover:border-primary-500/40'
                            }`}
                          >
                            <input type="radio" name="level" checked={level === opt.id} onChange={() => setLevel(opt.id)} className="sr-only" />
                            <span className="block text-sm font-semibold text-ink-900 dark:text-white">{opt.label}</span>
                            <span className="mt-0.5 block text-xs text-ink-500 dark:text-slate-400">{opt.hint}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label>
                        <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Output format</span>
                        <select value={format} onChange={(e) => setFormat(e.target.value as OutputFormat)} className={selectClass}>
                          <option value="original">Original format</option>
                          <option value="jpeg">JPG — smaller, no transparency</option>
                          <option value="png">PNG — lossless, keeps transparency</option>
                          <option value="webp">WebP — modern, efficient</option>
                        </select>
                      </label>
                      <label>
                        <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">
                          Quality: {quality}%
                        </span>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          step={5}
                          value={quality}
                          onChange={(e) => setQuality(Number(e.target.value))}
                          className="mt-2 w-full accent-primary-600"
                          disabled={format === 'png'}
                        />
                        <span className="mt-1 block text-xs text-ink-400 dark:text-slate-500">
                          {format === 'png'
                            ? 'PNG is lossless — the slider has little effect on size.'
                            : format === 'jpeg' || format === 'webp' || format === 'original'
                              ? 'Applies to JPG and WebP output. Higher quality means larger files.'
                              : ''}
                        </span>
                      </label>
                    </div>

                    <fieldset className="rounded-xl border border-line p-4 dark:border-night-700">
                      <legend className="px-1 text-sm font-semibold text-ink-900 dark:text-white">Resize (optional)</legend>
                      <div className="flex flex-wrap gap-3">
                        {(
                          [
                            { id: 'none', label: 'Keep original size' },
                            { id: 'dimensions', label: 'Custom dimensions' },
                            { id: 'percent', label: 'By percentage' },
                          ] as Array<{ id: ResizeMode; label: string }>
                        ).map((opt) => (
                          <label key={opt.id} className="flex cursor-pointer items-center gap-2 text-sm text-ink-900 dark:text-slate-200">
                            <input type="radio" name="resize" checked={resizeMode === opt.id} onChange={() => setResizeMode(opt.id)} className="h-4 w-4 accent-primary-600" />
                            {opt.label}
                          </label>
                        ))}
                      </div>
                      {resizeMode === 'dimensions' && (
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                          <input type="number" min={1} value={resizeWidth} onChange={(e) => setResizeWidth(e.target.value)} placeholder="Width (px)" className="w-32 rounded-lg border border-line bg-white px-3 py-2 text-sm dark:border-night-700 dark:bg-night-800 dark:text-white" aria-label="Width in pixels" />
                          <input type="number" min={1} value={resizeHeight} onChange={(e) => setResizeHeight(e.target.value)} placeholder="Height (px)" className="w-32 rounded-lg border border-line bg-white px-3 py-2 text-sm dark:border-night-700 dark:bg-night-800 dark:text-white" aria-label="Height in pixels" />
                          <label className="flex items-center gap-2 text-xs text-ink-500 dark:text-slate-400">
                            <input type="checkbox" checked={keepRatio} onChange={(e) => setKeepRatio(e.target.checked)} className="h-3.5 w-3.5 accent-primary-600" />
                            Keep aspect ratio
                          </label>
                        </div>
                      )}
                      {resizeMode === 'percent' && (
                        <div className="mt-3">
                          <input type="number" min={1} max={100} value={resizePercent} onChange={(e) => setResizePercent(e.target.value)} className="w-24 rounded-lg border border-line bg-white px-3 py-2 text-sm dark:border-night-700 dark:bg-night-800 dark:text-white" aria-label="Resize percentage" />
                          <span className="ml-2 text-xs text-ink-400 dark:text-slate-500">% of original size (never upscales)</span>
                        </div>
                      )}
                    </fieldset>

                    {(format === 'jpeg' || (format === 'original' && images.some((i) => i.file.type !== 'image/png' && i.file.type !== 'image/webp'))) && (
                      <label className="flex items-center gap-3 text-sm">
                        <span className="text-ink-900 dark:text-slate-200">Background for transparency:</span>
                        <input type="color" value={background} onChange={(e) => setBackground(e.target.value)} className="h-8 w-12 cursor-pointer rounded border border-line dark:border-night-700" aria-label="Background colour" />
                        <span className="text-xs text-ink-400 dark:text-slate-500">Used when flattening transparent images to JPG.</span>
                      </label>
                    )}

                    <button onClick={compressAll} disabled={compressing || images.length === 0} className="btn-primary w-full sm:w-auto">
                      <Play className="h-4 w-4" />
                      Compress Images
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
