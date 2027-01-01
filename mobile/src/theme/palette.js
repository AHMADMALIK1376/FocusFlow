import { deriveTokens } from '@web/design/theme/deriveTokens';
import { PALETTES, paletteTheme } from '@web/design/theme/palettes';
import { DEFAULT_THEME, isDefaultPalette, sanitizeTheme } from '@web/design/theme/theme';
import { sameColours } from '@web/design/theme/studio';
import { LIGHT, DARK } from './tokens';
import { fromTriplet, mix } from './colour';

export const DEFAULT_PALETTE = 'coral-cream';
export const CUSTOM = 'custom'; // colours mixed in the website's Design Studio, kept in look.custom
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
// which already guarantees readable text. `own` is the brand colour as chosen, the same in light and dark: Flo wears it.
export function buildTheme(paletteId, scheme, custom) {
  const base = scheme === 'dark' ? DARK : LIGHT;
  const chosen = themeOf({ palette: paletteId, custom });
  if (isDefaultPalette(chosen)) return { ...base, scheme, own: LIGHT.c.brand };
  const { tokens, extras, scheme: own } = deriveTokens(chosen);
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
  return { c, folder, shadow: { ...start.shadow, ...shadow }, scheme: own, own: chosen.brand.toLowerCase() };
}

// The look as the account keeps it (the same object the website's Design Studio saves), and back.
export function themeOf({ palette, custom }) {
  const p = PALETTES.find((x) => x.id === palette);
  return p ? paletteTheme(p) : (palette === CUSTOM && sanitizeTheme(custom)) || { ...DEFAULT_THEME };
}
export function lookOf(theme, mode) {
  if (isDefaultPalette(theme)) return { palette: DEFAULT_PALETTE, custom: null, mode };
  const p = PALETTES.find((x) => sameColours(paletteTheme(x), theme));
  return { palette: p ? p.id : CUSTOM, custom: p ? null : theme, mode: deriveTokens(theme).scheme };
}

// The phone and the account have one colour between them. `look.saved` is the account's colour when the two last agreed,
// so it is clear which side changed. `look.owner` is whose colour it is: another student who signs in here gets their own. Returns { look } to change on this phone, { push } to save to the account, or {}.
export function settleLook(look, account, who) {
  if (!look.owner) return { look: { owner: who } };
  const mine = themeOf(look);
  const key = colourKey(account);
  if (sameColours(mine, account)) return look.saved === key && look.owner === who ? {} : { look: { saved: key, owner: who } };
  // Never compared before (an app from when the colour stayed on the phone): a colour picked there wins over an account that has none.
  const phoneChanged = look.owner === who && (look.saved ? look.saved !== colourKey(mine) : isDefaultPalette(account));
  if (phoneChanged) return { push: mine };
  return { look: { ...lookOf(account, look.palette === DEFAULT_PALETTE ? look.mode : 'light'), saved: key, owner: who } };
}
export const colourKey = (theme) => ['background', 'brand', 'accent', 'text', 'logo', 'icon'].map((k) => theme[k] || '').join('|');

export const APP_PALETTES = [
  { id: DEFAULT_PALETTE, name: 'Coral Cream', group: 'soft', background: LIGHT.c.canvas, brand: LIGHT.c.brand, text: LIGHT.c.ink },
  ...PALETTES,
];
