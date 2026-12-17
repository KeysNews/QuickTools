import { useState } from 'react';
import { Mail, MapPin, MessageSquare, Send } from 'lucide-react';

export function ContactPage() {
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', message: '' });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  const inputClass =
    'w-full rounded-xl border border-line bg-white px-4 py-2.5 text-sm text-ink-900 outline-none transition-colors placeholder:text-ink-400 focus:border-primary-400 focus:ring-2 focus:ring-primary-500/20 dark:border-night-700 dark:bg-night-800 dark:text-white dark:placeholder:text-slate-500';

  return (
    <div className="container-qt py-16">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="section-title">Contact</h1>
        <p className="section-subtitle">Questions, feedback or partnership ideas? We would love to hear from you.</p>
      </div>

      <div className="mx-auto mt-12 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-3">
        {[
          { icon: Mail, title: 'Email', text: 'hello@quicktools.app' },
          { icon: MessageSquare, title: 'Feedback', text: 'Suggestions shape the roadmap.' },
          { icon: MapPin, title: 'Global', text: 'Fully remote, serving the world.' },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="card-qt flex flex-col items-center p-6 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-600/10 dark:text-primary-400">
              <Icon className="h-5 w-5" />
            </span>
            <h3 className="mt-3 font-semibold text-ink-900 dark:text-white">{title}</h3>
            <p className="mt-1 text-sm text-ink-500 dark:text-slate-400">{text}</p>
          </div>
        ))}
      </div>

      <div className="card-qt mx-auto mt-10 max-w-2xl p-8">
        {sent ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Send className="h-5 w-5" />
            </span>
            <h2 className="text-lg font-semibold text-ink-900 dark:text-white">Message received</h2>
            <p className="max-w-sm text-sm text-ink-500 dark:text-slate-400">
              Thank you for reaching out. This is a demonstration form — no message was actually sent yet. Email
              support will be connected in an upcoming release.
            </p>
            <button onClick={() => setSent(false)} className="btn-secondary mt-2">
              Write another message
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-5">
            <div>
              <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">
                Name
              </label>
              <input
                id="name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Your name"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="message" className="mb-1.5 block text-sm font-medium text-ink-900 dark:text-slate-200">
                Message
              </label>
              <textarea
                id="message"
                required
                rows={5}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="How can we help?"
                className={`${inputClass} resize-y`}
              />
            </div>
            <button type="submit" className="btn-primary w-full sm:w-auto">
              <Send className="h-4 w-4" />
              Send message
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
