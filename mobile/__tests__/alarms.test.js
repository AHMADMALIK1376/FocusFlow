import { beforeText, changeAlarms, clearAlarms, planAlarms, setAlarms, setLook } from '@/lib/alarms';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const mockPhone = { set: jest.fn(async () => {}), clear: jest.fn(async () => {}), status: jest.fn(async () => ({ exact: true })) };
jest.mock('expo', () => ({ requireOptionalNativeModule: () => new Proxy({}, { get: (_, k) => (...a) => mockPhone[k](...a) }) }));

const now = new Date(2026, 10, 10, 8, 0); // Tuesday, 8 AM
const db = { id: 's1', name: 'Database Systems', isArchived: false, schedule: [{ id: 'k1', day: 'Tuesday', start: '11:00', end: '12:30', room: '204' }] };
const plan = (x = {}, settings = {}) => planAlarms({ subjects: [], exams: [], assignments: [], now, settings, ...x });
const clock = (ms) => { const d = new Date(ms); return `${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

test('a class rings ten minutes before, or as early as chosen, with its time and room', () => {
  const [a, ...rest] = plan({ subjects: [db] });
  expect(a).toMatchObject({ kind: 'class', id: 'class:k1:2026-11-10', title: 'Database Systems', place: 'Room 204' });
  expect([clock(a.at), clock(a.start), a.hours]).toEqual(['10 10:50', '10 11:00', '11:00 AM to 12:30 PM']);
  expect(rest).toEqual([]);
  expect(clock(plan({ subjects: [db] }, { before: 30 })[0].at)).toBe('10 10:30');
});

test('a cancelled class does not ring, a moved one rings at its new time, and nothing rings late', () => {
  const calendar = { overrides: [{ startDate: '2026-11-10', endDate: '2026-11-10', kind: 'holiday' }], moves: [] };
  expect(plan({ subjects: [db], calendar })).toEqual([]);
  const moves = [{ scheduleId: 'k1', fromDate: '2026-11-10', toDate: '2026-11-12', startTime: '16:00', endTime: '17:00' }];
  expect(plan({ subjects: [db], calendar: { overrides: [], moves } }).map((a) => clock(a.at))).toEqual(['12 15:50']);
  expect(plan({ subjects: [db], now: new Date(2026, 10, 10, 10, 55) })).toEqual([]);
});

test('an exam rings an hour before and work six hours before it is due, unless done or switched off', () => {
  const exams = [
    { id: 'e1', type: 'Exam', title: 'Midterm', subjectName: 'Database Systems', date: '2026-11-12', time: '09:00', location: '204' },
    { id: 'e2', type: 'Quiz', title: 'No time', date: '2026-11-12' },
    { id: 'e3', type: 'Submission', title: 'Report', date: '2026-11-12' },
    { id: 'e4', type: 'Exam', title: 'Done', date: '2026-11-12', time: '09:00', isDone: true },
  ];
  const assignments = [{ id: 'a1', title: 'Essay', subjectName: 'Writing', dueDate: '2026-11-11', columnId: 'col-todo' }, { id: 'a2', title: 'Old', dueDate: '2026-11-11', columnId: 'col-done' }];
  expect(plan({ exams, assignments }).map((a) => [a.kind, a.title, clock(a.at), a.hours])).toEqual([
    ['deadline', 'Essay', '11 17:59', 'Due 11:59 PM'],
    ['exam', 'Database Systems Midterm', '12 8:00', '9:00 AM'],
    ['deadline', 'Report', '12 17:59', 'Due 11:59 PM'],
  ]);
  expect(plan({ exams, assignments }, { exams: false, deadlines: false })).toEqual([]);
  expect([10, 60, 90, 360].map(beforeText)).toEqual(['10 minutes', '1 hour', '90 minutes', '6 hours']);
});

test('the phone gets the week only while alarms are on, without the ones switched off, and nothing after a log out', async () => {
  const soon = new Date(Date.now() + 48 * 3600000);
  const exams = ['a', 'b'].map((id) => ({ id, type: 'Exam', title: id, date: `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, '0')}-${String(soon.getDate()).padStart(2, '0')}`, time: '10:00' }));
  const sent = () => { const [week, options] = mockPhone.set.mock.calls.at(-1); return [JSON.parse(week).map((x) => x.title), JSON.parse(options)]; };
  await setAlarms({ subjects: [], exams, assignments: [] });
  expect(mockPhone.set).not.toHaveBeenCalled();
  await changeAlarms({ on: true });
  await setLook({ colours: { ink: 'x' }, buddy: 'cap' });
  expect(sent()).toEqual([['a', 'b'], expect.objectContaining({ mascot: 'cap', tone: 'drums', snooze: 5, colours: { ink: 'x' } })]);
  await changeAlarms({ off: ['exam:a', 'class:past'], mascot: 'flo' });
  expect(sent()).toEqual([['b'], expect.objectContaining({ mascot: 'flo' })]);
  await clearAlarms();
  mockPhone.set.mockClear();
  await changeAlarms({ tone: 'beep' });
  expect(mockPhone.clear).toHaveBeenCalled();
  expect(mockPhone.set).not.toHaveBeenCalled();
});

// The phone side cannot run here, so this keeps the names on both sides the same.
test('every tone and study buddy has its files in the phone module', () => {
  const fs = require('fs');
  const path = require('path');
  const { TONES } = require('@/lib/alarms');
  const { BUDDIES } = require('@/ui/buddies');
  const android = path.join(__dirname, '../modules/alarm/android/src/main');
  const code = (f) => fs.readFileSync(path.join(android, 'java/expo/modules/focusalarm', f), 'utf8');
  for (const t of TONES) { expect(fs.existsSync(path.join(android, `res/raw/alarm_${t.value}.ogg`))).toBe(true); expect(code('Sound.kt')).toContain(`"${t.value}" to`); }
  for (const b of ['flo', ...BUDDIES.map((x) => x.id)]) { expect(fs.existsSync(path.join(android, `res/drawable-nodpi/alarm_${b}.webp`))).toBe(true); expect(code('DrummerView.kt')).toContain(`"${b}" to`); }
});
