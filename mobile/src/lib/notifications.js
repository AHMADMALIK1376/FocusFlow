// The phone's own notifications: asks permission, keeps the coming week's reminders set, and saves the
// answer when "Yes" or "No" is tapped on one.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { alarmsOn, clearAlarms, setAlarms } from './alarms';
import { api, post, put } from './api';
import { refresh } from './data';
import { lookForNews, watchLms } from './lmsWatch';
import { planReminders } from './reminders';
import { readJson, writeJson } from './storage';
import { CALENDAR } from './study';

const ON = Platform.OS === 'android';
const KEY = 'reminders'; // { on, lastSet }: belongs to this phone, not to the account
const CHANNELS = {
  class: 'Classes', digest: 'Morning summary', exam: 'Exams and deadlines', submit: 'Exams and deadlines', attendance: 'Questions', quiz: 'Questions', test: 'Classes', focus: 'Focus timer',
};
const channelId = (kind) => (CHANNELS[kind] || CHANNELS.class).toLowerCase().replace(/\s+/g, '-');

if (ON) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function setUp() {
  await Promise.all([...new Set(Object.values(CHANNELS))].map((name) => Notifications.setNotificationChannelAsync(name.toLowerCase().replace(/\s+/g, '-'), { name, importance: Notifications.AndroidImportance.HIGH })));
  await Notifications.setNotificationCategoryAsync('attendance', [{ identifier: 'Present', buttonTitle: 'Yes' }, { identifier: 'Absent', buttonTitle: 'No' }]);
  await Notifications.setNotificationCategoryAsync('submit', [{ identifier: 'submitted', buttonTitle: 'Submitted' }, { identifier: 'notYet', buttonTitle: 'Not yet' }]);
}

const allowed = async () => ON && (await Notifications.getPermissionsAsync()).granted;

export async function reminderState() {
  const saved = (await readJson(KEY)) || {};
  return { on: Boolean(saved.on) && await allowed(), lastSet: saved.lastSet || null, supported: ON };
}

// Alarms show as a notification too, so they need the same permission, but not the reminders.
export async function allowNotifications() {
  if (!ON) return false;
  await setUp();
  return (await Notifications.requestPermissionsAsync()).granted;
}

// true when Android said yes. Android only asks twice; after that the person must use the phone's Settings.
export async function turnOn() {
  if (!ON) return false;
  await setUp(); // Android 13 shows its question only once a channel exists
  const { granted } = await Notifications.requestPermissionsAsync();
  await writeJson(KEY, { on: granted, lastSet: null });
  if (granted) await syncReminders();
  return granted;
}

export async function turnOff() {
  turn += 1;
  await cancelAll();
  await writeJson(KEY, { on: false, lastSet: null });
}

const cancelAll = () => (ON ? Notifications.cancelAllScheduledNotificationsAsync().catch(() => {}) : undefined);
let turn = 0; // goes up when the reminders are cleared, so a sync already under way does not put them back
export async function cancelLocal(keepWakes) {
  turn += 1;
  if (ON) await Promise.all([clearAlarms(keepWakes), watchLms(false)]);
  await cancelAll();
}

let colour; // the app's colour, for the small icon and the name on a notification. Set in _layout.js
export const setNoteColour = (hex) => { colour = hex; };

const show = (r, trigger) => Notifications.scheduleNotificationAsync({
  identifier: r.id,
  content: { title: r.title, body: r.body, ...(colour ? { color: colour } : {}), data: { ...r.data, kind: r.kind }, ...(['attendance', 'submit'].includes(r.kind) ? { categoryIdentifier: r.kind } : {}) },
  trigger: { ...trigger, channelId: channelId(r.kind) },
});
const showAt = (r) => show(r, { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at });

export const sendTest = () => show({ id: 'test', kind: 'test', title: 'Reminders are working', body: 'This is how a class reminder will look', data: { url: '/settings/reminders' } }, { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 1 });

