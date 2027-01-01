import fs from 'fs';
import path from 'path';
import { applyBrandIcons } from './brandIcons';
import { DEFAULT_THEME, themeCode } from './theme';
import { PALETTES, paletteTheme } from './palettes';

const SKY = paletteTheme(PALETTES.find((p) => p.id === 'sky-notes'));
const page = () => new DOMParser().parseFromString(fs.readFileSync(path.join(process.cwd(), 'public/index.html'), 'utf8'), 'text/html');
const hrefs = (doc) => ['icon', 'apple-touch-icon', 'manifest'].map((rel) => doc.querySelector(`link[rel="${rel}"]`).getAttribute('href'));

test('a colour changes the three icon links, and the built-in colours put the files back', () => {
  const doc = page();
  const before = hrefs(doc);
  applyBrandIcons(DEFAULT_THEME, doc);
  expect(hrefs(doc)).toEqual(before);
  applyBrandIcons(SKY, doc);
  const code = 'EEF4FA-2F6C9E-BFDDF2-1F2A36-auto';
  expect(themeCode(SKY)).toBe(code);
  expect(hrefs(doc)).toEqual([`/api/brand/icon-192.png?t=${code}`, `/api/brand/icon-192.png?t=${code}`, `/api/brand/manifest.json?t=${code}`]);
  applyBrandIcons({ ...SKY, logo: '#112233' }, doc);
  expect(hrefs(doc)[0]).toMatch(/-112233$/);
  applyBrandIcons(DEFAULT_THEME, doc);
  expect(hrefs(doc)).toEqual(before);
});

test('a page without the links, or a theme that is not one, is no problem', () => {
  expect(() => applyBrandIcons(SKY, new DOMParser().parseFromString('<p>x</p>', 'text/html'))).not.toThrow();
  const doc = page();
  const before = hrefs(doc);
  applyBrandIcons(null, doc);
  applyBrandIcons({ brand: 'red' }, doc);
  expect(hrefs(doc)).toEqual(before);
});

describe('the background worker', () => {
  const sw = fs.readFileSync(path.join(process.cwd(), 'public/sw.js'), 'utf8');
  const push = async (data) => {
    const on = {};
    const shown = [];
    const self = { addEventListener: (name, fn) => { on[name] = fn; }, location: { origin: 'https://x.app' }, registration: { showNotification: async (t, o) => shown.push(o) } };
    // eslint-disable-next-line no-new-func
    new Function('self', 'caches', 'fetch', sw)(self, {}, () => {});
    await new Promise((done) => on.push({ data: { json: () => data }, waitUntil: (p) => p.then(done) }));
    return shown[0];
  };
  test('shows the pictures named in the reminder, from this site only', async () => {
    expect(await push({ kind: 'exam' })).toMatchObject({ icon: '/logo192.png', image: '/notify/exam.png' });
    expect(await push({ kind: 'exam', icon: '/api/brand/icon-192.png?t=a', image: '/api/brand/exam.png?t=a' })).toMatchObject({ icon: '/api/brand/icon-192.png?t=a', image: '/api/brand/exam.png?t=a' });
    expect(await push({ kind: 'exam', icon: 'https://evil.example/x.png', image: '//evil.example/x.png' })).toMatchObject({ icon: '/logo192.png', image: '/notify/exam.png' });
  });
});
