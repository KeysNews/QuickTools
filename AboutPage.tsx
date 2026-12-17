import { Link } from 'react-router-dom';
import { Compass, Eye, HeartHandshake, Lightbulb } from 'lucide-react';

const values = [
  { icon: Lightbulb, title: 'Simplicity', text: 'Tools that just work, without manuals or learning curves.' },
  { icon: Eye, title: 'Privacy', text: 'Local-first processing in your browser whenever technically possible.' },
  { icon: Compass, title: 'Accessibility', text: 'Available to everyone, on any device, directly in the browser.' },
  { icon: HeartHandshake, title: 'Trust', text: 'Honest about what works today and what is still on the roadmap.' },
];

export function AboutPage() {
  return (
    <div className="container-qt py-16">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="section-title">About QuickTools</h1>
        <p className="section-subtitle">
          QuickTools is a global platform that brings useful digital tools together in one place — so anyone can
          convert, calculate, create, edit and organize without installing a single program.
        </p>
      </div>

      <div className="mx-auto mt-12 max-w-3xl">
        <div className="card-qt p-8">
          <h2 className="text-xl font-semibold text-ink-900 dark:text-white">Our mission</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-500 dark:text-slate-400">
            We believe everyday digital tasks should take seconds, not hours. QuickTools exists to remove friction:
            one platform, one search bar, and the right tool for the task — for students, professionals, companies,
            creators and developers.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink-500 dark:text-slate-400">
            This is an early stage of the platform. The homepage and navigation are live, and the tools catalogue is
            demonstrative while real processing capabilities are being built.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
          {values.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card-qt p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-600/10 dark:text-primary-400">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-semibold text-ink-900 dark:text-white">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500 dark:text-slate-400">{text}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 text-center">
          <Link to="/tools" className="btn-primary">
            Explore the tools
          </Link>
        </div>
      </div>
    </div>
  );
}
