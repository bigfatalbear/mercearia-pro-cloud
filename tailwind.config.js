/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: 'var(--brand-primary, #16a34a)',
          accent: 'var(--brand-accent, #f59e0b)',
          tone: 'var(--brand-tone, #ffffff)',
          ink: 'var(--brand-ink, #111827)',
        },
      },
      boxShadow: {
        card: '0 1px 3px rgba(0,0,0,.08), 0 8px 24px rgba(0,0,0,.05)',
      },
    },
  },
  plugins: [],
};
