// The sums behind the screens: today's classes, attendance words, streaks, sorting. No React and no
// storage in here, so all of it can be tested. Rules the web app already has are imported from it.
import { subjectGrade } from '@web/features/grades/gpa';
import { sessionDay } from '@web/features/focus/focusStats';
import { startOf, TIMED } from '@web/features/exams/examsLogic';
import { classesToRecover } from '@web/features/attendance/skylineRules';
import { gapLabel, toMin } from '@web/features/subjects/weekPlan';
import { addDays, DAYS, dayName, daysUntil, fullDay, minutesNow, parseYmd, SHORT, ymd } from './dates';
import { fmt12 } from '@web/features/schedule/todayClasses';

export const LIMIT = 75; // percent of classes a university usually asks for
export const TOO_LOW = 65;

export const isCurrent = (s) => !s.isArchived;
export const roomText = (room) => { const r = String(room || '').trim(); return /^\d+[A-Za-z]?$/.test(r) ? `Room ${r}` : r; };

// ----- classes -----

// One day's classes from the timetable, in order: { subject, slot, startTime, endTime, room, start, end }
export function classesOn(subjects, day) {
  const out = [];
  for (const subject of (subjects || []).filter(isCurrent)) {
    for (const slot of subject.schedule || []) {
      const start = toMin(slot.start);
      if (slot.day !== day || start == null) continue;
      const e = toMin(slot.end);
      out.push({ subject, slot, startTime: slot.start, endTime: slot.end, room: slot.room, start, end: e != null && e > start ? e : start + 60 });
    }
  }
  return out.sort((a, b) => a.start - b.start || a.end - b.end);
}

// What the student marked on the web's calendar: days off, paper weeks, days that run another day's
// timetable, and single classes a teacher moved. Add these to useAll and pass its answer as `calendar`.
export const CALENDAR = { overrides: '/calendar-overrides', moves: '/class-moves' };
const RANK = { substitute_day: 3, exam_period: 2, no_class: 1, holiday: 1 };
export const markedDay = (calendar, iso) => (calendar?.overrides || []).filter((o) => o.startDate <= iso && iso <= o.endDate).sort((a, b) => (RANK[b.kind] || 0) - (RANK[a.kind] || 0))[0] || null;
// "Eid holiday", or null when classes run as usual.
export function dayOff(calendar, iso) {
  const o = markedDay(calendar, iso);
  if (!o || o.kind === 'substitute_day') return null;
  return o.label || (o.kind === 'holiday' ? 'Holiday' : o.kind === 'exam_period' ? 'Paper period' : 'No classes');
}

// The classes that really run on one date. The same rules as the server's reminders (backend/utils/reminders.js).
export function classesOnDate(subjects, date, calendar) {
  const iso = ymd(date);
  if (dayOff(calendar, iso)) return [];
  const moves = calendar?.moves || [];
  const gone = new Set(moves.filter((m) => m.fromDate === iso).map((m) => m.scheduleId));
  const out = classesOn(subjects, markedDay(calendar, iso)?.followsWeekday || dayName(date)).filter((c) => !gone.has(c.slot.id));
  for (const m of moves.filter((x) => x.toDate === iso)) {
    for (const subject of (subjects || []).filter(isCurrent)) {
      const slot = (subject.schedule || []).find((x) => x.id === m.scheduleId);
      if (slot) out.push(...classesOn([{ ...subject, schedule: [{ ...slot, start: m.startTime || slot.start, end: m.endTime || slot.end }] }], slot.day));
    }
  }
  return out.sort((a, b) => a.start - b.start || a.end - b.end);
}

// 'done' | 'now' | 'next' (only the first one still to come) | 'later'
export function withState(classes, nowMin) {
  let nextTaken = false;
  return classes.map((c) => {
    if (c.end <= nowMin) return { ...c, state: 'done' };
    if (c.start <= nowMin) return { ...c, state: 'now' };
    if (nextTaken) return { ...c, state: 'later' };
    nextTaken = true;
    return { ...c, state: 'next' };
  });
}

