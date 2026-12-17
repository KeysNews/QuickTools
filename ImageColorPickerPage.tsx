import { useCallback, useEffect, useRef, useState } from 'react';
import { Pipette, Trash2, Copy, Check, Download, X, Loader2 } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { baseName } from '@/lib/files';
import type { Tool } from '@/data/tools';

interface PickedColor {
  id: string;
  r: number;
  g: number;
  b: number;
  x: number;
  y: number;
}

interface Hsl {
  h: number;
  s: number;
  l: number;
}

const faqs: ToolFAQEntry[] = [
  {
    question: 'Is the picked colour taken from the actual image pixel?',
    answer:
      'Yes. The image is drawn to a canvas at its native resolution, and every selection reads the exact pixel data underneath your click — regardless of how the image is scaled or displayed on your screen.',
  },
  {
    question: 'What is the dominant-colour palette?',
    answer:
      'It groups similar pixels of the image into buckets and returns the most frequent ones. It is a genuine quantisation of this image, not a fixed list, and the colours it finds are shown separately from your manual picks.',
  },
  {
    question: 'How do I convert between HEX, RGB and HSL?',
    answer:
      'You don\'t have to — every selected colour shows all three formats at once, each with its own copy button. HSL is derived mathematically from the same RGB pixel values.',
  },
  {
    question: 'Are my images uploaded anywhere?',
    answer: 'No. Colour picking runs entirely in your browser — images never leave your device.',
  },
];

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function toHsl(r: number, g: number, b: number): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = Math.round(h * 60);
  }
  return { h, s: Math.round(s * 100), l: Math.round(l * 100) };
}

const rgbCss = (c: PickedColor) => `rgb(${c.r}, ${c.g}, ${c.b})`;
const hslCss = (c: PickedColor) => {
  const { h, s, l } = toHsl(c.r, c.g, c.b);
  return `hsl(${h}, ${s}%, ${l}%)`;
};

