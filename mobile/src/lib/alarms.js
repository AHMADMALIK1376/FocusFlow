// The phone's own alarms: which ones to ring, and when. modules/alarm does the ringing, also with the app closed.
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { startOf } from '@web/features/exams/examsLogic';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { daysLabel } from '@web/features/routine/routinePlan';
import { addDays, clockOf, dayName, DAYS, greeting, MONTHS, parseYmd, SHORT, timeSpanShort, ymd } from './dates';
import { DAYS_AHEAD, MARKED, SIT } from './reminders';
import { activitiesOn } from './routine';
import { readJson, remove, writeJson } from './storage';
import { asksAfter, classesOnDate, isDone, markedDay, marksOn, roomText } from './study';

const Native = requireOptionalNativeModule('FocusAlarm');
export const supported = Boolean(Native);

const KEY = 'alarms'; // belongs to this phone, not to the account
export const DEFAULTS = {
  on: false, // everything in KINDS. Wake-up alarms have their own switches
  classes: true, before: 10, // minutes, unless it is a time
  exams: true, beforeExam: 60,
  routines: true, beforeRoutine: 60,
  deadlines: true, beforeDeadline: 180,
  attendance: false, afterClass: 0,
  marks: false, afterExam: 20,
  checkin: false, checkinTime: '21:00',
  digest: false, digestTime: '07:00',
  lms: false, lmsTime: '', // '': as soon as it is found
  tone: 'drums', mascot: null, // null: the study buddy on the profile
  background: 'coral', // or 'plain'
  snooze: 5, full: true, vibrate: true, grow: true, silent: true,
  off: [], // single alarms switched off, by id
  wakes: [], // wake-up alarms: { id, time: 'HH:MM', days: ['Monday', ...], name, tone (null: the one above), on, date }. Without days it rings once, on `date`
};
// What can ring by itself: the same things the server emails about. `at` is the setting with its time, in minutes
// before or after, or as a time of day. `kind` is also the name of its moving picture and its look (Kind.kt in modules/alarm).
export const GROUPS = [
  { title: 'Before it starts', sub: 'Tap a time to change it', kinds: [
    { key: 'classes', kind: 'class', title: 'Class', doing: 'Reads a book', at: 'before', when: 'before', ask: 'How long before class it rings', each: 'before each class' },
    { key: 'exams', kind: 'exam', title: 'Exam or quiz', doing: 'Fills in an exam paper', at: 'beforeExam', when: 'before', ask: 'How long before it starts', each: 'before each exam or quiz' },
    { key: 'routines', kind: 'routine', title: 'Daily routine', doing: 'Holds a ringing clock', at: 'beforeRoutine', when: 'before', ask: 'How long before it starts', each: 'before each activity' },
  ] },
  { title: 'Questions for you', sub: 'You can answer on the alarm', kinds: [
    { key: 'deadlines', kind: 'deadline', title: 'Assignment submitted?', doing: 'Types on a laptop', at: 'beforeDeadline', when: 'before', ask: 'How long before it is due', each: 'before each deadline' },
    { key: 'attendance', kind: 'attendance', title: 'Did you attend?', doing: 'Raises a hand', at: 'afterClass', when: 'after', ask: 'How long after class it asks', each: 'after each class' },
    { key: 'marks', kind: 'marks', title: 'How did it go?', doing: 'Lifts a trophy', at: 'afterExam', when: 'after', ask: 'How long after the exam or quiz it asks', each: 'after each exam or quiz' },
    { key: 'checkin', kind: 'checkin', title: 'Is tomorrow normal?', doing: 'Holds a calendar at night', at: 'checkinTime', when: 'clock', ask: 'What time it asks, on the evening before classes' },
  ] },
  { title: 'News', kinds: [
    { key: 'digest', kind: 'digest', title: 'Daily summary', doing: 'Drinks a warm cup of tea', at: 'digestTime', when: 'clock', ask: 'What time it rings on days with something on' },
    { key: 'lms', kind: 'lms', title: 'New on your LMS', doing: 'Opens a box of new work', at: 'lmsTime', when: 'found', ask: 'When it tells you about new work' },
  ] },
];
export const KINDS = GROUPS.flatMap((g) => g.kinds);
export const TONES = [
  { value: 'drums', label: 'Morning drums', sub: 'Bouncy drum roll with your mascot' },
  { value: 'march', label: 'Marching band', sub: 'Drums and a whistle, hard to ignore' },
  { value: 'school', label: 'School bell', sub: 'A short classic ring' },
  { value: 'beep', label: 'Digital beep', sub: 'Like an old alarm clock' },
  { value: 'chimes', label: 'Soft chimes', sub: 'Calm bells that build up' },
  { value: 'sunrise', label: 'Sunrise', sub: 'A slow, warm melody' },
];
export const beforeText = (m) => (m === 1 ? '1 minute' : m % 60 || !m ? `${m} minutes` : m === 60 ? '1 hour' : `${m / 60} hours`);
// "10 minutes before", "When class ends", "7:00 AM"
export const whenText = (k, value) => {
  if (typeof value === 'string') return value ? fmt12(value) : 'When it is found';
  if (value) return `${beforeText(value)} ${k.when}`;
  return k.when === 'before' ? 'When it starts' : k.kind === 'attendance' ? 'When class ends' : 'When it ends';
};

