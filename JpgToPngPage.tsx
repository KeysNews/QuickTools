import { useCallback, useState } from 'react';
import { Play, Trash2, Download, Loader2, XCircle, Archive } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import { baseName, triggerDownload } from '@/lib/files';
import type { Tool } from '@/data/tools';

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
  sizeChange?: number;
}

const faqs: ToolFAQEntry[] = [
  {
    question: 'Will converting JPG to PNG improve image quality?',
    answer:
      'No. The conversion faithfully preserves the image as it is, but PNG cannot restore detail already lost when the JPG was originally compressed. The visual appearance stays the same — it is simply stored in a lossless format from now on.',
  },
  {
    question: 'Why is my PNG larger than the original JPG?',
    answer:
      'PNG stores images without lossy compression, so files are frequently larger than the JPG original. The real measured difference is always shown — including when it is an increase.',
  },
  {
    question: 'Does the converted PNG have transparency?',
    answer:
      'JPG does not support transparency, so there is nothing transparent to preserve. The conversion never invents transparent areas that were not in the original.',
  },
  {
    question: 'Are my images uploaded anywhere?',
    answer: 'No. Conversion runs entirely in your browser — images never leave your device.',
  },
];

export function JpgToPngPage({ tool }: { tool: Tool }) {
  const [images, setImages] = useState<ImageItem[]>([]);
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
      const isJpg = f.type === 'image/jpeg' || ext === 'jpg' || ext === 'jpeg';
      if (isJpg) valid.push(f);
      else rejected++;
    }
    if (rejected > 0) {
      setError(`${rejected} file${rejected === 1 ? ' was' : 's were'} skipped — this tool only accepts JPG/JPEG images.`);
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

  const convertAll = useCallback(async () => {
    if (images.length === 0 || converting) return;
    setConverting(true);
    setError(null);
    setOutcomes([]);
    const results: ConvertOutcome[] = [];
    const usedNames = new Map<string, number>();

    for (let i = 0; i < images.length; i++) {
      const item = images[i];
      setCurrentFile(item.file.name);
      try {
        const bitmap = await createImageBitmap(item.file, { imageOrientation: 'from-image' });
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Your browser could not create the drawing context.');
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();

        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        canvas.width = 0;
        canvas.height = 0;
        if (!blob) throw new Error('Conversion failed.');

        const base = baseName(item.file.name);
        const count = usedNames.get(base) ?? 0;
        usedNames.set(base, count + 1);
        const outName = count === 0 ? `${base}.png` : `${base}-${count + 1}.png`;
        const sizeChange = ((item.file.size - blob.size) / item.file.size) * 100;

        results.push({
          item,
          status: 'done',
          outBlob: blob,
          outUrl: URL.createObjectURL(blob),
          outSize: blob.size,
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
  }, [images, converting]);

  const downloadOne = useCallback((o: ConvertOutcome) => {
    if (!o.outUrl) return;
    triggerDownload(o.outUrl, `${baseName(o.item.file.name)}.png`);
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
        zip.file(count === 0 ? `${base}.png` : `${base}-${count + 1}.png`, await o.outBlob!.arrayBuffer());
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerDownload(URL.createObjectURL(zipBlob), 'converted-png.zip');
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

  const selectClass =
    'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add one or more JPG/JPEG images — drag and drop or click to browse.',
        'Press "Convert to PNG". Each image is decoded and genuinely re-encoded as PNG in your browser.',
        'Compare the original and converted sizes — PNG files are often larger, and the real difference is always shown.',
        'Download each PNG individually or grab everything as a ZIP.',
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
                  <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                    Done! {outcomes.filter((o) => o.status === 'done').length} of {outcomes.length} image{outcomes.length === 1 ? '' : 's'} converted to PNG.
                  </p>
                </div>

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
                          {o.item.file.name} → {baseName(o.item.file.name)}.png
                        </p>
                        {o.status === 'done' ? (
                          <p className="text-xs text-ink-500 dark:text-slate-400">
                            {o.item.width} × {o.item.height} · {formatBytes(o.item.file.size)} → {formatBytes(o.outSize ?? 0)} ·{' '}
                            <span className={(o.sizeChange ?? 0) > 0 ? 'font-semibold text-red-600 dark:text-red-400' : (o.sizeChange ?? 0) < 0 ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'font-semibold text-ink-500 dark:text-slate-400'}>
                              {(o.sizeChange ?? 0) > 0 ? `${Math.abs(o.sizeChange!).toFixed(1)}% larger` : (o.sizeChange ?? 0) < 0 ? `${Math.abs(o.sizeChange!).toFixed(1)}% smaller` : 'no change'}
                            </span>
                          </p>
                        ) : (
                          <p className="text-xs text-red-600 dark:text-red-400">{o.message}</p>
                        )}
                      </div>
                      {o.status === 'done' && (
                        <button onClick={() => downloadOne(o)} className="btn-secondary shrink-0 !px-3 !py-2 text-xs" aria-label={`Download ${baseName(o.item.file.name)}.png`}>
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
                  <FileUploader accept="image/jpeg,.jpg,.jpeg" multiple onFiles={addFiles} label="Browse JPGs" hint="Only JPG/JPEG images are accepted. Files stay on your device." />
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
                              JPG · {img.width} × {img.height} px · {formatBytes(img.file.size)}
                            </p>
                          </div>
                          <button onClick={() => removeImage(img.id)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/10 dark:hover:text-red-400" aria-label={`Remove ${img.file.name}`}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>

                    <div className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-ink-500 dark:border-night-700 dark:bg-night-800 dark:text-slate-400">
                      Converting to PNG preserves the image exactly as it is but cannot restore quality already lost by JPG compression. PNG files are frequently larger than the original JPG.
                    </div>

                    <button onClick={convertAll} disabled={converting || images.length === 0} className="btn-primary w-full sm:w-auto">
                      <Play className="h-4 w-4" />
                      Convert to PNG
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