// The next class of a subject: { now: true } or { day, start, today }, or null without a timetable.
export function nextClassOf(subject, now = new Date(), calendar = null) {
  const nowMin = minutesNow(now);
  for (let i = 0; i < 8; i += 1) {
    const date = addDays(now, i);
    const day = dayName(date);
    for (const c of classesOnDate([{ ...subject, isArchived: false }], date, calendar)) {
      if (i > 0 || c.start > nowMin) return { day, start: c.startTime, today: i === 0, room: c.room };
      if (c.end > nowMin) return { now: true, room: c.room };
    }
  }
  return null;
}
export function nextClassText(n) {
  if (!n) return 'No class times';
  if (n.now) return 'On now';
  return `Next: ${n.today ? 'Today' : SHORT[n.day]} ${fmt12(n.start)}`;
}

// A class from today that ended, has no answer yet and is not set to stay quiet. The latest one.
export function unanswered(classes, marks) {
  const done = classes.filter((c) => c.state === 'done' && !marks[c.subject.id] && asksAfter(c.subject));
  return done[done.length - 1] || null;
}

// The server has no "never ask" for one subject, only "ask this many minutes after class". A whole day
// after is past midnight, so it is never asked: that is what the switch on the subject form saves.
export const NEVER_ASK = 1440;
export const asksAfter = (s) => !(Number(s.attendanceAfter) >= NEVER_ASK);

// days: GET /subject-attendance/all. { [subjectId]: status } for one date.
export function marksOn(days, date) {
  const day = (days || []).find((d) => d.date === date);
  return Object.fromEntries((day?.classes || []).map((c) => [c.subjectId, c.status]));
}

export const minutesText = (m) => (m < 60 ? `${m} min` : gapLabel(m));

// ----- attendance -----

export const STATUS = {
  Present: { label: 'Attended', tone: 'success', icon: 'circle-check' },
  Absent: { label: 'Missed', tone: 'focus', icon: 'circle-x' },
  Late: { label: 'Late', tone: 'warn', icon: 'clock' },
  Excused: { label: 'Excused', tone: 'muted', icon: 'shield-check' },
  Cancelled: { label: 'No class', tone: 'muted', icon: 'x' },
};

// row: { present, absent, late } → { pct, attended, held } (late counts as attended, excused is left out)
export function attendance(row) {
  const attended = (Number(row?.present) || 0) + (Number(row?.late) || 0);
  const held = attended + (Number(row?.absent) || 0);
  return { attended, held, pct: held ? Math.round((attended / held) * 100) : null, below: held > 0 && attended * 100 < LIMIT * held };
}

// The words and colour that go with a percentage. `below` comes from the exact numbers, not the rounded one.
export function attendanceLevel(a) {
  if (a.pct == null) return { tone: 'muted', label: 'No data', icon: 'clock' };
  if (!a.below) return { tone: 'success', label: 'On track', icon: 'circle-check' };
  return a.pct < TOO_LOW ? { tone: 'focus', label: 'Too low', icon: 'triangle-alert' } : { tone: 'warn', label: 'Low', icon: 'triangle-alert' };
}

// How many more classes can be missed while staying at or above the limit.
export const canMiss = ({ attended, held }) => Math.max(0, Math.floor((attended * 100) / LIMIT + 1e-9) - held);

export function attendanceAdvice(row) {
  const a = attendance(row);
  if (a.pct == null) return 'Mark your first class to see where you stand';
  const need = classesToRecover(row, LIMIT);
  if (need) return `Attend your next ${need === 1 ? 'class' : `${need} classes`} to get back above ${LIMIT}%`;
  const n = canMiss(a);
  if (n === 0) return `If you miss the next class you will be below ${LIMIT}%`;
  return `You can miss ${n} more class${n === 1 ? '' : 'es'} and stay above ${LIMIT}%`;
}

// ----- names under small bars: "Operating Systems" → "OS", "Linear Algebra" → "Algebra" -----
export function shortName(name, max = 10) {
  const words = String(name || '').trim().split(/\s+/).filter((w) => !/^(of|and|the|to|in|for|&|lab|i{1,3})$/i.test(w));
  if (!words.length) return String(name || '').slice(0, max);
  const last = words[words.length - 1];
  if (/^(systems?|introduction|applied)$/i.test(last) && words.length > 1) return words[0].length <= 8 ? words[0] : words.map((w) => w[0].toUpperCase()).join('');
  if (last.length <= max) return last;
  return words.length > 1 ? words.map((w) => w[0].toUpperCase()).join('') : `${last.slice(0, max - 1)}.`;
}

