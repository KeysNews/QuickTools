import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { getCategory, type Tool } from '@/data/tools';
import { ToolHeader } from './ToolHeader';
import { RelatedTools } from './RelatedTools';
import { ToolInstructions } from '@/components/tools/info/ToolInstructions';
import { ToolFAQ } from '@/components/tools/info/ToolFAQ';

export interface ToolFAQEntry {
  question: string;
  answer: string;
}

interface ToolPageLayoutProps {
  tool: Tool;
  workspace: ReactNode;
  instructions: string[];
  faqs: ToolFAQEntry[];
  privacyNote: string;
  educational?: Array<{ title: string; formula: string; example: string }>;
  educationalTitle?: string;
}

export function ToolPageLayout({ tool, workspace, instructions, faqs, privacyNote, educational, educationalTitle }: ToolPageLayoutProps) {
  const category = getCategory(tool.categoryId);

  return (
    <div className="container-qt py-10 sm:py-12">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm">
        <Link
          to="/"
          className="flex items-center gap-1 font-medium text-ink-500 transition-colors hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400"
        >
          <Home className="h-3.5 w-3.5" />
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-ink-300 dark:text-slate-600" />
        {category && (
          <>
            <Link
              to={`/categories/${category.id}`}
              className="font-medium text-ink-500 transition-colors hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400"
            >
              {category.name}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-ink-300 dark:text-slate-600" />
          </>
        )}
        <span aria-current="page" className="font-medium text-ink-900 dark:text-white">
          {tool.name}
        </span>
      </nav>

      <div className="mx-auto mt-8 max-w-4xl">
        <ToolHeader tool={tool} />

        <div className="mt-8">{workspace}</div>

        <section className="mt-10">
          <ToolInstructions steps={instructions} />
        </section>

        <section className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <p className="text-sm font-medium leading-relaxed text-emerald-800 dark:text-emerald-300">{privacyNote}</p>
        </section>

        {educational && educational.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-bold text-ink-900 dark:text-white">{educationalTitle ?? 'How it works'}</h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {educational.map((e) => (
                <div key={e.title} className="rounded-xl border border-line bg-white p-4 dark:border-night-700 dark:bg-night-800">
                  <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{e.title}</h3>
                  <p className="mt-1.5 rounded-lg bg-surface px-3 py-2 font-mono text-sm text-primary-700 dark:bg-night-800 dark:text-primary-300">{e.formula}</p>
                  <p className="mt-2 text-xs leading-relaxed text-ink-500 dark:text-slate-400">{e.example}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="mt-10">
          <ToolFAQ faqs={faqs} />
        </section>

        <div className="mt-12">
          <RelatedTools tool={tool} />
        </div>
      </div>
    </div>
  );
}
