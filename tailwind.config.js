/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#750014',
          bright: '#FF1423',
          dark: '#4F000E',
          wash: '#F8ECEE',
        },
        ink: '#171717',
        silver: '#8B959E',
        paper: '#F6F6F4',
        line: '#D9DADD',
        white: '#FFFFFF',
      },
      fontFamily: {
        sans: ['Neue Haas Grotesk Text', 'Helvetica Neue', 'Helvetica', 'Arial', 'sans-serif'],
        display: ['Neue Haas Grotesk Display', 'Neue Haas Grotesk', 'Helvetica Neue', 'Helvetica', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
