import { CheckCircle2, Download, RotateCcw } from 'lucide-react';

interface DownloadPanelProps {
  fileName: string;
  fileSize: string;
  downloadLabel?: string;
  onDownload: () => void;
  onReset: () => void;
}

export function DownloadPanel({ fileName, fileSize, downloadLabel = 'Download PDF', onDownload, onReset }: DownloadPanelProps) {
  return (
    <div
      role="status"
      className="flex flex-col items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-6 py-8 text-center dark:border-emerald-500/30 dark:bg-emerald-500/10"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
        <CheckCircle2 className="h-6 w-6" />
      </span>
      <div>
        <p className="text-base font-semibold text-emerald-900 dark:text-emerald-300">Done! Your file is ready.</p>
        <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-400">
          {fileName} ({fileSize})
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button onClick={onDownload} className="btn-primary !px-5 !py-2.5">
          <Download className="h-4 w-4" />
          {downloadLabel}
        </button>
        <button onClick={onReset} className="btn-secondary !px-5 !py-2.5">
          <RotateCcw className="h-4 w-4" />
          Start new operation
        </button>
      </div>
    </div>
  );
}
