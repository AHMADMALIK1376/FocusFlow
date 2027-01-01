// The app icon and the notification banners in a student's colours, and the addresses they are fetched from.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { PNG } = require('pngjs');
const { brandPicture, mayPaint, PAINTS_A_MINUTE, pushPictures, themeCode, themeOfCode, BANNERS, ICONS, CACHE_MAX, _cacheSize } = require('./brandArt');
const { emailPalette } = require('./emailTheme');
const { PALETTES, paletteTheme } = require('./theme/palettes');
const { DEFAULT_THEME } = require('./theme/theme');
const { hexToRgb } = require('./theme/color');

const SKY = paletteTheme(PALETTES.find((p) => p.id === 'sky-notes'));
const dot = (png, x, y) => [...png.data.subarray((y * png.width + x) * 4, (y * png.width + x) * 4 + 4)];
const near = (a, b, by) => b.every((v, i) => Math.abs(v - a[i]) <= by);

test('a theme survives the trip through a picture address', () => {
  for (const t of [...PALETTES.map(paletteTheme), { ...SKY, text: 'auto', logo: '#112233' }]) assert.deepEqual(themeOfCode(themeCode(t)), { ...t, presetId: 'custom' });
  assert.equal(themeCode(DEFAULT_THEME), null);
  for (const bad of [undefined, null, '', 'x', themeCode(SKY).toLowerCase(), `${themeCode(SKY)}-1`, ['a'], { a: 1 }]) assert.equal(themeOfCode(bad), null);
});

test('painted in coral, the icon is the ready-made one', () => {
  const ours = PNG.sync.read(brandPicture('icon-192', DEFAULT_THEME));
  const file = PNG.sync.read(fs.readFileSync(path.join(__dirname, '..', 'assets', 'logo.png')));
  for (const [x, y] of [[96, 180], [96, 96], [30, 100], [55, 64], [150, 97], [96, 4]]) assert.ok(near(dot(ours, x, y), dot(file, x, y), 8), `${x},${y}: ${dot(ours, x, y)} / ${dot(file, x, y)}`);
  assert.equal(dot(ours, 0, 0)[3], 0);
});

test('every picture can be painted in every palette', () => {
  for (const name of [...Object.keys(ICONS), ...BANNERS]) {
    const png = PNG.sync.read(brandPicture(name, SKY));
    assert.deepEqual([png.width, png.height], ICONS[name] ? [ICONS[name], ICONS[name]] : [720, 360], name);
  }
  for (const p of PALETTES) {
    const P = emailPalette(paletteTheme(p));
    assert.ok(near(dot(PNG.sync.read(brandPicture('icon-192', paletteTheme(p))), 96, 190), hexToRgb(P.coral), 6), p.id);
    assert.ok(near(dot(PNG.sync.read(brandPicture('exam', paletteTheme(p))), 90, 250), hexToRgb(P.coral), 12), `${p.id} exam tile`);
  }
  assert.ok(_cacheSize() <= CACHE_MAX);
  assert.throws(() => brandPicture('../logo', SKY));
  assert.throws(() => brandPicture('constructor', SKY));
});

test('a push names its pictures only for a student with own colours', () => {
  assert.deepEqual(pushPictures('exam', null), {});
  assert.deepEqual(pushPictures('exam', DEFAULT_THEME), {});
  assert.match(pushPictures('exam', SKY).image, /^\/api\/brand\/exam\.png\?t=/);
  assert.equal(pushPictures('checkin', SKY).image, undefined); // has no banner
});

test('the addresses: pictures and install file, and 404 for anything else', async () => {
  const app = express().use('/api/brand', require('../routes/brandRoutes'));
  const server = app.listen(0);
  const get = (p) => fetch(`http://127.0.0.1:${server.address().port}${p}`);
  try {
    const { icon, image } = pushPictures('class', SKY);
    for (const url of [icon, image]) {
      const r = await get(url);
      assert.equal(r.status, 200);
      assert.equal(r.headers.get('content-type'), 'image/png');
      assert.match(r.headers.get('cache-control'), /public/);
    }
    const m = await (await get(`/api/brand/manifest.json?t=${themeCode(SKY)}`)).json();
    const own = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'public', 'manifest.json'), 'utf8'));
    for (const k of ['name', 'short_name', 'start_url', 'scope', 'display']) assert.equal(m[k], own[k], k);
    assert.equal(m.id, own.start_url); // what a browser uses for an install file without an id
    assert.equal(m.theme_color, SKY.brand);
    for (const i of m.icons) assert.equal((await get(i.src)).status, 200);
    for (const bad of ['/api/brand/manifest.json', '/api/brand/icon-192.png', '/api/brand/icon-192.png?t=red', `/api/brand/nope.png?t=${themeCode(SKY)}`, `/api/brand/icon-192.png?t=${themeCode(SKY)}&t=x`]) {
      const r = await get(bad);
      assert.equal(r.status, 404, bad);
      assert.equal(r.headers.get('cache-control'), null);
    }
  } finally {
    server.close();
  }
});

test('only so many new pictures are painted a minute; ready ones are always served', async () => {
  const app = express().use('/api/brand', require('../routes/brandRoutes'));
  const server = app.listen(0);
  const get = (code) => fetch(`http://127.0.0.1:${server.address().port}/api/brand/icon-192.png?t=${code}`);
  try {
    assert.equal((await get(themeCode(SKY))).status, 200);
    while (mayPaint());
    const other = await get(themeCode({ ...SKY, brand: '#123456' }));
    assert.equal(other.status, 429);
    assert.equal(other.headers.get('cache-control'), 'no-store');
    assert.equal((await get(themeCode(SKY))).status, 200);
    const later = Date.now() + 60000;
    for (let i = 0; i < PAINTS_A_MINUTE; i++) assert.ok(mayPaint(later));
    assert.ok(!mayPaint(later));
  } finally {
    server.close();
  }
});
