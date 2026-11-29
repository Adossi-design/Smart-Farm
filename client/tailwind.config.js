/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Brand greens, from fresh leaf to deep forest.
        leaf: {
          50: '#EEF8F0',
          100: '#D6EFDB',
          200: '#AEDDB8',
          300: '#7CC48D',
          400: '#4DA764',
          500: '#2F8A4A',
          600: '#237039',
          700: '#1D5A30',
          800: '#1A4828',
          900: '#173B22',
          950: '#0B2214'
        },
        // Green-tinted neutrals for surfaces, borders and text.
        sage: {
          50: '#F4F7F1',
          100: '#E8EEE3',
          200: '#D6E0CD',
          300: '#BAC9AD',
          400: '#95A886',
          500: '#768B67',
          600: '#5D7050',
          700: '#4A5A41',
          800: '#3C4936',
          900: '#2F3A2B',
          950: '#1A2118'
        },
        // Warm golden accent (millet, sunlight) for highlights and ratings.
        sun: {
          50: '#FFF9EA',
          100: '#FEF0C7',
          200: '#FDE08A',
          300: '#FBCB4D',
          400: '#F7B424',
          500: '#E8960E',
          600: '#C87209',
          700: '#A0520C'
        },
        // Terracotta, for alerts and notification badges.
        clay: {
          50: '#FDF3EE',
          100: '#FBE3D6',
          200: '#F6C3AA',
          300: '#EF9C77',
          400: '#E6734A',
          500: '#D8572B',
          600: '#BB4220',
          700: '#9A351D',
          800: '#7C2E1D',
          900: '#65281B'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif']
      },
      boxShadow: {
        card: '0 1px 2px rgb(11 34 20 / 0.04), 0 6px 20px -10px rgb(11 34 20 / 0.12)',
        lift: '0 2px 6px rgb(11 34 20 / 0.06), 0 22px 40px -18px rgb(11 34 20 / 0.28)',
        pop: '0 28px 60px -16px rgb(11 34 20 / 0.35)',
        ring: '0 0 0 4px rgb(47 138 74 / 0.14)'
      },
      borderRadius: {
        '4xl': '2rem'
      },
      keyframes: {
        // One word arrives, stays long enough to read, leaves, then comes back
        word: {
          '0%': { opacity: 0, transform: 'translateY(9px) scale(0.8)' },
          '10%': { opacity: 1, transform: 'translateY(-2px) scale(1.08)' },
          '15%, 80%': { opacity: 1, transform: 'none' },
          '90%, 100%': { opacity: 0, transform: 'translateY(-9px)' }
        },
        'fade-up': { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
        'slide-in': { from: { transform: 'translateX(100%)' }, to: { transform: 'none' } },
        'sheet-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } },
        pop: { '0%': { transform: 'scale(1)' }, '50%': { transform: 'scale(1.25)' }, '100%': { transform: 'scale(1)' } }
      },
      animation: {
        word: 'word 3.4s ease-in-out 2 both',
        'word-loop': 'word 3.4s ease-in-out infinite both',
        'fade-up': 'fade-up 0.35s ease-out both',
        'slide-in': 'slide-in 0.3s cubic-bezier(0.22, 1, 0.36, 1)',
        'sheet-up': 'sheet-up 0.3s cubic-bezier(0.22, 1, 0.36, 1)',
        pop: 'pop 0.35s ease-out'
      }
    }
  },
  plugins: []
};
