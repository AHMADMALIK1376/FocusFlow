// The browser tab's icon, the home-screen icon and the install file in the student's colours. The server paints them
// (backend/services/brandArt.js); the built-in colours keep the ready-made files named in public/index.html.
// An app already on a home screen changes only when its browser looks at the install file again, and Chrome asks first.
import { themeCode } from './theme';

const LINKS = [
  ['link[rel="icon"]', 'icon-192.png'],
  ['link[rel="apple-touch-icon"]', 'icon-192.png'],
  ['link[rel="manifest"]', 'manifest.json'],
];

export function applyBrandIcons(theme, doc = document) {
  const code = themeCode(theme);
  LINKS.forEach(([selector, file]) => {
    const link = doc.querySelector(selector);
    if (!link) return;
    if (!link.dataset.own) link.dataset.own = link.getAttribute('href');
    const href = code ? `/api/brand/${file}?t=${code}` : link.dataset.own;
    if (link.getAttribute('href') !== href) link.setAttribute('href', href);
  });
}
