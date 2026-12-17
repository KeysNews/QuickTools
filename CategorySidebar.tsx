import { useState } from 'react';
import { LayoutGrid } from 'lucide-react';
import type { Category } from '@/data/tools';

interface CategorySidebarProps {
  categories: Category[];
  active: string;
  onChange: (id: string) => void;
  counts: Record<string, number>;
}

export function CategorySidebar({ categories, active, onChange, counts }: CategorySidebarProps) {
  const items = [{ id: 'all', name: 'All Tools', icon: LayoutGrid }, ...categories.map((c) => ({ id: c.id, name: c.name, icon: c.icon }))];

  return (
    <nav aria-label="Tool categories" className="flex-col gap-1 hidden lg:flex">
      {items.map(({ id, name, icon: Icon }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            onClick={() => onChange(id)}
            aria-current={isActive ? 'page' : undefined}
            className={`group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${
              isActive
                ? 'bg-gradient-to-r from-primary-600 to-blue-600 text-white shadow-glow'
                : 'text-ink-600 hover:bg-white hover:text-ink-900 hover:shadow-soft dark:text-slate-300 dark:hover:bg-night-800 dark:hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Icon className={`h-4 w-4 ${isActive ? 'text-white' : 'text-ink-400 group-hover:text-primary-600 dark:group-hover:text-primary-400'}`} />
              {name}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                isActive ? 'bg-white/20 text-white' : 'bg-line/70 text-ink-500 dark:bg-night-700 dark:text-slate-400'
              }`}
            >
              {counts[id] ?? 0}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

export function CategorySelector({ categories, active, onChange, counts }: CategorySidebarProps) {
  const [expanded, setExpanded] = useState(false);
  const items = [{ id: 'all', name: 'All Tools', icon: LayoutGrid }, ...categories.map((c) => ({ id: c.id, name: c.name, icon: c.icon }))];
  const visible = expanded ? items : items.slice(0, 5);

  return (
    <div className="lg:hidden">
      <div className="flex flex-wrap gap-2">
        {visible.map(({ id, name }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-gradient-to-r from-primary-600 to-blue-600 text-white'
                  : 'border border-line bg-white text-ink-600 hover:border-primary-300 dark:border-night-700 dark:bg-night-800 dark:text-slate-300'
              }`}
            >
              {name}
              <span className={isActive ? 'text-white/70' : 'text-ink-400 dark:text-slate-500'}>{counts[id] ?? 0}</span>
            </button>
          );
        })}
        <button
          onClick={() => setExpanded((e) => !e)}
          className="rounded-full border border-line bg-white px-3.5 py-2 text-xs font-medium text-primary-600 dark:border-night-700 dark:bg-night-800 dark:text-primary-400"
        >
          {expanded ? 'Less' : `+${items.length - 5} more`}
        </button>
      </div>
    </div>
  );
}
