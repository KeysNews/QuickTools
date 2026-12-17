import { useCallback, useRef, useState } from 'react';
import Cropper from 'react-easy-crop';
import type { Area } from 'react-easy-crop';
import { RotateCcw, RotateCw, FlipHorizontal, FlipVertical, RefreshCw, Download, Loader2, Crop as CropIcon } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import { baseName, triggerDownload } from '@/lib/files';
import type { Tool } from '@/data/tools';

type OutputFormat = 'original' | 'jpeg' | 'png' | 'webp';
type RatioId = 'free' | '1:1' | '4:3' | '3:4' | '16:9' | '9:16' | '3:2' | '2:3';

interface PresetSize {
  label: string;
  w: number;
  h: number;
}

interface CropResult {
  url: string;
  blob: Blob;
  w: number;
  h: number;
  format: string;
}

const RATIOS: Array<{ id: RatioId; label: string; value: number | null }> = [
  { id: 'free', label: 'Freeform', value: null },
  { id: '1:1', label: '1:1 Square', value: 1 },
  { id: '4:3', label: '4:3', value: 4 / 3 },
  { id: '3:4', label: '3:4', value: 3 / 4 },
  { id: '16:9', label: '16:9', value: 16 / 9 },
  { id: '9:16', label: '9:16', value: 9 / 16 },
  { id: '3:2', label: '3:2', value: 3 / 2 },
  { id: '2:3', label: '2:3', value: 2 / 3 },
];

const SIZE_PRESETS: PresetSize[] = [
  { label: 'Instagram Square 1080 × 1080', w: 1080, h: 1080 },
  { label: 'Instagram Portrait 1080 × 1350', w: 1080, h: 1350 },
  { label: 'Instagram Story 1080 × 1920', w: 1080, h: 1920 },
  { label: 'YouTube Thumbnail 1280 × 720', w: 1280, h: 720 },
  { label: 'Facebook Post 1200 × 630', w: 1200, h: 630 },
];

const faqs: ToolFAQEntry[] = [
  {
    question: 'Does cropping improve image quality?',
    answer:
      'No. Cropping removes pixels outside the selected area; it never adds detail or improves the image. The exported file contains exactly the region you selected, at its native resolution.',
  },
  {
    question: 'Does cropping always make the file smaller?',
    answer:
      'Usually, because there are fewer pixels, but not always — format, quality setting and image content also matter. The real measured result is always shown.',
  },
  {
    question: 'What do rotation and flip do to the crop area?',
    answer:
      'The crop selection stays visually locked to the image while you rotate or flip it, so the exported result always matches what you see in the preview.',
  },
  {
    question: 'What happens to transparency?',
    answer:
      'PNG and WebP exports preserve transparency. If you export a transparent image as JPG, transparent areas are filled with the background colour you choose, because JPG does not support transparency.',
  },
];

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function rotatedBoundingBox(w: number, h: number, rotation: number) {
  const rad = toRadians(rotation);
  return {
    w: Math.abs(Math.cos(rad) * w) + Math.abs(Math.sin(rad) * h),
    h: Math.abs(Math.sin(rad) * w) + Math.abs(Math.cos(rad) * h),
  };
}

async function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The image could not be decoded.'));
    img.src = url;
  });
}

async function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Export failed — your browser could not encode the image.'));
    }, mime, quality);
  });
}

