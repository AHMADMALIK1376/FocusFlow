// Pure helpers for the subject page (Pages/SubjectHubPage.js) — no React, unit-testable.

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT = { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };
const toMin = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const dayIndex = (day) => DAYS.indexOf(SHORT[day] || day);

// "YYYY-MM-DD" in the student's own time zone (toISOString is UTC: in Pakistan it says yesterday until 5 AM).
export function localToday(now = new Date()) {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

// The next time this subject meets, from its weekly slots: { day, start, end, room, inDays }.
// A class still on, or still to come today, is today (inDays 0); one already over today comes back next week.
export function nextClass(schedule, now = new Date()) {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let best = null;
  for (const s of schedule || []) {
    const i = dayIndex(s.day);
    const start = toMin(s.start);
    if (i < 0 || start == null) continue;
    const end = toMin(s.end) ?? start + 60;
    let inDays = (i - now.getDay() + 7) % 7;
    if (inDays === 0 && end <= nowMin) inDays = 7;
    const key = inDays * 1440 + start;
    if (!best || key < best.key) best = { key, day: DAYS[i], start: s.start, end: s.end || null, room: s.room || null, inDays };
  }
  if (!best) return null;
  const { key, ...rest } = best;
  return rest;
}

// When the next class is: "Today", "Tomorrow" or the day ("Fri").
export function nextClassLabel(n) {
  if (!n) return '';
  return n.inDays === 0 ? 'Today' : n.inDays === 1 ? 'Tomorrow' : n.day.slice(0, 3);
}

// The beads: the most recent records, oldest first, one per class, coloured by status.
export const BEAD_LIMIT = 14;
export function attendanceBeads(records, limit = BEAD_LIMIT) {
  return [...(records || [])]
    .filter((r) => r && r.date)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(-limit)
    .map((r) => ({ id: r.id, date: r.date, status: r.status }));
}

// "Fri, 27 Nov" from "2026-11-27" (read as a local date, never shifted by the time zone).
export function shortDate(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || ''));
  if (!m) return String(ymd || '');
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

// Attendance at or above this is "on track" (the same line the attendance overview uses).
export const AT_RISK_BELOW = 75;
export const attendanceState = (pct) => (pct == null ? null : pct >= AT_RISK_BELOW ? 'ok' : 'risk');

// The week strip: Monday to Saturday (Sunday only when the subject meets then), each with this subject's slots.
export function weekSlots(schedule) {
  const order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const byDay = Object.fromEntries(order.map((d) => [d, []]));
  for (const s of schedule || []) {
    const day = SHORT[s.day] || s.day;
    if (byDay[day] && toMin(s.start) != null) byDay[day].push(s);
  }
  order.forEach((d) => byDay[d].sort((a, b) => toMin(a.start) - toMin(b.start)));
  return order.filter((d) => d !== 'Sunday' || byDay.Sunday.length).map((day) => ({ day, slots: byDay[day] }));
}

// The subject's own colour (a #RRGGBB the student picked) mixed into the card colour, so the folder
// is opaque and still the subject's; the app's coral when there is none. Data colour, never a literal.
const HEX = /^#[0-9a-f]{6}$/i;
export function subjectFolderColors(hex) {
  const base = HEX.test(String(hex || '')) ? hex : 'rgb(var(--brand))';
  const mix = (pct) => `color-mix(in srgb, ${base} ${pct}%, rgb(var(--surface)))`;
  return { back: mix(30), front: mix(14), mark: base };
}

// The date of the next class, "YYYY-MM-DD", from nextClass()'s inDays.
export function nextClassDate(next, now = new Date()) {
  if (!next) return null;
  return localToday(new Date(now.getFullYear(), now.getMonth(), now.getDate() + next.inDays));
}

// How long a class lasts: "2 h 5 min", "50 min", "1 h"; "" when a time is missing or the end is not after the start.
export function durationLabel(start, end) {
  const a = toMin(start);
  const b = toMin(end);
  if (a == null || b == null || b <= a) return '';
  const h = Math.floor((b - a) / 60);
  const m = (b - a) % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}

// How a subject's assignments stand: how many are submitted (Done), in progress, to do, and overdue.
export function assignmentStats(cards, now = localToday()) {
  const list = Array.isArray(cards) ? cards : [];
  const done = list.filter((c) => c.columnId === 'col-done').length;
  const doing = list.filter((c) => c.columnId === 'col-doing').length;
  const todo = list.length - done - doing;
  const overdue = list.filter((c) => c.columnId !== 'col-done' && c.dueDate && c.dueDate < now).length;
  return { total: list.length, done, doing, todo, overdue, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
}
