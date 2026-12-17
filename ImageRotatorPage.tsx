import { useCallback, useState } from 'react';
import { Play, Trash2, Download, Loader2, XCircle, Archive, RotateCw, RotateCcw, FlipHorizontal, FlipVertical, RefreshCw } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import { isSupportedImage, baseName, triggerDownload } from '@/lib/files';
import type { Tool } from '@/data/tools';

type OutputFormat = 'original' | 'jpeg' | 'png' | 'webp';

interface ImageItem {
  id: string;
  file: File;
  url: string;
  width: number;
  height: number;
}

interface Transform {
  rotation: number;
  flipH: boolean;
  flipV: boolean;
}

interface RotateOutcome {
  item: ImageItem;
  transform: Transform;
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

const MAX_DIMENSION = 8000;

const faqs: ToolFAQEntry[] = [
  {
    question: 'Will rotating change my image dimensions?',
    answer:
      'For 90° and 270° rotations, width and height swap — a 4000 × 3000 image becomes 3000 × 4000. Custom angles keep the image fully visible inside a larger canvas, so no content is ever cut off. The real output dimensions are always shown.',
  },
  {
    question: 'Does rotating or flipping reduce quality?',
    answer:
      'For PNG and WebP output, pixels are preserved losslessly. For JPG, the image is re-encoded with lossy compression, so some quality is lost — use a high quality setting to minimise it. Rotation and flipping themselves never add detail.',
  },
  {
    question: 'What happens to transparent areas when exporting JPG?',
    answer:
      'JPG does not support transparency. Transparent areas are filled with the background colour you choose. PNG and WebP exports keep transparency exactly as it was.',
  },
  {
    question: 'Are my images uploaded anywhere?',
    answer: 'No. All rotation runs locally in your browser — images never leave your device.',
  },
];

export function ImageRotatorPage({ tool }: { tool: Tool }) {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [format, setFormat] = useState<OutputFormat>('original');
  const [quality, setQuality] = useState(95);
  const [background, setBackground] = useState('#ffffff');
  const [processing, setProcessing] = useState(false);
  const [currentFile, setCurrentFile] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<RotateOutcome[]>([]);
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

  const normalizeAngle = (angle: number) => {
    let a = angle % 360;
    if (a > 180) a -= 360;
    if (a < -180) a += 360;
    return a;
  };

  const rotateQuarter = (deg: number) => setRotation((r) => normalizeAngle(r + deg));

  const resetTransforms = useCallback(() => {
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
  }, []);

  const processAll = useCallback(async () => {
    if (images.length === 0 || processing || (rotation === 0 && !flipH && !flipV)) return;
    setProcessing(true);
    setError(null);
    setOutcomes([]);
    const results: RotateOutcome[] = [];
    const transform: Transform = { rotation, flipH, flipV };

    for (let i = 0; i < images.length; i++) {
      const item = images[i];
      setCurrentFile(item.file.name);
      try {
        const bitmap = await createImageBitmap(item.file, { imageOrientation: 'from-image' });

        const rad = (rotation * Math.PI) / 180;
        const cos = Math.abs(Math.cos(rad));
        const sin = Math.abs(Math.sin(rad));
        const outW = Math.round(bitmap.width * cos + bitmap.height * sin);
        const outH = Math.round(bitmap.width * sin + bitmap.height * cos);

        if (outW > MAX_DIMENSION || outH > MAX_DIMENSION) {
          throw new Error(`Rotated size ${outW} × ${outH} exceeds the ${MAX_DIMENSION}px limit.`);
        }

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Your browser could not create the drawing context.');

        const mime =
          format === 'original'
            ? item.file.type === 'image/png'
              ? 'image/png'
              : item.file.type === 'image/webp'
                ? 'image/webp'
                : 'image/jpeg'
            : `image/${format}`;
        if (mime === 'image/jpeg') {
          ctx.fillStyle = background;
          ctx.fillRect(0, 0, outW, outH);
        }

        ctx.save();
        ctx.translate(outW / 2, outH / 2);
        ctx.rotate(rad);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
        ctx.restore();
        bitmap.close();

        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, mime === 'image/png' ? undefined : quality / 100));
        canvas.width = 0;
        canvas.height = 0;
        if (!blob) throw new Error('Processing failed.');

        const ext = mime.split('/')[1].replace('jpeg', 'jpg');
        const sizeChange = ((item.file.size - blob.size) / item.file.size) * 100;
        results.push({
          item,
          transform,
          status: 'done',
          outBlob: blob,
          outUrl: URL.createObjectURL(blob),
          outSize: blob.size,
          outWidth: outW,
          outHeight: outH,
          outFormat: ext.toUpperCase(),
          sizeChange,
        });
      } catch (err) {
        results.push({
          item,
          transform,
          status: 'error',
          message: err instanceof Error ? err.message : 'Processing failed for this image.',
        });
      }
      setOutcomes([...results]);
    }

    setCurrentFile('');
    setProcessing(false);
  }, [images, processing, rotation, flipH, flipV, format, quality, background]);

  const downloadOne = useCallback((o: RotateOutcome) => {
    if (!o.outUrl) return;
    triggerDownload(o.outUrl, `${baseName(o.item.file.name)}-rotated.${(o.outFormat ?? 'jpg').toLowerCase()}`);
  }, []);

  const downloadZip = useCallback(async () => {
    const done = outcomes.filter((o) => o.status === 'done' && o.outBlob);
    if (done.length === 0) return;
    setZipping(true);
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      const used = new Map<string, number>();
      for (const o of done) {
        const base = `${baseName(o.item.file.name)}-rotated`;
        const count = used.get(base) ?? 0;
        used.set(base, count + 1);
        const name = count === 0 ? `${base}.${(o.outFormat ?? 'jpg').toLowerCase()}` : `${base}-${count + 1}.${(o.outFormat ?? 'jpg').toLowerCase()}`;
        if (o.outBlob) zip.file(name, await o.outBlob.arrayBuffer());
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerDownload(URL.createObjectURL(zipBlob), 'rotated-images.zip');
    } catch {
      setError('Could not create the ZIP file. Try downloading each image individually.');
    } finally {
      setZipping(false);
    }
  }, [outcomes]);

  const reset = useCallback(() => {
    outcomes.forEach((o) => o.outUrl && URL.revokeObjectURL(o.outUrl));
    setImages((prev) => {
      prev.forEach((i) => URL.revokeObjectURL(i.url));
      return [];
    });
    setOutcomes([]);
    setError(null);
  }, [outcomes]);

  const noTransform = rotation === 0 && !flipH && !flipV;
  const anyGrew = outcomes.some((o) => o.status === 'done' && (o.sizeChange ?? 0) > 0);
  const selectClass =
    'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';
  const chipClass = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${active ? 'bg-primary-600 text-white' : 'border border-line bg-white text-ink-600 hover:border-primary-300 dark:border-night-700 dark:bg-night-800 dark:text-slate-300'}`;

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add one or more images — JPG, PNG and WebP are supported. Everything runs locally in your browser.',
        'Rotate in 90° steps or set a custom angle between -180° and 180°. Flip horizontally or vertically.',
        'Choose the output format; PNG and WebP keep transparency, JPG fills it with your background colour.',
        'Press "Rotate Images", check the real dimensions and sizes, then download individually or as a ZIP.',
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
                  Rotating {currentFile}... ({outcomes.length + 1} of {images.length})
                </p>
              </div>
            ) : outcomes.length > 0 ? (
              <div className="space-y-4">
                <p className="text-sm font-semibold text-ink-900 dark:text-white">
                  {outcomes.filter((o) => o.status === 'done').length} of {outcomes.length} image{outcomes.length === 1 ? '' : 's'} processed
                </p>

                {anyGrew && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                    One or more files ended up larger than the original — this can happen with JPG re-encoding or format changes. Real sizes are shown below.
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
                        <button onClick={() => downloadOne(o)} className="btn-secondary shrink-0 !px-3 !py-2 text-xs" aria-label={`Download rotated ${o.item.file.name}`}>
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
                    Rotate Another Batch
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
                              {(img.file.type.split('/')[1] || 'IMG').toUpperCase()} · {img.width} × {img.height} px · {formatBytes(img.file.size)}
                            </p>
                          </div>
                          <button onClick={() => removeImage(img.id)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/10 dark:hover:text-red-400" aria-label={`Remove ${img.file.name}`}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>

                    <fieldset>
                      <legend className="text-sm font-semibold text-ink-900 dark:text-white">Rotation</legend>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button onClick={() => rotateQuarter(-90)} className="btn-secondary !px-3 !py-2 text-xs">
                          <RotateCcw className="h-3.5 w-3.5" /> Rotate left 90°
                        </button>
                        <button onClick={() => rotateQuarter(90)} className="btn-secondary !px-3 !py-2 text-xs">
                          <RotateCw className="h-3.5 w-3.5" /> Rotate right 90°
                        </button>
                        <button onClick={() => setRotation((r) => normalizeAngle(r + 180))} className="btn-secondary !px-3 !py-2 text-xs">
                          <RefreshCw className="h-3.5 w-3.5" /> Rotate 180°
                        </button>
                      </div>
                      <label className="mt-3 block sm:w-64">
                        <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Custom angle: {rotation}°</span>
                        <input type="range" min={-180} max={180} step={1} value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="w-full accent-primary-600" />
                      </label>
                    </fieldset>

                    <fieldset>
                      <legend className="text-sm font-semibold text-ink-900 dark:text-white">Flipping</legend>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button onClick={() => setFlipH((v) => !v)} className={`btn-secondary !px-3 !py-2 text-xs ${flipH ? '!border-primary-500 !text-primary-600 dark:!text-primary-400' : ''}`}>
                          <FlipHorizontal className="h-3.5 w-3.5" /> Flip horizontally
                        </button>
                        <button onClick={() => setFlipV((v) => !v)} className={`btn-secondary !px-3 !py-2 text-xs ${flipV ? '!border-primary-500 !text-primary-600 dark:!text-primary-400' : ''}`}>
                          <FlipVertical className="h-3.5 w-3.5" /> Flip vertically
                        </button>
                        <button onClick={resetTransforms} disabled={noTransform} className="btn-secondary !px-3 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">
                          <RefreshCw className="h-3.5 w-3.5" /> Reset transformations
                        </button>
                      </div>
                    </fieldset>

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
                        <input
                          type="range"
                          min={10}
                          max={100}
                          step={5}
                          value={quality}
                          onChange={(e) => setQuality(Number(e.target.value))}
                          className="mt-2 w-full accent-primary-600"
                          disabled={format === 'png' || (format === 'original' && images.every((i) => i.file.type === 'image/png'))}
                        />
                        <span className="mt-1 block text-xs text-ink-400 dark:text-slate-500">
                          {format === 'png' || (format === 'original' && images.every((i) => i.file.type === 'image/png'))
                            ? 'PNG is lossless — the slider has little effect on size.'
                            : 'Applies to JPG and WebP output.'}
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

                    <button onClick={processAll} disabled={processing || noTransform || images.length === 0} className="btn-primary w-full sm:w-auto">
                      <Play className="h-4 w-4" />
                      Rotate Images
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
