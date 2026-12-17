import { Link } from 'react-router-dom';
import { ArrowUpRight, Sparkles, Zap, type LucideIcon } from 'lucide-react';
import { getCategory, type Tool } from '@/data/tools';
import { getCategoryStyle } from '@/lib/categoryStyles';

export function ToolCard({ tool }: { tool: Tool }) {
  const Icon = tool.icon as LucideIcon;
  const category = getCategory(tool.categoryId);
  const style = getCategoryStyle(tool.categoryId);

  return (
    <Link
      to={`/tools/${tool.slug}`}
      className="card-qt group flex h-full flex-col p-5 transition-all duration-200 hover:-translate-y-1 hover:border-primary-300 hover:shadow-lift dark:border-white/5 dark:bg-night-850/80 dark:backdrop-blur-sm dark:hover:border-primary-500/40"
    >
      <div className="flex items-start justify-between gap-2">
        <span className={`icon-tile ${style.tile} transition-transform duration-200 group-hover:scale-105`}>
          <Icon className="h-5 w-5" />
        </span>
        <span className="flex flex-wrap justify-end gap-1.5">
          {tool.isAI && (
            <span className="badge-soon">
              <Sparkles className="h-2.5 w-2.5" />
              AI
            </span>
          )}
          {tool.isNew && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Zap className="h-2.5 w-2.5" />
              New
            </span>
          )}
          {tool.isFree && (
            <span className="inline-flex items-center rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-600 dark:bg-primary-600/10 dark:text-primary-300">
              Free
            </span>
          )}
        </span>
      </div>

      <h3 className="mt-4 font-semibold text-ink-900 dark:text-white">{tool.name}</h3>
      <p className="mt-1.5 flex-1 text-sm leading-relaxed text-ink-500 dark:text-slate-400">{tool.description}</p>

      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 dark:border-white/5">
        <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink-500 dark:bg-night-800 dark:text-slate-400">
          {category?.name ?? 'Tool'}
        </span>
        <span className={`flex items-center gap-1 text-sm font-medium text-primary-600 transition-all duration-200 group-hover:gap-1.5 dark:text-primary-400`}>
          Open Tool
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  );
}
