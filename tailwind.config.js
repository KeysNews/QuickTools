/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        surface: '#F8FAFC',
        primary: {
          50: '#F5F3FF',
          100: '#EDE9FE',
          200: '#DDD6FE',
          300: '#C4B5FD',
          400: '#A78BFA',
          500: '#8B5CF6',
          600: '#7C3AED',
          700: '#6D28D9',
          800: '#5B21B6',
          900: '#4C1D95',
        },
        accent: {
          50: '#ECFEFF',
          100: '#CFFAFE',
          200: '#A5F3FC',
          300: '#67E8F9',
          400: '#22D3EE',
          500: '#06B6D4',
          600: '#0891B2',
          700: '#0E7490',
        },
        pink: {
          400: '#F472B6',
          500: '#EC4899',
          600: '#DB2777',
        },
        ink: {
          900: '#111827',
          600: '#4B5563',
          500: '#64748B',
          400: '#94A3B8',
          300: '#CBD5E1',
        },
        line: '#E2E8F0',
        night: {
          950: '#0B1020',
          900: '#11152A',
          850: '#171A31',
          800: '#202440',
          700: '#2B3055',
          600: '#3B4169',
        },
        textmain: '#F8FAFC',
        textdim: '#A1A1B5',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(11, 16, 32, 0.06), 0 4px 12px rgba(11, 16, 32, 0.06)',
        lift: '0 4px 6px rgba(11, 16, 32, 0.06), 0 12px 28px rgba(11, 16, 32, 0.12)',
        glow: '0 0 0 1px rgba(124, 58, 237, 0.18), 0 8px 32px rgba(124, 58, 237, 0.22)',
        'glow-cyan': '0 0 0 1px rgba(34, 211, 238, 0.16), 0 8px 32px rgba(34, 211, 238, 0.14)',
      },
      animation: {
        'fade-up': 'fadeUp 0.5s ease-out both',
        'fade-in': 'fadeIn 0.3s ease-out both',
        'orb-a': 'orbA 26s ease-in-out infinite alternate',
        'orb-b': 'orbB 32s ease-in-out infinite alternate',
        'orb-c': 'orbC 38s ease-in-out infinite alternate',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        orbA: {
          '0%': { transform: 'translate(-8%, -6%) scale(1)' },
          '100%': { transform: 'translate(9%, 8%) scale(1.18)' },
        },
        orbB: {
          '0%': { transform: 'translate(6%, 10%) scale(1.1)' },
          '100%': { transform: 'translate(-10%, -8%) scale(0.94)' },
        },
        orbC: {
          '0%': { transform: 'translate(0%, 4%) scale(1)' },
          '100%': { transform: 'translate(7%, -9%) scale(1.14)' },
        },
      },
    },
  },
  plugins: [],
};
