// The app icon and the pop-up reminders' banners in a student's own colours. assets/brand holds the shapes
// (frontend/scripts/make-brand-masks.py); this paints them. With the normal colours nothing is painted: the ready-made
// coral pictures are used, so those students see exactly what they always saw.
// The colours travel in the picture's address ("F3F1E7-4F7A4A-CFE3C1-2B2A26-auto"), because a phone that fetches a
// notification picture is not signed in. It holds colour codes only, nothing about the student.
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');
const { emailPalette } = require('./emailTheme');
const { KINDS } = require('./emailTemplates');
const { themeCode } = require('./theme/theme');
const { hexToRgb } = require('./theme/color');

const DIR = path.join(__dirname, '..', 'assets', 'brand');
const ICONS = { 'icon-192': 192, 'icon-512': 512, 'maskable-512': 512 };
const BANNERS = ['class', 'attendance', 'exam', 'submit', 'quiz', 'routine', 'digest', 'report', 'test'];
const CACHE_MAX = 80;
const MARK = '#FFF6E8'; // the cream mark, unless the student picked a logo colour
const MARK_SHADE = [236 / 255, 214 / 246, 188 / 232]; // how much deeper its shaded edge is (make-logo.py)

// The reverse of themeCode() in theme/theme.js. null for anything else.
function themeOfCode(code) {
  const m = /^([0-9A-F]{6})-([0-9A-F]{6})-([0-9A-F]{6})-([0-9A-F]{6}|auto)-([0-9A-F]{6}|auto)$/.exec(String(code || ''));
  if (!m) return null;
  const hex = (c) => (c === 'auto' ? c : `#${c}`);
  return { v: 1, background: hex(m[1]), brand: hex(m[2]), accent: hex(m[3]), text: hex(m[4]), presetId: 'custom', ...(m[5] === 'auto' ? {} : { logo: hex(m[5]) }) };
}

const shapes = new Map();
function shape(name) {
  if (!shapes.has(name)) shapes.set(name, PNG.sync.read(fs.readFileSync(path.join(DIR, `${name}.png`))));
  return shapes.get(name);
}

const mix = (a, b, t) => a + (b - a) * t;
const WHITE = [255, 255, 255];

// How far inside a rounded square this dot is, 0 to 1 (soft at the edge).
function inside(x, y, size, radius) {
  const dx = Math.max(radius - x - 0.5, x + 0.5 - (size - radius), 0);
  const dy = Math.max(radius - y - 0.5, y + 0.5 - (size - radius), 0);
  return Math.min(1, Math.max(0, radius - Math.hypot(dx, dy) + 0.5));
}

// Same drawing as tile() and clay() in make-logo.py.
function paintIcon(name, theme) {
  const size = ICONS[name];
  const P = emailPalette(theme);
  const [top, base, mark] = [P.coralTop, P.coral, theme.logo || MARK].map(hexToRgb);
  const src = shape(name).data;
  const out = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++) {
    const down = y / (size - 1);
    const shine = Math.max(0, 1 - down * 5) * 0.35;
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const [a, light, shade] = [src[i] / 255, src[i + 1] / 255, src[i + 2] / 255];
      for (let c = 0; c < 3; c++) {
        const tile = mix(mix(top[c], base[c], down), 255, shine);
        const clay = mix(mix(mark[c], mark[c] * MARK_SHADE[c], 0.75 * shade), 255, 0.9 * light);
        out.data[i + c] = Math.round(mix(tile, clay, a));
      }
      out.data[i + 3] = name.startsWith('maskable') ? 255 : Math.round(255 * inside(x, y, size, size * 0.22));
    }
  }
  return PNG.sync.write(out);
}

function paintBanner(kind, theme) {
  const P = emailPalette(theme);
  const look = {
    coral: [P.coral, P.onCoral], sage: [P.sage, P.onSage], sun: [P.coral, P.onCoral], blush: [P.blush, P.coralChipInk],
  }[KINDS[kind].tone];
  const [tile, glyph, canvas, one, two, drop, ink, brand] = [...look, P.canvas, P.blush, P.sageTop, P.shadowColor, P.ink, P.coralText].map(hexToRgb);
  const [blobs, clay, words] = ['blobs', 'tile', kind].map((n) => shape(n));
  const out = new PNG({ width: clay.width, height: clay.height });
  for (let i = 0; i < out.data.length; i += 4) {
    const at = (png, c) => png.data[i + c] / 255;
    for (let c = 0; c < 3; c++) {
      let v = mix(mix(canvas[c], one[c], at(blobs, 0)), two[c], at(blobs, 1));
      v = mix(v, drop[c], at(blobs, 2));
      const puffy = mix(mix(tile[c], tile[c] * 0.92, 0.75 * at(clay, 2)), WHITE[c], (P.dark ? 0.35 : 0.9) * at(clay, 1));
      v = mix(v, puffy, at(clay, 0));
      v = mix(mix(mix(v, glyph[c], at(words, 0)), ink[c], at(words, 1)), brand[c], at(words, 2));
      out.data[i + c] = Math.round(v);
    }
    out.data[i + 3] = 255;
  }
  return PNG.sync.write(out);
}

// Anyone can ask for any colours and painting keeps the server busy, so only so many new pictures are painted a minute.
const PAINTS_A_MINUTE = 60;
let minute = 0;
let painted = 0;
function mayPaint(now = Date.now()) {
  const m = Math.floor(now / 60000);
  if (m !== minute) { minute = m; painted = 0; }
  painted += 1;
  return painted <= PAINTS_A_MINUTE;
}

const cache = new Map(); // oldest first
const isPainted = (name, theme) => cache.has(`${name}:${themeCode(theme)}`);
// A PNG of `name` (an icon's name, or a kind of reminder) for a theme. Throws on an unknown name.
function brandPicture(name, theme) {
  const isIcon = Object.hasOwn(ICONS, name);
  if (!isIcon && !BANNERS.includes(name)) throw new Error(`Unknown picture ${name}`);
  const key = `${name}:${themeCode(theme)}`;
  let png = cache.get(key);
  if (png) cache.delete(key);
  else png = (isIcon ? paintIcon : paintBanner)(name, theme);
  cache.set(key, png);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  return png;
}

// Where a phone finds the pictures of a pop-up reminder, or {} for the normal colours (the app has those itself).
function pushPictures(kind, theme) {
  const code = themeCode(theme);
  if (!code) return {};
  return { icon: `/api/brand/icon-192.png?t=${code}`, ...(BANNERS.includes(kind) ? { image: `/api/brand/${kind}.png?t=${code}` } : {}) };
}

module.exports = { brandPicture, isPainted, mayPaint, PAINTS_A_MINUTE, pushPictures, themeCode, themeOfCode, ICONS, BANNERS, CACHE_MAX, _cacheSize: () => cache.size };
