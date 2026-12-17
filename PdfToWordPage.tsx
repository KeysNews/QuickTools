import { useCallback, useState } from 'react';
import { Play, FileText, AlertTriangle } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { ProcessingIndicator } from '@/components/tools/workspace/ProcessingIndicator';
import { DownloadPanel } from '@/components/tools/workspace/DownloadPanel';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import { baseName } from '@/lib/files';
import { convertPdfToWord, type PdfToWordResult } from '@/lib/pdfToWord';
import { describePdfError } from '@/lib/pdfjs';
import type { Tool } from '@/data/tools';

const ACCEPT = 'application/pdf';

const faqs: ToolFAQEntry[] = [
  {
    question: 'Is this a real text conversion or an OCR scan?',
    answer:
      'It is real text extraction. The tool reads the text layer embedded in your PDF and rebuilds it as an editable Word document. It does not perform OCR — a scanned PDF is an image with no text layer, and the tool will tell you honestly when it finds no text.',
  },
  {
    question: 'Will the layout look exactly like the PDF?',
    answer:
      'No. Text, paragraphs and page order are preserved, but complex layouts — columns, tables, fonts and images — are not reproduced. The result is a clean, editable document with the same words in the same order.',
  },
  {
    question: 'Why .doc and not .docx?',
    answer:
      'The .doc file produced here is a Word-compatible document that Microsoft Word, LibreOffice and Pages all open natively. A real .docx is a zip archive that browsers cannot build without heavy libraries — this keeps the tool fast and 100% local.',
  },
  {
    question: 'Are my files uploaded to a server?',
    answer: 'No. The conversion runs entirely inside your browser. Your PDF never leaves your device.',
  },
];

export function PdfToWordPage({ tool }: { tool: Tool }) {
  const [file, setFile] = useState<File | null>(null);
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfToWordResult | null>(null);
  const [outputName, setOutputName] = useState('');

  const addFiles = useCallback((files: File[]) => {
    setError(null);
    setResult(null);
    const valid = files.find((f) => f.type === ACCEPT || f.name.toLowerCase().endsWith('.pdf'));
    if (!valid) {
      setError('Only PDF files are supported.');
      return;
    }
    setFile(valid);
  }, []);

  const convert = useCallback(async () => {
    if (!file || converting) return;
    setConverting(true);
    setError(null);
    setResult(null);
    try {
      const res = await convertPdfToWord(file);
      setOutputName(`${baseName(file.name)}.doc`);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : describePdfError(err, file.name));
    } finally {
      setConverting(false);
    }
  }, [file, converting]);

  const download = useCallback(() => {
    if (!result) return;
    const url = URL.createObjectURL(result.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = outputName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [result, outputName]);

  const reset = useCallback(() => {
    setFile(null);
    setResult(null);
    setError(null);
  }, []);

  return (
    <ToolPageLayout
      tool={tool}
      instructions={[
        'Add a PDF file using the upload area — drag and drop or click to browse.',
        'Press "Convert to Word". The text of every page is extracted right in your browser.',
        'Download the .doc file and open it in Word, LibreOffice or Pages to edit the text.',
      ]}
      privacyNote="Your PDF is processed directly in your browser. It is not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-4">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {converting ? (
              <ProcessingIndicator message={`Extracting text from ${file?.name ?? 'PDF'}...`} />
            ) : result ? (
              <div className="space-y-4">
                {result.empty ? (
                  <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      No text was found in this PDF. It is probably a scanned document — scanned pages are images,
                      and this tool does not perform OCR. Try a PDF that was created from digital text.
                    </span>
                  </div>
                ) : (
                  <DownloadPanel
                    fileName={outputName}
                    fileSize={formatBytes(result.blob.size)}
                    onDownload={download}
                    onReset={reset}
                  />
                )}
                {!result.empty && (
                  <p className="text-xs text-ink-400 dark:text-slate-500">
                    {result.pages.length} page{result.pages.length === 1 ? '' : 's'} · {result.totalChars.toLocaleString()} characters
                    extracted · text and paragraph order preserved, layout not reproduced.
                  </p>
                )}
                <button onClick={reset} className="btn-secondary w-full sm:w-auto">
                  Convert another PDF
                </button>
              </div>
            ) : (
              <>
                <FileUploader
                  accept={ACCEPT}
                  onFiles={addFiles}
                  label="Browse PDFs"
                  hint="Only PDF files are accepted. Files stay on your device."
                />
                {file && (
                  <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 dark:border-night-700 dark:bg-night-800">
                    <FileText className="h-5 w-5 shrink-0 text-primary-600 dark:text-primary-400" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-900 dark:text-white">{file.name}</p>
                      <p className="text-xs text-ink-400 dark:text-slate-500">{formatBytes(file.size)}</p>
                    </div>
                  </div>
                )}
                <button onClick={convert} disabled={!file} className="btn-primary w-full sm:w-auto disabled:cursor-not-allowed disabled:opacity-50">
                  <Play className="h-4 w-4" />
                  Convert to Word
                </button>
              </>
            )}
          </div>
        </div>
      }
    />
  );
}
