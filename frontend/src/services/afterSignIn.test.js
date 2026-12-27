import { forgetPage, pageAfterSignIn, rememberPage } from './afterSignIn';

const scanned = { pathname: '/room-share/join', search: '?code=420271' };
let now;
beforeEach(() => { sessionStorage.clear(); now = 1e12; jest.spyOn(Date, 'now').mockImplementation(() => now); });
afterEach(() => jest.restoreAllMocks());

test('the dashboard, unless a room code was scanned', () => {
  expect(pageAfterSignIn()).toBe('/dashboard');
  rememberPage({ pathname: '/settings', search: '' });
  expect(pageAfterSignIn()).toBe('/dashboard');
});

test('a scanned code is kept while it can still work, then the page opens without it, then not at all', () => {
  rememberPage(scanned);
  expect(pageAfterSignIn()).toBe('/room-share/join?code=420271');
  now += 26000;
  expect(pageAfterSignIn()).toBe('/room-share/join');
  now += 30 * 60000;
  expect(pageAfterSignIn()).toBe('/dashboard');
});

test('it is forgotten once the page was reached, and a broken note does no harm', () => {
  rememberPage(scanned);
  forgetPage();
  expect(pageAfterSignIn()).toBe('/dashboard');
  sessionStorage.setItem('focusflow:after-sign-in', '{oops');
  expect(pageAfterSignIn()).toBe('/dashboard');
});
