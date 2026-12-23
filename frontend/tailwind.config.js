/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        cinema: {
          bg: 'rgb(var(--color-bg) / <alpha-value>)',
          surface: 'rgb(var(--color-surface) / <alpha-value>)',
          elevated: 'rgb(var(--color-elevated) / <alpha-value>)',
          border: 'rgb(var(--color-border) / <alpha-value>)',
          ink: 'rgb(var(--color-ink) / <alpha-value>)',
          muted: 'rgb(var(--color-muted) / <alpha-value>)',
          gold: 'rgb(var(--color-gold) / <alpha-value>)',
          crimson: 'rgb(var(--color-crimson) / <alpha-value>)',
        },
      },
      fontFamily: {
        serif: ['"Instrument Serif"', '"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        poster: '0 18px 42px -18px rgba(0, 0, 0, 0.72)',
        subtle: '0 8px 30px -12px rgba(0, 0, 0, 0.35)',
      },
    },
  },
  plugins: [],
};
