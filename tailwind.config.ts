import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Hex values (not var(--…)) so opacity modifiers such as `text-paper/70` or `bg-noir/60` work.
      // Keep in sync with the :root tokens in src/styles/globals.css.
      colors: {
        noir: '#140e0b',
        espresso: '#2a1c16',
        ganache: '#4a3228',
        ivory: '#fbf7f0',
        creme: '#f2e8d9',
        vanilla: '#e8d9c0',
        champagne: '#c9a46a',
        'gold-light': '#e8cf9b',
        'gold-deep': '#9c7a43',
        copper: '#c77b43',
        brick: '#b0512f',
        framboise: '#8c2a3c',
        pistache: '#9daa7e',
        caramel: '#b8743a',
        ink: '#1a1310',
        paper: '#f5efe6',
        muted: '#8c7b6e',
      },
      fontFamily: {
        display: ['var(--font-display)'],
        body: ['var(--font-body)'],
        mono: ['var(--font-mono)'],
      },
      screens: { xs: '420px', '3xl': '1800px' },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'in-out-quart': 'cubic-bezier(0.76, 0, 0.24, 1)',
      },
    },
  },
  plugins: [],
} satisfies Config
