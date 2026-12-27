// What the home page shows, worked out from the account's data. The rules are the website's dashboard rules.
import { weekPlan } from '@web/features/subjects/weekPlan';
import { SHORT } from './dates';
import { attendance, isCurrent } from './study';

// Attendance per subject, from the same list of days the skyline is drawn from: [{ id, name, pct }], with nothing for a
// subject that has no marked class yet.
export function attendanceBySubject(days, subjects) {
  const counts = {};
  for (const d of days || []) {
    for (const c of d.classes || []) {
      const n = counts[c.subjectId] || (counts[c.subjectId] = {});
      const key = String(c.status || '').toLowerCase();
      n[key] = (n[key] || 0) + 1;
    }
  }
  return (subjects || []).filter(isCurrent).map((s) => ({ id: s.id, name: s.name, pct: attendance(counts[s.id]).pct })).filter((s) => s.pct != null);
}

// The bars of "Your week": one per class, in the subject's colour, Monday to Friday and any busy weekend day.
export function weekBars(subjects, now) {
  const days = weekPlan((subjects || []).filter(isCurrent), now)
    .map((d) => ({ day: d.day, isToday: d.isToday, classes: d.items.filter((x) => x.kind === 'class').map((x) => ({ color: x.subject.color, isNow: x.isNow })) }));
  const total = days.reduce((n, d) => n + d.classes.length, 0);
  const busiest = days.reduce((a, b) => (b.classes.length > a.classes.length ? b : a));
  return { days, line: total ? `${total} ${total === 1 ? 'class' : 'classes'} · ${SHORT[busiest.day]} is busiest` : 'No classes this week' };
}
export const weekBadge = (subjects) => {
  const list = (subjects || []).filter(isCurrent);
  return `${list.length} ${list.length === 1 ? 'subject' : 'subjects'} · ${list.reduce((n, s) => n + (Number(s.creditHours) || 0), 0)} cr`;
};

// Assignments and exams in the shape the website's rules read.
export const asTasks = (assignments) => (assignments || []).map((a) => ({ id: a.id, title: a.title, date: a.dueDate, completed: a.columnId === 'col-done' }));

// Towers in few pieces: the flat tiles of empty days as three shapes, then each real tower on top.
export function skylinePieces(towers) {
  const path = (key) => towers.filter((x) => !x.attended).map((x) => `M${x[key].replace(/ /g, 'L')}Z`).join('');
  return { flat: { top: path('top'), right: path('right'), left: path('left') }, towers: towers.filter((x) => x.attended) };
}