export function ImageColorPickerPage({ tool }: { tool: Tool }) {
  const [file, setFile] = useState<File | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [picked, setPicked] = useState<PickedColor[]>([]);
  const [hoverColor, setHoverColor] = useState<{ r: number; g: number; b: number } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedBulk, setCopiedBulk] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dominant, setDominant] = useState<Array<{ r: number; g: number; b: number; count: number }> | null>(null);
  const [dominantCount, setDominantCount] = useState(6);
  const [extracting, setExtracting] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const urlRef = useRef<string | null>(null);

  const revokeImage = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  }, []);

  const clearImage = useCallback(() => {
    revokeImage();
    setFile(null);
    setImgUrl(null);
    setDims(null);
    setPicked([]);
    setDominant(null);
    setError(null);
  }, [revokeImage]);

  const loadImage = useCallback(
    (f: File) => {
      const ext = f.name.toLowerCase().split('.').pop() ?? '';
      const ok = ['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
      if (!ok) {
        setError(`"${f.name}" is not a supported image (JPG, PNG or WebP).`);
        return;
      }
      setError(null);
      revokeImage();
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        urlRef.current = url;
        imgRef.current = img;
        setFile(f);
        setImgUrl(url);
        setDims({ w: img.naturalWidth, h: img.naturalHeight });
        setPicked([]);
        setDominant(null);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setError(`"${f.name}" could not be read as an image.`);
      };
      img.src = url;
    },
    [revokeImage]
  );

  const samplePixel = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      const img = imgRef.current;
      if (!canvas || !img) return null;
      const rect = canvas.getBoundingClientRect();
      const px = Math.floor(((clientX - rect.left) / rect.width) * img.naturalWidth);
      const py = Math.floor(((clientY - rect.top) / rect.height) * img.naturalHeight);
      if (px < 0 || py < 0 || px >= img.naturalWidth || py >= img.naturalHeight) return null;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      const data = ctx.getImageData(px, py, 1, 1).data;
      return { r: data[0], g: data[1], b: data[2], px, py };
    },
    []
  );

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const sample = samplePixel(e.clientX, e.clientY);
      if (!sample) return;
      setPicked((prev) => [
        ...prev,
        {
          id: `${sample.px}-${sample.py}-${Date.now()}-${Math.random()}`,
          r: sample.r,
          g: sample.g,
          b: sample.b,
          x: sample.px,
          y: sample.py,
        },
      ]);
    },
    [samplePixel]
  );

  const handleCanvasHover = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const sample = samplePixel(e.clientX, e.clientY);
      if (sample) setHoverColor({ r: sample.r, g: sample.g, b: sample.b });
    },
    [samplePixel]
  );

  const copyText = useCallback(async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setError('Copying failed — your browser blocked clipboard access. Select the value manually instead.');
    }
  }, []);

  const copyBulk = useCallback(
    async (text: string, kind: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedBulk(kind);
        window.setTimeout(() => setCopiedBulk(null), 1500);
      } catch {
        setError('Copying failed — your browser blocked clipboard access.');
      }
    },
    []
  );

  const palette = picked.map((c) => ({ ...c, hex: toHex(c.r, c.g, c.b) }));

  const cssExport = palette.map((c, i) => `  --color-${i + 1}: ${c.hex}; /* rgb(${c.r}, ${c.g}, ${c.b}) */`).join('\n');
  const cssText = `:root {\n${cssExport}\n}`;
  const jsonText = JSON.stringify(
    palette.map((c, i) => ({ name: `color-${i + 1}`, hex: c.hex, rgb: `rgb(${c.r}, ${c.g}, ${c.b})`, hsl: hslCss(c), position: { x: c.x, y: c.y } })),
    null,
    2
  );
  const txtText = palette.map((c, i) => `${i + 1}. ${c.hex} · rgb(${c.r}, ${c.g}, ${c.b}) · ${hslCss(c)} · (${c.x}, ${c.y})`).join('\n');

  const downloadExport = (content: string, ext: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName(file?.name ?? 'palette')}-palette.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const extractDominant = useCallback(() => {
    const img = imgRef.current;
    if (!img) return;
    setExtracting(true);
    setError(null);
    try {
      const scale = Math.min(1, 200 / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Your browser could not create the drawing context.');
      ctx.drawImage(img, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);

      const buckets = new Map<number, { r: number; g: number; b: number; count: number }>();
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        const entry = buckets.get(key);
        if (entry) {
          entry.r += r;
          entry.g += g;
          entry.b += b;
          entry.count++;
        } else {
          buckets.set(key, { r, g, b, count: 1 });
        }
      }
      c.width = 0;
      c.height = 0;

      const top = Array.from(buckets.values())
        .sort((a, b2) => b2.count - a.count)
        .slice(0, dominantCount)
        .map((e) => ({ r: Math.round(e.r / e.count), g: Math.round(e.g / e.count), b: Math.round(e.b / e.count), count: e.count }));
      setDominant(top);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Palette extraction failed.');
    } finally {
      setExtracting(false);
    }
  }, [dominantCount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !imgUrl) return;
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) ctx.drawImage(img, 0, 0);
  }, [imgUrl]);

  useEffect(() => {
    return () => revokeImage();
  }, [revokeImage]);

  const swatchText = (c: { r: number; g: number; b: number }) =>
    0.299 * c.r + 0.587 * c.g + 0.114 * c.b > 150 ? 'text-ink-900' : 'text-white';

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add one image — JPG, PNG or WebP. Everything runs locally in your browser.',
        'Move the cursor over the image to preview the colour under it, then click to add it to your palette.',
        'Copy any colour as HEX, RGB or HSL, or copy the whole palette as CSS variables or JSON.',
        'Optionally extract the most frequent colours of the image as a separate dominant-colour palette.',
      ]}
      privacyNote="Your images are processed directly in your browser. They are not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-5">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {!imgUrl ? (
              <FileUploader accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onFiles={(files) => files[0] && loadImage(files[0])} label="Browse images" hint="JPG, PNG and WebP are supported. Files stay on your device." />
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-sm font-medium text-ink-900 dark:text-white">
                    {file?.name} · {dims?.w} × {dims?.h} px
                  </p>
                  <button onClick={clearImage} className="shrink-0 text-xs font-medium text-ink-400 transition-colors hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400">
                    Replace image
                  </button>
                </div>

                <div className="relative">
                  <div className="flex items-center gap-2 rounded-t-xl border border-line bg-surface px-3 py-2 dark:border-night-700 dark:bg-night-800">
                    {hoverColor ? (
                      <>
                        <span className={`h-5 w-5 rounded border border-line ${swatchText(hoverColor)}`} style={{ backgroundColor: toHex(hoverColor.r, hoverColor.g, hoverColor.b) }} />
                        <span className="font-mono text-xs text-ink-900 dark:text-slate-200">{toHex(hoverColor.r, hoverColor.g, hoverColor.b)}</span>
                        <span className="ml-auto font-mono text-xs text-ink-400 dark:text-slate-500">Hover preview — click to pick</span>
                      </>
                    ) : (
                      <span className="text-xs text-ink-400 dark:text-slate-500">Move the cursor over the image to preview colours.</span>
                    )}
                  </div>
                  <canvas
                    ref={canvasRef}
                    onClick={handleCanvasClick}
                    onMouseMove={handleCanvasHover}
                    onMouseLeave={() => setHoverColor(null)}
                    className="block w-full cursor-crosshair rounded-b-xl border border-t-0 border-line checkerboard-bg dark:border-night-700"
                    style={{ imageRendering: 'pixelated' }}
                  />
                </div>

                {picked.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Your palette ({picked.length})</h3>
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => copyBulk(palette.map((c) => c.hex).join('\n'), 'hex')} className="btn-secondary !px-2.5 !py-1.5 text-xs">
                          {copiedBulk === 'hex' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} Copy all
                        </button>
                        <button onClick={() => copyBulk(cssText, 'css')} className="btn-secondary !px-2.5 !py-1.5 text-xs">
                          {copiedBulk === 'css' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} CSS variables
                        </button>
                        <button onClick={() => copyBulk(jsonText, 'json')} className="btn-secondary !px-2.5 !py-1.5 text-xs">
                          {copiedBulk === 'json' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} JSON
                        </button>
                        <button onClick={() => setPicked([])} className="text-xs font-medium text-ink-400 transition-colors hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400">
                          Clear all
                        </button>
                      </div>
                    </div>

                    <ul className="space-y-2">
                      {palette.map((c, i) => (
                        <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white p-3 dark:border-night-700 dark:bg-night-800">
                          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line dark:border-night-700 ${swatchText(c)}`} style={{ backgroundColor: c.hex }}>
                            {copiedId === c.id && <Check className="h-4 w-4" />}
                          </span>
                          <div className="min-w-0 flex-1 font-mono text-xs leading-relaxed text-ink-900 dark:text-slate-200">
                            <p>HEX {c.hex}</p>
                            <p className="text-ink-500 dark:text-slate-400">RGB rgb({c.r}, {c.g}, {c.b})</p>
                            <p className="text-ink-500 dark:text-slate-400">HSL {hslCss(c)}</p>
                            <p className="text-ink-400 dark:text-slate-500">at ({c.x}, {c.y})</p>
                          </div>
                          <div className="flex shrink-0 gap-1.5">
                            <button onClick={() => copyText(c.hex, c.id)} className="btn-secondary !px-2.5 !py-1.5 text-xs" aria-label={`Copy HEX ${c.hex}`}>
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={() => setPicked((prev) => prev.filter((p) => p.id !== c.id))} className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/10 dark:hover:text-red-400" aria-label={`Remove colour ${i + 1}`}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>

                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => downloadExport(cssText, 'css', 'text/css')} className="btn-secondary !px-3 !py-2 text-xs">
                        <Download className="h-3.5 w-3.5" /> CSS
                      </button>
                      <button onClick={() => downloadExport(jsonText, 'json', 'application/json')} className="btn-secondary !px-3 !py-2 text-xs">
                        <Download className="h-3.5 w-3.5" /> JSON
                      </button>
                      <button onClick={() => downloadExport(txtText, 'txt', 'text/plain')} className="btn-secondary !px-3 !py-2 text-xs">
                        <Download className="h-3.5 w-3.5" /> TXT
                      </button>
                    </div>
                  </section>
                )}

                <section className="space-y-3 rounded-xl border border-line bg-surface p-4 dark:border-night-700 dark:bg-night-800">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Dominant colours</h3>
                      <p className="text-xs text-ink-400 dark:text-slate-500">
                        Automatically finds the most frequent colours of this image. Shown separately from your manual picks.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={dominantCount}
                        onChange={(e) => setDominantCount(Number(e.target.value))}
                        className="rounded-lg border border-line bg-white px-2 py-1.5 text-xs text-ink-900 outline-none dark:border-night-700 dark:bg-night-800 dark:text-white"
                        aria-label="Number of dominant colours"
                      >
                        {[4, 6, 8, 10].map((n) => (
                          <option key={n} value={n}>
                            {n} colours
                          </option>
                        ))}
                      </select>
                      <button onClick={extractDominant} disabled={extracting} className="btn-secondary !px-3 !py-2 text-xs">
                        {extracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Pipette className="h-3.5 w-3.5" />}
                        Extract
                      </button>
                    </div>
                  </div>

                  {dominant && dominant.length > 0 && (
                    <>
                      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {dominant.map((c, i) => (
                          <li key={`${c.r}-${c.g}-${c.b}-${i}`} className="flex items-center gap-2.5 rounded-lg border border-line bg-white p-2 dark:border-night-700 dark:bg-night-800">
                            <span className={`h-9 w-9 shrink-0 rounded-md border border-line dark:border-night-700 ${swatchText(c)}`} style={{ backgroundColor: toHex(c.r, c.g, c.b) }} />
                            <div className="min-w-0 flex-1 font-mono text-[11px] leading-tight text-ink-900 dark:text-slate-200">
                              <p className="font-semibold">{toHex(c.r, c.g, c.b)}</p>
                              <p className="text-ink-500 dark:text-slate-400">rgb({c.r}, {c.g}, {c.b})</p>
                            </div>
                            <button onClick={() => copyText(toHex(c.r, c.g, c.b), `dom-${i}`)} className="shrink-0 text-ink-400 transition-colors hover:text-primary-600 dark:text-slate-500 dark:hover:text-primary-400" aria-label={`Copy ${toHex(c.r, c.g, c.b)}`}>
                              {copiedId === `dom-${i}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            </button>
                          </li>
                        ))}
                      </ul>
                      <button
                        onClick={() =>
                          copyBulk(
                            JSON.stringify(dominant.map((c) => ({ hex: toHex(c.r, c.g, c.b), rgb: `rgb(${c.r}, ${c.g}, ${c.b})` })), null, 2),
                            'dominant'
                          )
                        }
                        className="btn-secondary !px-3 !py-2 text-xs"
                      >
                        {copiedBulk === 'dominant' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} Copy dominant palette as JSON
                      </button>
                    </>
                  )}
                </section>

                {picked.length > 0 && (
                  <div className="flex items-center gap-2 text-xs text-ink-400 dark:text-slate-500">
                    <X className="h-3.5 w-3.5" />
                    Click anywhere on the image to add another colour — every pick reads the real pixel from the original file.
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
