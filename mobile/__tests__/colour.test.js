// The colour the student chose: on Flo, on the app icon, and the same on the phone and on the account.
import fs from 'fs';
import path from 'path';
import { DEFAULT_THEME } from '@web/design/theme/theme';
import { PALETTES, paletteTheme } from '@web/design/theme/palettes';
import { iconFor } from '@/lib/appIcon';
import { recolour } from '@/theme/colour';
import { buildTheme, CUSTOM, DEFAULT_PALETTE, lookOf, settleLook, themeOf } from '@/theme/palette';
import { floXml } from '@/ui/floArt';

const sky = paletteTheme(PALETTES.find((p) => p.id === 'sky-notes'));
const mixed = { v: 1, background: '#101010', brand: '#3070A0', accent: '#AACCEE', text: 'auto', presetId: 'custom' };

test('coral artwork takes the brand colour; white and grey stay', () => {
  expect(recolour('#ec706d', '#2f6c9e')).toBe('#2f6c9e');
  expect(recolour('#ffffff', '#2f6c9e')).toBe('#ffffff');
  expect(recolour('#bb4445', '#ec706d')).toBe('#bb4445');
  const sum = (hex) => [1, 3, 5].reduce((n, i) => n + parseInt(hex.slice(i, i + 2), 16), 0);
  for (const p of PALETTES) expect(sum(recolour('#bb4445', p.brand))).toBeLessThan(sum(recolour('#ee7c78', p.brand))); // feet stay darker than the body
});

test('Flo is as drawn in coral, and has no coral body left in another colour', () => {
  for (const scheme of ['light', 'dark']) expect(floXml('love', buildTheme(DEFAULT_PALETTE, scheme).own)).toBe(floXml('love'));
  const blue = floXml('love', buildTheme('sky-notes', 'light').own);
  expect(blue).not.toMatch(/#(ee7c78|e8706c|e56a66|bb4445)/);
  expect(blue).toContain('#ffb8b0'); // the cheeks stay pink
});

test('a look goes to the account and comes back the same', () => {
  for (const p of PALETTES) expect(lookOf(themeOf({ palette: p.id }), 'light')).toEqual({ palette: p.id, custom: null, mode: p.group === 'dark' ? 'dark' : 'light' });
  expect(themeOf({ palette: DEFAULT_PALETTE })).toEqual(DEFAULT_THEME);
  expect(lookOf(mixed, 'light')).toEqual({ palette: CUSTOM, custom: mixed, mode: 'dark' });
  expect(buildTheme(CUSTOM, 'dark', mixed)).toMatchObject({ own: '#3070a0', scheme: 'dark' });
  expect(buildTheme(CUSTOM, 'light', null).own).toBe('#ec706d'); // nothing saved: coral
});

describe('which side wins', () => {
  const settle = (look, account, who = 'a') => { const next = settleLook(look, account, who); return next.look ? settle({ ...look, ...next.look }, account, who) : look; };
  const push = (look, account, who = 'a') => settleLook(settle(look, account, who), account, who).push;
  const coral = { palette: DEFAULT_PALETTE, mode: 'system' };
  const agreed = settle(coral, DEFAULT_THEME);

  test('once they agree nothing more happens', () => {
    expect(agreed).toMatchObject(coral);
    expect(settleLook(agreed, DEFAULT_THEME, 'a')).toEqual({});
  });
  test('a colour picked on the phone is saved to the account', () => {
    const picked = { ...agreed, palette: 'sky-notes', mode: 'light' };
    expect(push(picked, DEFAULT_THEME)).toEqual(sky);
    expect(settleLook(settle(picked, sky), sky, 'a')).toEqual({});
  });
  test('a colour picked on the website comes to the phone', () => {
    expect(settle(agreed, sky)).toMatchObject({ palette: 'sky-notes', mode: 'light' });
    expect(settle(settle(agreed, sky), DEFAULT_THEME)).toMatchObject({ palette: DEFAULT_PALETTE, mode: 'light' });
  });
  test('coral keeps its light, dark or system choice', () => expect(agreed.mode).toBe('system'));
  test('the first time: a phone colour wins only over an account without one', () => {
    expect(push({ palette: 'sky-notes', mode: 'light' }, DEFAULT_THEME)).toEqual(sky);
    expect(settle({ palette: 'hot-pink', mode: 'light' }, sky).palette).toBe('sky-notes');
  });
  test('the next student on this phone gets their own colour, and nothing is saved to their account', () => {
    const unsaved = { ...agreed, palette: 'hot-pink', mode: 'light' };
    for (const look of [unsaved, { ...unsaved, saved: undefined }]) for (const account of [sky, DEFAULT_THEME]) {
      expect(push(look, account, 'b')).toBeUndefined();
      expect(themeOf(settle(look, account, 'b'))).toEqual(account);
    }
    expect(push(unsaved, DEFAULT_THEME)).toBeTruthy(); // the same student signing in again keeps the pick
  });
});

describe('the app icon', () => {
  const ICONS = require('../modules/app-icon/icons.json');
  const res = path.join(__dirname, '../modules/app-icon/android/src/main/res');

  test('there is one for every ready-made colour, in that colour', () => {
    expect(ICONS).toEqual(expect.arrayContaining(['coral_cream', ...PALETTES.map((p) => p.id.replace(/-/g, '_'))]));
    const colours = fs.readFileSync(path.join(res, 'values/app_icon_colours.xml'), 'utf8');
    for (const p of PALETTES) {
      const id = p.id.replace(/-/g, '_');
      expect(iconFor(p.brand)).toBe(id);
      expect(colours).toContain(`"app_icon_${id}">${p.brand}<`);
      for (const f of [`mipmap-anydpi-v26/app_icon_${id}.xml`, `mipmap-xxhdpi/app_icon_${id}.webp`]) expect(fs.existsSync(path.join(res, f))).toBe(true);
    }
    expect(iconFor('#ec706d')).toBe('coral_cream');
    expect(ICONS).toContain(iconFor(mixed.brand));
  });

  test('exactly one icon is on at first, and links into the app stay on the app itself', () => {
    const { addIcons } = require('../plugins/with-app-icons');
    const filter = (category) => ({ category: [{ $: { 'android:name': category } }] });
    const make = () => ({ manifest: { application: [{ activity: [{ $: { 'android:name': '.MainActivity' }, 'intent-filter': [filter('android.intent.category.LAUNCHER'), filter('android.intent.category.BROWSABLE')] }] }] } });
    const [app] = addIcons(addIcons(make())).manifest.application; // twice: a second prebuild must not double them
    expect(app.activity[0]['intent-filter']).toEqual([filter('android.intent.category.BROWSABLE')]);
    expect(app['activity-alias']).toHaveLength(ICONS.length);
    expect(app['activity-alias'].filter((a) => a.$['android:enabled'] === 'true').map((a) => a.$['android:name'])).toEqual(['.Icon_coral_cream']);
  });
});