export function ImageCropperPage({ tool }: { tool: Tool }) {
  const [file, setFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imgDims, setImgDims] = useState<{ w: number; h: number } | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [ratioId, setRatioId] = useState<RatioId>('free');
  const [format, setFormat] = useState<OutputFormat>('original');
  const [quality, setQuality] = useState(90);
  const [background, setBackground] = useState('#ffffff');
  const [cropping, setCropping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CropResult | null>(null);

  const pixelCropRef = useRef<Area | null>(null);
  const urlRef = useRef<string | null>(null);

  const ratio = RATIOS.find((r) => r.id === ratioId)?.value ?? null;

  const revokeCurrent = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setResult((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  const loadImage = useCallback(
    (f: File) => {
      if (!isImageAccepted(f)) {
        setError(`"${f.name}" is not a supported image (JPG, PNG or WebP).`);
        return;
      }
      setError(null);
      revokeCurrent();
      const url = URL.createObjectURL(f);
      urlRef.current = url;
      const img = new Image();
      img.onload = () => {
        setFile(f);
        setImageUrl(url);
        setImgDims({ w: img.naturalWidth, h: img.naturalHeight });
        setCrop({ x: 0, y: 0 });
        setZoom(1);
        setRotation(0);
        setFlipH(false);
        setFlipV(false);
        setRatioId('free');
        pixelCropRef.current = null;
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        urlRef.current = null;
        setError(`"${f.name}" could not be read as an image.`);
      };
      img.src = url;
    },
    [revokeCurrent]
  );

  const clearAll = useCallback(() => {
    revokeCurrent();
    setFile(null);
    setImageUrl(null);
    setImgDims(null);
    setError(null);
    pixelCropRef.current = null;
  }, [revokeCurrent]);

  const applySizePreset = (p: PresetSize) => {
    const r = p.w / p.h;
    const match = RATIOS.find((x) => x.value != null && Math.abs(x.value - r) < 0.01);
    setRatioId(match ? match.id : 'free');
  };

  const cropImage = useCallback(async () => {
    if (!file || !imageUrl) return;
    const pixelCrop = pixelCropRef.current;
    if (!pixelCrop || pixelCrop.width < 1 || pixelCrop.height < 1) {
      setError('Select a crop area on the image first.');
      return;
    }
    setCropping(true);
    setError(null);
    try {
      const img = await loadImageElement(imageUrl);

      // Step 1: render the rotated + flipped image onto a bounding-box canvas.
      const bbox = rotatedBoundingBox(img.naturalWidth, img.naturalHeight, rotation);
      const stage = document.createElement('canvas');
      stage.width = Math.max(1, Math.round(bbox.w));
      stage.height = Math.max(1, Math.round(bbox.h));
      const stageCtx = stage.getContext('2d');
      if (!stageCtx) throw new Error('Your browser could not create the drawing context.');
      stageCtx.translate(stage.width / 2, stage.height / 2);
      stageCtx.rotate(toRadians(rotation));
      stageCtx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      stageCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

      // Step 2: extract the selected region (react-easy-crop pixel area is
      // expressed relative to this rotated bounding box).
      const outW = Math.max(1, Math.round(pixelCrop.width));
      const outH = Math.max(1, Math.round(pixelCrop.height));
      const out = document.createElement('canvas');
      out.width = outW;
      out.height = outH;
      const outCtx = out.getContext('2d');
      if (!outCtx) throw new Error('Your browser could not create the drawing context.');

      const mime =
        format === 'original'
          ? file.type === 'image/png'
            ? 'image/png'
            : file.type === 'image/webp'
              ? 'image/webp'
              : 'image/jpeg'
          : `image/${format}`;
      if (mime === 'image/jpeg') {
        outCtx.fillStyle = background;
        outCtx.fillRect(0, 0, outW, outH);
      }
      outCtx.drawImage(stage, Math.round(pixelCrop.x), Math.round(pixelCrop.y), outW, outH, 0, 0, outW, outH);

      const blob = await canvasToBlob(out, mime, mime === 'image/png' ? undefined : quality / 100);
      stage.width = 0;
      stage.height = 0;
      out.width = 0;
      out.height = 0;

      const ext = mime.split('/')[1].replace('jpeg', 'jpg');
      setResult((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { url: URL.createObjectURL(blob), blob, w: outW, h: outH, format: ext.toUpperCase() };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cropping failed. Try a smaller image.');
    } finally {
      setCropping(false);
    }
  }, [file, imageUrl, rotation, flipH, flipV, format, quality, background]);

  const isImageAccepted = (f: File): boolean => {
    const ext = f.name.toLowerCase().split('.').pop() ?? '';
    return ['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
  };

  const selectClass =
    'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition-colors focus:border-primary-400 dark:border-night-700 dark:bg-night-800 dark:text-white';
  const chipClass = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${active ? 'bg-primary-600 text-white' : 'border border-line bg-white text-ink-600 hover:border-primary-300 dark:border-night-700 dark:bg-night-800 dark:text-slate-300'}`;

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add one image — JPG, PNG or WebP. Everything runs locally in your browser.',
        'Drag on the image to select the crop area. Move, resize and zoom until it looks right.',
        'Use the ratio presets, rotation and flip controls to fine-tune the selection.',
        'Pick an output format and press "Crop Image" — the download matches exactly what the preview shows.',
      ]}
      privacyNote="Your images are processed directly in your browser. They are not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {!imageUrl ? (
              <FileUploader
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                onFiles={(files) => files[0] && loadImage(files[0])}
                label="Browse images"
                hint="JPG, PNG and WebP are supported. One image at a time — files stay on your device."
              />
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-sm font-medium text-ink-900 dark:text-white">
                    {file?.name} · {imgDims?.w} × {imgDims?.h} px · {file ? formatBytes(file.size) : ''}
                  </p>
                  <button onClick={clearAll} className="shrink-0 text-xs font-medium text-ink-400 transition-colors hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400">
                    Replace image
                  </button>
                </div>

                <div className="relative h-64 w-full overflow-hidden rounded-xl bg-surface sm:h-96 dark:bg-night-800">
                  <Cropper
                    image={imageUrl}
                    crop={crop}
                    zoom={zoom}
                    rotation={rotation}
                    aspect={ratio ?? undefined}
                    onCropChange={setCrop}
                    onZoomChange={setZoom}
                    onCropComplete={(_area, pixelArea) => {
                      pixelCropRef.current = pixelArea;
                    }}
                    showGrid
                  />
                </div>

                <fieldset>
                  <legend className="text-sm font-semibold text-ink-900 dark:text-white">Aspect ratio</legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {RATIOS.map((r) => (
                      <button key={r.id} onClick={() => setRatioId(r.id)} className={chipClass(ratioId === r.id)}>
                        {r.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="text-sm font-semibold text-ink-900 dark:text-white">Export size presets</legend>
                  <p className="mt-1 text-xs text-ink-400 dark:text-slate-500">
                    These set the aspect ratio for an approximate export size — they are suggestions, not guaranteed platform specifications.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {SIZE_PRESETS.map((p) => (
                      <button key={p.label} onClick={() => applySizePreset(p)} className={chipClass(false)}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label>
                    <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Zoom: {zoom.toFixed(2)}×</span>
                    <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="mt-2 w-full accent-primary-600" />
                  </label>
                  <label>
                    <span className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">Rotation: {rotation}°</span>
                    <input type="range" min={0} max={359} step={1} value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="mt-2 w-full accent-primary-600" />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setRotation((r) => (r + 270) % 360)} className="btn-secondary !px-3 !py-2 text-xs">
                    <RotateCcw className="h-3.5 w-3.5" /> Rotate left
                  </button>
                  <button onClick={() => setRotation((r) => (r + 90) % 360)} className="btn-secondary !px-3 !py-2 text-xs">
                    <RotateCw className="h-3.5 w-3.5" /> Rotate right
                  </button>
                  <button onClick={() => setFlipH((v) => !v)} className={`btn-secondary !px-3 !py-2 text-xs ${flipH ? '!border-primary-500 !text-primary-600 dark:!text-primary-400' : ''}`}>
                    <FlipHorizontal className="h-3.5 w-3.5" /> Flip H
                  </button>
                  <button onClick={() => setFlipV((v) => !v)} className={`btn-secondary !px-3 !py-2 text-xs ${flipV ? '!border-primary-500 !text-primary-600 dark:!text-primary-400' : ''}`}>
                    <FlipVertical className="h-3.5 w-3.5" /> Flip V
                  </button>
                  <button onClick={() => { setZoom(1); setRotation(0); setFlipH(false); setFlipV(false); setCrop({ x: 0, y: 0 }); setRatioId('free'); }} className="btn-secondary !px-3 !py-2 text-xs">
                    <RefreshCw className="h-3.5 w-3.5" /> Reset adjustments
                  </button>
                </div>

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
                      disabled={format === 'png' || (format === 'original' && file?.type === 'image/png')}
                    />
                    <span className="mt-1 block text-xs text-ink-400 dark:text-slate-500">
                      {format === 'png' || (format === 'original' && file?.type === 'image/png')
                        ? 'PNG is lossless — the slider has little effect on size.'
                        : 'Applies to JPG and WebP output.'}
                    </span>
                  </label>
                </div>

                {(format === 'jpeg' || (format === 'original' && file?.type === 'image/jpeg')) && (
                  <label className="flex items-center gap-3 text-sm">
                    <span className="text-ink-900 dark:text-slate-200">Background for transparency:</span>
                    <input type="color" value={background} onChange={(e) => setBackground(e.target.value)} className="h-8 w-12 cursor-pointer rounded border border-line dark:border-night-700" aria-label="Background colour" />
                    <span className="text-xs text-ink-400 dark:text-slate-500">Used only if the image has transparent areas.</span>
                  </label>
                )}

                <button onClick={cropImage} disabled={cropping} className="btn-primary w-full sm:w-auto">
                  {cropping ? <Loader2 className="h-4 w-4 animate-spin" /> : <CropIcon className="h-4 w-4" />}
                  Crop Image
                </button>

                {result && (
                  <div className="space-y-3 rounded-xl border border-line bg-surface p-4 dark:border-night-700 dark:bg-night-800">
                    <p className="text-sm font-semibold text-ink-900 dark:text-white">Cropped result</p>
                    <div className="flex flex-wrap items-center gap-4">
                      <img src={result.url} alt="Cropped result" className="max-h-40 rounded-lg border border-line object-contain dark:border-night-700" />
                      <div className="min-w-0 text-xs text-ink-500 dark:text-slate-400">
                        <p>{imgDims?.w} × {imgDims?.h} → {result.w} × {result.h} px</p>
                        <p>{file ? formatBytes(file.size) : ''} → {formatBytes(result.blob.size)} · {result.format}</p>
                        <p className="text-ink-400 dark:text-slate-500">Fewer pixels usually means a smaller file, but not always.</p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <button onClick={() => triggerDownload(result.url, `${baseName(file?.name ?? 'image')}-cropped.${result.format.toLowerCase()}`)} className="btn-primary flex-1">
                        <Download className="h-4 w-4" />
                        Download Cropped Image
                      </button>
                      <button onClick={clearAll} className="btn-secondary flex-1">
                        Crop Another Image
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      }
    />
  );
}
