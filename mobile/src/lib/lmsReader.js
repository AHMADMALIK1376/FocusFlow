// The page with the "Microsoft" button. Presses it once; if that comes back here, the student does it. True when pressed.
const PRESS = String.raw`function (w) {
  const go = w.document.querySelector('a[href*="/auth/oidc/"], a[href*="/auth/oauth2/login.php"], a[href*="/auth/saml2/"]');
  if (!go || w.sessionStorage.getItem('focusflowTried')) return false;
  w.sessionStorage.setItem('focusflowTried', '1');
  w.location.href = go.href;
  return true;
}`;

// Runs inside the LMS page, in the student's own signed-in browser page. It does nothing on any other site, such as Microsoft's.
// Kept as text: the released app's functions have no source to send to a page. No backticks inside.
export const READER = String.raw`async function readPages({ site, lmsUserId, courseIds }, w) {
  const d = w.document;
  const say = (x) => w.ReactNativeWebView.postMessage(JSON.stringify(x));
  if (w.location.origin !== site || w.focusflowReading) return;
  w.focusflowReading = true;
  const cfg = (w.M && w.M.cfg) || {};
  if (/^\/login\//.test(w.location.pathname) || d.body.classList.contains('notloggedin')) {
    if ((${PRESS})(w)) return;
    say({ type: 'login' });
    return;
  }
  const tagged = d.querySelector('[data-userid]');
  const me = Number(cfg.userId || (tagged && tagged.getAttribute('data-userid'))) || 0;
  if (!me) return void (/^\/my\//.test(w.location.pathname) && say({ type: 'failed', why: 'who' }));
  w.sessionStorage.removeItem('focusflowTried');
  if (me !== lmsUserId) { say({ type: 'other' }); return; }
  say({ type: 'reading' });

  const page = async (path) => {
    const res = await w.fetch(site + path, { credentials: 'same-origin' });
    if (/\/login\//.test(res.url)) throw new Error('login');
    if (!res.ok) throw new Error('http ' + res.status);
    return new w.DOMParser().parseFromString(await res.text(), 'text/html');
  };
  const words = (el) => {
    const out = [];
    const walk = d.createTreeWalker(el, 4); // text only, with a space where the page has a line break
    while (walk.nextNode()) out.push(walk.currentNode.nodeValue);
    return out.join(' ').replace(/\s+/g, ' ').trim();
  };
  const linksIn = (doc) => [...new Set([...doc.querySelectorAll('a[href*="/mod/attendance/view.php"]')].map((a) => (/[?&]id=(\d+)/.exec(a.getAttribute('href')) || [])[1]).filter(Boolean))];
  // One line per class: its date and what the Status column says. The description is left out: it can hold any words.
  const rowsIn = (doc) => [...doc.querySelectorAll('table')].flatMap((table) => {
    const head = [...table.querySelectorAll('tr')].find((tr) => [...tr.children].some((c) => /^status$/i.test(words(c))));
    if (!head || table.querySelector('table')) return [];
    const at = [...head.children].findIndex((c) => /^status$/i.test(words(c)));
    return [...table.querySelectorAll('tr')].filter((tr) => tr !== head && tr.children.length > at).map((tr) => words(tr.children[0]) + '\t' + words(tr.children[at]));
  });

  const courses = [];
  for (const courseId of courseIds) {
    try {
      let ids = linksIn(await page('/course/view.php?id=' + courseId));
      if (!ids.length) ids = linksIn(await page('/mod/attendance/index.php?id=' + courseId).catch((e) => { if (e.message === 'login') throw e; return d.createElement('div'); }));
      const lines = [];
      for (const id of ids) lines.push(...rowsIn(await page('/mod/attendance/view.php?id=' + id + '&mode=0&view=5'))); // this course, all its classes
      courses.push({ courseId, pages: ids.length, text: lines.join('\n') });
    } catch (e) {
      if (e.message === 'login') { say({ type: 'login' }); return; }
      courses.push({ courseId, failed: true });
    }
  }
  say({ type: 'done', courses });
}`;

export const readerScript = (ask) => `(${READER})(${JSON.stringify(ask)}, window).catch(function (e) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'failed', why: String(e && e.message) })); }); true;`;

// For signing in only: on the LMS's own login page, goes on to Microsoft. Nothing runs on Microsoft's page.
export const signInScript = (site) => `(function (w) { if (w.location.origin === ${JSON.stringify(site)} && /^\\/login\\//.test(w.location.pathname)) (${PRESS})(w); })(window); true;`;
