interface ToolInstructionsProps {
  steps: string[];
  title?: string;
}

export function ToolInstructions({ steps, title = 'How to use this tool' }: ToolInstructionsProps) {
  return (
    <div className="card-qt p-6">
      <h2 className="text-base font-semibold text-ink-900 dark:text-white">{title}</h2>
      <ol className="mt-4 space-y-3">
        {steps.map((step, i) => (
          <li key={step} className="flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold text-primary-600 dark:bg-primary-600/10 dark:text-primary-400">
              {i + 1}
            </span>
            <span className="text-sm leading-relaxed text-ink-600 dark:text-slate-300">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
