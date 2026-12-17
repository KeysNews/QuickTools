import { Shield } from 'lucide-react';

const sections = [
  {
    title: 'Overview',
    body: 'This Privacy Policy explains how QuickTools handles information when you use the platform. QuickTools is in an early development stage, and this policy describes the intended approach rather than fully deployed systems.',
  },
  {
    title: 'Local processing',
    body: 'Wherever technically possible, tools will process your files and data locally in your browser. When a tool requires server-side processing, we will clearly indicate it before you use the tool.',
  },
  {
    title: 'Data we collect',
    body: 'At this stage, we do not operate user accounts and do not collect personal data through the platform. Your theme preference is stored locally in your browser and never leaves your device.',
  },
  {
    title: 'Cookies',
    body: 'The current version of QuickTools does not use tracking cookies. If this changes in the future, this policy will be updated before any tracking is enabled.',
  },
  {
    title: 'Changes to this policy',
    body: 'As QuickTools evolves, this policy may be updated to reflect new features. Material changes will be highlighted on this page.',
  },
];

export function PrivacyPage() {
  return (
    <div className="container-qt py-16">
      <div className="mx-auto max-w-2xl">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-600/10 dark:text-primary-400">
            <Shield className="h-6 w-6" />
          </span>
          <h1 className="section-title mt-4">Privacy Policy</h1>
          <p className="section-subtitle">How QuickTools handles your information.</p>
        </div>

        <div className="mt-12 space-y-8">
          {sections.map((section, i) => (
            <div key={section.title}>
              <h2 className="text-lg font-semibold text-ink-900 dark:text-white">
                {i + 1}. {section.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-500 dark:text-slate-400">{section.body}</p>
            </div>
          ))}
        </div>

        <p className="mt-12 rounded-xl border border-line bg-white p-4 text-xs text-ink-400 dark:border-night-700 dark:bg-night-800 dark:text-slate-500">
          Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>
    </div>
  );
}
