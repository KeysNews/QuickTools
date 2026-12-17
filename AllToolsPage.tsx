import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X, Loader2, Wrench } from 'lucide-react';
import { ToolGrid } from '@/components/tools/ToolGrid';
import { CategorySidebar, CategorySelector } from '@/components/tools/CategorySidebar';
import { ToolFilters, type QuickFilter } from '@/components/tools/ToolFilters';
import { ToolSort } from '@/components/tools/ToolSort';
import { EmptyState, ResultsCounter } from '@/components/tools/EmptyState';
import { categories, tools, sortTools, searchTools, type SortOption } from '@/data/tools';

const PAGE_SIZE = 12;

export function AllToolsPage() {
  const [params, setParams] = useSearchParams();
  const urlQuery = params.get('q') ?? '';
  const urlCategory = params.get('category') ?? 'all';

  const [search, setSearch] = useState(urlQuery);
  const [category, setCategory] = useState(urlCategory);
  const [filter, setFilter] = useState<QuickFilter>('all');
  const [sort, setSort] = useState<SortOption>('popular');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setSearch(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    setCategory(urlCategory);
  }, [urlCategory]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: tools.length };
    for (const cat of categories) c[cat.id] = tools.filter((t) => t.categoryId === cat.id).length;
    return c;
  }, []);

  const results = useMemo(() => {
    let pool = category === 'all' ? tools : tools.filter((t) => t.categoryId === category);
    switch (filter) {
      case 'free':
        pool = pool.filter((t) => t.isFree);
        break;
      case 'popular':
        pool = pool.filter((t) => t.popular);
        break;
      case 'ai':
        pool = pool.filter((t) => t.isAI);
        break;
      case 'new':
        pool = pool.filter((t) => t.isNew);
        break;
    }
    return sortTools(searchTools(search, pool), sort);
  }, [search, category, filter, sort]);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [search, category, filter, sort]);

  const handleLoadMore = () => {
    setLoadingMore(true);
    setTimeout(() => {
      setVisible((v) => v + PAGE_SIZE);
      setLoadingMore(false);
    }, 300);
  };

  const clearAll = () => {
    setSearch('');
    setCategory('all');
    setFilter('all');
    setSort('popular');
    if (urlQuery || urlCategory !== 'all') setParams({}, { replace: true });
  };

  const activeSearch = search.trim();

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line dark:border-night-700">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -top-28 left-1/2 h-[380px] w-[720px] -translate-x-1/2 rounded-full bg-gradient-to-r from-primary-100/60 via-accent-100/40 to-primary-100/60 blur-3xl dark:from-primary-600/10 dark:via-accent-600/10 dark:to-primary-600/10" />
        </div>
        <div className="container-qt relative flex flex-col items-center pb-12 pt-14 text-center sm:pt-16">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-600 to-accent-600 text-white shadow-glow">
            <Wrench className="h-5 w-5" />
          </span>
          <h1 className="mt-5 max-w-2xl text-4xl font-extrabold tracking-tight text-ink-900 sm:text-5xl dark:text-white">
            All the tools you need.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-500 sm:text-lg dark:text-slate-400">
            Explore our collection of powerful online tools designed to simplify your everyday tasks.
          </p>

          <div className="mt-8 w-full max-w-xl">
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3.5 shadow-soft transition-all duration-200 focus-within:border-primary-400 focus-within:shadow-glow dark:border-night-700 dark:bg-night-800">
              <Search className="h-5 w-5 shrink-0 text-ink-400 dark:text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tools by name, category or task..."
                className="w-full bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400 dark:text-white dark:placeholder:text-slate-500"
                aria-label="Search tools"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink-400 transition-colors hover:bg-line/70 hover:text-ink-900 dark:text-slate-500 dark:hover:bg-night-700 dark:hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-1 gap-y-1 text-sm">
            <span className="text-ink-400 dark:text-slate-500">Popular:</span>
            {['PDF', 'Images', 'Text', 'Calculators', 'Developers'].map((label) => {
              const cat = categories.find((c) => c.shortName === label);
              return (
                <button
                  key={label}
                  onClick={() => cat && setCategory(cat.id)}
                  className="rounded-lg px-2 py-1 font-medium text-primary-600 transition-colors hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-600/10"
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main layout */}
      <div className="container-qt py-10">
        <div className="flex gap-8">
          {/* Sidebar */}
          <aside className="hidden w-60 shrink-0 lg:block" aria-label="Categories">
            <div className="sticky top-24">
              <CategorySidebar categories={categories} active={category} onChange={setCategory} counts={counts} />
            </div>
          </aside>

          {/* Results */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <ResultsCounter count={results.length} total={tools.length} />
              <ToolSort value={sort} onChange={setSort} />
            </div>

            <div className="mt-4">
              <CategorySelector categories={categories} active={category} onChange={setCategory} counts={counts} />
            </div>

            <div className="mt-4">
              <ToolFilters active={filter} onChange={setFilter} />
            </div>

            <div className="mt-6">
              {results.length > 0 ? (
                <>
                  <ToolGrid tools={results.slice(0, visible)} />
                  {visible < results.length && (
                    <div className="mt-10 text-center">
                      <button onClick={handleLoadMore} disabled={loadingMore} className="btn-secondary">
                        {loadingMore ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Loading...
                          </>
                        ) : (
                          'Load more tools'
                        )}
                      </button>
                      <p className="mt-2 text-xs text-ink-400 dark:text-slate-500">
                        Showing {Math.min(visible, results.length)} of {results.length}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <EmptyState
                  query={activeSearch || undefined}
                  onClear={activeSearch || category !== 'all' || filter !== 'all' ? clearAll : undefined}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
