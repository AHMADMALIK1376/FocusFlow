// English only: a language saved by the old selector must not come back.
test('a browser that had chosen Urdu opens in English, left to right, and the old choice is forgotten', () => {
  window.localStorage.setItem('focusflow:i18n.language', JSON.stringify('ur'));
  let i18n;
  jest.isolateModules(() => { i18n = require('./index').default; });
  expect(i18n.language).toBe('en');
  expect(i18n.t('nav.settings')).toBe('Settings');
  expect(document.documentElement.dir).not.toBe('rtl');
  expect(window.localStorage.getItem('focusflow:i18n.language')).toBeNull();
});