const MAX_ALARMS = 300;
export const QUIET = { from: 22, until: '07:00' }; // new LMS work found at night waits until the morning
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const onDay = (day, time) => { const [h, m] = time.split(':').map(Number); return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m); };

// A button on the alarm: it stops the alarm, and with a `url` it opens the app there. This one saves an answer (app/answer.js).
const reply = (id, label, say) => ({ label, url: `/answer?id=${encodeURIComponent(id)}&say=${say}` });
// What an answer is about, from the id of its alarm, as handleResponse() reads it from a notification. null when it is gone.
export function answerData(id, subjects) {
  const [what, ref, date] = String(id || '').split(':');
  if (what === 'work') return { assignmentId: ref, url: '/plan' };
  if (what === 'exam') return { examId: ref, url: '/plan' };
  const subject = what === 'att' && (subjects || []).find((s) => s.schedule?.some((k) => String(k.id) === ref));
  return subject ? { subjectId: subject.id, date, url: '/' } : null;
}

// [{ id, at, start, kind, title, hours, place, tag, chip, answers }], soonest first, nothing in the past. Includes the ones
// switched off. `chip` is the small label on the alarm; without it the phone counts down to `start`.
// `asks`: the account wants "Did you attend?". It is off when attendance comes from the LMS.
export function planAlarms({ subjects, exams, assignments, routines, attendance, asks = true, calendar, settings, now = new Date() }) {
  const s = { ...DEFAULTS, ...settings };
  const out = [];
  // `start`: when the thing itself is. `minutes`: how long before it the alarm rings, or after it when less than 0.
  const add = (kind, start, minutes, rest) => {
    const at = start.getTime() - minutes * 60000;
    if (at > now.getTime()) out.push({ kind, at, start: Math.max(at, start.getTime()), hours: '', place: '', ...rest });
  };
  const open = (exams || []).filter((e) => !e.isDone && e.date);
  const todo = (assignments || []).filter((a) => !isDone(a) && a.dueDate);
  const at = (day, minutes) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minutes / 60), minutes % 60);
  for (let i = 0; i < DAYS_AHEAD; i += 1) {
    const day = addDays(now, i);
    const date = ymd(day);
    const classes = classesOnDate(subjects, day, calendar);
    const marks = marksOn(attendance, date);
    for (const c of classes) {
      const id = `att:${c.slot.id}:${date}`;
      const hours = timeSpanShort(c.startTime, c.endTime);
      if (s.classes) add('class', at(day, c.start), s.before, { id: `class:${c.slot.id}:${date}`, title: c.subject.name, hours, place: roomText(c.room) || '' });
      if (s.attendance && asks && asksAfter(c.subject) && !marks[c.subject.id]) add('attendance', at(day, c.end), -s.afterClass, { id, title: 'Did you attend?', hours, place: c.subject.name, chip: 'Class ended', answers: [reply(id, 'Attended', 'Present'), reply(id, 'Missed', 'Absent'), reply(id, 'Didn\u2019t happen', 'Cancelled')] });
    }
    if (s.routines) {
      const short = SHORT[dayName(day)];
      for (const r of activitiesOn(routines, short)) if (r.time && !r.completedDays?.includes(date)) add('routine', onDay(day, r.time), s.beforeRoutine, { id: `routine:${r.id}:${date}`, title: r.activity, hours: fmt12(r.time), place: daysLabel(r.repeatOn) });
    }
    if (s.digest) {
      const due = [...open.filter((e) => e.date === date), ...todo.filter((a) => String(a.dueDate).slice(0, 10) === date)];
      if (classes.length || due.length) add('digest', onDay(day, s.digestTime), 0, { id: `digest:${date}`, title: `Your ${dayName(day)}`, chip: due.length ? count(due.length, 'thing due', 'things due') : 'Nothing due', hours: classes.length ? `${count(classes.length, 'class', 'classes')}, first at ${fmt12(classes[0].startTime)}` : 'No classes', place: due.length === 1 ? `${due[0].title} due` : due.length ? `${due[0].title} and ${due.length - 1} more` : '' });
    }
    const tomorrow = addDays(day, 1);
    if (s.checkin && !markedDay(calendar, ymd(tomorrow))) {
      const next = classesOnDate(subjects, tomorrow, calendar);
      if (next.length) add('checkin', onDay(day, s.checkinTime), 0, { id: `checkin:${date}`, title: 'Is tomorrow normal?', chip: count(next.length, 'class', 'classes'), hours: `${SHORT[dayName(tomorrow)]} ${tomorrow.getDate()} ${MONTHS[tomorrow.getMonth()]}`, place: `First at ${fmt12(next[0].startTime)}`, answers: [{ label: 'Normal classes' }, { label: 'Holiday or papers', url: '/days-off' }] });
    }
  }
  const last = addDays(now, DAYS_AHEAD);
  const due = (start, id, place) => { if (start <= last) add('deadline', start, s.beforeDeadline, { id, title: 'Did you submit it?', hours: `Due ${clockOf(start)}`, place, answers: [reply(id, 'Submitted', 'submitted'), { label: 'Not yet' }] }); };
  for (const e of open) {
    if (!SIT.includes(e.type)) { if (s.deadlines) due(startOf({ ...e, time: e.time || '23:59' }), `exam:${e.id}`, e.title); continue; }
    if (!e.time || startOf(e) > last) continue;
    if (s.exams) add('exam', startOf(e), s.beforeExam, { id: `exam:${e.id}`, title: [e.subjectName, e.title].filter(Boolean).join(' '), hours: fmt12(e.time), place: roomText(e.location) || '' });
    const end = startOf(e).getTime() + (Number(e.duration) || 60) * 60000;
    if (s.marks && MARKED.includes(e.type)) add('marks', new Date(end), -s.afterExam, { id: `marks:${e.id}`, title: 'How did it go?', chip: `${e.type} ended`, hours: `Ended ${clockOf(end)}`, place: [e.subjectName, e.title].filter(Boolean).join(' '), answers: [{ label: 'Enter my marks', url: e.subjectId ? `/grades/${e.subjectId}?add=1` : '/grades' }] });
  }
  if (s.deadlines) for (const a of todo) due(startOf({ date: String(a.dueDate).slice(0, 10), time: '23:59' }), `work:${a.id}`, a.title);
  return out.sort((a, b) => a.at - b.at).slice(0, MAX_ALARMS);
}

