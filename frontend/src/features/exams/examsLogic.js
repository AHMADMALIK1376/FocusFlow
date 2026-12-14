// Pure helpers for the exams/deadlines agenda — no React, unit-testable.

export function daysUntil(dateStr, today = new Date()) {
  const d = new Date(dateStr + 'T00:00:00');
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d - t) / 86400000);
}

export function countdownLabel(dateStr, today = new Date()) {
  const n = daysUntil(dateStr, today);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  return n > 0 ? `in ${n} days` : `${Math.abs(n)} days ago`;
}

// Buckets not-done items by time; done items go to their own bucket.
export function groupExams(exams, today = new Date()) {
  const g = { overdue: [], today: [], week: [], later: [], done: [] };
  for (const e of exams || []) {
    if (e.isDone) { g.done.push(e); continue; }
    const n = daysUntil(e.date, today);
    if (n < 0) g.overdue.push(e);
    else if (n === 0) g.today.push(e);
    else if (n <= 7) g.week.push(e);
    else g.later.push(e);
  }
  return g;
}

// ----- the "Coming up" folder and the calendar -----

export const TIMED = ['Exam', 'Quiz', 'Test']; // things you sit, with a start time

// When an item starts: its date at its time, or at midnight without one.
export function startOf(x) {
  const [h, m] = /^\d{1,2}:\d{2}/.test(x.time || '') ? x.time.split(':').map(Number) : [0, 0];
  const d = new Date(`${x.date}T00:00:00`);
  d.setHours(h, m, 0, 0);
  return d;
}

// When a deadline is due: at its time, or at the end of its day without one.
export function dueAt(x) {
  if (/^\d{1,2}:\d{2}/.test(x.time || '')) return startOf(x);
  const d = new Date(`${x.date}T00:00:00`);
  d.setHours(23, 59, 0, 0);
  return d;
}

// The next exam, quiz or test that has not started and is not done; failing that, the next open deadline that is
// not yet due (an exam that has started is neither). { item, isExam, at } or null; `at` is what to count down to.
export function nextUp(exams, now = new Date()) {
  const open = (exams || []).filter((x) => !x.isDone && x.date);
  const exam = open.filter((x) => TIMED.includes(x.type) && startOf(x) > now).sort((a, b) => startOf(a) - startOf(b))[0];
  if (exam) return { item: exam, isExam: true, at: startOf(exam) };
  const other = open.filter((x) => !TIMED.includes(x.type) && dueAt(x) > now).sort((a, b) => dueAt(a) - dueAt(b))[0];
  return other ? { item: other, isExam: false, at: dueAt(other) } : null;
}

// Whole days, hours and minutes from `now` until `then` (all 0 once it has passed).
export function countdownParts(then, now = new Date()) {
  const mins = Math.max(0, Math.floor((then - now) / 60000));
  return { days: Math.floor(mins / 1440), hours: Math.floor((mins % 1440) / 60), minutes: mins % 60 };
}

// The weeks (Monday first) that cover a month, each a list of 7 dates; days outside the month are included.
export function monthWeeks(year, month) {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - ((first.getDay() + 6) % 7));
  const last = new Date(year, month + 1, 0);
  const weeks = [];
  for (let d = new Date(start); d <= last || weeks.length === 0 || weeks[weeks.length - 1].length < 7;) {
    if (!weeks.length || weeks[weeks.length - 1].length === 7) weeks.push([]);
    weeks[weeks.length - 1].push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return weeks;
}

export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
