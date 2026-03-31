import type { Config } from 'tailwindcss'

export default {
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-display)'],
        sans: ['var(--font-sans)'],
      },
      boxShadow: {
        soft: 'var(--shadow-soft)',
      },
    },
  },
} satisfies Config
