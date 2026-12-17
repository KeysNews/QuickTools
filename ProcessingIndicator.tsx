import { Loader2 } from 'lucide-react';

interface ProcessingIndicatorProps {
  message: string;
  progress?: number | null;
}

export function ProcessingIndicator({ message, progress }: ProcessingIndicatorProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-3 rounded-xl border border-primary-200 bg-primary-50 px-4 py-3 dark:border-primary-500/40 dark:bg-primary-600/10"
    >
      <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary-600 dark:text-primary-400" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-primary-800 dark:text-primary-300">{message}</p>
        {progress != null && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-primary-100 dark:bg-primary-600/20">
            <div
              className="h-full rounded-full bg-primary-600 transition-all duration-300 dark:bg-primary-400"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
