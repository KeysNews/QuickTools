import { ChevronDown } from 'lucide-react';
import type { ToolFAQEntry } from '@/components/tools/page/ToolPageLayout';

export function ToolFAQ({ faqs }: { faqs: ToolFAQEntry[] }) {
  return (
    <div>
      <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-slate-400">
        Frequently asked questions
      </h2>
      <div className="card-qt mt-4 divide-y divide-line dark:divide-night-700">
        {faqs.map((faq) => (
          <details key={faq.question} className="group px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-ink-900 dark:text-white [&::-webkit-details-marker]:hidden">
              {faq.question}
              <ChevronDown className="h-4 w-4 shrink-0 text-ink-400 transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-500 dark:text-slate-400">{faq.answer}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
