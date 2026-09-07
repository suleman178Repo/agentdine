import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        brand: {
          // Fire orange — bright, saturated (matches CTA banner)
          DEFAULT: '#FF4D00',
          dark: '#D13500',
          light: '#FFF0E8',
        },
        surface: {
          DEFAULT: '#F7F7F5',
          card: '#FFFFFF',
          sidebar: '#111111',
        },
        ink: {
          DEFAULT: '#171717',
          muted: '#737373',
        },
        line: '#E7E5E4',
      },
    },
  },
  plugins: [],
}
export default config