// ----- study streak, from focus sessions -----

// { current, best, days: Set of 'YYYY-MM-DD', studiedToday }. A streak that ended yesterday is still alive.
export function studyStreak(sessions, now = new Date()) {
  const days = new Set((sessions || []).filter((s) => Number(s.actualDoneSeconds) > 0).map(sessionDay).filter(Boolean));
  return { ...streakOf(days, now), days };
}
export function streakOf(days, now = new Date()) {
  const today = ymd(now);
  let best = 0;
  let run = 0;
  let prev = null;
  for (const key of [...days].filter((k) => k <= today).sort()) {
    run = prev && ymd(addDays(parseYmd(prev), 1)) === key ? run + 1 : 1;
    best = Math.max(best, run);
    prev = key;
  }
  const alive = prev === today || prev === ymd(addDays(now, -1));
  return { current: alive ? run : 0, best, studiedToday: days.has(today) };
}
export function streakLine({ current, studiedToday }) {
  if (studiedToday) return `You studied today. That makes ${current} day${current === 1 ? '' : 's'}`;
  return current ? `Study today to make it ${current + 1}` : 'Fresh start today. One session begins a streak';
}
// Monday to Sunday of this week: [{ letter, key, done, isToday }]
export function weekDots(days, now = new Date()) {
  const monday = addDays(now, -((now.getDay() + 6) % 7));
  return DAYS.map((d, i) => { const key = ymd(addDays(monday, i)); return { letter: d[0], name: d, key, done: days.has(key), isToday: key === ymd(now) }; });
}

// ----- grades -----

export const GPA_MAX = 4;
export const gpaText = (n) => (n == null ? null : Number(n).toFixed(2));
export const targetGpa = (profile) => (Number(profile?.targetGpa) > 0 ? Number(profile.targetGpa) : null);

// Past terms: the GPA of each group of archived subjects. rows: GET /grades/gpa subjects, joined with the terms.
export function pastTerms(rows, subjects) {
  const terms = new Map();
  for (const r of rows || []) {
    if (!r.isArchived || r.points == null) continue;
    const term = subjects?.find((s) => s.id === r.subjectId)?.term || 'Earlier';
    const t = terms.get(term) || { term, points: 0, credits: 0 };
    const cr = Number(r.creditHours) || 0;
    t.points += r.points * cr;
    t.credits += cr;
    terms.set(term, t);
  }
  return [...terms.values()].filter((t) => t.credits > 0).map((t) => ({ term: t.term, gpa: t.points / t.credits }))
    .sort((a, b) => b.term.localeCompare(a.term, undefined, { numeric: true }));
}

const LETTERS = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'F'];
export function targetLine(target, items) {
  const g = subjectGrade(items);
  const a = LETTERS.indexOf(target);
  if (a < 0) return null;
  if (!g) return `Target ${target}`;
  const gap = LETTERS.indexOf(g.letter) - a;
  if (gap <= 0) return `Target ${target}. You are there.`;
  return gap === 1 ? `Target ${target}. You are close.` : `Target ${target}. ${gap} steps to go.`;
}

// ----- deadlines: exams and assignments in one list -----

export const TYPES = ['Exam', 'Quiz', 'Test', 'Presentation', 'Viva', 'Practical', 'Assignment', 'Project', 'Submission', 'Deadline'];
export const TYPE_TONE = { Exam: 'warn', Quiz: 'info', Test: 'info', Viva: 'focus', Practical: 'focus', Presentation: 'brand' };
export const FILTERS = [
  { id: 'all', label: 'All', has: () => true },
  { id: 'exams', label: 'Exams', has: (t) => t === 'Exam' },
  { id: 'quizzes', label: 'Quizzes', has: (t) => t === 'Quiz' || t === 'Test' },
  { id: 'vivas', label: 'Vivas', has: (t) => ['Viva', 'Practical', 'Presentation'].includes(t) },
  { id: 'submissions', label: 'Submissions', has: (t) => ['Assignment', 'Project', 'Submission', 'Deadline'].includes(t) },
];

export const isDone = (a) => a.columnId === 'col-done';

