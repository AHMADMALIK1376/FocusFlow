import { answerData, changeAlarms, clearAlarms, deleteWake, KINDS, nextWake, planAlarms, planMornings, planNews, planWakes, saveWake, setAlarms, setLook, wakeDays, whenText } from '@/lib/alarms';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const mockPhone = { setWakes: jest.fn(async () => {}), set: jest.fn(async () => {}), clear: jest.fn(async () => {}), status: jest.fn(async () => ({ exact: true })) };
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

test('an exam rings an hour before and work three hours before it is due, unless done or switched off', () => {
  const exams = [
    { id: 'e1', type: 'Exam', title: 'Midterm', subjectName: 'Database Systems', date: '2026-11-12', time: '09:00', location: '204' },
    { id: 'e2', type: 'Quiz', title: 'No time', date: '2026-11-12' },
    { id: 'e3', type: 'Submission', title: 'Report', date: '2026-11-12' },
    { id: 'e4', type: 'Exam', title: 'Done', date: '2026-11-12', time: '09:00', isDone: true },
  ];
  const assignments = [{ id: 'a1', title: 'Essay', subjectName: 'Writing', dueDate: '2026-11-11', columnId: 'col-todo' }, { id: 'a2', title: 'Old', dueDate: '2026-11-11', columnId: 'col-done' }];
  expect(plan({ exams, assignments }).map((a) => [a.kind, a.title, clock(a.at), a.hours])).toEqual([
    ['deadline', 'Did you submit it?', '11 20:59', 'Due 11:59 PM'],
    ['exam', 'Database Systems Midterm', '12 8:00', '9:00 AM'],
    ['deadline', 'Did you submit it?', '12 20:59', 'Due 11:59 PM'],
  ]);
  expect(plan({ exams, assignments }, { exams: false, deadlines: false })).toEqual([]);
  const text = (key, v) => whenText(KINDS.find((k) => k.key === key), v);
  expect(plan({ assignments })[0]).toMatchObject({ place: 'Essay', answers: [{ label: 'Submitted', url: '/answer?id=work%3Aa1&say=submitted' }, { label: 'Not yet' }] });
  expect([text('classes', 10), text('exams', 60), text('deadlines', 180), text('routines', 0), text('attendance', 0), text('marks', 90), text('digest', '07:30'), text('lms', '')]).toEqual(['10 minutes before', '1 hour before', '3 hours before', 'When it starts', 'When class ends', '90 minutes after', '7:30 AM', 'When it is found']);
});

test('the daily routine rings on its days, and the questions only when switched on', () => {
  const routines = [{ id: 'r1', activity: 'Gym', time: '18:00', repeatOn: ['Tue', 'Wed'], completedDays: ['2026-11-10'] }];
  const exams = [{ id: 'e1', type: 'Quiz', title: 'Quiz 2', subjectName: 'Database Systems', date: '2026-11-11', time: '09:00', duration: 30 }];
  const list = (settings) => plan({ subjects: [db], exams, routines }, settings).map((a) => [a.kind, a.title, clock(a.at)]);
  expect(list({ classes: false, exams: false })).toEqual([['routine', 'Gym', '11 17:00']]);
  const all = { classes: false, exams: false, routines: false, digest: true, digestTime: '08:30', checkin: true, attendance: true, afterClass: 5, marks: true };
  expect(list(all)).toEqual([
    ['digest', 'Your Tuesday', '10 8:30'], ['attendance', 'Did you attend?', '10 12:35'], ['digest', 'Your Wednesday', '11 8:30'],
    ['marks', 'How did it go?', '11 9:50'], ['checkin', 'Is tomorrow normal?', '16 21:00'],
  ]);
  const attendance = [{ date: '2026-11-10', classes: [{ subjectId: 's1', status: 'Present' }] }];
  expect(plan({ subjects: [db], attendance }, { classes: false, attendance: true })).toEqual([]);
  expect(plan({ subjects: [db], asks: false }, { classes: false, attendance: true })).toEqual([]); // it comes from the LMS
});

test('an answer on the alarm knows its class or work', () => {
  expect(answerData('att:k1:2026-11-10', [db])).toEqual({ subjectId: 's1', date: '2026-11-10', url: '/' });
  expect(answerData('work:a1')).toEqual({ assignmentId: 'a1', url: '/plan' });
  expect(answerData('exam:e3')).toEqual({ examId: 'e3', url: '/plan' });
  expect([answerData('att:gone:2026-11-10', [db]), answerData('att:k1:2026-11-10'), answerData(undefined)]).toEqual([null, null, null]);
});

