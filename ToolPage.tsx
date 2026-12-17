import { Suspense } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Info, Loader2, Wrench } from 'lucide-react';
import { getCategory, tools } from '@/data/tools';
import { getToolImplementation } from '@/data/toolImplementations';

export function ToolPage() {
  const { id } = useParams<{ id: string }>();
  const tool = tools.find((t) => t.slug === id);

  if (!tool) {
    return (
      <div className="container-qt py-24 text-center">
        <h1 className="section-title">Tool not found</h1>
        <p className="section-subtitle">The tool you are looking for does not exist yet.</p>
        <Link to="/tools" className="btn-primary mt-8">
          Browse all tools
        </Link>
      </div>
    );
  }

  const Implementation = getToolImplementation(tool.slug);

  if (Implementation) {
    return (
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-24" role="status" aria-live="polite">
            <Loader2 className="h-6 w-6 animate-spin text-primary-600 dark:text-primary-400" />
          </div>
        }
      >
        <Implementation tool={tool} />
      </Suspense>
    );
  }

  return <ComingSoonToolPage toolSlug={tool.slug} />;
}

function ComingSoonToolPage({ toolSlug }: { toolSlug: string }) {
  const tool = tools.find((t) => t.slug === toolSlug)!;
  const Icon = tool.icon;
  const category = getCategory(tool.categoryId);
  const related = tools.filter((t) => t.categoryId === tool.categoryId && t.id !== tool.id).slice(0, 3);

  return (
    <div className="container-qt py-12">
      <Link
        to="/tools"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 transition-colors hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400"
      >
        <ArrowLeft className="h-4 w-4" />
        All tools
      </Link>

      <div className="mt-6 flex items-center gap-4">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-600 to-accent-600 text-white shadow-glow">
          <Icon className="h-7 w-7" />
        </span>
        <div>
          <h1 className="section-title">{tool.name}</h1>
          <p className="section-subtitle mt-1">{tool.description}</p>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        {category && (
          <Link
            to={`/categories/${category.id}`}
            className="rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-ink-600 transition-colors hover:border-primary-300 hover:text-primary-600 dark:border-night-700 dark:bg-night-800 dark:text-slate-300"
          >
            {category.name}
          </Link>
        )}
        {tool.popular && (
          <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700 dark:bg-primary-600/10 dark:text-primary-400">
            Popular
          </span>
        )}
        {tool.isNew && (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
            New
          </span>
        )}
        {tool.isAI && (
          <span className="rounded-full bg-accent-50 px-3 py-1 text-xs font-medium text-accent-700 dark:bg-accent-500/10 dark:text-accent-300">
            AI
          </span>
        )}
      </div>

      <div className="card-qt mt-10 flex flex-col items-center gap-4 p-12 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
          <Wrench className="h-7 w-7" />
        </span>
        <h2 className="text-xl font-semibold text-ink-900 dark:text-white">This tool is not available yet</h2>
        <p className="max-w-md text-sm leading-relaxed text-ink-500 dark:text-slate-400">
          {tool.name} is part of the QuickTools catalogue and is currently in development. There is nothing to
          interact with here yet — instead of simulating results, we prefer to be upfront about it.
        </p>
        <Link to="/tools" className="btn-secondary mt-2">
          Explore the catalogue
        </Link>
      </div>

      {related.length > 0 && (
        <div className="mt-14">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-ink-400 dark:text-slate-500" />
            <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-slate-400">
              Related tools
            </h2>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {related.map((r) => {
              const RIcon = r.icon;
              return (
                <Link
                  key={r.id}
                  to={`/tools/${r.slug}`}
                  className="card-qt group flex items-center gap-3 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-lift dark:hover:border-primary-500/50"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-600/10 dark:text-primary-400">
                    <RIcon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-ink-900 dark:text-white">{r.name}</span>
                    <span className="block truncate text-xs text-ink-400 dark:text-slate-500">{r.description}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
