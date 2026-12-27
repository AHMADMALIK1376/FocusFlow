// The university LMS: signing in happens on the university's own page in the browser, which then opens the app
// with a link holding a key (focusflow://token=...). The key goes straight to the server and is never saved here.
import { useSyncExternalStore } from 'react';
import * as WebBrowser from 'expo-web-browser';
import { buildLaunchUrl } from '@web/features/lms/lmsLink';
import { post } from './api';
import { afterChange } from './save';
import { readJson, remove, writeJson } from './storage';

const SCHEME = 'focusflow';
const WAITING = 'lmsWaiting'; // when a sign-in was started from this phone
const WAIT_MS = 30 * 60000;

export const isLmsLink = (path) => /^focusflow:/i.test(path) && /token=[^&\s]+/i.test(path);
export const startedLately = (at, now = Date.now()) => Boolean(at) && now - at >= 0 && now - at < WAIT_MS;

let link = null;
const listeners = new Set();
const set = (x) => { link = x; listeners.forEach((l) => l()); };
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

export async function openSignIn(site) {
  await writeJson(WAITING, Date.now());
  await WebBrowser.openBrowserAsync(buildLaunchUrl(site, `${Date.now()}${Math.floor(Math.random() * 1e6)}`, SCHEME));
}

// When the app opens: the server brings in what is new on the LMS if it is time to, and does nothing for everyone else.
export async function freshenLms() {
  try {
    const { result } = await post('/lms/sync');
    if (result && (result.subjects || result.assignments || result.quizzes || result.moved)) afterChange();
  } catch { /* the next opening tries again */ }
}

// Called with every link that opens the app (src/app/+native-intent.js). Says which page to show, or null to stay.
// A link nobody asked for is ignored, so a stranger's link cannot connect their LMS to this account.
export async function catchLink(path) {
  const asked = startedLately(await readJson(WAITING));
  await remove(WAITING);
  if (!asked) return '/';
  const open = listeners.size > 0; // the LMS screen is on show and takes it from here
  set(path);
  return open ? null : '/settings/lms';
}

export const useLmsLink = () => useSyncExternalStore(subscribe, () => link, () => null);
export const dropLink = () => set(null);

export const mark = (n) => (n == null ? '' : String(Math.round(Number(n) * 100) / 100));
export const markText = (x) => (x.score == null ? 'Not graded yet' : x.max == null ? mark(x.score) : `${mark(x.score)} of ${mark(x.max)}`);
export function importText(r) {
  const parts = [r.added && `${r.added} new`, r.changed && `${r.changed} changed to match the LMS`, r.same && `${r.same} already the same`].filter(Boolean);
  return parts.length ? parts.join(', ') : 'Nothing to change';
}
