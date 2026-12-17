import { FileText } from 'lucide-react';

const sections = [
  {
    title: 'Acceptance of terms',
    body: 'By accessing or using QuickTools, you agree to be bound by these Terms of Service. If you do not agree with any part of these terms, please do not use the platform.',
  },
  {
    title: 'About the platform',
    body: 'QuickTools provides a collection of online tools for everyday digital tasks. The platform is currently in an early development stage: the catalogue of tools is demonstrative, and processing capabilities will be enabled progressively.',
  },
  {
    title: 'Acceptable use',
    body: 'You agree not to use QuickTools for any unlawful purpose, to attempt to disrupt the platform, or to use automated systems to access the service in a way that degrades its availability for others.',
  },
  {
    title: 'Intellectual property',
    body: 'The QuickTools name, logo and original design are the property of QuickTools. Content you process with the tools remains yours.',
  },
  {
    title: 'Disclaimer',
    body: 'QuickTools is provided "as is" without warranties of any kind. While we aim for accuracy and reliability, we do not guarantee that the tools will be uninterrupted or error-free at this stage.',
  },
  {
    title: 'Changes to these terms',
    body: 'These terms may be updated as the platform evolves. Continued use of QuickTools after changes are published constitutes acceptance of the revised terms.',
  },
];

export function TermsPage() {
  return (
    <div className="container-qt py-16">
      <div className="mx-auto max-w-2xl">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-600/10 dark:text-primary-400">
            <FileText className="h-6 w-6" />
          </span>
          <h1 className="section-title mt-4">Terms of Service</h1>
          <p className="section-subtitle">The rules for using QuickTools.</p>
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
