// Pure helpers for the folder dashboard (Pages/Home.js) — no React, unit-testable.
import { daysUntil } from '../exams/examsLogic';
import { localYMD, todayShort } from '../routine/routineDays';

const toMin = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

// One dot per credit hour, whole numbers only, at most 6 (a lab is 1, a long course 4).
export const MAX_CREDIT_DOTS = 6;
export function creditDots(hours) {
  const n = Math.round(Number(hours));
  return Number.isFinite(n) && n > 0 ? Math.min(n, MAX_CREDIT_DOTS) : 0;
}

// A class's own attendance from the overview's subject list: by subject id, then by name.
// { percentage, isAtRisk } or null when the subject has no records yet.
export function attendanceFor(subjects, cls) {
  const list = subjects || [];
  const name = String(cls?.subject || '').trim().toLowerCase();
  const s = (cls?.subjectId && list.find((x) => x.id === cls.subjectId))
    || (name && list.find((x) => String(x.name || '').trim().toLowerCase() === name));
  if (!s || s.percentage == null) return null;
  return { percentage: Math.round(s.percentage), isAtRisk: Boolean(s.isAtRisk) };
}

// Folder colours for a row: the tones rotate so neighbours differ; a subject at risk is solid red.
export const ROW_TONES = ['coral', 'info', 'sage'];
export const toneFor = (index, atRisk) => (atRisk ? 'danger' : ROW_TONES[((index % ROW_TONES.length) + ROW_TONES.length) % ROW_TONES.length]);

// Subjects with attendance, in the order the Attendance folder cycles through them.
export const attendanceCycle = (subjects) =>
  (subjects || []).filter((s) => s.percentage != null).map((s) => ({ id: s.id, name: s.name, percentage: Math.round(s.percentage), isAtRisk: Boolean(s.isAtRisk) }));

// Today's routine items, by time: { id, activity, time, color, done }. `color` is the colour the
// student picked for today (data), or null.
export function routineItems(routines, now = new Date()) {
  const day = todayShort(now);
  const date = localYMD(now);
  return (routines || [])
    .filter((r) => r.repeatOn?.includes(day))
    .map((r) => ({
      id: r.id,
      activity: r.activity || 'Routine',
      time: r.time || '',
      color: r.dayColors?.[day] || r.color || null,
      done: Boolean(r.completedDays?.includes(date)),
    }))
    .sort((a, b) => (toMin(a.time) ?? 1e9) - (toMin(b.time) ?? 1e9));
}

// Colour per routine item. The server fills in one default colour for any day the student never
// coloured, so when every item has the same colour (or none) the slices would melt into one ring:
// then they take the fallback colours in turn. One item keeps its own colour.
export function ringColours(items, fallbacks) {
  const list = items || [];
  const fb = (i) => fallbacks[i % fallbacks.length];
  const picked = new Set(list.map((it) => it.color).filter(Boolean));
  const allSame = list.length > 1 && picked.size <= 1;
  return list.map((it, i) => (allSame || !it.color ? fb(i) : it.color));
}

// Ring slices: the circle split evenly, one slice per item. start/length are fractions of the circle.
export function ringSlices(items) {
  const n = (items || []).length;
  return n ? items.map((it, i) => ({ ...it, start: i / n, length: 1 / n })) : [];
}

// Timeline order: the nearest item still to come first, then the rest still to come, then what is
// past or done. `soon` flags an item starting in 20 minutes or less.
export const SOON_MINUTES = 20;
export function routineTimeline(items, nowMinutes) {
  const withGap = (items || []).map((it) => {
    const t = toMin(it.time);
    return { ...it, minutesUntil: t == null ? null : t - nowMinutes };
  });
  const ahead = withGap.filter((it) => !it.done && it.minutesUntil != null && it.minutesUntil >= 0)
    .sort((a, b) => a.minutesUntil - b.minutesUntil)
    .map((it) => ({ ...it, soon: it.minutesUntil <= SOON_MINUTES }));
  const rest = withGap.filter((it) => !ahead.some((a) => a.id === it.id)).map((it) => ({ ...it, soon: false }));
  return [...ahead, ...rest];
}

// "in 5 min", "in 1 h 10 min", "Now"
export function untilLabel(minutes) {
  if (minutes == null) return '';
  if (minutes <= 0) return 'Now';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `in ${h} h${m ? ` ${m} min` : ''}` : `in ${m} min`;
}

// Exams still to come (not done, today or later), soonest first, with how many days are left.
// Items saved without a type are plain deadlines (examController), so real exams come first and
// deadlines only fill in when there is no exam coming at all.
export function upcomingExams(exams, today = new Date(), limit = 3) {
  const ahead = (exams || [])
    .filter((e) => !e.isDone && e.date && daysUntil(e.date, today) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.time || '').localeCompare(String(b.time || '')));
  const onlyExams = ahead.filter((e) => e.type !== 'deadline');
  return (onlyExams.length ? onlyExams : ahead)
    .slice(0, limit)
    .map((e) => ({ ...e, daysLeft: daysUntil(e.date, today) }));
}

// "Today", "1 day", "5 days"
export const daysLeftLabel = (n) => (n === 0 ? 'Today' : n === 1 ? '1 day' : `${n} days`);

// Open assignments for the dashboard card: not done, those with a due date first (soonest first).
export function openAssignments(tasks, today = new Date(), limit = 4) {
  return (tasks || [])
    .filter((t) => !t.completed)
    .map((t) => {
      const n = t.date ? daysUntil(String(t.date).slice(0, 10), today) : null;
      return { ...t, daysLeft: Number.isFinite(n) ? n : null }; // a malformed date counts as no date
    })
    .sort((a, b) => (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9))
    .slice(0, limit);
}

// "Overdue", "Due today", "Due tomorrow", "Due in 3 days", "" (no date)
export function dueLabel(daysLeft) {
  if (daysLeft == null || Number.isNaN(daysLeft)) return '';
  if (daysLeft < 0) return 'Overdue';
  if (daysLeft === 0) return 'Due today';
  if (daysLeft === 1) return 'Due tomorrow';
  return `Due in ${daysLeft} days`;
}
