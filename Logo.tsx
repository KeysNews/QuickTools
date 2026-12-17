import { Link } from 'react-router-dom';

interface LogoProps {
  variant?: 'light' | 'dark' | 'auto';
  size?: 'sm' | 'md' | 'lg';
}

const sizeClasses = {
  sm: { box: 'h-7 w-7 rounded-lg', icon: 'h-4 w-4', text: 'text-base' },
  md: { box: 'h-8 w-8 rounded-xl', icon: 'h-4.5 w-4.5 h-5 w-5', text: 'text-lg' },
  lg: { box: 'h-10 w-10 rounded-xl', icon: 'h-5 w-5', text: 'text-xl' },
};

export function Logo({ variant = 'auto', size = 'md' }: LogoProps) {
  const s = sizeClasses[size];

  const boxBg =
    variant === 'light'
      ? 'bg-primary-600'
      : variant === 'dark'
        ? 'bg-primary-400'
        : 'bg-gradient-to-br from-primary-600 to-accent-600';

  const textColor = variant === 'light' ? 'text-white' : variant === 'dark' ? 'text-night-900' : 'text-ink-900 dark:text-white';

  return (
    <Link to="/" className="flex items-center gap-2.5 group" aria-label="QuickTools home">
      <span
        className={`relative flex items-center justify-center ${s.box} ${boxBg} shadow-soft transition-transform duration-200 group-hover:scale-105`}
      >
        <svg
          className={`${s.icon} text-white`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M13 2 L4.5 13.5 H11 L9.5 22 L19.5 10 H13.5 L13 2 Z" fill="currentColor" stroke="none" />
        </svg>
      </span>
      <span className={`${s.text} font-bold tracking-tight ${textColor}`}>
        Quick<span className="text-primary-600 dark:text-primary-400">Tools</span>
      </span>
    </Link>
  );
}
