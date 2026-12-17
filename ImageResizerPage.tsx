import { useCallback, useState } from 'react';
import { Play, Trash2, Download, Loader2, XCircle, Archive } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import { isSupportedImage, baseName, triggerDownload } from '@/lib/files';
import type { Tool } from '@/data/tools';

type ResizeMode = 'dimensions' | 'percent' | 'preset';
type FitMode = 'maintain' | 'stretch' | 'fit' | 'fill';
type OutputFormat = 'original' | 'jpeg' | 'png' | 'webp';

interface ImageItem {
  id: string;
  file: File;
  url: string;
  width: number;
  height: number;
}

interface ResizeOutcome {
  item: ImageItem;
  status: 'done' | 'error';
  message?: string;
  outUrl?: string;
  outBlob?: Blob;
  outSize?: number;
  outWidth?: number;
  outHeight?: number;
  outFormat?: string;
  sizeChange?: number;
}

const PRESETS: Array<{ label: string; w: number; h: number }> = [
  { label: '320 × 240', w: 320, h: 240 },
  { label: '640 × 480', w: 640, h: 480 },
  { label: '800 × 600', w: 800, h: 600 },
  { label: '1024 × 768', w: 1024, h: 768 },
  { label: '1280 × 720', w: 1280, h: 720 },
  { label: '1920 × 1080', w: 1920, h: 1080 },
  { label: '1080 × 1080', w: 1080, h: 1080 },
  { label: '1080 × 1350', w: 1080, h: 1350 },
];

const MAX_DIMENSION = 8000;

const faqs: ToolFAQEntry[] = [
  {
    question: 'What is the difference between the resize modes?',
    answer:
      'Maintain aspect ratio keeps proportions and fits within your target. Stretch forces the exact dimensions, possibly distorting the image. Fit shrinks the image to fit inside the target with no distortion. Fill covers the whole target by cropping edges as needed — a preview shows what will be cropped.',
  },
  {
    question: 'Will enlarging an image reduce its quality?',
    answer:
      'Yes. Upscaling adds pixels the original never had, which can look soft or blurry. The tool warns you before doing it and only upscales when you explicitly choose a size larger than the original.',
  },
  {
    question: 'Does resizing always make the file smaller?',
    answer:
      'No. Shrinking dimensions usually reduces file size, but converting to PNG or upscaling can increase it. The real measured result is always shown.',
  },
  {
    question: 'Are my images uploaded anywhere?',
    answer: 'No. All resizing runs locally in your browser — images never leave your device.',
  },
];

function outputMime(format: OutputFormat, originalType: string): string {
  if (format === 'original')
    return originalType === 'image/png' ? 'image/png' : originalType === 'image/webp' ? 'image/webp' : 'image/jpeg';
  return `image/${format}`;
}

