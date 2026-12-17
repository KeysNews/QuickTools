import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, FileText, SearchX, ArrowRight } from 'lucide-react';
import { quickSearches, searchTools, getCategory } from '@/data/tools';

export function ToolSearch() {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const navigate = useNavigate();
  const boxRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => searchTools(query).slice(0, 6), [query]);
  const isOpen = focused && query.trim().length > 0;

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setFocused(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const go = (toolId: string) => {
    setQuery('');
    setFocused(false);
    navigate(`/tools/${toolId}`);
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setFocused(false);
      navigate(`/tools?q=${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <div className="relative mx-auto w-full max-w-xl" ref={boxRef}>
      <form onSubmit={onSubmit} role="search">
        <div
          className={`flex items-center gap-3 rounded-2xl border bg-white px-4 py-3.5 shadow-soft transition-all duration-200 dark:bg-night-800 ${
            focused
              ? 'border-primary-400 shadow-glow dark:border-primary-500'
              : 'border-line hover:border-primary-200 dark:border-night-700 dark:hover:border-primary-500/40'
          }`}
        >
          <Search className="h-5 w-5 shrink-0 text-ink-400 dark:text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            placeholder="Search for a tool... e.g. PDF Converter, Image Compressor, QR Generator"
            className="w-full bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400 dark:text-white dark:placeholder:text-slate-500"
            aria-label="Search for a tool"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink-400 transition-colors hover:bg-line/70 hover:text-ink-900 dark:text-slate-500 dark:hover:bg-night-700 dark:hover:text-white"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 animate-fade-in overflow-hidden rounded-2xl border border-line bg-white shadow-lift dark:border-night-700 dark:bg-night-800">
          {results.length > 0 ? (
            <ul className="py-2">
              {results.map((tool) => {
                const Icon = tool.icon;
                return (
                  <li key={tool.id}>
                    <button
                      onClick={() => go(tool.id)}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface dark:hover:bg-night-700"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-600/10 dark:text-primary-400">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink-900 dark:text-white">
                          {tool.name}
                        </span>
                        <span className="block truncate text-xs text-ink-400 dark:text-slate-500">
                          {getCategory(tool.categoryId)?.name}
                        </span>
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-ink-300 transition-transform group-hover:translate-x-0.5 dark:text-slate-600" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <SearchX className="h-6 w-6 text-ink-300 dark:text-slate-600" />
              <p className="text-sm font-medium text-ink-900 dark:text-white">No tools found</p>
              <p className="text-xs text-ink-400 dark:text-slate-500">
                Try "compress image", "convert pdf" or "format json".
              </p>
            </div>
          )}
          {results.length > 0 && (
            <button
              onClick={() => {
                setFocused(false);
                navigate(`/tools?q=${encodeURIComponent(query.trim())}`);
              }}
              className="flex w-full items-center justify-center gap-1.5 border-t border-line bg-surface py-2.5 text-xs font-medium text-primary-600 transition-colors hover:bg-primary-50 dark:border-night-700 dark:bg-night-700/50 dark:text-primary-400 dark:hover:bg-night-700"
            >
              <FileText className="h-3.5 w-3.5" />
              See all results for "{query.trim()}"
            </button>
          )}
        </div>
      )}
    </div>
  );
}
