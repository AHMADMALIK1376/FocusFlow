import { deriveTokens } from '@web/design/theme/deriveTokens';
import { PALETTES, paletteTheme } from '@web/design/theme/palettes';
import { LIGHT, DARK } from './tokens';
import { fromTriplet, mix } from './colour';

export const DEFAULT_PALETTE = 'coral-cream';
export const MODES = ['light', 'dark', 'system'];

// CSS variable -> app token, for the names that differ only in spelling.
const VARS = {
  brand: '--brand', brandDeep: '--brand-deep', brandInk: '--brand-ink', onBrand: '--on-brand',
  sage: '--sage', onSage: '--on-sage', sageDeep: '--sage-deep', icon: '--icon',
  blush: '--blush', canvas: '--canvas', surface: '--surface', surface2: '--surface-2',
  ink: '--ink', inkStrong: '--ink-strong', muted: '--muted', mutedInk: '--muted-ink',
  success: '--success', successInk: '--success-ink', info: '--info', infoInk: '--info-ink',
  warn: '--warn', warnInk: '--warn-ink', focus: '--focus', focusInk: '--focus-ink',
  border: '--border', shadowColor: '--shadow-color', highlight: '--highlight', ring: '--ring',
};
const rgba = (s) => String(s).replace(/rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/g, 'rgba($1, $2, $3, $4)');
const TRIPLET = /^\s*\d+(\.\d+)?\s+\d+(\.\d+)?\s+\d+(\.\d+)?\s*$/;

// The full token set for a palette and a light/dark choice. The design's own Coral Cream uses the
// design tokens as drawn. The other palettes run through the same engine as the web's Design Studio,
// which already guarantees readable text.
export function buildTheme(paletteId, scheme) {
  const base = scheme === 'dark' ? DARK : LIGHT;
  const palette = PALETTES.find((p) => p.id === paletteId);
  if (!palette) return { ...base, scheme };
  const { tokens, extras, scheme: own } = deriveTokens(paletteTheme(palette));
  const start = own === 'dark' ? DARK : LIGHT;
  const c = { ...start.c };
  for (const [key, name] of Object.entries(VARS)) if (TRIPLET.test(tokens[name] || '')) c[key] = fromTriplet(tokens[name]);
  c.heroStart = fromTriplet(extras.heroStart);
  c.sageLight = fromTriplet(extras.sageLight);
  c.blushLight = fromTriplet(extras.blushLight);
  c.sageCardA = fromTriplet(extras.sageCardA);
  const cardB = /rgb\((\d+ \d+ \d+)\)[^,]*$/.exec(tokens['--grad-sage-card'] || '');
  if (cardB) c.sageCardB = fromTriplet(cardB[1]);
  const deep = [...String(tokens['--grad-sage-deep'] || '').matchAll(/rgb\((\d+ \d+ \d+)\)/g)];
  if (deep.length === 2) { c.habitDoneA = fromTriplet(deep[0][1]); c.habitDoneB = fromTriplet(deep[1][1]); }
  // The folder cards in this palette's own colours.
  const tint = (base, back, front, accent) => ({ back: mix(c[base], c.surface, back), front: mix(c[base], c.surface, front), ink: c.ink, sub: c.ink, accent: c[accent], link: c.ink });
  const folder = {
    brand: { back: mix(c.brand, c.surface, 0.58), front: c.brand, ink: c.onBrand, sub: c.onBrand, accent: c.brandInk, link: c.onBrand },
    sage: tint('success', 0.14, 0.24, 'successInk'),
    coral: tint('brand', 0.22, 0.32, 'brandInk'),
    sun: tint('warn', 0.32, 0.18, 'warnInk'),
    info: tint('info', 0.16, 0.28, 'infoInk'),
    danger: { back: mix(c.focus, c.surface, 0.58), front: c.focus, ink: c.onFocus, sub: c.onFocus, accent: c.focusInk, link: c.onFocus },
    neutral: { back: mix(c.border, c.surface, 0.4), front: c.surface, ink: c.ink, sub: c.mutedInk, accent: c.brandInk, link: c.brandInk },
  };
  c.danger = c.focusInk;
  c.snapBlushA = c.blushLight;
  c.snapBlushB = c.blush;
  const shadow = {};
  for (const [key, name] of Object.entries({
    neu: '--shadow-neu', neuSm: '--shadow-neu-sm', neuInset: '--shadow-neu-inset',
    clayBrand: '--shadow-clay-brand', claySage: '--shadow-clay-sage', glass: '--shadow-glass',
  })) if (tokens[name]) shadow[key] = rgba(tokens[name]);
  return { c, folder, shadow: { ...start.shadow, ...shadow }, scheme: own };
}

export const APP_PALETTES = [
  { id: DEFAULT_PALETTE, name: 'Coral Cream', group: 'soft', background: LIGHT.c.canvas, brand: LIGHT.c.brand, text: LIGHT.c.ink },
  ...PALETTES,
];
