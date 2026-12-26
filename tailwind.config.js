import plugin from 'tailwindcss/plugin';
import { palette, steps } from './resources/js/palette.js';

/** The look of the Packrs marketing system. Read .claude/skills/packrs-support-design/SKILL.md before changing it. */
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./resources/views/spa.blade.php', './resources/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ...palette,
        // Ink and sun carry the brand; teal marks a link. Green, amber and red say how things are.
        ink: '#071631',
        sun: { DEFAULT: '#ffd91a', deep: '#e9bd00', pale: '#fff6c9' },
        press: { DEFAULT: 'rgb(var(--press) / <alpha-value>)', over: 'rgb(var(--press-over) / <alpha-value>)' },
        onpress: 'rgb(var(--onpress) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
      },
      borderRadius: { md: '0.6rem', lg: '0.7rem', xl: '0.9rem', '2xl': '1.25rem' },
      fontSize: { xs: ['0.8125rem', '1.15rem'], sm: ['0.9375rem', '1.35rem'] },
      fontFamily: { sans: ['Anek Latin', 'Noto Sans Devanagari', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [plugin(({ addBase }) => addBase(steps))],
};
