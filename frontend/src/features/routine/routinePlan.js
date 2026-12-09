// The routine colours and the pure rules behind the Daily Routine page and its pop-ups.

// The colours a student can give an activity (data colours, like a subject's). One list for the page and
// both pop-ups; DonutChart keeps its own copy for drawing.
export const ROUTINE_COLORS = [
  { name: 'Indigo', color: '#6366f1' },
  { name: 'Violet', color: '#8b5cf6' },
  { name: 'Cyan', color: '#06b6d4' },
  { name: 'Amber', color: '#f59e0b' },
  { name: 'Pink', color: '#ec4899' },
  { name: 'Teal', color: '#14b8a6' },
  { name: 'Orange', color: '#f97316' },
  { name: 'Blue', color: '#3b82f6' },
  { name: 'Purple', color: '#a855f7' },
  { name: 'Green', color: '#22c55e' },
  { name: 'Rose', color: '#e11d48' },
  { name: 'Deep violet', color: '#7c3aed' },
];
export const DEFAULT_ROUTINE_COLOR = ROUTINE_COLORS[0].color;
export const colorName = (hex) => ROUTINE_COLORS.find((c) => c.color.toLowerCase() === String(hex || '').toLowerCase())?.name || 'Custom';

export const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const FULL = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
export const fullDay = (d) => FULL[d] || d;

// Day shortcuts in the pop-ups.
export const DAY_PRESETS = { 'Every day': WEEK, Weekdays: WEEK.slice(0, 5), Weekend: ['Sat', 'Sun'] };
export const sameDays = (a, b) => a.length === b.length && a.every((d) => b.includes(d));
// Days in week order, without repeats or unknown names.
export const orderDays = (days) => WEEK.filter((d) => (days || []).includes(d));

// Time shortcuts in the pop-ups ("HH:MM", 24-hour, as the server stores it).
export const TIME_PRESETS = { Morning: '07:00', Afternoon: '13:00', Evening: '18:00' };

// A random colour not used yet by the student's activities, or any colour when all are taken.
export function unusedColor(routines, random = Math.random) {
  const used = new Set();
  (routines || []).forEach((r) => {
    if (r.color) used.add(r.color);
    Object.values(r.dayColors || {}).forEach((c) => used.add(c));
  });
  const free = ROUTINE_COLORS.filter((c) => !used.has(c.color));
  const pool = free.length ? free : ROUTINE_COLORS;
  return pool[Math.floor(random() * pool.length)].color;
}

// "Mon, Wed, Fri", "Every day", "Weekdays", "Weekend"
export function daysLabel(days) {
  const d = orderDays(days);
  for (const [label, set] of Object.entries(DAY_PRESETS)) if (sameDays(d, set)) return label;
  return d.join(', ');
}

// "Monday", "Monday and Friday", "Monday, Wednesday and Friday"
export function listDays(days) {
  const d = orderDays(days).map(fullDay);
  return d.length <= 1 ? (d[0] || '') : `${d.slice(0, -1).join(', ')} and ${d[d.length - 1]}`;
}

const toMin = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

// The next activity still to come today and how long until it: { task, minutesUntil } or null.
export function nextUp(dayTasks, nowMinutes) {
  let best = null;
  for (const t of dayTasks || []) {
    const m = toMin(t.time);
    if (m == null || m <= nowMinutes) continue;
    if (!best || m < best.m) best = { task: t, m };
  }
  return best ? { task: best.task, minutesUntil: best.m - nowMinutes } : null;
}

// "in 5 m", "in 1 h 39 m", "in 2 h"
export function inLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `in ${h} h${m ? ` ${m} m` : ''}` : `in ${m} m`;
}

// In how many of the last `weeks` weeks (Monday to Sunday, this week included) the activity was ticked at least once.
export function weeksDone(completedDays, now = new Date(), weeks = 8) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const done = new Set(completedDays || []);
  let n = 0;
  for (let w = 0; w < weeks; w++) {
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - w * 7 + i);
      if (done.has(ymd(d))) { n++; break; }
    }
  }
  return n;
}

// What the Remove pop-up will do, as one sentence.
// whole: clear the whole week; else name, the activity's days and the days being removed.
export function removalSummary({ whole, name, repeatOn, removing, count }) {
  if (whole) return `Every activity (${count}) will be removed from every day. This cannot be undone.`;
  const all = orderDays(repeatOn);
  const gone = orderDays(removing);
  if (!name) return 'Pick an activity to remove.';
  if (!gone.length) return 'Pick the days to remove it from.';
  const stays = all.filter((d) => !gone.includes(d));
  if (!stays.length) return `${name} will be removed completely.`;
  return `${name} will be removed from ${listDays(gone)}. It stays on ${listDays(stays)}.`;
}
