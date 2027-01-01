// The university LMS: the student signs in on the university's own page inside this app (settings/lms-sign-in.js). The LMS then
// opens a link holding a key, which that page catches. The key goes straight to the server and is never saved here.
import { buildLaunchUrl } from '@web/features/lms/lmsLink';
import { api, post } from './api';
import { afterChange } from './save';

// Many universities make the LMS answer to the Moodle app's own name (moodlemobile://) whatever was asked for, so any name counts.
export const isKeyLink = (url) => /^(?!https?:)[a-z][a-z0-9+.-]*:\/\/token=[^&\s]+/i.test(String(url));
export const launchUrl = (site) => buildLaunchUrl(site, `${Date.now()}${Math.floor(Math.random() * 1e6)}`, 'focusflow');

// Signing in can end on the LMS's home page instead of handing over the key: then the key is asked for again.
export function endedAtHome(url, site) {
  try {
    const u = new URL(url);
    return u.origin === new URL(site).origin && /^\/(index\.php|my\/(index\.php|courses\.php)?)?$/.test(u.pathname);
  } catch { return false; }
}

// After connecting, the server may still be bringing things in. Waits for it, then says what the LMS gave: { courses, problem }
export async function firstLook(stillHere, wait = (ms) => new Promise((r) => { setTimeout(r, ms); })) {
  for (let i = 0; i < 40 && stillHere(); i += 1) {
    const s = await api('/lms/status');
    if (!s.syncing) return { courses: (await api('/lms/courses')).courses?.length || 0, problem: s.lastError || '' };
    await wait(4000);
  }
  return { courses: 0, problem: '', slow: true };
}

// When the app opens: the server brings in what is new on the LMS if it is time to, and does nothing for everyone else.
export async function freshenLms() {
  try {
    const { result } = await post('/lms/sync');
    if (result && (result.subjects || result.assignments || result.quizzes || result.moved)) afterChange();
  } catch { /* the next opening tries again */ }
}

export const mark = (n) => (n == null ? '' : String(Math.round(Number(n) * 100) / 100));
export const markText = (x) => (x.score == null ? 'Not graded yet' : x.max == null ? mark(x.score) : `${mark(x.score)} of ${mark(x.max)}`);
export function importText(r) {
  const parts = [r.added && `${r.added} new`, r.changed && `${r.changed} changed to match the LMS`, r.same && `${r.same} already the same`].filter(Boolean);
  return parts.length ? parts.join(', ') : 'Nothing to change';
}
