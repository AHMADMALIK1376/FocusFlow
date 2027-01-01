// The phone's colour and the account's, while saves are slow or the phone's copy of the account is old.
import { act, render } from '@testing-library/react-native';
import React from 'react';
import { DEFAULT_THEME } from '@web/design/theme/theme';
import LookSync from '@/features/LookSync';
import { lookOf, themeOf } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: async () => null, setItem: async () => {}, removeItem: async () => {} }));
jest.mock('@/lib/appIcon', () => ({ wearIcon: () => {} }));
jest.mock('@/lib/notifications', () => ({ setNoteColour: () => {}, syncReminders: () => {} }));
jest.mock('@/lib/session', () => ({ useSession: () => ({ user: { email: 'a' } }) }));
let mockAccount; // what the server holds
let mockCached; // this phone's copy of it
let mockWaiting; // saves the server has not answered yet
let mockShow;
jest.mock('@/lib/prefs', () => {
  const { useState } = jest.requireActual('react');
  const update = async (fn) => {
    const next = fn({ theme: mockAccount });
    await new Promise((ok, no) => { mockWaiting.push({ ok, no }); });
    mockAccount = next.theme;
    mockShow(mockAccount);
  };
  return { usePrefs: () => { const [theme, set] = useState(mockCached); mockShow = set; return { prefs: { theme }, known: true, update }; } };
});
const { ThemeProvider } = jest.requireActual('@/theme/ThemeProvider');

let theme;
const Peek = () => { theme = useTheme(); return null; };
const sky = themeOf({ palette: 'sky-notes' });
const pink = themeOf({ palette: 'hot-pink' });
const pass = (ms) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const pick = (palette) => act(async () => { theme.change({ palette, mode: 'light' }); });
const answer = (how = 'ok') => act(async () => { mockWaiting.shift()[how](); });
const open = async (account, cached = account) => {
  mockAccount = account; mockCached = cached; mockWaiting = [];
  await render(<ThemeProvider><LookSync /><Peek /></ThemeProvider>);
  await pass(0);
};
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('going back to coral while the first colour is still being saved ends on coral', async () => {
  await open(DEFAULT_THEME);
  await pick('sky-notes'); await pass(900);
  await pick('coral-cream'); await pass(900);
  await answer(); await pass(900);
  expect(theme.look.palette).toBe('coral-cream');
  await answer(); await pass(900);
  expect(mockAccount).toEqual(DEFAULT_THEME);
  expect(mockWaiting).toHaveLength(0);
});

test('two picks are saved one after the other, the last one last', async () => {
  await open(DEFAULT_THEME);
  await pick('sky-notes'); await pass(900);
  await pick('hot-pink'); await pass(900);
  expect(mockWaiting).toHaveLength(1);
  await answer(); await pass(900); await answer(); await pass(900);
  expect(mockAccount).toEqual(pink);
  expect(theme.look.palette).toBe('hot-pink');
});

test('a colour chosen on the website meanwhile is not overwritten from an old copy', async () => {
  await open(sky, DEFAULT_THEME);
  await act(async () => { theme.change({ ...lookOf(pink, 'light'), saved: undefined }); });
  await pass(900); await answer(); await pass(900);
  expect(mockAccount).toEqual(sky);
  expect(theme.look.palette).toBe('sky-notes');
});

test('a failed save is not repeated until something changes', async () => {
  await open(DEFAULT_THEME);
  await pick('sky-notes'); await pass(900);
  await answer('no'); await pass(60000);
  expect(mockWaiting).toHaveLength(0);
  expect(theme.look.palette).toBe('sky-notes');
});
