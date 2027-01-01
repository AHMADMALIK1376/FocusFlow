import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { JSDOM } from 'jsdom';
import { api, post } from '@/lib/api';
import { endedAtHome, firstLook, isKeyLink, launchUrl } from '@/lib/lms';
import { signInScript } from '@/lib/lmsReader';
import { ThemeProvider } from '@/theme/ThemeProvider';
import LmsSignIn from '@/app/settings/lms-sign-in';
import { redirectSystemPath } from '@/app/+native-intent';

const mockToast = jest.fn();
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/lib/api', () => ({ api: jest.fn(), post: jest.fn() }));
jest.mock('@/lib/save', () => ({ afterChange: jest.fn() }));
jest.mock('@/ui/Toast', () => ({ useToast: () => mockToast }));
jest.mock('expo-router', () => ({ router: { canGoBack: () => true, back: jest.fn() } }));
jest.mock('@/ui/Screen', () => ({ BackHeader: () => null, goBack: jest.fn() }));
jest.mock('@/ui/Icon', () => () => null);
jest.mock('react-native-webview', () => ({ WebView: (props) => { const { View } = require('react-native'); return <View {...props} />; } }));

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));

const SITE = 'https://lms.iqra.edu.pk';
const KEY = 'moodlemobile://token=YWJjOjo6ZGVm==';
const server = (over = {}) => api.mockImplementation(async (p) => (p === '/lms/status' ? { available: true, site: SITE, syncing: false, ...over } : { courses: [{}, {}, {}] }));
beforeEach(() => { jest.clearAllMocks(); server(); post.mockResolvedValue({ connected: true, name: 'Sara Khan' }); });
const open = async () => { await render(<ThemeProvider><LmsSignIn /></ThemeProvider>); return screen.findByTestId('lms-page'); };

test('the key is known by its shape, whatever name the LMS gives the app, and a web page is never one', () => {
  expect([KEY, 'focusflow://token=abc', 'web+x://token=abc'].map(isKeyLink)).toEqual([true, true, true]);
  expect([`${SITE}/?token=abc`, 'https://token=abc', 'focusflow://plan', '/plan', null].map(isKeyLink)).toEqual([false, false, false, false, false]);
  expect(launchUrl(SITE)).toMatch(/launch\.php\?service=moodle_mobile_app&passport=\d+&urlscheme=focusflow$/);
  expect(['/', '/my/', '/my/courses.php'].map((p) => endedAtHome(SITE + p, SITE))).toEqual([true, true, true]);
  expect([`${SITE}/login/index.php`, `${SITE}/admin/tool/mobile/launch.php`, 'https://login.microsoftonline.com/', 'x'].map((u) => endedAtHome(u, SITE))).toEqual([false, false, false, false]);
});

test('a key that arrives from outside the sign-in page is ignored', async () => {
  expect([await redirectSystemPath({ path: 'focusflow://token=stranger' }), await redirectSystemPath({ path: '/plan' })]).toEqual(['/', '/plan']);
});

test('the key closes the page, is tried once, and the student is told it worked', async () => {
  const page = await open();
  expect(page.props.onShouldStartLoadWithRequest({ url: 'https://login.microsoftonline.com/x' })).toBe(true);
  await act(async () => { expect(page.props.onShouldStartLoadWithRequest({ url: KEY })).toBe(false); page.props.onError({ nativeEvent: { url: KEY } }); });
  expect(post.mock.calls).toEqual([['/lms/connect', { text: KEY }]]);
  expect(await screen.findByText('LMS login successful')).toBeTruthy();
  expect(mockToast).toHaveBeenCalledWith('LMS login successful');
  expect(screen.getByText('Connection test passed: your LMS answered as Sara Khan')).toBeTruthy();
  expect(await screen.findByText('3 courses found and added to FocusFlow')).toBeTruthy();
  expect(screen.queryByTestId('lms-page')).toBeNull();
});

test('a key that slips past the first check is still caught', async () => {
  const page = await open();
  await act(async () => page.props.onError({ nativeEvent: { url: KEY } }));
  expect(await screen.findByText('LMS login successful')).toBeTruthy();
});

test('ending on the LMS home page asks for the key again, twice at most', async () => {
  await open();
  const seen = new Set();
  for (let i = 0; i < 3; i += 1) {
    const page = screen.getByTestId('lms-page');
    seen.add(page.props.source.uri);
    await act(async () => page.props.onLoadEnd({ nativeEvent: { url: `${SITE}/my/` } }));
  }
  expect(seen.size).toBe(3);
  expect(await screen.findByText(/did not give FocusFlow its key/)).toBeTruthy();
});

test('a key the server turns down says why, and Try again opens the page again', async () => {
  post.mockRejectedValueOnce(new Error('The LMS did not answer. Try again in a minute.'));
  const page = await open();
  await act(async () => page.props.onShouldStartLoadWithRequest({ url: KEY }));
  expect(await screen.findByText('The LMS did not answer. Try again in a minute.')).toBeTruthy();
  expect(screen.queryByText('LMS login successful')).toBeNull();
  await fireEvent.press(screen.getByText('Try again'));
  expect(await screen.findByTestId('lms-page')).toBeTruthy();
});

test('an LMS that refuses, or a server with the LMS off, is said plainly', async () => {
  const page = await open();
  await act(async () => page.props.onHttpError({ nativeEvent: { statusCode: 404, url: `${SITE}/admin/tool/mobile/launch.php?x` } }));
  expect(await screen.findByText(/does not let FocusFlow connect/)).toBeTruthy();
  server({ available: false });
  await fireEvent.press(screen.getByText('Try again'));
  await waitFor(() => expect(screen.getByText(/not switched on/)).toBeTruthy());
});

test('the first look waits for the server, and stops when the page is left', async () => {
  let n = 0;
  api.mockImplementation(async (p) => (p === '/lms/status' ? { syncing: (n += 1) < 3, lastError: null } : { courses: [{}] }));
  const wait = jest.fn(async () => {});
  expect(await firstLook(() => true, wait)).toEqual({ courses: 1, problem: '' });
  expect(wait).toHaveBeenCalledTimes(2);
  expect(await firstLook(() => false, wait)).toMatchObject({ slow: true });
});

test('on the LMS login page Microsoft is pressed once; nowhere else is anything done', () => {
  const press = (url) => {
    const { document } = new JSDOM('<a href="https://lms.iqra.edu.pk/auth/oidc/?source=loginpage">Microsoft</a>').window;
    const u = new URL(url);
    const kept = {};
    const w = { document, location: { origin: u.origin, pathname: u.pathname, href: '' }, sessionStorage: { getItem: (k) => kept[k], setItem: (k, v) => { kept[k] = v; } } };
    const go = () => { w.location.href = ''; new Function('window', signInScript(SITE))(w); return w.location.href; }; // eslint-disable-line no-new-func
    return [go(), go()];
  };
  expect(press(`${SITE}/login/index.php`)).toEqual([`${SITE}/auth/oidc/?source=loginpage`, '']);
  expect(press(`${SITE}/my/`)).toEqual(['', '']);
  expect(press('https://login.microsoftonline.com/login/')).toEqual(['', '']);
});
