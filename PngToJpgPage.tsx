import { useCallback, useState } from 'react';
import { Play, Trash2, Download, Loader2, XCircle, Archive, CheckCircle2 } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import { isSupportedImage, baseName, triggerDownload } from '@/lib/files';
import type { Tool } from '@/data/tools';

type QualityPreset = 'custom' | 'low' | 'balanced' | 'high' | 'max';
type SizeMode = 'original' | 'dimensions' | 'percent';

interface ImageItem {
  id: string;
  file: File;
  url: string;
  width: number;
  height: number;
}

interface ConvertOutcome {
  item: ImageItem;
  status: 'done' | 'error';
  message?: string;
  outUrl?: string;
  outBlob?: Blob;
  outSize?: number;
  outWidth?: number;
  outHeight?: number;
  sizeChange?: number;
}

const QUALITY_PRESETS: Array<{ id: QualityPreset; label: string; value: number }> = [
  { id: 'low', label: 'Low — 50%', value: 50 },
  { id: 'balanced', label: 'Balanced — 75%', value: 75 },
  { id: 'high', label: 'High — 90%', value: 90 },
  { id: 'max', label: 'Maximum — 95%', value: 95 },
];

const MAX_DIMENSION = 8000;

const faqs: ToolFAQEntry[] = [
  {
    question: 'What happens to transparent areas of my PNG?',
    answer:
      'JPG does not support transparency. Transparent areas are replaced with the solid background colour you choose (white by default), and the rest of the image is drawn over it. The warning before converting reminds you of this.',
  },
  {
    question: 'Does converting PNG to JPG always make the file smaller?',
    answer:
      'Usually yes, because JPG uses lossy compression, but not always. Very simple graphics can end up the same size or larger. The real measured result is always shown, including increases.',
  },
  {
    question: 'Does a higher quality setting mean a bigger file?',
    answer:
      'Yes, generally. Higher quality keeps more detail but produces larger files. Balanced (75%) is a good starting point for photos; Maximum (95%) is for when file size matters less than fidelity.',
  },
  {
    question: 'Are my images uploaded anywhere?',
    answer: 'No. Conversion runs entirely in your browser — images never leave your device.',
  },
];

