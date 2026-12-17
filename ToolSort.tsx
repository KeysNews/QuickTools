import { ArrowUpDown } from 'lucide-react';
import type { SortOption } from '@/data/tools';

interface ToolSortProps {
  value: SortOption;
  onChange: (s: SortOption) => void;
}

export function ToolSort({ value, onChange }: ToolSortProps) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <ArrowUpDown className="h-4 w-4 text-ink-400 dark:text-slate-500" />
      <span className="sr-only">Sort tools</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as SortOption)}
        className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-medium text-ink-900 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-500/20 dark:border-night-700 dark:bg-night-800 dark:text-white"
      >
        <option value="popular">Most Popular</option>
        <option value="recent">Recently Added</option>
        <option value="az">Alphabetical: A–Z</option>
        <option value="za">Alphabetical: Z–A</option>
      </select>
    </label>
  );
}
