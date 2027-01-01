// The notifications page's calls. What is shown and how it is grouped comes from the website's own rules
// (frontend/src/features/notifications/inboxLogic.js).
import { withAllRead, withAnswer, withRead } from '@web/features/notifications/inboxLogic';
import { post, put } from './api';
import { load, patchData } from './data';
import { afterChange } from './save';

const INBOX = '/notify/inbox';
const show = (fn) => patchData(INBOX, (d) => ({ ...d, items: fn(d.items) }));

// Shown at once. If it could not be saved, the real list comes back and the page says why.
async function change(fn, save) {
  show(fn);
  // Asked again either way: a list that was already on its way may not have this change in it.
  try { await save(); } finally { await load(INBOX, { force: true }).catch(() => {}); }
}
export const setRead = (id, read) => change((l) => withRead(l, id, read), () => put('/notify/inbox/read', { id, read }));
export const readAll = () => change(withAllRead, () => put('/notify/inbox/read-all'));

// Shown only once it is saved, because it also changes attendance or a deadline.
export async function answer(id, a) {
  await post('/notify/inbox/answer', { id, action: a.action });
  show((l) => withAnswer(l, id, a));
  afterChange();
}

// The server writes the website's addresses; these are the same pages in the app.
const PAGES = { '/dashboard': '/', '/subjects': '/subjects', '/attendance': '/attendance', '/exams': '/plan', '/projects': '/assignments', '/grades': '/grades', '/routine': '/routine' };
export const appPage = (url) => PAGES[url] || '/';
