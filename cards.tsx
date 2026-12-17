import { Link } from 'react-router-dom';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import { getCategory, tools, type Category, type Tool } from '@/data/tools';
import { getCategoryStyle } from '@/lib/categoryStyles';

export function CategoryCard({ category }: { category: Category }) {
  const Icon = category.icon;
  const count = tools.filter((t) => t.categoryId === category.id).length;
  const style = getCategoryStyle(category.id);

  return (
    <Link
      to={`/categories/${category.id}`}
      className="card-qt group relative flex flex-col p-5 transition-all duration-200 hover:-translate-y-1 hover:border-primary-300 hover:shadow-lift dark:border-white/5 dark:bg-night-850/80 dark:backdrop-blur-sm dark:hover:border-primary-500/40"
    >
      <span className={`icon-tile ${style.tile} transition-transform duration-200 group-hover:scale-105`}>
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="mt-4 font-semibold text-ink-900 dark:text-white">{category.name}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-500 dark:text-slate-400">{category.description}</p>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 dark:border-white/5">
        <span className="text-xs font-medium text-ink-400 dark:text-slate-500">
          {count} {count === 1 ? 'tool' : 'tools'} in catalogue
        </span>
        <span className="flex items-center gap-1 text-sm font-medium text-primary-600 opacity-0 transition-all duration-200 group-hover:opacity-100 dark:text-primary-400">
          Browse
          <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  );
}

export function SectionHeading({ title, subtitle, icon: Icon }: { title: string; subtitle?: string; icon?: LucideIcon }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {Icon && (
        <span className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-600 to-accent-600 text-white shadow-glow">
          <Icon className="h-5 w-5" />
        </span>
      )}
      <h2 className="section-title">{title}</h2>
      {subtitle && <p className="section-subtitle">{subtitle}</p>}
    </div>
  );
}

export function ToolCardLegacy({ tool }: { tool: Tool }) {
  const Icon = tool.icon;
  const category = getCategory(tool.categoryId);
  const style = getCategoryStyle(tool.categoryId);

  return (
    <Link
      to={`/tools/${tool.slug}`}
      className="card-qt group flex h-full flex-col p-5 transition-all duration-200 hover:-translate-y-1 hover:border-primary-300 hover:shadow-lift dark:border-white/5 dark:bg-night-850/80 dark:backdrop-blur-sm dark:hover:border-primary-500/40"
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`icon-tile ${style.tile} transition-transform duration-200 group-hover:scale-105`}>
          <Icon className="h-5 w-5" />
        </span>
        {tool.popular && <span className="badge-demo">Popular</span>}
      </div>
      <h3 className="mt-4 font-semibold text-ink-900 dark:text-white">{tool.name}</h3>
      <p className="mt-1.5 flex-1 text-sm leading-relaxed text-ink-500 dark:text-slate-400">{tool.description}</p>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 dark:border-white/5">
        <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink-500 dark:bg-night-800 dark:text-slate-400">
          {category?.name ?? 'Tool'}
        </span>
        <span className="flex items-center gap-1 text-sm font-medium text-primary-600 transition-all duration-200 group-hover:gap-2 dark:text-primary-400">
          Open Tool
          <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  );
}
