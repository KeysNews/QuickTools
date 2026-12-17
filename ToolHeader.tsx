import { Sparkles, Zap, type LucideIcon } from 'lucide-react';
import type { Tool } from '@/data/tools';

export function ToolHeader({ tool }: { tool: Tool }) {
  const Icon = tool.icon as LucideIcon;

  return (
    <header className="flex items-start gap-4">
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-600 to-accent-600 text-white shadow-glow">
        <Icon className="h-7 w-7" />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-3xl font-bold tracking-tight text-ink-900 dark:text-white">{tool.name}</h1>
          {tool.status === 'coming-soon' && <span className="badge-soon">Coming soon</span>}
          {tool.isNew && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Zap className="h-2.5 w-2.5" />
              New
            </span>
          )}
          {tool.isAI && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-600 dark:bg-accent-500/10 dark:text-accent-300">
              <Sparkles className="h-2.5 w-2.5" />
              AI
            </span>
          )}
        </div>
        <p className="mt-2 text-base leading-relaxed text-ink-500 dark:text-slate-400">{tool.description}</p>
      </div>
    </header>
  );
}