// Everything with a date that is not done: { key, kind: 'exam'|'assignment', id, title, type, date, time, subjectId, ... }, soonest first.
export function deadlines(exams, assignments) {
  const a = (exams || []).filter((e) => !e.isDone && parseYmd(e.date)).map((e) => ({ ...e, key: `e${e.id}`, kind: 'exam', type: e.type || 'Exam' }));
  const b = (assignments || []).filter((x) => !isDone(x) && parseYmd(x.dueDate)).map((x) => ({
    key: `a${x.id}`, kind: 'assignment', id: x.id, title: x.title, type: 'Submission', date: String(x.dueDate).slice(0, 10), time: null,
    subjectId: x.subjectId, subjectName: x.subjectName, subjectColor: x.subjectColor,
  }));
  return [...a, ...b].sort((x, y) => x.date.localeCompare(y.date) || (x.time || '24').localeCompare(y.time || '24') || x.title.localeCompare(y.title));
}

// The big card on Plan: the next thing that has not started.
export const nextDeadline = (list, now = new Date()) => list.find((x) => (x.time ? startOf(x) > now : daysUntil(x.date, now) >= 0)) || null;
// The "Next exam" tile: only things you sit.
export const nextExam = (exams, now = new Date()) => nextDeadline(deadlines(exams, []).filter((x) => TIMED.includes(x.type)), now);

export const itemTitle = (x) => {
  const t = String(x.title || '');
  const s = String(x.subjectName || '');
  return s && t.length < 12 && !t.toLowerCase().includes(s.toLowerCase()) ? `${s} ${t.charAt(0).toLowerCase()}${t.slice(1)}` : t;
};
// How soon, as a badge colour: 3 days or less is amber, a week blue.
export function soonTone(date, now) {
  const n = daysUntil(date, now);
  return n < 0 ? 'focus' : n <= 3 ? 'warn' : n <= 7 ? 'info' : 'muted';
}

export const COLUMNS = [{ id: 'col-todo', label: 'To-do' }, { id: 'col-doing', label: 'Doing' }, { id: 'col-done', label: 'Done' }];
export const columnOf = (a) => (COLUMNS.some((c) => c.id === a.columnId) ? a.columnId : 'col-todo');
export function dueText(a, now = new Date()) {
  const n = daysUntil(a.dueDate, now);
  if (n == null) return '';
  if (isDone(a)) return fullDay(a.dueDate);
  if (n === 0) return 'Due today';
  if (n === 1) return 'Due tomorrow';
  return n > 0 ? `Due ${fullDay(a.dueDate)}` : `Was due ${n > -7 ? dayName(parseYmd(a.dueDate)) : fullDay(a.dueDate)}`;
}
export const isLate = (a, now) => !isDone(a) && a.dueDate != null && daysUntil(a.dueDate, now) < 0;

// ----- habits -----

export function habitStats(habit, now = new Date()) {
  const days = new Set(Object.keys(habit.log || {}).filter((k) => habit.log[k]));
  const s = streakOf(days, now);
  return { ...s, done: s.studiedToday, last7: Array.from({ length: 7 }, (_, i) => days.has(ymd(addDays(now, i - 6)))) };
}
// Habits done on each of the last seven days, for the bars.
export const habitWeek = (habits, now = new Date()) => Array.from({ length: 7 }, (_, i) => {
  const d = addDays(now, i - 6);
  return { key: ymd(d), label: SHORT[dayName(d)], count: (habits || []).filter((h) => h.log?.[ymd(d)]).length };
});

// ----- focus history -----

export function focusBySubject(sessions, subjects, now = new Date()) {
  const from = ymd(addDays(now, -6));
  const sums = new Map();
  for (const s of sessions || []) {
    const day = sessionDay(s);
    const secs = Number(s.actualDoneSeconds) || 0;
    if (!day || day < from || day > ymd(now) || secs <= 0) continue;
    const name = String(s.activityName || '').trim() || 'Other';
    sums.set(name, (sums.get(name) || 0) + secs);
  }
  return [...sums].map(([name, seconds]) => ({ name, seconds, color: colourOf(name, subjects) })).sort((a, b) => b.seconds - a.seconds);
}
export const colourOf = (name, subjects) => (subjects || []).find((s) => s.name.toLowerCase() === String(name).toLowerCase())?.color || null;
