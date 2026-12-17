import { Link } from 'react-router-dom';
import { Home, Search } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="container-qt flex flex-col items-center py-28 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-600 to-accent-600 text-white shadow-glow">
        <Search className="h-8 w-8" />
      </span>
      <h1 className="mt-6 text-5xl font-extrabold tracking-tight text-ink-900 dark:text-white">404</h1>
      <p className="mt-2 text-lg font-medium text-ink-900 dark:text-white">Page not found</p>
      <p className="mt-2 max-w-sm text-sm text-ink-500 dark:text-slate-400">
        The page you are looking for does not exist or has been moved.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link to="/" className="btn-primary">
          <Home className="h-4 w-4" />
          Back to home
        </Link>
        <Link to="/tools" className="btn-secondary">
          Browse all tools
        </Link>
      </div>
    </div>
  );
}
