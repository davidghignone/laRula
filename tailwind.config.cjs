/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          500: '#3b82f6', // Azul (puedes cambiarlo)
          600: '#2563eb',
        },
        maroon: {
          100: '#fde8e8',
          200: '#fbd5d5',
          300: '#f8b4b4',
          400: '#f98080',
        }
      }
    },
  },
  plugins: [],
}