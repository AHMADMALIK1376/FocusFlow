// The focus timer. The run is saved on the phone as an end time, not a count, so it stays right when the
// app is closed or Android stops it. A finished run is kept until the server has it, so none is lost.
import { useEffect, useSyncExternalStore } from 'react';
import { buildSession, durationShort } from '@web/features/focus/focusStats';
import { api, post } from './api';
import { refresh } from './data';
import { clearFocusEnd, setFocusEnd } from './notifications';
import { readJson, remove, writeJson } from './storage';

const KEY = 'focusRun';
export const MAX_MINUTES = 240;

// ----- the sums. A run: { task, start, total, endAt } while it counts, { ..., left } while paused. -----
// minutes can have seconds in it, such as 1.5.
export function newRun(task, minutes, now = Date.now()) {
  const total = Math.round(minutes * 60);
  return { task, start: now, total, endAt: now + total * 1000 };
}
export const leftOf = (run, now = Date.now()) => (run.endAt ? Math.max(0, Math.ceil((run.endAt - now) / 1000)) : run.left);
export const isOver = (run, now = Date.now()) => Boolean(run.endAt) && now >= run.endAt;
export const paused = (run, now = Date.now()) => ({ ...run, endAt: null, left: leftOf(run, now) });
export const resumed = (run, now = Date.now()) => ({ ...run, endAt: now + run.left * 1000, left: undefined });
// What the server saves, the same way the web's timer writes it.
export function toSession(run, now = Date.now()) {
  const complete = isOver(run, now);
  return buildSession({ task: run.task, start: run.start, total: run.total, remaining: leftOf(run, now), complete, end: new Date(complete ? run.endAt : now) });
}
export const clockText = (seconds) => {
  const s = Math.max(0, seconds);
  const two = (n) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${two(Math.floor(s / 60))}:${two(s % 60)}`;
};

// ----- the run under way -----
// waiting: finished sessions the server does not have yet. owner: whose they are, after a sign-in ended by itself.
let state = { ready: false, run: null, waiting: [], owner: null };
const listeners = new Set();
const show = (next) => { state = next; listeners.forEach((l) => l()); };
const set = (patch) => {
  show({ ...state, ...patch });
  return state.run || state.waiting.length ? writeJson(KEY, { run: state.run, waiting: state.waiting, owner: state.owner }) : remove(KEY);
};
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

let restoring = null;
const restore = () => {
  restoring = restoring || readJson(KEY).then((saved) => show({ ready: true, run: saved?.run || null, waiting: saved?.waiting || [], owner: saved?.owner || null }));
  return restoring;
};
// When the app opens: a run that ended while it was closed is finished, and anything unsent is sent.
export async function settleFocus() {
  await restore();
  if (state.run && isOver(state.run)) finishFocus();
  await sendFocus().catch(() => {}); // no internet: it is sent the next time
}
export const forgetFocus = () => set({ run: null, waiting: [], owner: null }); // on sign-out

// Before signing out: the run is ended and everything is sent. Throws when the server cannot be reached;
// a session the server refuses can never be saved, so it does not keep anyone signed in.
export async function sendAllFocus() {
  await restore();
  finishFocus();
  await sendFocus().catch((e) => { if (e.kind !== 'request') throw e; });
}
// When the server ended the sign-in: nothing can be sent now, so it waits for the same person to come back.
export async function holdFocus(owner) {
  await restore();
  finishFocus();
  await set({ owner: owner || null });
}
export async function claimFocus(email) {
  await restore();
  if (state.owner && state.owner !== email) await forgetFocus(); else await set({ owner: null });
}

export function startFocus(task, minutes) {
  const run = newRun(task, minutes);
  set({ run });
  setFocusEnd(new Date(run.endAt), `${durationShort(run.total)} on ${task}`);
}
export function pauseFocus() { set({ run: paused(state.run) }); clearFocusEnd(); }
export function resumeFocus() {
  const run = resumed(state.run);
  set({ run });
  setFocusEnd(new Date(run.endAt), run.task);
}
// Ends the run (over, or stopped early) and returns the session to save. Under a second is not a session.
export function finishFocus() {
  if (!state.run) return null;
  const session = toSession(state.run);
  if (!isOver(state.run)) clearFocusEnd();
  const real = session.actualDoneSeconds > 0;
  set({ run: null, waiting: real ? [...state.waiting, session] : state.waiting });
  return real ? session : null;
}

const same = (a, b) => new Date(a.startTime).getTime() === new Date(b.startTime).getTime();
let sending = null;
export function sendFocus() {
  sending = sending || (async () => {
    let sent = 0;
    while (state.waiting.length) {
      const { tried, ...session } = state.waiting[0];
      const drop = () => set({ waiting: state.waiting.filter((w) => !same(w, session)) });
      // A slow server may have saved it although its answer never came, so look before sending it again.
      if (!tried || !(await api('/focus/sessions')).some((s) => same(s, session))) {
        try { await post('/focus/sessions', session); } catch (e) {
          set({ waiting: state.waiting.map((w) => (same(w, session) ? { ...w, tried: true } : w)) });
          throw e;
        }
      }
      drop();
      sent += 1;
    }
    if (sent) refresh();
  })().finally(() => { sending = null; });
  return sending;
}

export function useFocusRun() {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  useEffect(() => { settleFocus(); }, []);
  return s;
}
