import fs from 'fs';
import path from 'path';
import { isHere, openPage, PAGES, SETTINGS } from '@/lib/pages';

const all = [...PAGES.flatMap((g) => g.items), SETTINGS];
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
  for (const at of ['/', '/plan', '/grades', '/settings', '/subject/s1']) expect(all.filter((x) => isHere(x.href, at)).length).toBe(at === '/subject/s1' ? 0 : 1);
});

test('a page opens from anywhere, and pages do not pile up', () => {
  expect(go('/subjects', '/')).toEqual(['navigate /subjects']);
  expect(go('/subjects', '/grades')).toEqual(['dismissTo /subjects']);
  expect(go('/grades', '/')).toEqual(['push /grades']);
  expect(go('/habits', '/grades')).toEqual(['dismissAll', 'push /habits']);
  expect(go('/grades', '/grades')).toEqual([]);
  expect(go('/plan?view=week', '/plan')).toEqual(['navigate /plan?view=week']);
});
