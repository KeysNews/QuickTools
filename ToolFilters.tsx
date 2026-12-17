import { SlidersHorizontal, X, Bot, Zap, Star, CheckCircle2 } from 'lucide-react';

export type QuickFilter = 'all' | 'free' | 'popular' | 'ai' | 'new';

interface ToolFiltersProps {
  active: QuickFilter;
  onChange: (f: QuickFilter) => void;
}

const filters: Array<{ id: QuickFilter; label: string; icon?: typeof Bot }> = [
  { id: 'all', label: 'All' },
  { id: 'free', label: 'Free', icon: CheckCircle2 },
  { id: 'popular', label: 'Popular', icon: Star },
  { id: 'ai', label: 'AI', icon: Bot },
  { id: 'new', label: 'Recently added', icon: Zap },
];

export function ToolFilters({ active, onChange }: ToolFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-400 dark:text-slate-500">
        <SlidersHorizontal className="h-3.5 w-3.5" />
        Filters
      </span>
      {filters.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          aria-pressed={active === id}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
            active === id
              ? 'bg-primary-600 text-white shadow-soft'
              : 'border border-line bg-white text-ink-600 hover:border-primary-300 hover:text-primary-600 dark:border-night-700 dark:bg-night-800 dark:text-slate-300 dark:hover:border-primary-500/50'
          }`}
        >
          {Icon && <Icon className="h-3 w-3" />}
          {label}
        </button>
      ))}
      {active !== 'all' && (
        <button
          onClick={() => onChange('all')}
          className="flex items-center gap-1 rounded-full px-2 py-1.5 text-xs font-medium text-ink-400 transition-colors hover:text-ink-900 dark:text-slate-500 dark:hover:text-white"
        >
          <X className="h-3 w-3" />
          Clear filters
        </button>
      )}
    </div>
  );
}