// What a wake-up alarm says about each coming day: { '2026-11-10': { chip, hours, place } }. The phone picks the day it rings on.
export function planMornings({ subjects, calendar }, now = new Date()) {
  return Object.fromEntries(Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const day = addDays(now, i);
    const classes = classesOnDate(subjects, day, calendar);
    return [ymd(day), classes.length ? { chip: `${count(classes.length, 'class', 'classes')} today`, hours: `First class ${fmt12(classes[0].startTime)}`, place: roomText(classes[0].room) || '' } : { chip: 'No classes today' }];
  }));
}

// New work on the LMS, from GET /lms/new: one alarm each, for what this phone has not rung for yet.
export const planNews = (items, seen, settings, now = new Date()) => items.filter((x) => !seen.includes(x.id)).map((x) => {
  let at = now.getTime() + 2000;
  if (settings.lmsTime) { const next = onDay(now, settings.lmsTime); at = (next > now ? next : onDay(addDays(now, 1), settings.lmsTime)).getTime(); }
  else if (now.getHours() >= QUIET.from) at = onDay(addDays(now, 1), QUIET.until).getTime();
  else if (onDay(now, QUIET.until) > now) at = onDay(now, QUIET.until).getTime();
  const quiz = x.kind === 'quiz';
  const d = parseYmd(x.date);
  return { id: `lms:${x.id}`, kind: 'lms', at, start: at, tag: quiz ? 'New quiz' : '', chip: at - now < 60000 ? 'Just posted' : 'New', title: x.title, hours: d ? `${quiz ? '' : 'Due '}${SHORT[dayName(d)]} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}` : '', place: x.subjectName || '' };
});

