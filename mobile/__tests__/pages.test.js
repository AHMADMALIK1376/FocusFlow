import fs from 'fs';
import path from 'path';
import { isHere, openPage, PAGES } from '@/lib/pages';
import { NAV_ITEMS } from '@web/components/layout/navItems';
import en from '@web/i18n/locales/en.json';

const all = PAGES;
const go = (href, from) => {
  const calls = [];
  const note = (name) => (x) => { calls.push(x ? `${name} ${x}` : name); };
  openPage({ navigate: note('navigate'), dismissTo: note('dismissTo'), dismissAll: note('dismissAll'), push: note('push'), canDismiss: () => true }, href, from);
  return calls;
};

test('every page in the sidebar is a real screen', () => {
  const app = path.join(__dirname, '../src/app');
  for (const { href } of all) {
    const p = href.split('?')[0].slice(1) || 'index';
    expect([p, [`${p}.js`, `(tabs)/${p}.js`, `${p}/index.js`].some((f) => fs.existsSync(path.join(app, f)))]).toEqual([p, true]);
  }
});

test('at most one item is lit', () => {
  for (const at of ['/', '/plan', '/grades', '/assignments', '/subject/s1']) expect(all.filter((x) => isHere(x.href, at)).length).toBe(at === '/subject/s1' ? 0 : 1);
});

test('a page opens from anywhere, and pages do not pile up', () => {
  expect(go('/subjects', '/')).toEqual(['navigate /subjects']);
  expect(go('/subjects', '/grades')).toEqual(['dismissTo /subjects']);
  expect(go('/grades', '/')).toEqual(['push /grades']);
  expect(go('/habits', '/grades')).toEqual(['dismissAll', 'push /habits']);
  expect(go('/grades', '/grades')).toEqual([]);
  expect(go('/plan?view=week', '/plan')).toEqual(['navigate /plan?view=week']);
});

test("the sidebar has the website's pages, by the same names, and no page twice", () => {
  const main = ['dashboard', 'deepwork', 'routine', 'attendance'];
  const web = [...NAV_ITEMS.filter((x) => main.includes(x.id)), ...NAV_ITEMS.filter((x) => !main.includes(x.id))];
  expect(PAGES.map((x) => x.id).sort()).toEqual(web.map((x) => x.id).sort());
  for (const x of web) expect(PAGES.find((y) => y.id === x.id).label).toBe(en.nav[x.labelKey.split('.')[1]]);
  expect(PAGES.filter((x) => x.main).map((x) => x.id)).toEqual(web.slice(0, 4).map((x) => x.id));
  expect(PAGES.filter((x) => !x.main).map((x) => x.id)).toEqual(web.slice(4).map((x) => x.id));
  expect(new Set(PAGES.map((x) => x.href.split('?')[0])).size).toBe(PAGES.length);
});
