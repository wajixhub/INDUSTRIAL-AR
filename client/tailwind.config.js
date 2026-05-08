/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        industrial: {
          bg:      '#1a1a2e',
          card:    '#16213e',
          border:  '#0f3460',
          blue:    '#0066cc',
          yellow:  '#f59e0b',
          red:     '#dc2626',
          green:   '#16a34a',
          text:    '#f1f5f9',
          muted:   '#94a3b8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
