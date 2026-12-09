// Pure helpers for the Deep Flow page (Pages/FocusModePage.js) — no React, unit-testable.
// A session is what the API returns: { id, activityName, durationSetSeconds, actualDoneSeconds,
// startTime, endTime, status }. Times are ISO strings; days are the student's local days.

export const isCompleted = (status) => String(status || '').toLowerCase() === 'completed';

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const done = (s) => Math.max(0, Number(s?.actualDoneSeconds) || 0);

// The local day a session belongs to (when it ended, or started), or null when it has no usable time.
export function sessionDay(s) {
  const src = s?.endTime || s?.startTime;
  const d = src ? new Date(src) : null;
  return d && !Number.isNaN(d.getTime()) ? dayKey(d) : null;
}

// "1 h 40 m", "25 m", "45 s", "0 m"
export function durationShort(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return m ? `${h} h ${m} m` : `${h} h`;
  if (m) return `${m} m`;
  return s ? `${s} s` : '0 m';
}

// The numbers on the four folders: today, the last 7 days (today included), the streak, the finish rate.
export function focusStats(sessions, now = new Date()) {
  const list = (sessions || []).filter((s) => sessionDay(s));
  const today = dayKey(now);
  const weekStart = dayKey(addDays(now, -6));
  const todays = list.filter((s) => sessionDay(s) === today);
  const week = list.filter((s) => { const k = sessionDay(s); return k >= weekStart && k <= today; });
  const completed = list.filter((s) => isCompleted(s.status)).length;
  return {
    todaySeconds: todays.reduce((t, s) => t + done(s), 0),
    todayCount: todays.length,
    weekSeconds: week.reduce((t, s) => t + done(s), 0),
    weekCount: week.length,
    streak: focusStreak(list, now),
    completed,
    total: list.length,
    finishedPct: list.length ? Math.round((completed / list.length) * 100) : null,
  };
}

// Days in a row with at least one session that logged time. Today counts if it has one; a streak that
// ended yesterday is still alive (today is not over yet).
export function focusStreak(sessions, now = new Date()) {
  const days = new Set((sessions || []).filter((s) => done(s) > 0).map(sessionDay).filter(Boolean));
  let d = startOfDay(now);
  if (!days.has(dayKey(d))) d = addDays(d, -1);
  let n = 0;
  while (days.has(dayKey(d))) { n += 1; d = addDays(d, -1); }
  return n;
}

// The last 7 days, oldest first: { key, label ("Mon" or "Today"), seconds, isToday }.
export function lastSevenDays(sessions, now = new Date()) {
  const totals = {};
  for (const s of sessions || []) {
    const k = sessionDay(s);
    if (k) totals[k] = (totals[k] || 0) + done(s);
  }
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(now, i - 6);
    const key = dayKey(d);
    return { key, label: i === 6 ? 'Today' : d.toLocaleDateString('en-GB', { weekday: 'short' }), seconds: totals[key] || 0, isToday: i === 6 };
  });
}

// Sessions grouped by day, newest first: [{ key, label ("Today", "Yesterday", "Mon 7 Dec"), items }].
export function groupByDay(sessions, now = new Date()) {
  const today = dayKey(now);
  const yesterday = dayKey(addDays(now, -1));
  const sorted = [...(sessions || [])].sort((a, b) => String(b.endTime || b.startTime || '').localeCompare(String(a.endTime || a.startTime || '')));
  const groups = [];
  for (const s of sorted) {
    const key = sessionDay(s) || 'unknown';
    let g = groups.find((x) => x.key === key);
    if (!g) {
      const label = key === today ? 'Today' : key === yesterday ? 'Yesterday' : key === 'unknown' ? 'Earlier'
        : new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
      g = { key, label, items: [] };
      groups.push(g);
    }
    g.items.push(s);
  }
  return groups;
}

// How much of the goal a session logged, 0-100.
export function sessionProgress(s) {
  const goal = Number(s?.durationSetSeconds) || 0;
  if (goal <= 0) return isCompleted(s?.status) ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((done(s) / goal) * 100)));
}

// Goal choices offered by the daily-goal pill, in minutes.
export const GOAL_CHOICES = [60, 90, 120, 180, 240, 300];
// Quick lengths for a session, in minutes.
export const PRESETS = [25, 50, 90];

// The session to save when a focus run ends. `remaining` is the time left on the clock; a finished run
// logs its whole length, a stopped one what was actually done (never negative, never more than the length).
export function buildSession({ task, start, total, remaining, complete, end = new Date() }) {
  const length = Math.max(0, Math.round(Number(total) || 0));
  const left = Math.max(0, Math.round(Number(remaining) || 0));
  return {
    activityName: String(task || '').trim() || 'Unnamed Session',
    durationSetSeconds: length,
    actualDoneSeconds: complete ? length : Math.min(length, Math.max(0, length - left)),
    startTime: start ? new Date(start).toISOString() : undefined,
    endTime: end.toISOString(),
    status: complete ? 'Completed' : 'Stopped Early',
    remainingSeconds: complete ? 0 : Math.min(length, left),
  };
}
