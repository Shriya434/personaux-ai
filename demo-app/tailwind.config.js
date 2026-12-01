/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        shop: {
          primary: '#2563eb',
          'primary-dark': '#1d4ed8',
          accent: '#f59e0b',
          success: '#10b981',
          danger: '#ef4444',
          warn: '#f97316',
        }
      }
    },
  },
  plugins: [],
}
