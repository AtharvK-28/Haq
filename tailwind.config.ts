import type { Config } from 'tailwindcss';

const v = (name: string) => `var(--${name})`;

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('bg'),
        surface: v('surface'),
        'surface-2': v('surface-2'),
        border: v('border'),
        text: v('text'),
        muted: v('text-muted'),
        primary: v('primary'),
        'primary-hover': v('primary-hover'),
        'on-primary': v('on-primary'),
        accent: v('accent'),
        success: v('success'),
        warning: v('warning'),
        danger: v('danger'),
        info: v('info'),
        owed: v('money-owed'),
        paid: v('money-paid'),
        'primary-soft': v('primary-soft'),
        'success-soft': v('success-soft'),
        'danger-soft': v('danger-soft'),
        'warning-soft': v('warning-soft'),
        'info-soft': v('info-soft'),
        'accent-soft': v('accent-soft'),
        paper: v('paper'),
        ink: v('ink'),
        'ink-muted': v('ink-muted'),
        'paper-line': v('paper-line'),
        'who-1': v('who-1'),
        'who-2': v('who-2'),
        'who-3': v('who-3'),
        'who-4': v('who-4'),
        'who-5': v('who-5'),
        'who-6': v('who-6'),
        'on-who': v('on-who'),
      },
      fontFamily: {
        sans: ['Mukta', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // rem, so the "bigger text" setting (a larger root size) scales every word.
        display: ['3rem', { lineHeight: '3.5rem', fontWeight: '800' }],
        h1: ['2rem', { lineHeight: '2.5rem', fontWeight: '700' }],
        h2: ['1.5rem', { lineHeight: '2rem', fontWeight: '700' }],
        'body-lg': ['1.25rem', { lineHeight: '1.875rem' }],
        body: ['1rem', { lineHeight: '1.5rem' }],
        caption: ['0.875rem', { lineHeight: '1.25rem' }],
        label: ['0.875rem', { lineHeight: '1.25rem', fontWeight: '600', letterSpacing: '0.04em' }],
      },
      borderRadius: { sm: '8px', md: '12px', lg: '20px', xl: '28px' },
      boxShadow: {
        card: '0 1px 2px rgb(var(--shadow-rgb) / .06), 0 4px 12px rgb(var(--shadow-rgb) / .06)',
        lift: '0 1px 2px rgb(var(--shadow-rgb) / .08), 0 12px 32px -12px rgb(var(--shadow-rgb) / .28)',
        dock: '0 -8px 24px -12px rgb(var(--shadow-rgb) / .22)',
      },
      zIndex: { dock: '20', sheet: '25', nav: '30', overlay: '40' },
      transitionTimingFunction: { std: 'cubic-bezier(.2,.8,.2,1)' },
      maxWidth: { call: '560px', diary: '880px', page: '1120px' },
    },
  },
  plugins: [],
};
export default config;
