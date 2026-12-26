import { MAX_REMINDERS, planReminders } from '@/lib/reminders';
import { NEVER_ASK } from '@/lib/study';

const now = new Date(2026, 10, 10, 8, 0); // Tuesday, 8 AM
const subject = (extra = {}) => ({ id: 's1', name: 'Database Systems', remindBefore: null, attendanceAfter: null, isArchived: false, schedule: [{ id: 'k1', day: 'Tuesday', start: '11:00', end: '12:30', room: '204' }], ...extra });
const plan = (x) => planReminders({ subjects: [], exams: [], assignments: [], attendance: [], settings: { leadMinutes: 60, digestTime: '07:30', quizFollowups: true, attendanceDelay: 0 }, now, ...x });
const of = (list, kind) => list.filter((r) => r.kind === kind);
const clock = (d) => `${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

test('a class is reminded before it starts, by its own time when it has one', () => {
  const [today] = of(plan({ subjects: [subject()] }), 'class');
  expect(clock(today.at)).toBe('10 10:00');
  expect(today.title).toBe('Database Systems in 60 minutes');
  expect(today.body).toContain('Room 204');
  expect(clock(of(plan({ subjects: [subject({ remindBefore: 5 })] }), 'class')[0].at)).toBe('10 10:55');
});

test('nothing is set in the past, and the list is soonest first', () => {
  const list = plan({ subjects: [subject()], now: new Date(2026, 10, 10, 10, 30) });
  expect(list.every((r) => r.at > new Date(2026, 10, 10, 10, 30))).toBe(true);
  expect(list.map((r) => +r.at)).toEqual(list.map((r) => +r.at).sort((a, b) => a - b));
});

test('"Did you attend?" comes after class, unless answered or switched off', () => {
  expect(clock(of(plan({ subjects: [subject()] }), 'attendance')[0].at)).toBe('10 12:30');
  expect(of(plan({ subjects: [subject({ attendanceAfter: NEVER_ASK })] }), 'attendance')).toEqual([]);
  expect(of(plan({ subjects: [subject()], settings: { attendancePrompts: false } }), 'attendance')).toEqual([]);
});

test('switched-off kinds are left out', () => {
  const settings = { digestEnabled: false, classReminders: false, deadlineReminders: false, attendancePrompts: false, submitPrompts: false, quizFollowups: false };
  const exams = [{ id: 'e', type: 'Quiz', title: 'Quiz', date: '2026-11-12', time: '09:00', isDone: false }];
  expect(plan({ subjects: [subject()], exams, assignments: [{ id: 'a', title: 'Essay', dueDate: '2026-11-12', columnId: 'col-todo' }], settings })).toEqual([]);
});

test('finished work is never reminded', () => {
  const exams = [{ id: 'e', type: 'Exam', title: 'Mid', date: '2026-11-12', time: '09:00', isDone: true }];
  expect(plan({ exams, assignments: [{ id: 'a', title: 'Essay', dueDate: '2026-11-12', columnId: 'col-done' }] })).toEqual([]);
});

test('past terms are quiet, ids are unique, and a huge timetable stays under the limit', () => {
  expect(plan({ subjects: [subject({ isArchived: true })] })).toEqual([]);
  const many = Array.from({ length: 40 }, (_, i) => subject({ id: `s${i}`, schedule: ['Monday', 'Tuesday', 'Wednesday'].map((day) => ({ id: `${i}${day}`, day, start: '11:00', end: '12:00' })) }));
  const list = plan({ subjects: many });
  expect(list.length).toBeLessThanOrEqual(MAX_REMINDERS);
  expect(new Set(list.map((r) => r.id)).size).toBe(list.length);
});
