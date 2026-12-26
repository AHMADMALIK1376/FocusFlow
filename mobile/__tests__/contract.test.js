// The app and the server are written apart, so check every address the app asks for exists in the server's code.
import fs from 'fs';
import path from 'path';
import { DEFAULT_PALETTE, APP_PALETTES, buildTheme } from '@/theme/palette';
import { migratePreferences } from '@web/preferences/migrate';
import { CODE_LENGTH } from '@/lib/forms';
import { activeWorkspace, addWorkspace, renameWorkspace, setProfile, switchWorkspace } from '@/lib/prefs';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-router', () => ({}));

const root = path.join(__dirname, '../..');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(dir, f.name)) : [path.join(dir, f.name)]));
const sources = walk(path.join(root, 'mobile/src')).map((f) => fs.readFileSync(f, 'utf8'));

function serverRoutes() {
  const server = fs.readFileSync(path.join(root, 'backend/server.js'), 'utf8');
  const files = Object.fromEntries([...server.matchAll(/const (\w+) = require\('\.\/routes\/(\w+)'\)/g)].map((m) => [m[1], m[2]]));
  return [...server.matchAll(/app\.use\('\/api(\/[\w-]+)', (?:\w+, )*(\w+)\)/g)].filter((m) => files[m[2]]).flatMap(([, base, name]) => {
    const code = fs.readFileSync(path.join(root, `backend/routes/${files[name]}.js`), 'utf8');
    return [...code.matchAll(/router\.(get|post|put|delete)\(\s*['"`]([^'"`]+)/g)].map((m) => `${m[1].toUpperCase()} ${base}${m[2] === '/' ? '' : m[2]}`.replace(/:\w+/g, '*'));
  });
}
const clean = (p) => p.replace(/\$\{[^}]*\}/g, '*').split('?')[0];

test('every address the app uses exists on the server', () => {
  const routes = new Set(serverRoutes());
  expect(routes.size).toBeGreaterThan(50);
  const used = new Set();
  for (const code of sources) {
    for (const m of code.matchAll(/\b(api|post|put|del|authPost)\((['"`])(\/[^'"`]+)\2/g)) used.add(`${{ api: 'GET', post: 'POST', put: 'PUT', del: 'DELETE', authPost: 'POST' }[m[1]]} ${m[1] === 'authPost' ? '/auth' : ''}${clean(m[3])}`);
    for (const m of code.matchAll(/useData\((['"`])(\/[^'"`]+)\1/g)) used.add(`GET ${clean(m[2])}`);
    for (const m of code.matchAll(/useAll\(\{([^}]+)\}/g)) for (const p of m[1].matchAll(/'(\/[^']+)'/g)) used.add(`GET ${clean(p[1])}`);
    for (const m of code.matchAll(/PATH = '(\/[^']+)'/g)) { used.add(`GET ${m[1]}`); used.add(`PUT ${m[1]}`); }
  }
  used.delete('GET /auth*'); // authPost itself
  expect(used.size).toBeGreaterThan(25);
  expect([...used].filter((u) => !routes.has(u))).toEqual([]);
});

test('no emoji and no hard-coded colours outside the design files', () => {
  const allowed = /theme[\\/](tokens|palette)|floArt/;
  for (const f of walk(path.join(root, 'mobile/src')).filter((x) => !allowed.test(x))) {
    const code = fs.readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/ \/\/ .*$/gm, '');
    expect([f, code.match(/\p{Extended_Pictographic}/u)?.[0]]).toEqual([f, undefined]);
    expect([f, code.match(/['"]#[0-9a-f]{3,8}['"]/i)?.[0]]).toEqual([f, undefined]);
  }
});

test('every palette gives every colour the design uses', () => {
  const names = Object.keys(buildTheme(DEFAULT_PALETTE, 'light').c);
  for (const p of APP_PALETTES) for (const scheme of ['light', 'dark']) {
    const { c } = buildTheme(p.id, scheme);
    expect([p.id, names.filter((n) => !c[n])]).toEqual([p.id, []]);
  }
});

test('changing the profile or a workspace keeps everything the web saved', () => {
  const web = migratePreferences({ schemaVersion: 3, profile: { displayName: 'A', phone: '1' }, dashboards: [{ id: 'd1', name: 'One', widgets: { order: ['x'] } }], activeDashboardId: 'd1', theme: { v: 1 }, somethingNew: { keep: 1 } });
  const next = migratePreferences(setProfile({ program: 'BBA', semester: 'Semester 2', targetGpa: 3.5 })(renameWorkspace('d1', ' Uni ')(web)));
  expect(next.profile).toMatchObject({ displayName: 'A', phone: '1', program: 'BBA', semester: 'Semester 2', targetGpa: 3.5 });
  expect(next.somethingNew).toEqual({ keep: 1 });
  expect(next.dashboards[0]).toMatchObject({ id: 'd1', name: 'Uni', widgets: { order: ['x'] } });
  const two = addWorkspace('Two')(next);
  expect(activeWorkspace(two).name).toBe('Two');
  expect(activeWorkspace(switchWorkspace('d1')(two)).name).toBe('Uni');
  expect(switchWorkspace('nope')(two)).toBe(two);
});

test('the code boxes take exactly as many digits as the server emails', () => {
  const code = fs.readFileSync(path.join(root, 'backend/services/emailService.js'), 'utf8');
  const make = new Function(code.match(/generateVerificationCode = \(\) => \{([^}]*)\}/)[1]);
  for (let i = 0; i < 50; i += 1) expect(make()).toHaveLength(CODE_LENGTH);
});
