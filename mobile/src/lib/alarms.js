// The phone's own alarms: which ones to ring, and when. modules/alarm does the ringing, also with the app closed.
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { startOf } from '@web/features/exams/examsLogic';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { addDays, timeSpanShort, ymd } from './dates';
import { DAYS_AHEAD, MAX_REMINDERS, SIT } from './reminders';
import { readJson, writeJson } from './storage';
import { classesOnDate, isDone, roomText } from './study';

const Native = requireOptionalNativeModule('FocusAlarm');
export const supported = Boolean(Native);

const KEY = 'alarms'; // belongs to this phone, not to the account
export const DEFAULTS = {
  on: false, classes: true, exams: true, deadlines: true,
  before: 10, beforeExam: 60, beforeDeadline: 360, // minutes
  tone: 'drums', mascot: null, // null: the study buddy on the profile
  snooze: 5, full: true, vibrate: true, grow: true, silent: true,
  off: [], // single alarms switched off, by id
};
export const TONES = [
  { value: 'drums', label: 'Morning drums', sub: 'Bouncy drum roll with your mascot' },
  { value: 'march', label: 'Marching band', sub: 'Drums and a whistle, hard to ignore' },
  { value: 'school', label: 'School bell', sub: 'A short classic ring' },
  { value: 'beep', label: 'Digital beep', sub: 'Like an old alarm clock' },
  { value: 'chimes', label: 'Soft chimes', sub: 'Calm bells that build up' },
  { value: 'sunrise', label: 'Sunrise', sub: 'A slow, warm melody' },
];
export const beforeText = (m) => (m % 60 ? `${m} minutes` : m === 60 ? '1 hour' : `${m / 60} hours`);

// [{ id, at, start, kind, title, hours, place }], soonest first, nothing in the past. Includes the ones switched off.
export function planAlarms({ subjects, exams, assignments, calendar, settings, now = new Date() }) {
  const s = { ...DEFAULTS, ...settings };
  const out = [];
  const add = (kind, start, minutes, rest) => {
    const at = start.getTime() - minutes * 60000;
    if (at > now.getTime()) out.push({ kind, at, start: start.getTime(), ...rest });
  };
  if (s.classes) {
    for (let i = 0; i < DAYS_AHEAD; i += 1) {
      const day = addDays(now, i);
      for (const c of classesOnDate(subjects, day, calendar)) {
        const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(c.start / 60), c.start % 60);
        add('class', start, s.before, { id: `class:${c.slot.id}:${ymd(day)}`, title: c.subject.name, hours: timeSpanShort(c.startTime, c.endTime), place: roomText(c.room) || '' });
      }
    }
  }
  const last = addDays(now, DAYS_AHEAD);
  const due = (start, rest) => { if (start <= last) add('deadline', start, s.beforeDeadline, { hours: `Due ${fmt12(`${start.getHours()}:${String(start.getMinutes()).padStart(2, '0')}`)}`, ...rest }); };
  for (const e of exams || []) {
    if (e.isDone || !e.date) continue;
    if (!SIT.includes(e.type)) { if (s.deadlines) due(startOf({ ...e, time: e.time || '23:59' }), { id: `exam:${e.id}`, title: e.title, place: e.subjectName || '' }); continue; }
    if (s.exams && e.time && startOf(e) <= last) add('exam', startOf(e), s.beforeExam, { id: `exam:${e.id}`, title: [e.subjectName, e.title].filter(Boolean).join(' '), hours: fmt12(e.time), place: roomText(e.location) || '' });
  }
  if (s.deadlines) for (const a of assignments || []) if (!isDone(a) && a.dueDate) due(startOf({ date: String(a.dueDate).slice(0, 10), time: '23:59' }), { id: `work:${a.id}`, title: a.title, place: a.subjectName || '' });
  return out.sort((a, b) => a.at - b.at).slice(0, MAX_REMINDERS);
}

let state = null;
const listeners = new Set();
const show = (next) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

const NOTHING = { exact: false, fullScreen: false, notifications: false, volume: true };
export async function check() {
  const settings = state?.settings || { ...DEFAULTS, ...(await readJson(KEY)) };
  show({ settings, phone: Native ? await Native.status().catch(() => NOTHING) : NOTHING });
  return state;
}

// The app's colours and the study buddy, for the alarm screen. Set in _layout.js.
let look = { colours: {}, buddy: 'flo' };
export async function setLook(next) { look = next; await send(); }
const options = (s) => JSON.stringify({ tone: s.tone, vibrate: s.vibrate, snooze: s.snooze, mascot: s.mascot || look.buddy, full: s.full, grow: s.grow, silent: s.silent, colours: look.colours });

// The timetable as last read, so a changed setting takes effect at once, also with no internet.
let data = null;
export const alarmsAhead = (now) => (data && state ? planAlarms({ ...data, settings: state.settings, now }) : []);

// Hands the coming week to the phone. It replaces the one from before.
async function send() {
  if (!Native || !data) return;
  const { settings } = await check();
  if (!settings.on) return;
  const plan = planAlarms({ ...data, settings });
  const off = settings.off.filter((id) => plan.some((a) => a.id === id)); // past ones are forgotten
  if (off.length < settings.off.length) await write({ off });
  await Native.set(JSON.stringify(plan.filter((a) => !off.includes(a.id))), options(settings));
}
async function write(patch) {
  const settings = { ...state.settings, ...patch };
  show({ settings });
  await writeJson(KEY, settings);
}

// Called by syncReminders() with fresh data.
export async function setAlarms(fresh) { data = fresh; show({}); await send(); }

export async function changeAlarms(patch) {
  await check();
  await write(patch);
  if (state.settings.on) await send(); else if (Native) await Native.clear();
}
export const alarmsOn = async () => Boolean(Native) && (await check()).settings.on;

// On sign-out: nothing of this account rings on the phone any more.
export async function clearAlarms() { data = null; if (Native) await Native.clear().catch(() => {}); }

export const openPhoneSettings = (which) => Native?.openSettings(which);
export const hearTone = (tone) => Native?.preview(tone);
export const stopTone = () => Native?.stopPreview();
// Rings in a few seconds, so the screen can be switched off first.
export async function tryAlarm(seconds = 5) {
  const at = Date.now() + seconds * 1000;
  const { settings } = await check();
  await Native.add(JSON.stringify({ id: 'test', kind: 'test', at, start: at + settings.before * 60000, title: 'This is how it rings', hours: 'Press Stop or Snooze', place: '' }), options(settings));
}

// { settings, phone } for the alarm pages, or null at first. Looks at the phone's own settings again when the app comes back.
export function useAlarms() {
  const now = useSyncExternalStore(subscribe, () => state, () => state);
  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => sub.remove();
  }, []);
  return now;
}
