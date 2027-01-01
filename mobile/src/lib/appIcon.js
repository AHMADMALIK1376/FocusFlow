// The launcher icon in the student's colour. Android has one ready-made icon for each palette (modules/app-icon), so a
// colour mixed on the website gets the nearest one. The icon changes when the app is left.
import { requireOptionalNativeModule } from 'expo';
import { deltaE, hexToRgb } from '@web/design/theme/color';
import { APP_PALETTES } from '@/theme/palette';

const Native = requireOptionalNativeModule('FocusAppIcon');

export function iconFor(brand) {
  const own = hexToRgb(brand);
  const far = (p) => deltaE(own, hexToRgb(p.brand));
  return APP_PALETTES.reduce((best, p) => (far(p) < far(best) ? p : best)).id.replace(/-/g, '_');
}
export const wearIcon = (brand) => Native?.wear(iconFor(brand)).catch(() => {});
