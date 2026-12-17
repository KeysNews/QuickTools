import { Link } from 'react-router-dom';
import { ArrowRight, LayoutGrid } from 'lucide-react';
import { ToolSearch } from '@/components/home/ToolSearch';
import { quickSearches } from '@/data/tools';

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* decorative background */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute -top-32 left-1/2 h-[480px] w-[820px] -translate-x-1/2 rounded-full bg-gradient-to-r from-primary-100/70 via-accent-100/50 to-primary-100/70 blur-3xl dark:from-primary-600/15 dark:via-accent-600/10 dark:to-primary-600/15" />
        <div className="absolute left-[8%] top-24 hidden h-2 w-2 rounded-full bg-primary-300 dark:bg-primary-600 lg:block" />
        <div className="absolute right-[12%] top-40 hidden h-1.5 w-1.5 rounded-full bg-accent-300 dark:bg-accent-500 lg:block" />
        <div className="absolute bottom-16 left-[18%] hidden h-1.5 w-1.5 rounded-full bg-accent-400/60 dark:bg-accent-500/40 lg:block" />
      </div>

      <div className="container-qt relative flex flex-col items-center px-4 pb-20 pt-16 text-center sm:pt-24 lg:pb-24">
        <span className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-1.5 text-xs font-medium text-ink-600 shadow-soft dark:border-night-700 dark:bg-night-800 dark:text-slate-300">
          <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />
          Powerful tools. Simple solutions.
        </span>

        <h1 className="animate-fade-up mt-6 max-w-3xl text-4xl font-extrabold leading-[1.1] tracking-tight text-ink-900 sm:text-5xl lg:text-6xl dark:text-white" style={{ animationDelay: '60ms' }}>
          Everything you need.{' '}
          <span className="bg-gradient-to-r from-primary-600 to-accent-600 bg-clip-text text-transparent dark:from-primary-400 dark:to-accent-400">
            One place.
          </span>
        </h1>

        <p className="animate-fade-up mt-5 max-w-2xl text-base leading-relaxed text-ink-500 sm:text-lg dark:text-slate-400" style={{ animationDelay: '120ms' }}>
          Discover powerful online tools to convert, calculate, create, edit and simplify your everyday tasks.
          Everything in one place.
        </p>

        <div className="animate-fade-up mt-8 w-full" style={{ animationDelay: '180ms' }}>
          <ToolSearch />
        </div>

        <div className="animate-fade-up mt-4 flex flex-wrap items-center justify-center gap-x-1 gap-y-1 text-sm" style={{ animationDelay: '220ms' }}>
          <span className="text-ink-400 dark:text-slate-500">Popular:</span>
          {quickSearches.map((s) => (
            <Link
              key={s.label}
              to={`/tools?q=${encodeURIComponent(s.query)}`}
              className="rounded-lg px-2 py-1 font-medium text-primary-600 transition-colors hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-600/10"
            >
              {s.label}
            </Link>
          ))}
        </div>

        <div className="animate-fade-up mt-8 flex flex-col items-center gap-3 sm:flex-row" style={{ animationDelay: '260ms' }}>
          <Link to="/tools" className="btn-primary">
            Explore All Tools
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/categories" className="btn-secondary">
            <LayoutGrid className="h-4 w-4" />
            Browse Categories
          </Link>
        </div>
      </div>
    </section>
  );
}
