export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        deep: '#041780',
        brand: '#0038a1',
        accent: '#059FD2',
        cyan: '#52d2e3',
        logo: '#52d2e3',
        canvas: 'rgb(var(--color-canvas) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        line: 'rgb(var(--color-line) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Poppins', 'sans-serif'],
        display: ['Poppins', 'sans-serif'],
      },
      boxShadow: {
        panel: '0 28px 80px rgb(4 23 128 / 0.22)',
        glow: '0 24px 80px rgb(5 159 210 / 0.28)',
      },
    },
  },
}
