import type { Config } from 'tailwindcss';

const config = {
  darkMode: ['class'],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  prefix: '',
  theme: {
    container: {
      center: true,
      padding: '2rem',
      screens: {
        '2xl': '1400px',
      },
    },
    extend: {
      colors: {
        // Zoom design language
        zoom: {
          blue: '#0E72ED', // primary action blue
          'blue-hover': '#0B5CCA',
          'blue-light': '#E7F1FD',
          orange: '#FF742E', // "New Meeting" tile
          'orange-deep': '#F26D21',
          text: '#232333',
          sub: '#6E7680',
          border: '#E4E4ED',
          bg: '#F7F9FC',
          // in-meeting dark surfaces
          dark: '#242424',
          darker: '#1A1A1A',
          panel: '#2B2B2B',
          control: '#3D3D3D',
          red: '#E02828',
          'red-hover': '#C21F1F',
          green: '#23A455',
        },
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
} satisfies Config;

export default config;
