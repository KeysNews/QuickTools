import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { CategoryCard, ToolCardLegacy } from '@/components/cards';
import { categories, tools, getCategory } from '@/data/tools';

export function CategoriesPage() {
  return (
    <div className="container-qt py-12">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="section-title">Categories</h1>
        <p className="section-subtitle">Find the right tools for every task.</p>
      </div>
      <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {categories.map((category) => (
          <CategoryCard key={category.id} category={category} />
        ))}
      </div>
    </div>
  );
}

export function CategoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const category = categories.find((c) => c.id === id);

  if (!category) {
    return (
      <div className="container-qt py-24 text-center">
        <h1 className="section-title">Category not found</h1>
        <p className="section-subtitle">The category you are looking for does not exist.</p>
        <Link to="/categories" className="btn-primary mt-8">
          Browse all categories
        </Link>
      </div>
    );
  }

  const Icon = category.icon;
  const categoryTools = tools.filter((t) => t.categoryId === category.id);

  return (
    <div className="container-qt py-12">
      <Link
        to="/categories"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 transition-colors hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400"
      >
        <ArrowLeft className="h-4 w-4" />
        All categories
      </Link>

      <div className="mt-6 flex items-center gap-4">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-600 to-accent-600 text-white shadow-glow">
          <Icon className="h-7 w-7" />
        </span>
        <div>
          <h1 className="section-title">{category.name}</h1>
          <p className="section-subtitle mt-1">{category.description}</p>
        </div>
      </div>

      <p className="mt-4 text-xs text-ink-400 dark:text-slate-500">
        {categoryTools.length} tools in the catalogue — all entries are demonstration listings while real
        processing is being built.
      </p>

      {categoryTools.length > 0 ? (
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {categoryTools.map((tool) => (
            <ToolCardLegacy key={tool.id} tool={tool} />
          ))}
        </div>
      ) : (
        <div className="card-qt mt-10 p-10 text-center">
          <p className="font-medium text-ink-900 dark:text-white">No tools in this category yet</p>
          <p className="mt-1 text-sm text-ink-500 dark:text-slate-400">
            Tools for this category are being prepared and will appear here soon.
          </p>
        </div>
      )}
    </div>
  );
}
