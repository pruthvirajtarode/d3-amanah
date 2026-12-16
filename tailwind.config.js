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
        heading: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(13, 17, 62, 0.06), 0 1px 2px rgba(13, 17, 62, 0.04)',
        elevated: '0 10px 25px -5px rgba(13, 17, 62, 0.08), 0 8px 10px -6px rgba(13, 17, 62, 0.04)',
      },
    },
  },
  plugins: [],
};