// "Monday to Friday", "Tue, Thu", "Rings once"
export function wakeDays(days) {
  const s = days.join();
  if (!days.length) return 'Rings once';
  if (days.length === 7) return 'Every day';
  if (s === DAYS.slice(0, 5).join()) return 'Monday to Friday';
  if (s === DAYS.slice(5).join()) return 'Saturday and Sunday';
  return days.length === 1 ? `Every ${days[0]}` : days.map((d) => SHORT[d]).join(', ');
}
// When a wake-up alarm rings next, or null when it is off or has rung already.
export function nextWake(w, now = new Date()) {
  if (!w.on) return null;
  if (!w.days.length) { const at = onDay(new Date(`${w.date}T12:00`), w.time); return at > now ? at : null; }
  for (let i = 0; i <= 7; i += 1) {
    const at = onDay(addDays(now, i), w.time);
    if (at > now && w.days.includes(dayName(at))) return at;
  }
  return null;
}
// One entry for each wake-up alarm that is on. `repeat` lets the phone set the next day itself, also when the app is not
// opened for weeks. Its days count like Android's: 1 is Sunday.
export const planWakes = (wakes, now = new Date(), name = '') => wakes.map((w) => {
  const at = nextWake(w, now)?.getTime();
  const [hour, minute] = w.time.split(':').map(Number);
  return at && { id: `wake:${w.id}`, kind: 'wake', at, start: at, title: w.name || [greeting(new Date(at)), name].filter(Boolean).join(', '), hours: '', place: '', ...(w.tone ? { tone: w.tone } : {}), ...(w.days.length ? { repeat: { hour, minute, days: w.days.map((d) => ((DAYS.indexOf(d) + 1) % 7) + 1) } } : {}) };
}).filter(Boolean).sort((a, b) => a.at - b.at);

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

// The app's colours, the study buddy and the student's first name, for the alarm screen. Set in _layout.js.
let look = { colours: {}, buddy: 'flo', name: '' };
export async function setLook(next) { look = next; await send(); }
const options = (s) => JSON.stringify({ tone: s.tone, vibrate: s.vibrate, background: s.background, snooze: s.snooze, mascot: s.mascot || look.buddy, full: s.full, grow: s.grow, silent: s.silent, colours: look.colours, ...(data ? { mornings: planMornings(data) } : {}) });

// The timetable as last read, so a changed setting takes effect at once, also with no internet.
let data = null;

// Hands the wake-up alarms and the coming week to the phone. They replace the ones from before.
async function send() {
  if (!Native) return;
  const { settings } = await check();
  await Native.setWakes(JSON.stringify(planWakes(settings.wakes, new Date(), look.name)), options(settings));
  if (!data || !settings.on) return;
  const plan = planAlarms({ ...data, settings });
  const off = settings.off.filter((id) => plan.some((a) => a.id === id)); // past ones are forgotten
  if (off.length < settings.off.length) await write({ off });
  if (!data) return; // signed out meanwhile
  await Native.set(JSON.stringify(plan.filter((a) => !off.includes(a.id))), options(settings));
}
async function write(patch) {
  const settings = { ...state.settings, ...patch };
  show({ settings });
  await writeJson(KEY, settings);
}

