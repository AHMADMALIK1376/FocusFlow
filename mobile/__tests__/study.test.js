import * as S from '@/lib/study';
import * as D from '@/lib/dates';

const at = (h, m = 0) => new Date(2026, 10, 10, h, m); // Tuesday 10 November 2026
const subject = (id, name, schedule = [], extra = {}) => ({ id, name, schedule, isArchived: false, ...extra });
const DB = subject('s1', 'Database Systems', [{ id: 'a', day: 'Tuesday', start: '11:00', end: '12:30', room: '204' }, { id: 'b', day: 'Thursday', start: '11:00', end: '12:30' }], { color: '#2563EB' });
const DS = subject('s2', 'Data Structures', [{ id: 'c', day: 'Tuesday', start: '09:00', end: '10:30', room: 'Lab 2' }]);
const OLD = subject('s3', 'Old', [{ id: 'd', day: 'Tuesday', start: '08:00', end: '09:00' }], { isArchived: true });

test("a day's classes are in order, without past terms or times that make no sense", () => {
  expect(S.classesOn([DB, DS, OLD, subject('x', 'Bad', [{ day: 'Tuesday', start: '' }])], 'Tuesday').map((c) => c.subject.id)).toEqual(['s2', 's1']);
  expect(S.classesOn(undefined, 'Tuesday')).toEqual([]);
});

test('a class is done, on now, next or later', () => {
  const states = (d) => S.withState(S.classesOn([DB, DS], 'Tuesday'), D.minutesNow(d)).map((c) => c.state);
  expect(states(at(8))).toEqual(['next', 'later']);
  expect(states(at(9, 30))).toEqual(['now', 'next']);
  expect(states(at(10, 30))).toEqual(['done', 'next']);
  expect(states(at(13))).toEqual(['done', 'done']);
});

test('the next class of a subject, over the end of the week too', () => {
  expect(S.nextClassText(S.nextClassOf(DB, at(11, 30)))).toBe('On now');
  expect(S.nextClassText(S.nextClassOf(DB, at(13)))).toBe('Next: Thu 11:00 AM');
  expect(S.nextClassText(S.nextClassOf(DS, at(13)))).toBe('Next: Tue 9:00 AM');
  expect(S.nextClassText(S.nextClassOf(subject('n', 'None'), at(9)))).toBe('No class times');
});

test('how many classes can still be missed keeps attendance at 75 percent', () => {
  for (const [attended, held] of [[30, 30], [27, 30], [3, 4], [74, 98]]) {
    const n = S.canMiss({ attended, held });
    expect((attended / (held + n)) * 100).toBeGreaterThanOrEqual(75);
    expect((attended / (held + n + 1)) * 100).toBeLessThan(75);
  }
  expect(S.canMiss({ attended: 1, held: 10 })).toBe(0);
});

test('a study streak counts days in a row, and is not lost before today is over', () => {
  const on = (...days) => days.map((n) => ({ actualDoneSeconds: 60, startTime: D.addDays(at(12), n).toISOString(), endTime: D.addDays(at(12), n).toISOString() }));
  expect(S.studyStreak(on(0, -1, -2), at(12)).current).toBe(3);
  expect(S.studyStreak(on(-1, -2), at(12)).current).toBe(2);
  expect(S.studyStreak(on(-2, -3), at(12)).current).toBe(0);
  expect(S.studyStreak(on(-2, -3, -4, 0), at(12)).best).toBe(3);
  expect(S.studyStreak([], at(12)).current).toBe(0);
});

test('hours by subject use the last seven days, most first', () => {
  const s = (name, days, secs) => ({ activityName: name, actualDoneSeconds: secs, endTime: D.addDays(at(12), days).toISOString() });
  expect(S.focusBySubject([s('Database Systems', 0, 60), s('Reading', -1, 600), s('Database Systems', -8, 9000), s('X', 0, 0)], [DB], at(12)))
    .toEqual([{ name: 'Reading', seconds: 600, color: null }, { name: 'Database Systems', seconds: 60, color: '#2563EB' }]);
});

test('deadlines mix exams and open assignments by date', () => {
  const list = S.deadlines([{ id: 'e', type: 'Exam', title: 'Mid', date: '2026-11-13', isDone: false }], [
    { id: 'a', title: 'Essay', dueDate: '2026-11-11', columnId: 'col-todo' }, { id: 'n', title: 'No date', columnId: 'col-todo' }]);
  expect(list.map((x) => x.id)).toEqual(['a', 'e']);
  expect(S.nextDeadline(list, at(12)).id).toBe('a');
});

test('a late assignment is late only while it is open', () => {
  expect(S.isLate({ dueDate: '2026-11-09', columnId: 'col-todo' }, at(12))).toBe(true);
  expect(S.isLate({ dueDate: '2026-11-09', columnId: 'col-done' }, at(12))).toBe(false);
  expect(S.isLate({ dueDate: '2026-11-10', columnId: 'col-todo' }, at(12))).toBe(false);
});

test('dates and times read the way people write them', () => {
  expect(D.countdown('2026-11-13', at(23, 59))).toBe('3 days left');
  expect(D.countdown('2026-11-10', at(0))).toBe('Today');
  expect(D.countdown('2026-11-09', at(9))).toBe('1 day late');
  expect(D.parseYmd('2026-02-31')).toBeNull();
  expect(D.timeSpanShort('09:00', '10:30')).toBe('9:00 to 10:30 AM');
  expect(D.timeSpanShort('11:00', '12:30')).toBe('11:00 AM to 12:30 PM');
  expect([D.parseTime('9'), D.parseTime('9:30 pm'), D.parseTime('12 am'), D.parseTime('25:00'), D.parseTime('13 pm'), D.parseTime('x')]).toEqual(['09:00', '21:30', '00:00', '', '', '']);
  expect([D.hoursMinutes(6300), D.hoursMinutes(3600), D.hoursMinutes(0)]).toEqual(['1h 45m', '1h', '0m']);
  expect(D.ymd(at(0, 5))).toBe('2026-11-10'); // the phone's day, not the UTC one
});
