import { useCallback, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Play, Trash2 } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { ProcessingIndicator } from '@/components/tools/workspace/ProcessingIndicator';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import type { Tool } from '@/data/tools';

const OUTPUT_NAME = 'images-to-pdf.pdf';
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_DIMENSION = 6000;

type PageSize = 'a4' | 'a3' | 'a5' | 'letter' | 'original';
type Orientation = 'portrait' | 'landscape' | 'auto';
type FitMode = 'fit' | 'fill' | 'center';
type Margin = 'none' | 'small' | 'normal';

interface ImageItem {
  id: string;
  file: File;
  url: string;
  width: number;
  height: number;
}

interface ConvertResult {
  blob: Blob;
  url: string;
  size: number;
  pages: number;
}

const PAGE_SIZES: Record<Exclude<PageSize, 'original'>, [number, number]> = {
  a4: [595.28, 841.89],
  a3: [841.89, 1190.55],
  a5: [419.53, 595.28],
  letter: [612, 792],
};

const MARGIN_PT: Record<Margin, number> = { none: 0, small: 18, normal: 36 };

const faqs: ToolFAQEntry[] = [
  {
    question: 'Which image formats are supported?',
    answer: 'JPG/JPEG, PNG and WebP — the formats browsers can decode natively. Other formats (like TIFF or HEIC) are rejected with a clear message.',
  },
  {
    question: 'How does "Original image dimensions" page size work?',
    answer: 'Each PDF page is created at the exact pixel size of its image (at 72 dpi), so no scaling or margins are applied — the PDF mirrors your images one to one.',
  },
  {
    question: 'How are very large images handled?',
    answer: 'Images wider or taller than 6000 pixels are proportionally scaled down to keep the PDF manageable. The image order and aspect ratio are always preserved.',
  },
  {
    question: 'Are my images uploaded anywhere?',
    answer: 'No. The conversion runs entirely in your browser. Images never leave your device.',
  },
];

