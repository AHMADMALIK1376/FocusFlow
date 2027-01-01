// The notifications page: its calls, and that every address the server sends has a page in the app.
import fs from 'fs';
import path from 'path';
import { api, post, put } from '@/lib/api';
import { load, patchData } from '@/lib/data';
import { answer, appPage, readAll, setRead } from '@/lib/inbox';
import { afterChange } from '@/lib/save';

jest.mock('@/lib/api', () => ({ api: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock('@/lib/save', () => ({ afterChange: jest.fn() }));
jest.mock('@/lib/storage', () => ({ readJson: async () => null, writeJson: async () => {}, removeWhere: async () => {} }));
jest.mock('expo-router', () => ({ useFocusEffect: () => {} }));

const ITEMS = [
  { id: 'a', read: false, answered: null, answers: [{ action: 'present', title: 'Attended' }] },
  { id: 'b', read: false, answered: null, answers: [] },
];
// patchData hands over what is on screen now, which is how a test can look at it.
const shown = () => { let now; patchData('/notify/inbox', (d) => { now = d; return d; }); return now.items; };

beforeEach(async () => {
  jest.clearAllMocks();
  api.mockResolvedValue({ ready: true, items: ITEMS });
  put.mockResolvedValue({});
  post.mockResolvedValue({});
  await load('/notify/inbox', { force: true });
});

test('read and read all show at once and are saved', async () => {
  put.mockImplementation(async () => { api.mockResolvedValue({ ready: true, items: ITEMS.map((n) => (n.id === 'a' ? { ...n, read: true } : n)) }); });
  const saving = setRead('a', true);
  expect(shown().map((n) => n.read)).toEqual([true, false]);
  await saving;
  expect(put).toHaveBeenCalledWith('/notify/inbox/read', { id: 'a', read: true });
  put.mockImplementation(async () => { api.mockResolvedValue({ ready: true, items: ITEMS.map((n) => ({ ...n, read: true })) }); });
  await readAll();
  expect(shown().every((n) => n.read)).toBe(true);
  expect(put).toHaveBeenLastCalledWith('/notify/inbox/read-all');
});

test('a list already on its way does not undo a change', async () => {
  let old;
  api.mockReturnValueOnce(new Promise((r) => { old = r; }));
  const early = load('/notify/inbox', { force: true });
  put.mockImplementation(async () => { api.mockResolvedValue({ ready: true, items: ITEMS.map((n) => ({ ...n, read: true })) }); });
  const saving = readAll();
  old({ ready: true, items: ITEMS });
  await early;
  await saving;
  expect(shown().every((n) => n.read)).toBe(true);
});

test('a change that was not saved goes back, and says why', async () => {
  put.mockRejectedValue(new Error('No internet'));
  await expect(readAll()).rejects.toThrow('No internet');
  expect(shown().map((n) => n.read)).toEqual([false, false]);
});

test('an answer shows once it is saved, and refreshes the rest of the app', async () => {
  post.mockRejectedValueOnce(new Error('Gone'));
  await expect(answer('a', ITEMS[0].answers[0])).rejects.toThrow('Gone');
  expect(shown()[0].answered).toBeNull();
  await answer('a', ITEMS[0].answers[0]);
  expect(post).toHaveBeenLastCalledWith('/notify/inbox/answer', { id: 'a', action: 'present' });
  expect(shown()[0]).toMatchObject({ read: true, answered: 'Attended', answers: [] });
  expect(afterChange).toHaveBeenCalledTimes(1);
});

test('every address in the server\'s reminders opens a page of the app', () => {
  const root = path.join(__dirname, '../..');
  const code = fs.readFileSync(path.join(root, 'backend/utils/reminders.js'), 'utf8');
  const urls = [...new Set([...code.matchAll(/^\s*url: (.+),$/gm)].flatMap((m) => m[1].match(/'(\/[^']+)'/g)).map((u) => u.slice(1, -1)))];
  expect(urls.length).toBeGreaterThan(5);
  const pages = (p) => [`${p}.js`, `${p}/index.js`, `(tabs)${p}.js`, `(tabs)${p}index.js`].some((f) => fs.existsSync(path.join(root, 'mobile/src/app', f)));
  for (const u of urls) expect([u, u === '/dashboard' || appPage(u) !== '/', pages(appPage(u))]).toEqual([u, true, true]);
});
