export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#002970', dark: '#001d52', light: '#1a4a8a' },
        amber: { DEFAULT: '#F5A623', light: '#FFF8EC', dark: '#c8841c' },
        success: { DEFAULT: '#00A86B', light: '#E8FBF3' },
        danger: { DEFAULT: '#E53935', light: '#FEE8E8' },
        surface: '#F7F8FA',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        card: '0 2px 6px rgba(0,41,112,0.06)',
        nav: '0 -2px 10px rgba(0,0,0,0.05)',
      },
    },
  },
  plugins: [],
}
