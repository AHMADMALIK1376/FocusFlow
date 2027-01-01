// Small colour helpers, standing in for CSS color-mix().
import { LIGHT } from './tokens';

const parse = (hex) => {
  const h = String(hex || '').replace('#', '');
  const f = h.length === 3 ? [...h].map((x) => x + x).join('') : h;
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
};
export const rgbOf = parse;
const isHex = (v) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(v || ''));

// `amount` (0-1) of `a` over `b`.
export function mix(a, b, amount) {
  if (!isHex(a)) return b;
  const A = parse(a);
  const B = parse(b);
  return `#${A.map((x, i) => Math.round(x * amount + B[i] * (1 - amount)).toString(16).padStart(2, '0')).join('')}`;
}

export function alpha(hex, a) {
  const [r, g, b] = parse(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

// "238 124 120" (how the web's theme engine writes a colour) to "#ee7c78".
export const fromTriplet = (t) => `#${String(t).trim().split(/\s+/).slice(0, 3).map((n) => Math.round(Number(n)).toString(16).padStart(2, '0')).join('')}`;

// A colour of Flo's or the app icon's coral artwork, in the brand colour the student chose. Every such colour is some
// coral plus some white (or black, for a shadow); the coral part becomes the brand, so light and shade stay.
// Kotlin has the same sum for the alarm screen's picture (Recolour.kt in modules/alarm).
const CORAL = LIGHT.c.brand;
export function recolour(hex, brand) {
  if (!isHex(brand) || brand.toLowerCase() === CORAL) return hex;
  const from = parse(CORAL);
  const own = parse(hex);
  const part = (Math.max(...own) - Math.min(...own)) / (from[0] - from[2]);
  const white = Math.max(...own) - part * from[0];
  return `#${parse(brand).map((x) => Math.max(0, Math.min(255, Math.round(part * x + white))).toString(16).padStart(2, '0')).join('')}`;
}

// White or dark text, whichever reads better on this colour (subject tiles, workspace initials).
export function onColour(hex, dark, light) {
  if (!isHex(hex)) return dark;
  const [r, g, b] = parse(hex).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? dark : light;
}
