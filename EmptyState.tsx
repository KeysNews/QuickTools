import { SearchX, Home, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';

interface EmptyStateProps {
  query?: string;
  onClear?: () => void;
}

export function EmptyState({ query, onClear }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-white/60 px-6 py-16 text-center dark:border-night-700 dark:bg-night-800/40">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface text-ink-300 dark:bg-night-700 dark:text-slate-500">
        <SearchX className="h-6 w-6" />
      </span>
      <p className="font-semibold text-ink-900 dark:text-white">No tools found</p>
      <p className="max-w-sm text-sm text-ink-500 dark:text-slate-400">
        {query
          ? `Nothing matches "${query}". Try a different keyword, task or category.`
          : 'No tools match the selected filters. Try adjusting or clearing them.'}
      </p>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        {onClear && (
          <button onClick={onClear} className="btn-secondary !px-4 !py-2">
            <RotateCcw className="h-4 w-4" />
            Clear Filters
          </button>
        )}
        <Link to="/" className="btn-secondary !px-4 !py-2">
          <Home className="h-4 w-4" />
          Back to home
        </Link>
      </div>
    </div>
  );
}

export function ResultsCounter({ count, total }: { count: number; total: number }) {
  return (
    <p className="text-sm text-ink-500 dark:text-slate-400" role="status" aria-live="polite">
      <span className="font-semibold text-ink-900 dark:text-white">{count}</span>{' '}
      {count === 1 ? 'tool' : 'tools'} found
      {count < total && <span className="text-ink-400 dark:text-slate-500"> of {total} total</span>}
    </p>
  );
}
