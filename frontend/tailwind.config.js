import typography from '@tailwindcss/typography'

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Antigravity Obsidian / Daylight Adaptive Palette
        ag: {
          canvas: 'rgb(var(--ag-canvas-rgb) / <alpha-value>)',
          sidebar: 'rgb(var(--ag-sidebar-rgb) / <alpha-value>)',
          panel: 'rgb(var(--ag-panel-rgb) / <alpha-value>)',
          elevated: 'rgb(var(--ag-elevated-rgb) / <alpha-value>)',
          hover: 'rgb(var(--ag-hover-rgb) / <alpha-value>)',
          code: 'rgb(var(--ag-code-rgb) / <alpha-value>)',
          border: 'rgb(var(--ag-border-rgb) / <alpha-value>)',
          strong: 'rgb(var(--ag-border-strong-rgb) / <alpha-value>)',
          primary: 'rgb(var(--ag-text-rgb) / <alpha-value>)',
          secondary: 'rgb(var(--ag-secondary-rgb) / <alpha-value>)',
          muted: 'rgb(var(--ag-muted-rgb) / <alpha-value>)',
          accent: 'rgb(var(--ag-accent-rgb) / <alpha-value>)',
          'accent-hover': 'rgb(var(--ag-accent-hover-rgb) / <alpha-value>)',
          indigo: 'rgb(var(--ag-indigo-rgb) / <alpha-value>)',
          cyan: 'rgb(var(--ag-cyan-rgb) / <alpha-value>)',
        },
        // Backwards-compatible semantic aliases
        surface: {
          950: 'rgb(var(--ag-sidebar-rgb) / <alpha-value>)',
          900: 'rgb(var(--ag-canvas-rgb) / <alpha-value>)',
          800: 'rgb(var(--ag-panel-rgb) / <alpha-value>)',
          700: 'rgb(var(--ag-border-rgb) / <alpha-value>)',
          600: 'rgb(var(--ag-border-strong-rgb) / <alpha-value>)',
          500: 'rgb(var(--ag-muted-rgb) / <alpha-value>)',
        },
        megan: {
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#4c8bf5',
          600: '#3b82f6',
          700: '#2563eb',
          800: '#1d4ed8',
          950: 'rgba(76, 139, 245, 0.14)',
        },
        carbon: {
          bg: 'rgb(var(--ag-canvas-rgb) / <alpha-value>)',
          sidebar: 'rgb(var(--ag-sidebar-rgb) / <alpha-value>)',
          card: 'rgb(var(--ag-panel-rgb) / <alpha-value>)',
          surface: 'rgb(var(--ag-elevated-rgb) / <alpha-value>)',
          hover: 'rgb(var(--ag-hover-rgb) / <alpha-value>)',
          border: 'rgb(var(--ag-border-rgb) / <alpha-value>)',
          borderLight: 'rgb(var(--ag-border-strong-rgb) / <alpha-value>)',
          text: 'rgb(var(--ag-text-rgb) / <alpha-value>)',
          muted: 'rgb(var(--ag-secondary-rgb) / <alpha-value>)',
          subtle: 'rgb(var(--ag-muted-rgb) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      maxWidth: {
        chat: '760px',
      },
      boxShadow: {
        'ag-glow': '0 0 28px -6px rgba(76, 139, 245, 0.28)',
        'ag-glow-sm': '0 0 14px -3px rgba(76, 139, 245, 0.22)',
        'ag-panel': '0 12px 36px -8px rgba(0, 0, 0, 0.45)',
        'ag-elevated': '0 4px 20px -4px rgba(0, 0, 0, 0.35)',
      },
    },
  },
  plugins: [typography],
}
