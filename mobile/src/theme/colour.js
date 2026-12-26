// Small colour helpers, standing in for CSS color-mix().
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

// White or dark text, whichever reads better on this colour (subject tiles, workspace initials).
export function onColour(hex, dark, light) {
  if (!isHex(hex)) return dark;
  const [r, g, b] = parse(hex).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? dark : light;
}
