import { attendanceBySubject, skylinePieces, weekBadge, weekBars } from '@/lib/home';

const now = new Date(2026, 10, 10, 9, 0); // Tuesday
const db = { id: 's1', name: 'Database Systems', color: '#2563EB', creditHours: 3, schedule: [{ id: 'k1', day: 'Tuesday', start: '11:00', end: '12:30' }, { id: 'k2', day: 'Thursday', start: '11:00', end: '12:30' }] };
const os = { id: 's2', name: 'Operating Systems', color: '#7C3AED', creditHours: 4, schedule: [{ id: 'k3', day: 'Tuesday', start: '14:00', end: '15:30' }] };
const old = { id: 's3', name: 'Calculus', isArchived: true, creditHours: 3, schedule: [] };

test('attendance per subject counts late as attended, leaves excused out, and skips old subjects', () => {
  const c = (subjectId, status) => ({ subjectId, status });
  const days = [
    { date: '2026-11-03', classes: [c('s1', 'Present'), c('s2', 'Excused')] },
    { date: '2026-11-05', classes: [c('s1', 'Late'), c('s3', 'Present')] },
    { date: '2026-11-09', classes: [c('s1', 'Absent')] },
  ];
  expect(attendanceBySubject(days, [db, os, old])).toEqual([{ id: 's1', name: 'Database Systems', pct: 67 }]);
  expect(attendanceBySubject(undefined, undefined)).toEqual([]);
});

test('the week shows a bar per class in the colour of its subject', () => {
  const { days, line } = weekBars([db, os, old], now);
  expect(days.find((d) => d.isToday).classes.map((c) => c.color)).toEqual(['#2563EB', '#7C3AED']);
  expect(line).toBe('3 classes · Tue is busiest');
  expect(weekBadge([db, os, old])).toBe('2 subjects · 7 cr');
  expect(weekBars([], now).line).toBe('No classes this week');
});

test('the skyline draws empty days as one shape and every attended day as its own tower', () => {
  const tower = (key, attended) => ({ key, attended, top: '0,0 1,0 1,1', right: '0,0 1,1', left: '0,0 2,2' });
  const { flat, towers } = skylinePieces([tower('a', 0), tower('b', 2), tower('c', 0)]);
  expect(flat.top).toBe('M0,0L1,0L1,1ZM0,0L1,0L1,1Z');
  expect(towers.map((x) => x.key)).toEqual(['b']);
});
