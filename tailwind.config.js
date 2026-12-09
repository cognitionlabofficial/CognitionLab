/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#07090e',
        panel: '#0f141f',
        grid: '#182032',
        speed: '#06b6d4',
        compute: '#8b5cf6',
        fluid: '#10b981',
        social: '#f59e0b',
        axiom: '#f43f5e'
      },
      fontFamily: { mono: ['JetBrains Mono', 'Consolas', 'monospace'] }
    }
  },
  plugins: []
};