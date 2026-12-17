import { implementedToolIds } from '@/data/toolImplementations';
import { ToolCard } from '@/components/tools/ToolCard';
import { tools, type Tool } from '@/data/tools';

interface RelatedToolsProps {
  tool: Tool;
  limit?: number;
}

export function RelatedTools({ tool, limit = 3 }: RelatedToolsProps) {
  const related = tools
    .filter((t) => t.categoryId === tool.categoryId && t.id !== tool.id)
    .sort((a, b) => Number(implementedToolIds.has(b.id)) - Number(implementedToolIds.has(a.id)))
    .slice(0, limit);

  if (related.length === 0) return null;

  return (
    <section aria-label="Related tools">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-slate-400">
        Related tools
      </h2>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {related.map((r) => (
          <ToolCard key={r.id} tool={r} />
        ))}
      </div>
    </section>
  );
}
