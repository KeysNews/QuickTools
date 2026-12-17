import { useCallback, useState } from 'react';
import { Play, FileText, AlertTriangle } from 'lucide-react';
import { ToolPageLayout, type ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';
import { FileUploader } from '@/components/tools/workspace/FileUploader';
import { ProcessingIndicator } from '@/components/tools/workspace/ProcessingIndicator';
import { DownloadPanel } from '@/components/tools/workspace/DownloadPanel';
import { ErrorBanner } from '@/components/tools/workspace/ErrorBanner';
import { formatBytes } from '@/lib/format';
import { baseName } from '@/lib/files';
import { convertWordFileToPdf, WordParseError, type WordToPdfResult } from '@/lib/wordToPdf';
import type { Tool } from '@/data/tools';

const ACCEPT = '.doc,.docx,.html,.htm';
const ACCEPT_TYPES = ['application/msword', 'text/html', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

const faqs: ToolFAQEntry[] = [
  {
    question: 'Why can\u2019t I upload a .docx directly?',
    answer:
      'A .docx is a zip archive — a browser can\u2019t read it without heavy server-side tools. This tool accepts the HTML format that Word itself produces (File \u2192 Save As \u2192 "Web Page, Filtered" .doc). It converts that into a real PDF, entirely in your browser.',
  },
  {
    question: 'How do I save my document in the right format?',
    answer:
      'In Microsoft Word: File \u2192 Save As \u2192 choose "Web Page, Filtered (*.htm; *.html)". In LibreOffice Writer: File \u2192 Save As \u2192 HTML Document. The resulting file works directly in this tool.',
  },
  {
    question: 'Is the layout perfectly reproduced?',
    answer:
      'No. Headings, paragraphs and list items become real PDF text in the same order — but complex layouts, images, tables and columns are not reproduced. Fonts are mapped to standard PDF fonts.',
  },
  {
    question: 'Are my files uploaded to a server?',
    answer: 'No. The conversion runs entirely inside your browser. Your document never leaves your device.',
  },
];

export function WordToPdfPage({ tool }: { tool: Tool }) {
  const [file, setFile] = useState<File | null>(null);
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WordToPdfResult | null>(null);
  const [outputName, setOutputName] = useState('');

  const addFiles = useCallback((files: File[]) => {
    setError(null);
    setResult(null);
    const valid = files.find((f) => ACCEPT_TYPES.includes(f.type) || /\.(doc|docx|html?|htm)$/i.test(f.name));
    if (!valid) {
      setError('Only Word (.doc/.docx) or HTML documents are supported. For .docx, save it from Word as "Web Page, Filtered" first.');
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
      const res = await convertWordFileToPdf(file);
      setOutputName(`${baseName(file.name)}.pdf`);
      setResult(res);
    } catch (err) {
      if (err instanceof WordParseError) {
        setError(err.message);
      } else {
        setError(`"${file.name}" could not be converted. The file may be corrupted or in an unsupported format.`);
      }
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
        'Add a Word document — .doc HTML export or .html file. For .docx, save it from Word as "Web Page, Filtered" first.',
        'Press "Convert to PDF". The tool renders headings, paragraphs and lists into a real PDF, right in your browser.',
        'Download the finished PDF.',
      ]}
      privacyNote="Your document is processed directly in your browser. It is not uploaded to our servers."
      faqs={faqs}
      workspace={
        <div className="card-qt p-5 sm:p-6">
          <div className="space-y-4">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {converting ? (
              <ProcessingIndicator message={`Converting ${file?.name ?? 'document'}...`} />
            ) : result ? (
              <div className="space-y-4">
                {result.empty ? (
                  <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      No readable text was found in this document. Make sure the file contains real HTML content
                      (headings, paragraphs or lists) and try again.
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
                    {result.blocks.length} block{result.blocks.length === 1 ? '' : 's'} ·{' '}
                    {result.totalWords.toLocaleString()} words rendered into PDF text.
                  </p>
                )}
                <button onClick={reset} className="btn-secondary w-full sm:w-auto">
                  Convert another document
                </button>
              </div>
            ) : (
              <>
                <FileUploader
                  accept={ACCEPT}
                  onFiles={addFiles}
                  label="Browse documents"
                  hint="Word HTML (.doc) or .html files. .docx must be saved as Web Page, Filtered from Word first."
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
                  Convert to PDF
                </button>
              </>
            )}
          </div>
        </div>
      }
    />
  );
}
