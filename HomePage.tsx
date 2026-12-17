import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, Zap, Lock, Globe, Layers, MousePointerClick, Wand2, Workflow, Bot, Download } from 'lucide-react';
import { Hero } from '@/components/home/Hero';
import { CategoryCard, ToolCardLegacy as ToolCard, SectionHeading } from '@/components/cards';
import { categories, popularTools } from '@/data/tools';

const trustItems = [
  { icon: MousePointerClick, label: 'Easy to Use' },
  { icon: Zap, label: 'Fast & Simple' },
  { icon: Download, label: 'No Installation' },
  { icon: Sparkles, label: 'Free Basic Tools' },
];

const whyItems = [
  { icon: Layers, title: 'All in One Place', text: 'Find multiple tools in a single platform, organized and ready to use.' },
  { icon: Zap, title: 'Fast & Simple', text: 'Complete tasks in a few clicks, without complicated processes.' },
  { icon: Lock, title: 'Privacy First', text: 'We prioritize local processing in your browser whenever technically possible.' },
  { icon: Download, title: 'No Installation', text: 'Use every tool directly in your browser — nothing to download or install.' },
  { icon: Sparkles, title: 'Free Access', text: 'Access the basic features for free, with room to grow.' },
  { icon: Globe, title: 'Everywhere', text: 'Use QuickTools on your computer, tablet or smartphone.' },
];

const smartItems = [
  {
    icon: Wand2,
    title: 'Smart Search',
    text: 'Find the right tool through natural language searches — describe the task, get the tool.',
  },
  {
    icon: Workflow,
    title: 'Smart Workflows',
    text: 'Combine multiple tools to complete tasks in sequence, without switching between apps.',
  },
  {
    icon: Bot,
    title: 'AI Assistant',
    text: 'Get intelligent assistance to simplify your everyday digital tasks, step by step.',
  },
];

export function HomePage() {
  return (
    <>
      <Hero />

      {/* Trust strip */}
      <section className="border-y border-line bg-white dark:border-night-700 dark:bg-night-800/50">
        <div className="container-qt grid grid-cols-2 gap-6 py-8 sm:grid-cols-4">
          {trustItems.map(({ icon: Icon, label }) => (
            <div key={label} className="flex items-center justify-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-600/10 dark:text-primary-400">
                <Icon className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-ink-900 dark:text-slate-200">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="py-20">
        <div className="container-qt">
          <SectionHeading title="Explore by Category" subtitle="Find the right tools for every task." />
          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {categories.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
        </div>
      </section>

      {/* Popular tools */}
      <section className="border-t border-line bg-white py-20 dark:border-night-700 dark:bg-night-800/30">
        <div className="container-qt">
          <SectionHeading title="Popular Tools" subtitle="Tools people use every day." />
          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {popularTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link to="/tools" className="btn-secondary">
              View All Tools
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Why QuickTools */}
      <section className="py-20">
        <div className="container-qt">
          <SectionHeading
            title="Why QuickTools?"
            subtitle="Everything you need to get things done, without unnecessary complexity."
          />
          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {whyItems.map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="card-qt group p-6 transition-all duration-200 hover:-translate-y-1 hover:shadow-lift"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary-50 to-accent-50 text-primary-600 transition-colors duration-200 group-hover:from-primary-600 group-hover:to-accent-600 group-hover:text-white dark:from-primary-600/15 dark:to-accent-600/15 dark:text-primary-400">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-semibold text-ink-900 dark:text-white">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-500 dark:text-slate-400">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Smart tools vision */}
      <section className="relative overflow-hidden border-y border-line py-20 dark:border-night-700">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary-50 via-surface to-accent-50 dark:from-primary-600/10 dark:via-night-900 dark:to-accent-600/10" aria-hidden="true" />
        <div className="container-qt relative">
          <div className="mx-auto max-w-2xl text-center">
            <span className="badge-soon mx-auto">Planned features</span>
            <h2 className="section-title mt-4">Work Smarter with QuickTools</h2>
            <p className="section-subtitle">
              Discover a smarter way to complete everyday digital tasks. These capabilities are part of our vision
              and are currently in development.
            </p>
          </div>
          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
            {smartItems.map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="group rounded-2xl border border-line bg-white/80 p-6 backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lift dark:border-night-700 dark:bg-night-800/80"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary-600 to-accent-600 text-white shadow-glow">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="badge-soon">In development</span>
                </div>
                <h3 className="mt-4 font-semibold text-ink-900 dark:text-white">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-500 dark:text-slate-400">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20">
        <div className="container-qt">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-700 via-primary-600 to-accent-600 px-6 py-16 text-center shadow-lift sm:px-12">
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
              <div className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
              <div className="absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-accent-400/20 blur-3xl" />
            </div>
            <div className="relative">
              <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Ready to simplify your digital life?
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-primary-100">
                Start exploring powerful tools designed to make your everyday work easier.
              </p>
              <Link
                to="/tools"
                className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-primary-700 shadow-lift transition-all duration-200 hover:bg-primary-50 hover:shadow-glow focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary-600 active:scale-[0.98]"
              >
                Explore All Tools
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
