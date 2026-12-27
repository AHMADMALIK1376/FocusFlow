import React from 'react';
import { mix, onColour } from '@/theme/colour';
import { LIGHT } from '@/theme/tokens';

// The colour of an edit window. Each kind of thing has its own, and a subject's window has the subject's colour.
const TONES = {
  info: ['info', 'onBrand', 'infoInk'],
  coral: ['brand', 'onBrand', 'brandInk'],
  sage: ['sageDeep', 'onSage', 'successInk'],
  danger: ['focus', 'onFocus', 'focusInk'],
  violet: ['violet', 'onBrand', 'violetInk'],
  teal: ['teal', 'onBrand', 'tealInk'],
  sun: ['warn', 'onWarn', 'warnInk'],
};
export function windowTone(t, tone = 'info', color) {
  const [base, on, ink] = TONES[tone];
  const fill = color || t.c[base];
  return { fill, on: color ? onColour(color, LIGHT.c.ink, t.c.onBrand) : t.c[on], ink: color ? mix(color, t.c.ink, t.scheme === 'dark' ? 0.5 : 0.85) : t.c[ink], head: mix(fill, t.c.surface, 0.24) };
}

// Inside an edit window this is its colours; fields there have capital labels and soft filled boxes. Null anywhere else.
export const InWindow = React.createContext(null);
