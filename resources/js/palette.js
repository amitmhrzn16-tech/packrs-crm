/**
 * The colours, as steps that turn over in the dark: `slate-50` is the faintest surface in both themes and
 * `slate-900` the strongest text, so a page is written once. The Packrs marketing system's colours.
 */
import colors from 'tailwindcss/colors.js';

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const TURN = { 50: 950, 100: 900, 200: 800, 300: 700, 400: 600, 500: 500, 600: 400, 700: 300, 800: 200, 900: 100, 950: 50 };
const turned = (p) => Object.fromEntries(STEPS.map((s) => [s, p[TURN[s]]]));

const slate = { 50: '#f6f7fa', 100: '#edf0f5', 200: '#dbe0ea', 300: '#c0c8d8', 400: '#8b97ad', 500: '#5d6a84', 600: '#41506b', 700: '#2b3a57', 800: '#1b2c4c', 900: '#0d1f40', 950: '#071631' };
const brand = { 50: '#e8f7f5', 100: '#cdefeb', 200: '#a3e2db', 300: '#70d3c9', 400: '#43c6b9', 500: '#0d8a80', 600: '#08766d', 700: '#065e57', 800: '#054a45', 900: '#053a36', 950: '#04211f' };
const slateDark = { 50: '#12264b', 100: '#1b2c4c', 200: '#22365c', 300: '#33466b', 400: '#7d8ba5', 500: '#a4b0c6', 600: '#bcc6d8', 700: '#d3dae6', 800: '#e4e9f1', 900: '#f1f4f8', 950: '#ffffff' };

const LIGHT = { slate, brand };
const DARK = { slate: slateDark, brand: { ...turned(brand), 50: '#0b2f3d', 100: '#0c3b45' } };
for (const name of ['red', 'rose', 'orange', 'amber', 'green', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple']) {
  LIGHT[name] = colors[name];
  DARK[name] = turned(colors[name]);
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');
const vars = (set) => Object.fromEntries(Object.entries(set).flatMap(([n, p]) => STEPS.map((s) => [`--${n}-${s}`, rgb(p[s])])));

export const palette = Object.fromEntries(Object.keys(LIGHT).map((n) => [n, {
  ...Object.fromEntries(STEPS.map((s) => [s, `rgb(var(--${n}-${s}) / <alpha-value>)`])),
}]));
export const steps = { ':root': { ...vars(LIGHT), '--surface': '255 255 255' }, '.dark': { ...vars(DARK), '--surface': '13 31 64' } };