// The end of a focus session, so the phone says so even when the app is closed.
export async function setFocusEnd(at, title) {
  if (!(await allowed())) return;
  await showAt({ id: 'focus', at, kind: 'focus', title: 'Session finished', body: title, data: { url: '/focus' } }).catch(() => {});
}
export const clearFocusEnd = () => (ON ? Notifications.cancelScheduledNotificationAsync('focus').catch(() => {}) : undefined);

let busy = null;
let again = false;
// Replaces this phone's reminders and alarms with the coming week's. Called when the app opens and after a change.
export async function syncReminders() {
  if (busy) { again = true; return busy; }
  busy = (async () => {
    const state = await reminderState();
    watchLms();
    lookForNews().catch(() => {});
    if (!state.on && !(await alarmsOn())) return;
    const mine = turn;
    const [subjects, exams, assignments, attendance, routines, settings, overrides, moves] = await Promise.all(['/subjects', '/exams', '/assignments', '/subject-attendance/all', '/routines', '/notify/settings', CALENDAR.overrides, CALENDAR.moves].map((p) => api(p)));
    if (mine !== turn) return;
    await setAlarms({ subjects, exams, assignments, attendance, routines, asks: settings?.attendancePrompts !== false, calendar: { overrides, moves } });
    if (!state.on) return;
    await setUp();
    const plan = planReminders({ subjects, exams, assignments, attendance, settings, calendar: { overrides, moves } });
    const set = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(set.filter((n) => n.identifier !== 'focus').map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    for (const r of plan) { // one by one: Android drops some when they are set all at once
      if (mine !== turn) { await cancelAll(); return; } // signed out or switched off meanwhile
      await showAt(r);
    }
    if (mine === turn) await writeJson(KEY, { on: true, lastSet: Date.now() });
  })().catch(() => { /* no internet: the reminders set last time stay */ }).finally(() => { busy = null; });
  await busy;
  if (again) { again = false; return syncReminders(); }
  return undefined;
}

// What to do when a notification is tapped: { url } to open, and { said, failed } to show after saving an
// answer. A "Yes" opens the app: that is the only way to be sure the answer is saved, and to show that it was.
export async function handleResponse(response) {
  const { data = {} } = response.notification.request.content;
  const action = response.actionIdentifier;
  if (action === Notifications.DEFAULT_ACTION_IDENTIFIER) return { url: data.url || '/' };
  await Notifications.dismissNotificationAsync(response.notification.request.identifier).catch(() => {});
  if (action === 'notYet') return { url: '/plan' };
  return saveAnswer(action, data);
}

// action: 'Present', 'Absent', 'Cancelled' or 'submitted'. Also used by the buttons of an alarm (app/answer.js).
export async function saveAnswer(action, data) {
  try {
    if (action === 'submitted' && data.assignmentId) await put(`/assignments/${data.assignmentId}/move`, { columnId: 'col-done', order: 0 });
    else if (action === 'submitted') {
      const exam = (await api('/exams')).find((e) => e.id === data.examId);
      if (exam && !exam.isDone) await put(`/exams/${data.examId}/toggle`);
    } else await post(`/subject-attendance/subjects/${data.subjectId}`, { date: data.date, status: action });
    refresh();
    syncReminders();
    return { url: data.url || '/', said: action === 'submitted' ? 'Marked as submitted' : 'Attendance saved' };
  } catch {
    return { url: data.url || '/', said: 'Your answer was not saved. Please answer here.', failed: true };
  }
}

export function listen(onOpen) {
  if (!ON) return () => {};
  const seen = new Set();
  const take = async (r) => {
    if (!r) return;
    const key = `${r.notification.request.identifier}:${r.actionIdentifier}:${r.notification.date}`;
    if (seen.has(key)) return;
    seen.add(key);
    onOpen(await handleResponse(r));
  };
  const last = Notifications.getLastNotificationResponse?.();
  if (last) { take(last); Notifications.clearLastNotificationResponse?.(); }
  const sub = Notifications.addNotificationResponseReceivedListener(take);
  return () => sub.remove();
}
