/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Primary — Emergency Red
        primary: {
          50:  '#fff1f1',
          100: '#ffe1e1',
          200: '#ffc7c7',
          300: '#ffa0a0',
          400: '#ff6b6b',
          500: '#f83b3b',
          600: '#dc2626',
          700: '#b91c1c',
          800: '#991b1b',
          900: '#7f1d1d',
          950: '#450a0a',
          DEFAULT: '#dc2626',
        },
        // Severity scale
        severity: {
          critical: '#dc2626',
          high:     '#ea580c',
          probable: '#d97706',
          possible: '#65a30d',
          resolved: '#16a34a',
        },
        // Accent
        accent: {
          DEFAULT: '#2563eb',
          50:  '#eff6ff',
          100: '#dbeafe',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
        },
        // Surface (dark mode first)
        surface: {
          950: '#0a0a0a',
          900: '#111111',
          850: '#171717',
          800: '#1c1c1c',
          750: '#222222',
          700: '#2a2a2a',
          600: '#3a3a3a',
          500: '#525252',
          400: '#737373',
          300: '#a3a3a3',
          200: '#d4d4d4',
          100: '#e5e5e5',
          50:  '#fafafa',
        },
      },
      fontFamily: {
        sans:    ['Inter', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'sans-serif'],
        mono:    ['JetBrains Mono', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '0.875rem' }],
      },
      borderRadius: {
        'xl':  '0.75rem',
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        'glow-red':    '0 0 20px rgba(220, 38, 38, 0.3)',
        'glow-green':  '0 0 20px rgba(22, 163, 74, 0.3)',
        'card':        '0 1px 3px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.3)',
        'card-hover':  '0 4px 12px rgba(0,0,0,0.5), 0 2px 4px rgba(0,0,0,0.3)',
        'modal':       '0 20px 60px rgba(0,0,0,0.6)',
      },
      animation: {
        'spin-slow':     'spin 3s linear infinite',
        'pulse-glow':    'pulse-glow 2s ease-in-out infinite',
        'slide-up':      'slide-up 0.3s ease-out',
        'slide-down':    'slide-down 0.3s ease-out',
        'fade-in':       'fade-in 0.2s ease-out',
        'shimmer':       'shimmer 1.5s infinite',
      },
      keyframes: {
        'pulse-glow': {
          '0%, 100%': { boxShadow: '0 0 8px rgba(220, 38, 38, 0.4)' },
          '50%':       { boxShadow: '0 0 24px rgba(220, 38, 38, 0.8)' },
        },
        'slide-up': {
          from: { transform: 'translateY(8px)', opacity: '0' },
          to:   { transform: 'translateY(0)',   opacity: '1' },
        },
        'slide-down': {
          from: { transform: 'translateY(-8px)', opacity: '0' },
          to:   { transform: 'translateY(0)',    opacity: '1' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to:   { opacity: '1' },
        },
        'shimmer': {
          '0%':   { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      backgroundImage: {
        'shimmer-gradient': 'linear-gradient(90deg, transparent 25%, rgba(255,255,255,0.05) 50%, transparent 75%)',
      },
    },
  },
  plugins: [],
}
