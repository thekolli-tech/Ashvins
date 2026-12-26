/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-display)', 'Satoshi', 'Inter', 'sans-serif'],
        sans: ['var(--font-sans)', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        obsidian: '#0F1115',
        pulse: {
          DEFAULT: '#FF6B00',
          bright: '#FF8A00',
          deep: '#D95300',
          tint: '#FFF3E8',
        },
      },
    },
  },
  plugins: [],
};