export function PngToJpgPage({ tool }: { tool: Tool }) {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [quality, setQuality] = useState(85);
  const [preset, setPreset] = useState<QualityPreset>('custom');
  const [background, setBackground] = useState('#ffffff');
  const [sizeMode, setSizeMode] = useState<SizeMode>('original');
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [lockRatio, setLockRatio] = useState(true);
  const [percent, setPercent] = useState('100');
  const [converting, setConverting] = useState(false);
  const [currentFile, setCurrentFile] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<ConvertOutcome[]>([]);
  const [zipping, setZipping] = useState(false);

  const addFiles = useCallback((files: File[]) => {
    setError(null);
    setOutcomes([]);
    const valid: File[] = [];
    let rejected = 0;
    for (const f of files) {
      const ext = f.name.toLowerCase().split('.').pop() ?? '';
      const isPng = f.type === 'image/png' || ext === 'png';
      if (isPng) valid.push(f);
      else rejected++;
    }
    if (rejected > 0) {
      setError(`${rejected} file${rejected === 1 ? ' was' : 's were'} skipped — this tool only accepts PNG images.`);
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

  const parsedW = parseInt(width, 10);
  const parsedH = parseInt(height, 10);
  const percentNum = Number(percent);
  const firstImage = images[0];

  const invalidInput =
    (sizeMode === 'dimensions' && (!Number.isFinite(parsedW) || !Number.isFinite(parsedH) || parsedW < 1 || parsedH < 1 || parsedW > MAX_DIMENSION || parsedH > MAX_DIMENSION)) ||
    (sizeMode === 'percent' && (!Number.isFinite(percentNum) || percentNum < 1 || percentNum > 400));

  const computedPreview = (() => {
    if (!firstImage || sizeMode !== 'dimensions') return null;
    if (lockRatio && Number.isFinite(parsedW) && !Number.isFinite(parsedH)) {
      return { w: parsedW, h: Math.round((parsedW / firstImage.width) * firstImage.height) };
    }
    if (lockRatio && Number.isFinite(parsedH) && !Number.isFinite(parsedW)) {
      return { w: Math.round((parsedH / firstImage.height) * firstImage.width), h: parsedH };
    }
    if (!Number.isFinite(parsedW) && !Number.isFinite(parsedH)) return null;
    return { w: Number.isFinite(parsedW) ? parsedW : firstImage.width, h: Number.isFinite(parsedH) ? parsedH : firstImage.height };
  })();

  const convertAll = useCallback(async () => {
    if (images.length === 0 || converting || invalidInput) return;
    setConverting(true);
    setError(null);
    setOutcomes([]);
    const results: ConvertOutcome[] = [];

    for (let i = 0; i < images.length; i++) {
      const item = images[i];
      setCurrentFile(item.file.name);
      try {
        const bitmap = await createImageBitmap(item.file, { imageOrientation: 'from-image' });
        let outW = bitmap.width;
        let outH = bitmap.height;

        if (sizeMode === 'percent') {
          const p = percentNum / 100;
          outW = Math.max(1, Math.round(bitmap.width * p));
          outH = Math.max(1, Math.round(bitmap.height * p));
        } else if (sizeMode === 'dimensions') {
          if (lockRatio) {
            if (Number.isFinite(parsedW) && !Number.isFinite(parsedH)) {
              outW = parsedW;
              outH = Math.round((parsedW / bitmap.width) * bitmap.height);
            } else if (Number.isFinite(parsedH) && !Number.isFinite(parsedW)) {
              outH = parsedH;
              outW = Math.round((parsedH / bitmap.height) * bitmap.width);
            } else {
              outW = Number.isFinite(parsedW) ? parsedW : bitmap.width;
              outH = Number.isFinite(parsedH) ? parsedH : bitmap.height;
            }
          } else {
            outW = Number.isFinite(parsedW) ? parsedW : bitmap.width;
            outH = Number.isFinite(parsedH) ? parsedH : bitmap.height;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Your browser could not create the drawing context.');

        ctx.fillStyle = background;
        ctx.fillRect(0, 0, outW, outH);
        ctx.drawImage(bitmap, 0, 0, outW, outH);
        bitmap.close();

        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality / 100));
        canvas.width = 0;
        canvas.height = 0;
        if (!blob) throw new Error('Conversion failed.');

        const sizeChange = ((item.file.size - blob.size) / item.file.size) * 100;
        results.push({
          item,
          status: 'done',
          outBlob: blob,
          outUrl: URL.createObjectURL(blob),
          outSize: blob.size,
          outWidth: outW,
          outHeight: outH,
          sizeChange,
        });
      } catch (err) {
        results.push({
          item,
          status: 'error',
          message: err instanceof Error ? err.message : 'Conversion failed for this image.',
        });
      }
      setOutcomes([...results]);
    }

    setCurrentFile('');
    setConverting(false);
  }, [images, converting, invalidInput, sizeMode, percentNum, lockRatio, parsedW, parsedH, background, quality]);

  const downloadOne = useCallback((o: ConvertOutcome) => {
    if (!o.outUrl) return;
    triggerDownload(o.outUrl, `${baseName(o.item.file.name)}.jpg`);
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
        const base = baseName(o.item.file.name);
        const count = used.get(base) ?? 0;
        used.set(base, count + 1);
        if (o.outBlob) zip.file(count === 0 ? `${base}.jpg` : `${base}-${count + 1}.jpg`, await o.outBlob.arrayBuffer());
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerDownload(URL.createObjectURL(zipBlob), 'converted-jpg.zip');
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

  const anyGrew = outcomes.some((o) => o.status === 'done' && (o.sizeChange ?? 0) > 0);
  const selectClass =
    'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';
  const inputClass =
    'rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink-900 outline-none focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';
  const chipClass = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${active ? 'bg-primary-600 text-white' : 'border border-line bg-white text-ink-600 hover:border-primary-300 dark:border-night-700 dark:bg-night-800 dark:text-slate-300'}`;

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add one or more PNG images — drag and drop or click to browse. Everything runs locally in your browser.',
        'Choose the JPG quality (Balanced 75% is recommended) and the background colour that will replace transparent areas.',
        'Optionally resize the output by dimensions or percentage. Original dimensions are kept by default.',
        'Press "Convert to JPG", compare the real before/after sizes, then download individually or as a ZIP.',
      ]}
      privacyNote="Your images are processed directly in your browser. They are not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {converting ? (
              <div className="flex items-center gap-3 rounded-xl border border-primary-200 bg-primary-50 px-4 py-3 dark:border-primary-500/40 dark:bg-primary-600/10">
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary-600 dark:text-primary-400" />
                <p className="text-sm font-medium text-primary-800 dark:text-primary-300">
                  Converting {currentFile}... ({outcomes.length + 1} of {images.length})
                </p>
              </div>
            ) : outcomes.length > 0 ? (
              <div className="space-y-4">
                <div role="status" className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                    Done! {outcomes.filter((o) => o.status === 'done').length} of {outcomes.length} image{outcomes.length === 1 ? '' : 's'} converted to JPG.
                  </p>
                </div>

                {anyGrew && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                    One or more files ended up larger than the original — this can happen even when converting to JPG. Real sizes are shown below.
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
                        <p className="truncate text-sm font-medium text-ink-900 dark:text-white">
                          {o.item.file.name} → {baseName(o.item.file.name)}.jpg
                        </p>
                        {o.status === 'done' ? (
                          <p className="text-xs text-ink-500 dark:text-slate-400">
                            {o.item.width} × {o.item.height} → {o.outWidth} × {o.outHeight} · {formatBytes(o.item.file.size)} → {formatBytes(o.outSize ?? 0)} ·{' '}
                            <span className={(o.sizeChange ?? 0) > 0 ? 'font-semibold text-red-600 dark:text-red-400' : (o.sizeChange ?? 0) < 0 ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'font-semibold text-ink-500 dark:text-slate-400'}>
                              {(o.sizeChange ?? 0) > 0 ? `${Math.abs(o.sizeChange!).toFixed(1)}% larger` : (o.sizeChange ?? 0) < 0 ? `${Math.abs(o.sizeChange!).toFixed(1)}% smaller` : 'no change'}
                            </span>
                          </p>
                        ) : (
                          <p className="text-xs text-red-600 dark:text-red-400">{o.message}</p>
                        )}
                      </div>
                      {o.status === 'done' && (
                        <button onClick={() => downloadOne(o)} className="btn-secondary shrink-0 !px-3 !py-2 text-xs" aria-label={`Download ${baseName(o.item.file.name)}.jpg`}>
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
                    Convert More Images
                  </button>
                </div>
              </div>
            ) : (
              <>
                {images.length === 0 ? (
                  <FileUploader accept="image/png,.png" multiple onFiles={addFiles} label="Browse PNGs" hint="Only PNG images are accepted. Files stay on your device." />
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
                              PNG · {img.width} × {img.height} px · {formatBytes(img.file.size)}
                            </p>
                          </div>
                          <button onClick={() => removeImage(img.id)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/10 dark:hover:text-red-400" aria-label={`Remove ${img.file.name}`}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>

                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                      PNG supports transparency but JPG does not. Transparent areas will be replaced with the selected background colour during conversion.
                    </div>

                    <fieldset>
                      <legend className="text-sm font-semibold text-ink-900 dark:text-white">JPG quality</legend>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {QUALITY_PRESETS.map((p) => (
                          <button key={p.id} onClick={() => { setPreset(p.id); setQuality(p.value); }} className={chipClass(preset === p.id)}>
                            {p.label}
                          </button>
                        ))}
                      </div>
                      <label className="mt-3 block">
                        <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Quality: {quality}%</span>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          step={5}
                          value={quality}
                          onChange={(e) => { setQuality(Number(e.target.value)); setPreset('custom'); }}
                          className="w-full accent-primary-600"
                        />
                        <span className="mt-1 block text-xs text-ink-400 dark:text-slate-500">
                          Higher quality usually produces larger files.
                        </span>
                      </label>
                    </fieldset>

                    <label className="flex flex-wrap items-center gap-3 text-sm">
                      <span className="font-medium text-ink-900 dark:text-slate-200">Background for transparency:</span>
                      {(
                        [
                          { label: 'White', value: '#ffffff' },
                          { label: 'Black', value: '#000000' },
                        ] as Array<{ label: string; value: string }>
                      ).map((opt) => (
                        <button key={opt.value} onClick={() => setBackground(opt.value)} className={chipClass(background === opt.value)}>
                          {opt.label}
                        </button>
                      ))}
                      <input type="color" value={background} onChange={(e) => setBackground(e.target.value)} className="h-8 w-12 cursor-pointer rounded border border-line dark:border-night-700" aria-label="Custom background colour" />
                    </label>

                    <fieldset>
                      <legend className="text-sm font-semibold text-ink-900 dark:text-white">Output size</legend>
                      <div className="mt-3 flex flex-wrap gap-4">
                        {(
                          [
                            { id: 'original', label: 'Keep original dimensions' },
                            { id: 'dimensions', label: 'Custom dimensions' },
                            { id: 'percent', label: 'Percentage' },
                          ] as Array<{ id: SizeMode; label: string }>
                        ).map((opt) => (
                          <label key={opt.id} className="flex cursor-pointer items-center gap-2 text-sm text-ink-900 dark:text-slate-200">
                            <input type="radio" name="SizeMode" checked={sizeMode === opt.id} onChange={() => setSizeMode(opt.id)} className="h-4 w-4 accent-primary-600" />
                            {opt.label}
                          </label>
                        ))}
                      </div>

                      {sizeMode === 'dimensions' && (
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
                            <p className="text-xs text-ink-400 dark:text-slate-500">Result: {computedPreview.w} × {computedPreview.h} px</p>
                          )}
                        </div>
                      )}

                      {sizeMode === 'percent' && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {[25, 50, 75, 100, 150, 200].map((p) => (
                            <button key={p} onClick={() => setPercent(String(p))} className={chipClass(Number(percent) === p)}>
                              {p}%
                            </button>
                          ))}
                          <input type="number" min={1} max={400} value={percent} onChange={(e) => setPercent(e.target.value)} className={`${inputClass} w-24`} aria-label="Custom percentage" />
                        </div>
                      )}
                      {invalidInput && (
                        <p className="mt-3 text-xs text-red-600 dark:text-red-400">
                          Enter valid dimensions between 1 and {MAX_DIMENSION} pixels (or a percentage between 1 and 400).
                        </p>
                      )}
                    </fieldset>

                    <button onClick={convertAll} disabled={converting || invalidInput || images.length === 0} className="btn-primary w-full sm:w-auto">
                      <Play className="h-4 w-4" />
                      Convert to JPG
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