export function ImageResizerPage({ tool }: { tool: Tool }) {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [mode, setMode] = useState<ResizeMode>('dimensions');
  const [fitMode, setFitMode] = useState<FitMode>('maintain');
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [lockRatio, setLockRatio] = useState(true);
  const [percent, setPercent] = useState('50');
  const [preset, setPreset] = useState(PRESETS[4]);
  const [format, setFormat] = useState<OutputFormat>('original');
  const [quality, setQuality] = useState(90);
  const [background, setBackground] = useState('#ffffff');
  const [processing, setProcessing] = useState(false);
  const [currentFile, setCurrentFile] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<ResizeOutcome[]>([]);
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

  const firstImage = images[0];
  const parsedW = parseInt(width, 10);
  const parsedH = parseInt(height, 10);
  const percentNum = Number(percent);
  const hasUpscale =
    (mode === 'dimensions' &&
      ((Number.isFinite(parsedW) && firstImage && parsedW > firstImage.width) ||
        (Number.isFinite(parsedH) && firstImage && parsedH > firstImage.height))) ||
    (mode === 'percent' && Number.isFinite(percentNum) && percentNum > 100) ||
    (mode === 'preset' && firstImage != null && preset.w > firstImage.width && preset.h > firstImage.height);

  const computedPreview = (() => {
    if (!firstImage) return null;
    if (mode === 'percent') {
      const p = Number.isFinite(percentNum) ? percentNum / 100 : 1;
      return { w: Math.max(1, Math.round(firstImage.width * p)), h: Math.max(1, Math.round(firstImage.height * p)) };
    }
    if (mode === 'preset') return { w: preset.w, h: preset.h };
    if (!Number.isFinite(parsedW) && !Number.isFinite(parsedH)) return null;
    if (lockRatio && Number.isFinite(parsedW) && !Number.isFinite(parsedH)) {
      return { w: parsedW, h: Math.round((parsedW / firstImage.width) * firstImage.height) };
    }
    if (lockRatio && Number.isFinite(parsedH) && !Number.isFinite(parsedW)) {
      return { w: Math.round((parsedH / firstImage.height) * firstImage.width), h: parsedH };
    }
    return {
      w: Number.isFinite(parsedW) ? parsedW : firstImage.width,
      h: Number.isFinite(parsedH) ? parsedH : firstImage.height,
    };
  })();

  const invalidInput =
    (mode === 'dimensions' && !Number.isFinite(parsedW) && !Number.isFinite(parsedH)) ||
    (mode === 'dimensions' && (parsedW < 0 || parsedH < 0 || parsedW > MAX_DIMENSION || parsedH > MAX_DIMENSION)) ||
    (mode === 'percent' && (!Number.isFinite(percentNum) || percentNum <= 0 || percentNum > 400));

  const resizeAll = useCallback(async () => {
    if (images.length === 0 || processing || invalidInput) return;
    setProcessing(true);
    setError(null);
    setOutcomes([]);
    const results: ResizeOutcome[] = [];

    for (let i = 0; i < images.length; i++) {
      const item = images[i];
      setCurrentFile(item.file.name);
      try {
        const bitmap = await createImageBitmap(item.file, { imageOrientation: 'from-image' });
        const origW = bitmap.width;
        const origH = bitmap.height;

        // Determine target box.
        let tw: number;
        let th: number;
        if (mode === 'percent') {
          const p = percentNum / 100;
          tw = Math.max(1, Math.round(origW * p));
          th = Math.max(1, Math.round(origH * p));
        } else if (mode === 'preset') {
          tw = preset.w;
          th = preset.h;
        } else {
          tw = Number.isFinite(parsedW) ? parsedW : origW;
          th = Number.isFinite(parsedH) ? parsedH : origH;
          if (lockRatio) {
            if (Number.isFinite(parsedW) && !Number.isFinite(parsedH)) {
              th = Math.round((parsedW / origW) * origH);
            } else if (Number.isFinite(parsedH) && !Number.isFinite(parsedW)) {
              tw = Math.round((parsedH / origH) * origW);
            }
          }
        }

        const mime = outputMime(format, item.file.type);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Your browser could not create the drawing context.');

        let drawX = 0;
        let drawY = 0;
        let drawW = tw;
        let drawH = th;

        if (fitMode === 'maintain') {
          const s = Math.min(tw / origW, th / origH);
          drawW = Math.max(1, Math.round(origW * s));
          drawH = Math.max(1, Math.round(origH * s));
          canvas.width = drawW;
          canvas.height = drawH;
        } else if (fitMode === 'stretch') {
          canvas.width = tw;
          canvas.height = th;
        } else if (fitMode === 'fit') {
          const s = Math.min(tw / origW, th / origH);
          drawW = Math.max(1, Math.round(origW * s));
          drawH = Math.max(1, Math.round(origH * s));
          canvas.width = tw;
          canvas.height = th;
          drawX = Math.round((tw - drawW) / 2);
          drawY = Math.round((th - drawH) / 2);
        } else {
          // fill: cover the target, crop overflow via drawImage source clipping
          canvas.width = tw;
          canvas.height = th;
          const s = Math.max(tw / origW, th / origH);
          drawW = Math.round(origW * s);
          drawH = Math.round(origH * s);
          drawX = Math.round((tw - drawW) / 2);
          drawY = Math.round((th - drawH) / 2);
        }

        if (mime === 'image/jpeg') {
          ctx.fillStyle = background;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(bitmap, drawX, drawY, drawW, drawH);
        bitmap.close();

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, mime, mime === 'image/png' ? undefined : quality / 100)
        );
        const finalW = canvas.width;
        const finalH = canvas.height;
        canvas.width = 0;
        canvas.height = 0;
        if (!blob) throw new Error('Conversion failed.');
        const ext = mime.split('/')[1].replace('jpeg', 'jpg');
        const sizeChange = ((item.file.size - blob.size) / item.file.size) * 100;

        results.push({
          item,
          status: 'done',
          outBlob: blob,
          outUrl: URL.createObjectURL(blob),
          outSize: blob.size,
          outWidth: finalW || tw,
          outHeight: finalH || th,
          outFormat: ext.toUpperCase(),
          sizeChange,
        });
      } catch (err) {
        results.push({
          item,
          status: 'error',
          message: err instanceof Error ? err.message : 'Resizing failed for this image.',
        });
      }
      setOutcomes([...results]);
    }

    setCurrentFile('');
    setProcessing(false);
  }, [images, processing, mode, fitMode, parsedW, parsedH, lockRatio, percentNum, preset, format, quality, background, invalidInput]);

  const downloadZip = useCallback(async () => {
    const done = outcomes.filter((o) => o.status === 'done' && o.outBlob);
    if (done.length === 0) return;
    setZipping(true);
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      const used = new Map<string, number>();
      for (const o of done) {
        let name = `${baseName(o.item.file.name)}-${o.outWidth}x${o.outHeight}.${(o.outFormat ?? 'jpg').toLowerCase()}`;
        const count = used.get(name) ?? 0;
        if (count > 0) name = `${baseName(o.item.file.name)}-${count}-${o.outWidth}x${o.outHeight}.${(o.outFormat ?? 'jpg').toLowerCase()}`;
        used.set(name, count + 1);
        if (o.outBlob) zip.file(name, await o.outBlob.arrayBuffer());
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerDownload(URL.createObjectURL(zipBlob), 'resized-images.zip');
    } catch {
      setError('Could not create the ZIP file. Try downloading each image individually.');
    } finally {
      setZipping(false);
    }
  }, [outcomes]);

  const downloadOne = useCallback((o: ResizeOutcome) => {
    if (!o.outUrl) return;
    triggerDownload(o.outUrl, `${baseName(o.item.file.name)}-${o.outWidth}x${o.outHeight}.${(o.outFormat ?? 'jpg').toLowerCase()}`);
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

  const anyGrew = outcomes.some((o) => o.status === 'done' && (o.sizeChange ?? 0) > 0);
  const selectClass =
    'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';
  const inputClass =
    'rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink-900 outline-none focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add one or more images — JPG, PNG and WebP are supported. Everything runs locally in your browser.',
        'Choose how to resize: custom dimensions, a percentage, or a practical preset like 1920 × 1080.',
        'Pick how the image fits the target — keep proportions, stretch, fit inside, or fill with cropping.',
        'Press "Resize Images", check the real dimensions and sizes, then download individually or as a ZIP.',
      ]}
      privacyNote="Your images are processed directly in your browser. They are not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {processing ? (
              <div className="flex items-center gap-3 rounded-xl border border-primary-200 bg-primary-50 px-4 py-3 dark:border-primary-500/40 dark:bg-primary-600/10">
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary-600 dark:text-primary-400" />
                <p className="text-sm font-medium text-primary-800 dark:text-primary-300">
                  Resizing {currentFile}... ({outcomes.length + 1} of {images.length})
                </p>
              </div>
            ) : outcomes.length > 0 ? (
              <div className="space-y-4">
                <p className="text-sm font-semibold text-ink-900 dark:text-white">
                  {outcomes.filter((o) => o.status === 'done').length} of {outcomes.length} image{outcomes.length === 1 ? '' : 's'} resized
                </p>
                {anyGrew && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                    One or more files ended up larger than the original — this can happen with PNG output or upscaling. Real sizes are shown below.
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
                            {o.item.width} × {o.item.height} → {o.outWidth} × {o.outHeight} · {formatBytes(o.item.file.size)} → {formatBytes(o.outSize ?? 0)} · {o.outFormat}
                          </p>
                        ) : (
                          <p className="text-xs text-red-600 dark:text-red-400">{o.message}</p>
                        )}
                      </div>
                      {o.status === 'done' && (
                        <button onClick={() => downloadOne(o)} className="btn-secondary shrink-0 !px-3 !py-2 text-xs" aria-label={`Download resized ${o.item.file.name}`}>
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
                    Resize Another Batch
                  </button>
                </div>
              </div>
            ) : (
              <>
                {images.length === 0 ? (
                  <FileUploader accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" multiple onFiles={addFiles} label="Browse images" hint="JPG, PNG and WebP are supported. Files stay on your device." />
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
                          <button onClick={() => removeImage(img.id)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/10 dark:hover:text-red-400" aria-label={`Remove ${img.file.name}`}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>

                    <fieldset>
                      <legend className="text-sm font-semibold text-ink-900 dark:text-white">Resize by</legend>
                      <div className="mt-3 flex flex-wrap gap-4">
                        {(
                          [
                            { id: 'dimensions', label: 'Custom dimensions' },
                            { id: 'percent', label: 'Percentage' },
                            { id: 'preset', label: 'Presets' },
                          ] as Array<{ id: ResizeMode; label: string }>
                        ).map((opt) => (
                          <label key={opt.id} className="flex cursor-pointer items-center gap-2 text-sm text-ink-900 dark:text-slate-200">
                            <input type="radio" name="rmode" checked={mode === opt.id} onChange={() => setMode(opt.id)} className="h-4 w-4 accent-primary-600" />
                            {opt.label}
                          </label>
                        ))}
                      </div>

                      {mode === 'dimensions' && (
                        <div className="mt-3 space-y-3">
                          <div className="flex flex-wrap items-center gap-3">
                            <input type="number" min={1} max={MAX_DIMENSION} value={width} onChange={(e) => setWidth(e.target.value)} placeholder="Width (px)" className={`${inputClass} w-32`} aria-label="Width in pixels" />
                            <span className="text-ink-400 dark:text-slate-500">×</span>
                            <input type="number" min={1} max={MAX_DIMENSION} value={height} onChange={(e) => setHeight(e.target.value)} placeholder="Height (px)" className={`${inputClass} w-32`} aria-label="Height in pixels" />
                            <label className="flex items-center gap-2 text-xs text-ink-500 dark:text-slate-400">
                              <input type="checkbox" checked={lockRatio} onChange={(e) => setLockRatio(e.target.checked)} className="h-3.5 w-3.5 accent-primary-600" />
                              Lock aspect ratio
                            </label>
                          </div>
                          {computedPreview && (
                            <p className="text-xs text-ink-400 dark:text-slate-500">
                              Result: {computedPreview.w} × {computedPreview.h} px
                              {lockRatio && (Number.isFinite(parsedW) ? !Number.isFinite(parsedH) : Number.isFinite(parsedH)) && ' (calculated from aspect ratio)'}
                            </p>
                          )}
                        </div>
                      )}

                      {mode === 'percent' && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {[25, 50, 75, 100, 150, 200].map((p) => (
                            <button key={p} onClick={() => setPercent(String(p))} className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${Number(percent) === p ? 'bg-primary-600 text-white' : 'border border-line bg-white text-ink-600 hover:border-primary-300 dark:border-night-700 dark:bg-night-800 dark:text-slate-300'}`}>
                              {p}%
                            </button>
                          ))}
                          <input type="number" min={1} max={400} value={percent} onChange={(e) => setPercent(e.target.value)} className={`${inputClass} w-24`} aria-label="Custom percentage" />
                        </div>
                      )}

                      {mode === 'preset' && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {PRESETS.map((p) => (
                            <button key={p.label} onClick={() => setPreset(p)} className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${preset.label === p.label ? 'bg-primary-600 text-white' : 'border border-line bg-white text-ink-600 hover:border-primary-300 dark:border-night-700 dark:bg-night-800 dark:text-slate-300'}`}>
                              {p.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </fieldset>

                    {hasUpscale && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                        Upscaling warning: one or more targets are larger than the original. Enlarged images may look soft or blurry because new pixels are invented.
                      </div>
                    )}
                    {invalidInput && (
                      <p className="text-xs text-red-600 dark:text-red-400">
                        Enter valid dimensions between 1 and {MAX_DIMENSION} pixels (or a percentage between 1 and 400).
                      </p>
                    )}

                    <label className="block">
                      <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">How the image fits the target</span>
                      <select value={fitMode} onChange={(e) => setFitMode(e.target.value as FitMode)} className={selectClass}>
                        <option value="maintain">Maintain aspect ratio (no distortion)</option>
                        <option value="stretch">Stretch to exact dimensions (may distort)</option>
                        <option value="fit">Fit inside target (transparent/padded edges)</option>
                        <option value="fill">Fill target with cropping</option>
                      </select>
                      <span className="mt-1 block text-xs text-ink-400 dark:text-slate-500">
                        "Fill" crops edges to cover the whole target — never distorts silently.
                      </span>
                    </label>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label>
                        <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Output format</span>
                        <select value={format} onChange={(e) => setFormat(e.target.value as OutputFormat)} className={selectClass}>
                          <option value="original">Original format</option>
                          <option value="jpeg">JPG — no transparency</option>
                          <option value="png">PNG — keeps transparency</option>
                          <option value="webp">WebP — modern, efficient</option>
                        </select>
                      </label>
                      <label>
                        <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Quality: {quality}%</span>
                        <input type="range" min={10} max={100} step={5} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="mt-2 w-full accent-primary-600" disabled={format === 'png'} />
                        <span className="mt-1 block text-xs text-ink-400 dark:text-slate-500">
                          {format === 'png' ? 'PNG is lossless — the slider has little effect on size.' : 'Applies to JPG and WebP output.'}
                        </span>
                      </label>
                    </div>

                    {(format === 'jpeg' || (format === 'original' && images.some((i) => i.file.type !== 'image/png' && i.file.type !== 'image/webp'))) && (
                      <label className="flex items-center gap-3 text-sm">
                        <span className="text-ink-900 dark:text-slate-200">Background for transparency:</span>
                        <input type="color" value={background} onChange={(e) => setBackground(e.target.value)} className="h-8 w-12 cursor-pointer rounded border border-line dark:border-night-700" aria-label="Background colour" />
                        <span className="text-xs text-ink-400 dark:text-slate-500">Replaces transparency when outputting JPG.</span>
                      </label>
                    )}

                    <button onClick={resizeAll} disabled={processing || invalidInput || images.length === 0} className="btn-primary w-full sm:w-auto">
                      <Play className="h-4 w-4" />
                      Resize Images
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
