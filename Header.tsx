import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Search, Menu, X, Sun, Moon, Globe, ChevronDown, Check } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useTheme } from '@/hooks/useTheme';
import { useLanguage, languages } from '@/hooks/useLanguage';

const navItems = [
  { label: 'Home', to: '/' },
  { label: 'All Tools', to: '/tools' },
  { label: 'Categories', to: '/categories' },
  { label: 'About Us', to: '/about' },
];

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const langRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) setLangOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${
      isActive
        ? 'text-primary-600 dark:text-primary-400'
        : 'text-ink-600 hover:text-ink-900 dark:text-slate-300 dark:hover:text-white'
    }`;

  return (
    <header
      className={`fixed top-0 z-50 w-full transition-all duration-300 ${
        scrolled
          ? 'border-b border-line bg-white/85 shadow-soft backdrop-blur-lg dark:border-white/10 dark:bg-night-950/80'
          : 'bg-transparent'
      }`}
    >
      <div className="container-qt flex h-16 items-center justify-between gap-4">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={navLinkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => navigate('/tools')}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-600 transition-colors hover:bg-line/60 hover:text-ink-900 dark:text-slate-300 dark:hover:bg-night-700 dark:hover:text-white"
            aria-label="Search tools"
          >
            <Search className="h-[18px] w-[18px]" />
          </button>

          <div className="relative" ref={langRef}>
            <button
              onClick={() => setLangOpen((o) => !o)}
              className="flex h-9 items-center gap-1 rounded-lg px-2 text-ink-600 transition-colors hover:bg-line/60 hover:text-ink-900 dark:text-slate-300 dark:hover:bg-night-700 dark:hover:text-white"
              aria-label="Select language"
              aria-expanded={langOpen}
            >
              <Globe className="h-[18px] w-[18px]" />
              <span className="hidden text-xs font-semibold uppercase sm:inline">{language.code}</span>
              <ChevronDown className={`h-3 w-3 transition-transform duration-200 ${langOpen ? 'rotate-180' : ''}`} />
            </button>
            {langOpen && (
              <div className="absolute right-0 top-full mt-2 w-44 animate-fade-in overflow-hidden rounded-xl border border-line bg-white py-1.5 shadow-lift dark:border-night-700 dark:bg-night-800">
                {languages.map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => {
                      setLanguage(lang.code);
                      setLangOpen(false);
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-sm transition-colors hover:bg-surface dark:hover:bg-night-700"
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex h-5 w-6 items-center justify-center rounded bg-line/70 text-[10px] font-bold text-ink-600 dark:bg-night-700 dark:text-slate-300">
                        {lang.flag}
                      </span>
                      <span className={language.code === lang.code ? 'font-semibold text-primary-600 dark:text-primary-400' : 'text-ink-900 dark:text-slate-100'}>
                        {lang.label}
                      </span>
                    </span>
                    {language.code === lang.code && <Check className="h-4 w-4 text-primary-600 dark:text-primary-400" />}
                  </button>
                ))}
                <p className="border-t border-line px-3 py-2 text-[11px] text-ink-400 dark:border-night-700 dark:text-slate-500">
                  More languages coming soon
                </p>
              </div>
            )}
          </div>

          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-600 transition-colors hover:bg-line/60 hover:text-ink-900 dark:text-slate-300 dark:hover:bg-night-700 dark:hover:text-white"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </button>

          <Link to="/tools" className="btn-primary ml-1 hidden !px-4 !py-2 lg:inline-flex">
            Explore Tools
          </Link>

          <button
            onClick={() => setMobileOpen((o) => !o)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-600 transition-colors hover:bg-line/60 dark:text-slate-300 dark:hover:bg-night-700 md:hidden"
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="animate-fade-in border-t border-line bg-white px-4 pb-4 pt-2 shadow-lift dark:border-white/10 dark:bg-night-900 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary-50 text-primary-600 dark:bg-primary-600/10 dark:text-primary-400'
                      : 'text-ink-600 hover:bg-surface dark:text-slate-300 dark:hover:bg-night-800'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <Link to="/tools" onClick={() => setMobileOpen(false)} className="btn-primary mt-2">
              Explore Tools
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