export function JpgToPdfPage({ tool }: { tool: Tool }) {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [pageSize, setPageSize] = useState<PageSize>('a4');
  const [orientation, setOrientation] = useState<Orientation>('portrait');
  const [fitMode, setFitMode] = useState<FitMode>('fit');
  const [margin, setMargin] = useState<Margin>('normal');
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConvertResult | null>(null);
  const dragIndex = useRef<number | null>(null);

  const addFiles = useCallback(
    (files: File[]) => {
      setError(null);
      setResult(null);
      const valid: File[] = [];
      let rejected = 0;
      for (const f of files) {
        const ext = f.name.toLowerCase().split('.').pop() ?? '';
        if (ACCEPTED.includes(f.type) || ['jpg', 'jpeg', 'png', 'webp'].includes(ext)) valid.push(f);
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
    },
    []
  );

  const removeImage = useCallback((id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((i) => i.id !== id);
    });
    setResult(null);
  }, []);

  const clearAll = useCallback(() => {
    setImages((prev) => {
      prev.forEach((i) => URL.revokeObjectURL(i.url));
      return [];
    });
    setResult(null);
    setError(null);
  }, []);

  const move = useCallback((index: number, direction: -1 | 1) => {
    setImages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setResult(null);
  }, []);

  const convert = useCallback(async () => {
    if (images.length === 0 || converting) return;
    setConverting(true);
    setError(null);
    setResult(null);

    try {
      const doc = await PDFDocument.create();

      for (const image of images) {
        const bytes = await image.file.arrayBuffer();
        const ext = image.file.name.toLowerCase().split('.').pop() ?? '';

        let embedded;
        if (image.file.type === 'image/png' || ext === 'png') {
          embedded = await doc.embedPng(bytes);
        } else {
          try {
            embedded = await doc.embedJpg(bytes);
          } catch {
            // WebP (or a mislabeled JPG): decode via browser canvas and re-encode as PNG.
            const response = await fetch(image.url);
            const blob = await response.blob();
            const bitmap = await createImageBitmap(blob);
            const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(bitmap.width * scale);
            canvas.height = Math.round(bitmap.height * scale);
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('Your browser could not decode one of the images.');
            ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            bitmap.close();
            const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
            if (!pngBlob) throw new Error(`"${image.file.name}" could not be converted.`);
            embedded = await doc.embedPng(await pngBlob.arrayBuffer());
          }
        }

        // Downscale very large images proportionally.
        const scale = Math.min(1, MAX_DIMENSION / Math.max(embedded.width, embedded.height));
        const imgW = embedded.width * scale;
        const imgH = embedded.height * scale;

        if (pageSize === 'original') {
          const page = doc.addPage([imgW, imgH]);
          page.drawImage(embedded, { x: 0, y: 0, width: imgW, height: imgH });
          continue;
        }

        let [pw, ph] = PAGE_SIZES[pageSize];
        if (orientation === 'landscape' || (orientation === 'auto' && imgW > imgH)) {
          [pw, ph] = [ph, pw];
        }
        const m = MARGIN_PT[margin];
        const availW = pw - m * 2;
        const availH = ph - m * 2;

        const page = doc.addPage([pw, ph]);

        if (fitMode === 'fill') {
          const scaleFill = Math.max(availW / imgW, availH / imgH);
          const w = imgW * scaleFill;
          const h = imgH * scaleFill;
          page.drawImage(embedded, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
        } else if (fitMode === 'fit') {
          const scaleFit = Math.min(availW / imgW, availH / imgH);
          const w = imgW * scaleFit;
          const h = imgH * scaleFit;
          page.drawImage(embedded, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
        } else {
          const w = imgW;
          const h = imgH;
          page.drawImage(embedded, { x: Math.max(m, (pw - w) / 2), y: Math.max(m, (ph - h) / 2), width: w, height: h });
        }
      }

      const saved = await doc.save();
      const blob = new Blob([saved as BlobPart], { type: 'application/pdf' });
      setResult({ blob, url: URL.createObjectURL(blob), size: blob.size, pages: images.length });
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Something went wrong during conversion. Please check your images and try again.';
      setError(message);
    } finally {
      setConverting(false);
    }
  }, [images, converting, pageSize, orientation, fitMode, margin]);

  const download = useCallback(() => {
    if (!result) return;
    const link = document.createElement('a');
    link.href = result.url;
    link.download = OUTPUT_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, [result]);

  const reset = useCallback(() => {
    if (result) URL.revokeObjectURL(result.url);
    setImages((prev) => {
      prev.forEach((i) => URL.revokeObjectURL(i.url));
      return [];
    });
    setResult(null);
    setError(null);
  }, [result]);

  const totalSize = images.reduce((sum, i) => sum + i.file.size, 0);

  const selectClass =
    'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add one or more images — drag and drop or click to browse. JPG, PNG and WebP are supported.',
        'Arrange the images in the order you want the PDF pages, using the arrows on each thumbnail.',
        'Choose the page size, orientation, image positioning and margins.',
        'Press "Convert to PDF" and download the result — everything happens in your browser.',
      ]}
      privacyNote="Your images are processed directly in your browser. They are not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {converting ? (
              <ProcessingIndicator message={`Converting ${images.length} image${images.length === 1 ? '' : 's'}...`} />
            ) : result ? (
              <div
                role="status"
                className="flex flex-col items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-6 py-8 text-center dark:border-emerald-500/30 dark:bg-emerald-500/10"
              >
                <p className="text-base font-semibold text-emerald-900 dark:text-emerald-300">Done! Your PDF is ready.</p>
                <p className="text-sm text-emerald-700 dark:text-emerald-400">
                  {OUTPUT_NAME} · {result.pages} page{result.pages === 1 ? '' : 's'} · {formatBytes(result.size)}
                </p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <button onClick={download} className="btn-primary !px-5 !py-2.5">
                    Download PDF
                  </button>
                  <button onClick={reset} className="btn-secondary !px-5 !py-2.5">
                    Create Another PDF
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
                        {images.length} image{images.length === 1 ? '' : 's'} · {formatBytes(totalSize)}
                      </p>
                      <button
                        onClick={clearAll}
                        className="text-xs font-medium text-ink-400 transition-colors hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400"
                      >
                        Clear all
                      </button>
                    </div>

                    <ul className="space-y-2">
                      {images.map((img, index) => (
                        <li
                          key={img.id}
                          draggable
                          onDragStart={() => (dragIndex.current = index)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => {
                            const from = dragIndex.current;
                            if (from != null && from !== index) {
                              setImages((prev) => {
                                const next = [...prev];
                                const [moved] = next.splice(from, 1);
                                next.splice(index, 0, moved);
                                return next;
                              });
                              setResult(null);
                            }
                            dragIndex.current = null;
                          }}
                          className="flex items-center gap-3 rounded-xl border border-line bg-white p-2.5 dark:border-night-700 dark:bg-night-800"
                        >
                          <span className="flex h-6 w-6 shrink-0 cursor-grab items-center justify-center rounded-full bg-primary-50 text-xs font-semibold text-primary-600 dark:bg-primary-600/10 dark:text-primary-400">
                            {index + 1}
                          </span>
                          <img src={img.url} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-ink-900 dark:text-white">{img.file.name}</p>
                            <p className="text-xs text-ink-400 dark:text-slate-500">
                              {img.width} × {img.height} px · {formatBytes(img.file.size)}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              onClick={() => move(index, -1)}
                              disabled={index === 0}
                              className="rounded px-1.5 py-0.5 text-xs text-ink-400 transition-colors hover:text-primary-600 disabled:opacity-30 dark:text-slate-500"
                              aria-label={`Move ${img.file.name} up`}
                            >
                              ↑
                            </button>
                            <button
                              onClick={() => move(index, 1)}
                              disabled={index === images.length - 1}
                              className="rounded px-1.5 py-0.5 text-xs text-ink-400 transition-colors hover:text-primary-600 disabled:opacity-30 dark:text-slate-500"
                              aria-label={`Move ${img.file.name} down`}
                            >
                              ↓
                            </button>
                            <button
                              onClick={() => removeImage(img.id)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                              aria-label={`Remove ${img.file.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label>
                        <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Page size</span>
                        <select value={pageSize} onChange={(e) => setPageSize(e.target.value as PageSize)} className={selectClass}>
                          <option value="a4">A4</option>
                          <option value="a3">A3</option>
                          <option value="a5">A5</option>
                          <option value="letter">Letter</option>
                          <option value="original">Original image dimensions</option>
                        </select>
                      </label>
                      <label>
                        <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Orientation</span>
                        <select
                          value={orientation}
                          onChange={(e) => setOrientation(e.target.value as Orientation)}
                          className={selectClass}
                          disabled={pageSize === 'original'}
                        >
                          <option value="portrait">Portrait</option>
                          <option value="landscape">Landscape</option>
                          <option value="auto">Automatic</option>
                        </select>
                      </label>
                      <label>
                        <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Image positioning</span>
                        <select
                          value={fitMode}
                          onChange={(e) => setFitMode(e.target.value as FitMode)}
                          className={selectClass}
                          disabled={pageSize === 'original'}
                        >
                          <option value="fit">Fit to page (aspect ratio preserved)</option>
                          <option value="fill">Fill page (edges may be cropped)</option>
                          <option value="center">Center at original size</option>
                        </select>
                      </label>
                      <label>
                        <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Margins</span>
                        <select
                          value={margin}
                          onChange={(e) => setMargin(e.target.value as Margin)}
                          className={selectClass}
                          disabled={pageSize === 'original'}
                        >
                          <option value="none">No margins</option>
                          <option value="small">Small margins</option>
                          <option value="normal">Normal margins</option>
                        </select>
                      </label>
                    </div>

                    <div className="flex flex-col gap-2">
                      <button onClick={convert} disabled={converting} className="btn-primary w-full sm:w-auto">
                        <Play className="h-4 w-4" />
                        Convert to PDF
                      </button>
                      <label className="text-center">
                        <span className="cursor-pointer text-xs font-medium text-primary-600 hover:underline dark:text-primary-400">
                          + Add more images
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            addFiles(Array.from(e.target.files ?? []));
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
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
