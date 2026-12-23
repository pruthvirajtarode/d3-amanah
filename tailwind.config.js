/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0D113E',
          light: '#151B54',
          dark: '#090C2B',
        },
        gold: {
          DEFAULT: '#F5C518',
          hover: '#EAB308',
        },
        slatebg: '#F4F6FB',
        magenta: '#E93A7D',
        brand: {
          primary: 'var(--brand-primary, #0D113E)',
          accent: 'var(--brand-accent, #F5C518)',
        },
      },
      fontFamily: {
        heading: ['"Manrope"', '"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04), 0 2px 6px rgba(15, 23, 42, 0.03)',
        elevated: '0 10px 28px -6px rgba(15, 23, 42, 0.09), 0 4px 10px -4px rgba(15, 23, 42, 0.04)',
      },
    },
  },
  plugins: [],
};
