import { X } from 'lucide-react';

export interface UploadedFileItem {
  id: string;
  file: File;
}

interface FileListProps {
  items: UploadedFileItem[];
  onRemove: (id: string) => void;
  onClearAll: () => void;
  accept?: string;
  onMove?: (id: string, direction: -1 | 1) => void;
  badge?: (index: number) => string | null;
}

export function FileList({ items, onRemove, onClearAll, accept, onMove, badge }: FileListProps) {
  if (items.length === 0) return null;

  return (
    <div className="card-qt mt-4 divide-y divide-line overflow-hidden dark:divide-night-700">
      <div className="flex items-center justify-between px-4 py-3">
        <p className="text-sm font-semibold text-ink-900 dark:text-white">
          {items.length} file{items.length === 1 ? '' : 's'} selected
        </p>
        <button
          onClick={onClearAll}
          className="text-xs font-medium text-ink-400 transition-colors hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400"
        >
          Clear all
        </button>
      </div>
      <ul>
        {items.map((item, index) => (
          <li key={item.id} className="flex items-center gap-3 px-4 py-3">
            {badge && (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold text-primary-600 dark:bg-primary-600/10 dark:text-primary-400">
                {index + 1}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink-900 dark:text-white">{item.file.name}</p>
              <p className="text-xs text-ink-400 dark:text-slate-500">{formatSize(item.file.size)}</p>
            </div>
            {onMove && (
              <div className="flex shrink-0 flex-col gap-0.5">
                <button
                  onClick={() => onMove(item.id, -1)}
                  disabled={index === 0}
                  className="rounded px-1 text-ink-400 transition-colors hover:text-primary-600 disabled:opacity-30 dark:text-slate-500 dark:hover:text-primary-400"
                  aria-label={`Move ${item.file.name} up`}
                >
                  <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
                    <path d="M10 5l5 6H5l5-6z" />
                  </svg>
                </button>
                <button
                  onClick={() => onMove(item.id, 1)}
                  disabled={index === items.length - 1}
                  className="rounded px-1 text-ink-400 transition-colors hover:text-primary-600 disabled:opacity-30 dark:text-slate-500 dark:hover:text-primary-400"
                  aria-label={`Move ${item.file.name} down`}
                >
                  <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
                    <path d="M10 15l-5-6h10l-5 6z" />
                  </svg>
                </button>
              </div>
            )}
            <button
              onClick={() => onRemove(item.id)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/10 dark:hover:text-red-400"
              aria-label={`Remove ${item.file.name}`}
            >
              <X className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(1)} ${units[unit]}`;
}
