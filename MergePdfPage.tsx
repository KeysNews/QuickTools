import { useCallback, useMemo, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Play } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { FileList, type UploadedFileItem } from '@/components/tools/workspace/FileList';
import { ProcessingIndicator } from '@/components/tools/workspace/ProcessingIndicator';
import { DownloadPanel } from '@/components/tools/workspace/DownloadPanel';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import type { Tool } from '@/data/tools';

const ACCEPT = 'application/pdf';
const OUTPUT_NAME = 'merged-document.pdf';

interface MergeResult {
  blob: Blob;
  url: string;
  size: number;
}

const faqs: ToolFAQEntry[] = [
  {
    question: 'Are my files uploaded to a server?',
    answer:
      'No. The merge runs entirely inside your browser using JavaScript. Your PDF documents never leave your device.',
  },
  {
    question: 'Is there a limit on file size or number of files?',
    answer:
      'There is no hard limit imposed by the tool, but very large PDFs are limited by your device memory. For best results keep individual files under roughly 100 MB.',
  },
  {
    question: 'Can I reorder the documents before merging?',
    answer:
      'Yes. Use the up and down arrows next to each file in the list. The numbered badges show the exact order in which the pages will be merged.',
  },
  {
    question: 'Will bookmarks and form fields be preserved?',
    answer:
      'Page contents are preserved exactly. Document-level features such as bookmarks, form field values and digital signatures may not carry over to the merged file.',
  },
];

export function MergePdfPage({ tool }: { tool: Tool }) {
  const [items, setItems] = useState<UploadedFileItem[]>([]);
  const [merging, setMerging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MergeResult | null>(null);

  const totalSize = useMemo(() => items.reduce((sum, i) => sum + i.file.size, 0), [items]);

  const addFiles = useCallback((files: File[]) => {
    setError(null);
    setResult(null);
    const valid = files.filter((f) => f.type === ACCEPT || f.name.toLowerCase().endsWith('.pdf'));
    const rejected = files.length - valid.length;
    if (rejected > 0) {
      setError(
        `${rejected} file${rejected === 1 ? ' was' : 's were'} skipped — only PDF files are supported.`
      );
    }
    if (valid.length > 0) {
      setItems((prev) => [
        ...prev,
        ...valid.map((file) => ({ id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`, file })),
      ]);
    }
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    setResult(null);
  }, []);

  const clearAll = useCallback(() => {
    setItems([]);
    setResult(null);
    setError(null);
  }, []);

  const moveItem = useCallback((id: string, direction: -1 | 1) => {
    setItems((prev) => {
      const index = prev.findIndex((i) => i.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setResult(null);
  }, []);

  const merge = useCallback(async () => {
    if (merging) return;
    if (items.length === 0) {
      setError('No files selected. Add at least two PDF files to merge.');
      return;
    }
    if (items.length === 1) {
      setError('Only one PDF selected. Add at least two PDF files to merge.');
      return;
    }

    setMerging(true);
    setError(null);
    setResult(null);
    setProgress(0);

    try {
      const merged = await PDFDocument.create();
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const bytes = await item.file.arrayBuffer();
        let source: PDFDocument;
        try {
          source = await PDFDocument.load(bytes, { ignoreEncryption: false });
        } catch {
          if (/\.(pdf)$/i.test(item.file.name)) {
            throw new Error(
              `"${item.file.name}" could not be read. It may be corrupted or password-protected.`
            );
          }
          throw new Error(`"${item.file.name}" is not a valid PDF file.`);
        }
        if (source.isEncrypted) {
          throw new Error(
            `"${item.file.name}" is password-protected and cannot be merged. Remove the password and try again.`
          );
        }
        const pages = await merged.copyPages(source, source.getPageIndices());
        pages.forEach((page) => merged.addPage(page));
        setProgress((i + 1) / items.length);
      }

      const mergedBytes = await merged.save();
      const blob = new Blob([mergedBytes as BlobPart], { type: ACCEPT });
      setResult({ blob, url: URL.createObjectURL(blob), size: blob.size });
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Something went wrong while merging. Please check your files and try again.';
      setError(message);
    } finally {
      setMerging(false);
      setProgress(null);
    }
  }, [items, merging]);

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
    setItems([]);
    setResult(null);
    setError(null);
  }, [result]);

  const canMerge = items.length >= 2 && !merging;

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add two or more PDF files using the upload area — drag and drop or click to browse.',
        'Arrange the files in the order you want them merged, using the arrows next to each document.',
        'Press "Merge PDFs". The tool combines all pages into one document, right in your browser.',
        'Download the merged file. Nothing is stored — your documents stay on your device.',
      ]}
      privacyNote="Your PDF files are processed directly in your browser. They are not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-4">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {merging ? (
              <ProcessingIndicator
                message={`Merging ${items.length} documents...`}
                progress={progress != null ? progress : undefined}
              />
            ) : result ? (
              <DownloadPanel
                fileName={OUTPUT_NAME}
                fileSize={formatBytes(result.size)}
                onDownload={download}
                onReset={reset}
              />
            ) : (
              <>
                <FileUploader
                  accept={ACCEPT}
                  multiple
                  onFiles={addFiles}
                  label="Browse PDFs"
                  hint="Only PDF files are accepted. Files stay on your device."
                />
                <FileList
                  items={items}
                  onRemove={removeItem}
                  onClearAll={clearAll}
                  onMove={moveItem}
                  badge={(i) => String(i + 1)}
                />
              </>
            )}

            {!result && !merging && (
              <div className="flex flex-col gap-2">
                <button onClick={merge} disabled={!canMerge} className="btn-primary w-full sm:w-auto">
                  <Play className="h-4 w-4" />
                  Merge PDFs
                </button>
                {items.length > 0 && (
                  <p className="text-xs text-ink-400 dark:text-slate-500">
                    {items.length} document{items.length === 1 ? '' : 's'} · {formatBytes(totalSize)} total ·{' '}
                    {canMerge
                      ? `will merge in the order shown (${items.length} pages will be combined)`
                      : 'add at least 2 PDF files'}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      }
    />
  );
}

