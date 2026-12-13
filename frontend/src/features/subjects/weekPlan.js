// The Subjects page's timetable: each weekday's classes in order, with the free time between them.
// Pure (dates come in), so it can be tested without a clock.

export const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const MIN_GAP = 15; // minutes; a shorter break is not worth a "free" line
export const DEFAULT_LENGTH = 60; // minutes, for a class saved without a (sensible) end time

export const toMin = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

// "1h 20m", "45m", "2h"
export function gapLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

// [{ day, isToday, items: [{ kind: "class", subject, slot, start, end, isNow } | { kind: "gap", minutes }], count }]
// Monday to Friday always; Saturday and Sunday only when something is on them.
export function weekPlan(subjects, now = new Date()) {
  const today = WEEK[(now.getDay() + 6) % 7];
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const byDay = Object.fromEntries(WEEK.map((d) => [d, []]));
  for (const subject of subjects || []) {
    for (const slot of subject.schedule || []) {
      const start = toMin(slot.start);
      if (!byDay[slot.day] || start == null) continue;
      const end = toMin(slot.end);
      byDay[slot.day].push({ kind: "class", subject, slot, start, end: end != null && end > start ? end : start + DEFAULT_LENGTH });
    }
  }
  return WEEK.filter((d, i) => i < 5 || byDay[d].length).map((day) => {
    const classes = byDay[day].sort((a, b) => a.start - b.start || a.end - b.end);
    const isToday = day === today;
    const items = [];
    let prevEnd = null;
    for (const c of classes) {
      if (prevEnd != null && c.start - prevEnd >= MIN_GAP) items.push({ kind: "gap", minutes: c.start - prevEnd });
      items.push({ ...c, isNow: isToday && c.start <= nowMin && nowMin < c.end });
      prevEnd = prevEnd == null ? c.end : Math.max(prevEnd, c.end);
    }
    return { day, isToday, items, count: classes.length };
  });
}