// Called by syncReminders() with fresh data.
export async function setAlarms(fresh) { data = fresh; await send(); }

export async function changeAlarms(patch) {
  await check();
  await write(patch);
  await send();
  if (Native && !state.settings.on) await Native.clear(true);
}
export async function saveWake(wake) {
  const now = new Date();
  const today = ymd(now);
  const w = { ...wake, date: wake.days.length ? null : onDay(now, wake.time) > now ? today : ymd(addDays(now, 1)) };
  const { settings } = await check();
  await changeAlarms({ wakes: settings.wakes.some((x) => x.id === w.id) ? settings.wakes.map((x) => (x.id === w.id ? w : x)) : [...settings.wakes, w] });
}
export const deleteWake = async (id) => changeAlarms({ wakes: (await check()).settings.wakes.filter((x) => x.id !== id) });
export const alarmsOn = async () => { if (!Native) return false; const { on, wakes } = (await check()).settings; return on || wakes.some((w) => w.on); };
export const newsOn = async () => { if (!Native) return false; const { on, lms } = (await check()).settings; return on && lms; };

const SEEN = 'alarmsLmsSeen'; // LMS work this phone knows already. null: nothing asked yet
// items: from GET /lms/new, the last two days. What is already there at the first look does not ring.
export async function ringNews(items) {
  if (!(await newsOn())) return;
  const seen = await readJson(SEEN);
  const { settings } = state;
  await writeJson(SEEN, items.map((x) => x.id));
  if (seen) for (const a of planNews(items, seen, settings)) await Native.add(JSON.stringify(a), options(settings));
}

// On sign-out: nothing of this account rings on the phone any more. A sign-in that ran out keeps the wake-up alarms, so nobody oversleeps.
export async function clearAlarms(keepWakes = false) { data = null; await remove(SEEN); if (Native) await Native.clear(keepWakes).catch(() => {}); }

export const openPhoneSettings = (which) => Native?.openSettings(which);
export const hearTone = (tone) => Native?.preview(tone);
export const stopTone = () => Native?.stopPreview();
// What each kind looks like, with made-up work. Answers on it only stop it.
const SAMPLE = {
  wake: { title: 'Good morning', chip: '3 classes today', hours: 'First class 9:00 AM', place: 'Lab 2' },
  class: { title: 'Database Systems', hours: '11:00 AM to 12:30 PM', place: 'Room 204' },
  exam: { title: 'Database Systems midterm', hours: '9:00 AM', place: 'Room 204' },
  routine: { title: 'Evening walk', hours: '6:00 PM', place: 'Every day' },
  deadline: { title: 'Did you submit it?', hours: 'Due 11:59 PM', place: 'ER diagram', answers: ['Submitted', 'Not yet'] },
  attendance: { title: 'Did you attend?', chip: 'Class ended', hours: '9:00 to 10:30 AM', place: 'Data Structures', answers: ['Attended', 'Missed', 'Didn\u2019t happen'] },
  marks: { title: 'How did it go?', chip: 'Quiz ended', hours: 'Ended 12:00 PM', place: 'Linear Algebra quiz', answers: ['Enter my marks'] },
  checkin: { title: 'Is tomorrow normal?', chip: '2 classes', hours: 'Wed 11 November', place: 'First at 9:00 AM', answers: ['Normal classes', 'Holiday or papers'] },
  digest: { title: 'Your Tuesday', chip: '1 thing due', hours: '3 classes, first at 9:00 AM', place: 'ER diagram due' },
  lms: { title: 'SQL lab report', chip: 'Just posted', hours: 'Due Fri 13 Nov', place: 'Database Systems' },
};
// Rings in a few seconds, so the screen can be switched off first.
export async function tryAlarm(kind, seconds, tone) {
  const at = Date.now() + seconds * 1000;
  const { settings } = await check();
  const lead = Number(settings[KINDS.find((k) => k.kind === kind)?.at]) || 0;
  const { answers = [], ...about } = SAMPLE[kind];
  await Native.add(JSON.stringify({ id: 'test', ...(tone ? { tone } : {}), kind, at, start: at + lead * 60000, ...about, answers: answers.map((label) => ({ label })) }), options(settings));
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