test('new LMS work rings once, right away by day, in the morning when found at night, or at the chosen time', () => {
  const item = { id: 'x1', kind: 'assignment', title: 'Lab 5', date: '2026-11-14', subjectName: 'Database Systems' };
  const at = (h, settings = {}) => clock(planNews([item], [], settings, new Date(2026, 10, 10, h, 0))[0].at);
  expect([at(10), at(23), at(5), at(10, { lmsTime: '18:00' }), at(19, { lmsTime: '18:00' })]).toEqual(['10 10:00', '11 7:00', '10 7:00', '10 18:00', '11 18:00']);
  expect(planNews([item], [], {}, now)[0]).toMatchObject({ id: 'lms:x1', kind: 'lms', title: 'Lab 5', chip: 'Just posted', place: 'Database Systems' });
  expect(planNews([item], ['x1'], {}, now)).toEqual([]);
});

test('the wake-up alarm says what the day holds', () => {
  const days = planMornings({ subjects: [db] }, now);
  expect(days['2026-11-10']).toEqual({ chip: '1 class today', hours: 'First class 11:00 AM', place: 'Room 204' });
  expect(days['2026-11-11']).toEqual({ chip: 'No classes today' });
});

test('a wake-up alarm rings on its days, or once', () => {
  const wake = (x) => ({ id: 'w', time: '07:00', days: [], name: '', tone: null, on: true, date: '2026-11-11', ...x });
  const at = (w, from = now) => { const d = nextWake(w, from); return d && clock(d); };
  expect(at(wake({ days: ['Tuesday', 'Friday'] }))).toBe('13 7:00');
  expect(at(wake({ days: ['Tuesday'] }))).toBe('17 7:00');
  expect(at(wake({ days: ['Tuesday'], time: '08:30' }))).toBe('10 8:30');
  expect(at(wake())).toBe('11 7:00');
  expect(at(wake(), new Date(2026, 10, 11, 7, 1))).toBe(null);
  const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  expect([week, week.slice(0, 5), week.slice(5), ['Tuesday'], ['Tuesday', 'Friday'], []].map(wakeDays)).toEqual(['Every day', 'Monday to Friday', 'Saturday and Sunday', 'Every Tuesday', 'Tue, Fri', 'Rings once']);
  expect(at(wake({ on: false, days: ['Tuesday'] }))).toBe(null);
  expect(planWakes([wake({ days: ['Sunday', 'Monday'], name: 'Fajr', tone: 'sunrise' })], now)).toEqual([
    expect.objectContaining({ id: 'wake:w', kind: 'wake', title: 'Fajr', tone: 'sunrise', repeat: { hour: 7, minute: 0, days: [1, 2] } }),
  ]);
});

test('wake-up alarms ring with the other alarms off, and stay when a sign-in runs out', async () => {
  const sent = () => JSON.parse(mockPhone.setWakes.mock.calls.at(-1)[0]).map((x) => x.title);
  await saveWake({ id: 'a', time: '07:00', days: ['Monday'], name: 'Early', tone: null, on: true });
  await saveWake({ id: 'b', time: '06:00', days: [], name: 'Once', tone: null, on: true });
  expect(sent().sort()).toEqual(['Early', 'Once']);
  expect(mockPhone.set).not.toHaveBeenCalled();
  await saveWake({ id: 'a', time: '07:00', days: ['Monday'], name: 'Early', tone: null, on: false });
  expect(sent()).toEqual(['Once']);
  await deleteWake('b');
  expect(sent()).toEqual([]);
  await clearAlarms(true);
  expect(mockPhone.clear).toHaveBeenLastCalledWith(true);
  await clearAlarms();
  expect(mockPhone.clear).toHaveBeenLastCalledWith(false);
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
  for (const b of ['flo', ...BUDDIES.map((x) => x.id)]) expect(fs.existsSync(path.join(android, `assets/alarm/faces/${b}.webp`))).toBe(true);
  for (const k of ['wake', ...KINDS.map((x) => x.kind)]) { expect(fs.existsSync(path.join(android, `assets/alarm/${k}.html`))).toBe(true); expect(code('Kind.kt')).toContain(`${k.toUpperCase()}(`); }
});
