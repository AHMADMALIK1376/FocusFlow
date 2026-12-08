const { test } = require('node:test');
const assert = require('node:assert/strict');
const { localParts, toMinutes, fmt12, computeDue, attendanceReport, DEFAULT_SETTINGS, isDue, saidLead, overrideFor, classesOn, clashesIn } = require('./reminders');

// Tuesday 2026-10-06 in Pakistan (UTC+5).
const at = (hhmm, date = '2026-10-06') => localParts(new Date(`${date}T${hhmm}:00+05:00`), 'Asia/Karachi');

const CLASSES = [
  { scheduleId: 'cc', subjectId: 'S-CC', name: 'Compiler Construction', day: 'Tuesday', start: '13:15', end: '15:20', room: 'LR26' },
  { scheduleId: 'db', subjectId: 'S-DBL', name: 'ADBMS Lab', day: 'Tuesday', start: '08:00', end: '11:05', room: 'COMP LAB4' },
  { scheduleId: 'ai', subjectId: 'S-AI', name: 'Artificial Intelligence', day: 'Wednesday', start: '09:35', end: '11:05', room: 'LR33' },
];
const ROUTINES = [{ routineId: 'gym', name: 'Gym', time: '18:00', days: ['Tue', 'Thu'] }];
const EXAMS = [
  { id: 'q1', title: 'Quiz 1', type: 'Quiz', date: '2026-10-06', time: '10:00', subjectName: 'AI', location: 'LR33' },
  { id: 'm1', title: 'Midterm', type: 'Exam', date: '2026-10-07', time: '09:00', subjectName: 'IoT' },
];
const ASSIGNMENTS = [
  { id: 'a1', title: 'Lexer assignment', dueDate: '2026-10-06' },
  { id: 'a2', title: 'ER diagram', dueDate: '2026-10-07' },
  { id: 'a3', title: 'Old one', dueDate: '2026-10-01' },
];
const due = (now, extra = {}) =>
  computeDue({ now, settings: DEFAULT_SETTINGS, classes: CLASSES, routines: ROUTINES, exams: EXAMS, assignments: ASSIGNMENTS, ...extra });
const kinds = (list) => list.map((n) => n.kind).sort();

test('localParts converts UTC server time to the user timezone', () => {
  const p = localParts(new Date('2026-10-06T02:00:00Z'), 'Asia/Karachi'); // 07:00 PKT
  assert.deepEqual(p, { date: '2026-10-06', tomorrow: '2026-10-07', weekday: 'Tuesday', minutes: 420 });
  // Late-night UTC rolls into the next local day.
  const q = localParts(new Date('2026-10-06T20:30:00Z'), 'Asia/Karachi'); // 01:30 Wed
  assert.equal(q.date, '2026-10-07');
  assert.equal(q.weekday, 'Wednesday');
  assert.equal(q.minutes, 90);
});

test('localParts tomorrow crosses month and year ends', () => {
  assert.equal(localParts(new Date('2026-10-31T12:00:00+05:00'), 'Asia/Karachi').tomorrow, '2026-11-01');
  assert.equal(localParts(new Date('2026-12-31T12:00:00+05:00'), 'Asia/Karachi').tomorrow, '2027-01-01');
});

test('toMinutes / fmt12', () => {
  assert.equal(toMinutes('13:15'), 795);
  assert.equal(toMinutes('8:05'), 485);
  assert.equal(toMinutes(''), null);
  assert.equal(toMinutes('25:00'), null);
  assert.equal(fmt12('13:15'), '1:15 PM');
  assert.equal(fmt12('00:30'), '12:30 AM');
  assert.equal(fmt12('12:00'), '12:00 PM');
});

test('digest fires at the chosen time with today\'s classes in order, deadlines and routine', () => {
  const list = due(at('07:00'));
  const digest = list.find((n) => n.kind === 'digest');
  assert.ok(digest);
  assert.equal(digest.key, 'digest:2026-10-06');
  const body = digest.body;
  assert.match(body, /Classes today \(2\)/);
  assert.ok(body.indexOf('ADBMS Lab') < body.indexOf('Compiler Construction'), 'sorted by start time');
  assert.match(body, /8:00 AM–11:05 AM {2}ADBMS Lab \(COMP LAB4\)/);
  assert.doesNotMatch(body, /Artificial Intelligence/, 'Wednesday class not in Tuesday digest');
  assert.match(body, /Quiz today at 10:00 AM: Quiz 1/);
  assert.match(body, /Due today: Lexer assignment/);
  assert.match(body, /Exam tomorrow at 9:00 AM: Midterm/);
  assert.match(body, /Due tomorrow: ER diagram/);
  assert.doesNotMatch(body, /Old one/);
  assert.match(body, /Routine: 6:00 PM Gym/);
});

test('digest respects a custom time (6 AM) and is off otherwise', () => {
  const s = { ...DEFAULT_SETTINGS, digestTime: '06:00' };
  assert.ok(computeDue({ now: at('06:00'), settings: s, classes: CLASSES }).some((n) => n.kind === 'digest'));
  assert.ok(!computeDue({ now: at('05:59'), settings: s, classes: CLASSES }).some((n) => n.kind === 'digest'), 'not before the chosen time');
  assert.ok(!computeDue({ now: at('10:01'), settings: s, classes: CLASSES }).some((n) => n.kind === 'digest'), 'not hours later');
  const off = { ...s, digestEnabled: false };
  assert.ok(!computeDue({ now: at('06:00'), settings: off, classes: CLASSES }).some((n) => n.kind === 'digest'));
});

test('digest on a day with no classes says so', () => {
  const sunday = localParts(new Date('2026-10-04T07:00:00+05:00'), 'Asia/Karachi');
  const d = computeDue({ now: sunday, settings: DEFAULT_SETTINGS, classes: CLASSES }).find((n) => n.kind === 'digest');
  assert.match(d.body, /No classes today/);
});

test('class reminder exactly 1 hour before start', () => {
  const list = due(at('12:15')).filter((n) => n.kind === 'class');
  assert.deepEqual(kinds(list), ['class']);
  assert.equal(list[0].key, 'class:cc:2026-10-06');
  assert.equal(list[0].title, 'Compiler Construction in 1 hour');
  assert.equal(list[0].body, '1:15 PM–3:20 PM · Room LR26');
  assert.equal(due(at('12:14')).filter((n) => n.kind === 'class').length, 0, 'not early');
});

test('a class reminder is still sent late, until the class starts, and says the real minutes left', () => {
  const cls = (hhmm) => due(at(hhmm)).filter((n) => n.kind === 'class');
  assert.equal(cls('12:19')[0].title, 'Compiler Construction in 1 hour', 'a few minutes late still reads as planned');
  assert.equal(cls('12:25')[0].title, 'Compiler Construction in 50 minutes');
  assert.equal(cls('12:55')[0].title, 'Compiler Construction in 20 minutes');
  assert.match(cls('12:55')[0].view.sub, /Starts in 20 minutes/);
  assert.equal(cls('13:14')[0].title, 'Compiler Construction in 1 minute');
  assert.equal(cls('13:15').length, 0, 'never once the class has started');
  assert.equal(cls('13:30').length, 0);
});

test('server asleep for 0, 10, 40 and 70 minutes: reminders catch up while they still matter', () => {
  const classTitles = (hhmm) => due(at(hhmm)).filter((n) => n.kind === 'class').map((n) => n.title);
  // CC starts 13:15, reminder planned 12:15. The server wakes at:
  assert.deepEqual(classTitles('12:15'), ['Compiler Construction in 1 hour']);        // 0 minutes late
  assert.deepEqual(classTitles('12:25'), ['Compiler Construction in 50 minutes']);    // 10 late
  assert.deepEqual(classTitles('12:55'), ['Compiler Construction in 20 minutes']);    // 40 late
  assert.deepEqual(classTitles('13:25'), []);                                          // 70 late: the class began, nothing to say
});

test('questions and the morning summary stay due for a few hours, then stop', () => {
  const att = (hhmm) => due(at(hhmm)).filter((n) => n.kind === 'attendance' && n.data.subjectId === 'S-CC').length;
  assert.equal(att('15:20'), 1);
  assert.equal(att('18:00'), 1, 'asleep through the afternoon: still worth asking');
  assert.equal(att('19:21'), 0, 'not after 4 hours');
  assert.equal(due(at('10:30')).filter((n) => n.kind === 'digest').length, 1);
  assert.equal(due(at('11:01')).filter((n) => n.kind === 'digest').length, 0);
});

test('isDue and saidLead basics', () => {
  assert.equal(isDue(100, 100), true);
  assert.equal(isDue(99, 100), false);
  assert.equal(isDue(104, 100), true);
  assert.equal(isDue(105, 100), false, 'default window is 5 minutes');
  assert.equal(isDue(159, 100, 60), true);
  assert.equal(isDue(160, 100, 60), false, 'a longer window ends where the event starts');
  assert.equal(isDue(101, null), false);
  assert.equal(saidLead(735, 795, 60), 60);
  assert.equal(saidLead(738, 795, 60), 60);
  assert.equal(saidLead(745, 795, 60), 50);
  assert.equal(saidLead(795, 795, 60), 0);
});

test('custom lead time (30 min) and wording', () => {
  const s = { ...DEFAULT_SETTINGS, leadMinutes: 30 };
  const list = computeDue({ now: at('12:45'), settings: s, classes: CLASSES });
  assert.equal(list[0].title, 'Compiler Construction in 30 minutes');
  const two = computeDue({ now: at('11:15'), settings: { ...s, leadMinutes: 120 }, classes: CLASSES });
  assert.equal(two[0].title, 'Compiler Construction in 2 hours');
});

test('attendance prompt at class end, carries subject + date, skipped if already marked', () => {
  const list = due(at('15:20'));
  const att = list.find((n) => n.kind === 'attendance');
  assert.ok(att);
  assert.equal(att.key, 'att:cc:2026-10-06');
  assert.equal(att.title, 'Did you attend Compiler Construction?');
  assert.deepEqual(att.data, { subjectId: 'S-CC', subjectName: 'Compiler Construction', date: '2026-10-06' });
  assert.ok(!due(at('15:20'), { markedSubjectIds: new Set(['S-CC']) }).some((n) => n.kind === 'attendance'));
});

test('lab ending at 11:05 gets its own prompt', () => {
  const att = due(at('11:05')).filter((n) => n.kind === 'attendance');
  assert.equal(att.length, 1);
  assert.equal(att[0].data.subjectId, 'S-DBL');
});

test('exam reminder 1 hour before a timed exam; untimed ones only in the digest', () => {
  const list = due(at('09:00'));
  const exam = list.find((n) => n.kind === 'exam');
  assert.equal(exam.title, 'Quiz in 1 hour: Quiz 1');
  assert.equal(exam.body, '10:00 AM · AI · LR33');
  const untimed = computeDue({ now: at('09:00'), settings: DEFAULT_SETTINGS, exams: [{ ...EXAMS[0], time: null }] });
  assert.equal(untimed.filter((n) => n.kind !== 'digest').length, 0);
});

test('routine reminder before the activity, only on its days', () => {
  assert.equal(due(at('17:00')).find((n) => n.kind === 'routine').title, 'Gym in 1 hour');
  const wed = localParts(new Date('2026-10-07T17:00:00+05:00'), 'Asia/Karachi');
  assert.ok(!due(wed).some((n) => n.kind === 'routine'));
});

test('each reminder type can be switched off', () => {
  const off = { ...DEFAULT_SETTINGS, classReminders: false, attendancePrompts: false, deadlineReminders: false, routineReminders: false, quizFollowups: false, submitPrompts: false, digestEnabled: false };
  for (const t of ['12:15', '15:20', '09:00', '17:00']) {
    assert.equal(computeDue({ now: at(t), settings: off, classes: CLASSES, routines: ROUTINES, exams: EXAMS }).length, 0, t);
  }
  const d = computeDue({ now: at('07:00'), settings: { ...off, digestEnabled: true }, classes: CLASSES, routines: ROUTINES, exams: EXAMS, assignments: ASSIGNMENTS })[0];
  assert.doesNotMatch(d.body, /Quiz|Due|Routine/);
});

test('keys are unique per item per day so nothing is sent twice', () => {
  const keys = [];
  for (let m = 0; m < 24 * 60; m++) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    for (const n of due(at(`${hh}:${mm}`))) keys.push(n.key);
  }
  const unique = new Set(keys);
  // Every reminder appears in up to CATCH_UP_MINUTES consecutive ticks…
  assert.ok(keys.length > unique.size);
  // …but there are exactly these distinct ones for Tuesday:
  assert.deepEqual([...unique].sort(), [
    'att:cc:2026-10-06', 'att:db:2026-10-06',
    'checkin:2026-10-07', // asked on Tuesday evening, about Wednesday
    'class:cc:2026-10-06', 'class:db:2026-10-06',
    'digest:2026-10-06', 'exam:q1:2026-10-06', 'quiz:q1:2026-10-06', 'routine:gym:2026-10-06',
    'submit:a:a1:2026-10-06',
  ]);
});

test('attendanceReport lists every subject with counts and percentage', () => {
  const txt = attendanceReport(
    [
      { name: 'Compiler Construction', present: 3, late: 0, absent: 1, percentage: 75 },
      { name: 'AI', present: 1, late: 1, absent: 2, percentage: 50 },
      { name: 'IoT', present: 0, late: 0, absent: 0, percentage: null },
    ],
    { status: 'Present', subjectName: 'Compiler Construction' }
  );
  const lines = txt.split('\n');
  assert.equal(lines[0], 'Marked Present for Compiler Construction.');
  assert.equal(lines[1], 'Overall: 5/8 classes (63%)');
  assert.equal(lines[2], '• Compiler Construction: 3 attended, 1 missed — 75%');
  assert.equal(lines[3], '• AI: 2 attended, 2 missed — 50% (below 75%)');
  assert.equal(lines.length, 4, 'subjects with no records are left out');
  assert.equal(attendanceReport([]), 'No attendance recorded yet.');
});

// ── Follow-ups and per-subject overrides ────────────────────────────────

test('per-subject "remind before" overrides the global lead (0 = at start time)', () => {
  const classes = [
    { ...CLASSES[0], remindBefore: 15 },                 // CC 13:15 → 13:00
    { ...CLASSES[1], remindBefore: 0 },                  // lab 08:00 → 08:00
  ];
  const at1300 = computeDue({ now: at('13:00'), settings: DEFAULT_SETTINGS, classes }).filter((n) => n.kind === 'class');
  assert.deepEqual(at1300.map((n) => n.title), ['Compiler Construction in 15 minutes']);
  assert.ok(!computeDue({ now: at('12:15'), settings: DEFAULT_SETTINGS, classes }).some((n) => n.kind === 'class'), 'global 1h no longer used');
  assert.equal(computeDue({ now: at('08:00'), settings: DEFAULT_SETTINGS, classes }).find((n) => n.kind === 'class').title, 'ADBMS Lab now');
  // Blank/null override falls back to the setting.
  const fallback = computeDue({ now: at('12:15'), settings: DEFAULT_SETTINGS, classes: [{ ...CLASSES[0], remindBefore: null }] }).filter((n) => n.kind === 'class');
  assert.equal(fallback[0].title, 'Compiler Construction in 1 hour');
});

test('attendance question delay: global setting, then per-subject override', () => {
  const s = { ...DEFAULT_SETTINGS, attendanceDelay: 10 };
  assert.ok(!computeDue({ now: at('15:20'), settings: s, classes: CLASSES }).some((n) => n.kind === 'attendance'));
  assert.equal(computeDue({ now: at('15:30'), settings: s, classes: CLASSES }).filter((n) => n.kind === 'attendance').length, 1);
  const own = [{ ...CLASSES[0], attendanceAfter: 0 }];
  assert.equal(computeDue({ now: at('15:20'), settings: s, classes: own }).filter((n) => n.kind === 'attendance').length, 1, 'subject says right away');
  const later = [{ ...CLASSES[0], attendanceAfter: 30 }];
  assert.equal(computeDue({ now: at('15:50'), settings: DEFAULT_SETTINGS, classes: later }).filter((n) => n.kind === 'attendance').length, 1);
});

test('"did you submit?" 3 hours before a timed hand-in from the Exams page', () => {
  const exams = [{ id: 'p1', title: 'IoT Project', type: 'Project', date: '2026-10-06', time: '17:00', subjectName: 'IoT' }];
  const list = computeDue({ now: at('14:00'), settings: DEFAULT_SETTINGS, exams });
  assert.equal(list.length, 1);
  assert.deepEqual(
    { key: list[0].key, kind: list[0].kind, title: list[0].title, body: list[0].body, data: list[0].data },
    { key: 'submit:e:p1:2026-10-06', kind: 'submit', title: 'Did you submit IoT Project?', body: 'Project · IoT · due today at 5:00 PM.', data: { source: 'exam', itemId: 'p1', title: 'IoT Project' } }
  );
  assert.equal(computeDue({ now: at('13:59'), settings: DEFAULT_SETTINGS, exams }).length, 0);
});

test('hand-ins with only a date are due 23:59; assignment-board cards included', () => {
  const list = computeDue({ now: at('20:59'), settings: DEFAULT_SETTINGS, assignments: ASSIGNMENTS });
  assert.deepEqual(list.map((n) => n.key), ['submit:a:a1:2026-10-06']);
  assert.equal(list[0].body, 'Assignment · due today at 11:59 PM.');
  assert.equal(list[0].url, '/projects');
});

test('submit prompt crosses midnight (due tomorrow 01:00 → asked today 22:00)', () => {
  const exams = [{ id: 's1', title: 'Lab report', type: 'Submission', date: '2026-10-07', time: '01:00' }];
  const list = computeDue({ now: at('22:00'), settings: DEFAULT_SETTINGS, exams });
  assert.equal(list[0].title, 'Did you submit Lab report?');
  assert.match(list[0].body, /due tomorrow at 1:00 AM/);
  assert.equal(list[0].key, 'submit:e:s1:2026-10-07');
});

test('custom submit lead and switch-off; quizzes never get "did you submit?"', () => {
  const exams = [{ id: 'p1', title: 'P', type: 'Assignment', date: '2026-10-06', time: '17:00' }, { id: 'q', title: 'Q', type: 'Quiz', date: '2026-10-06', time: '17:00' }];
  const s = { ...DEFAULT_SETTINGS, submitLead: 60 };
  assert.deepEqual(computeDue({ now: at('16:00'), settings: s, exams }).filter((n) => n.kind === 'submit').map((n) => n.title), ['Did you submit P?']);
  assert.equal(computeDue({ now: at('14:00'), settings: { ...DEFAULT_SETTINGS, submitPrompts: false }, exams }).filter((n) => n.kind === 'submit').length, 0);
});

test('quiz marks question 20 min after the quiz ends (default length 60 min)', () => {
  const list = computeDue({ now: at('11:20'), settings: DEFAULT_SETTINGS, exams: EXAMS });
  const q = list.find((n) => n.kind === 'quiz');
  assert.ok(q);
  assert.equal(q.key, 'quiz:q1:2026-10-06');
  assert.equal(q.title, 'How did Quiz 1 go?');
  assert.deepEqual(q.data, { examId: 'q1', title: 'Quiz 1', type: 'Quiz', subjectId: null, date: '2026-10-06' });
  assert.ok(!computeDue({ now: at('11:19'), settings: DEFAULT_SETTINGS, exams: EXAMS }).some((n) => n.kind === 'quiz'));
});

test('quiz length and follow-up delay are respected; tests and exams too', () => {
  const exams = [
    { id: 'q', title: 'Q', type: 'Quiz', date: '2026-10-06', time: '10:00', duration: 30 },   // ends 10:30
    { id: 'm', title: 'Mid', type: 'Exam', date: '2026-10-06', time: '09:00', duration: 90 }, // ends 10:30
    { id: 't', title: 'T', type: 'Test', date: '2026-10-06', time: '10:10', duration: 20 },   // ends 10:30
    { id: 'a', title: 'A', type: 'Assignment', date: '2026-10-06', time: '10:00' },           // not assessed
  ];
  const s = { ...DEFAULT_SETTINGS, quizFollowupDelay: 5 };
  assert.deepEqual(computeDue({ now: at('10:35'), settings: s, exams }).filter((n) => n.kind === 'quiz').map((n) => n.data.examId).sort(), ['m', 'q', 't']);
  assert.equal(computeDue({ now: at('10:35'), settings: { ...s, quizFollowups: false }, exams }).filter((n) => n.kind === 'quiz').length, 0);
});

test('overrideFor finds the override covering a date, and exam_period outranks holiday on an overlapping day', () => {
  const overrides = [
    { startDate: '2026-10-01', endDate: '2026-10-05', kind: 'holiday', label: 'Eid' },
    { startDate: '2026-10-06', endDate: '2026-10-10', kind: 'exam_period', label: 'Midterms' },
  ];
  assert.equal(overrideFor(overrides, '2026-10-03').label, 'Eid');
  assert.equal(overrideFor(overrides, '2026-10-06').kind, 'exam_period');
  assert.equal(overrideFor(overrides, '2026-10-11'), null);
});

test('a holiday override silences class reminders and attendance prompts, and shows in the digest', () => {
  const overrides = [{ startDate: '2026-10-06', endDate: '2026-10-06', kind: 'holiday', label: 'Iqbal Day' }];
  const list = due(at('07:00'), { overrides });
  assert.ok(!list.some((n) => n.kind === 'class'));
  assert.ok(!list.some((n) => n.kind === 'attendance'));
  const digest = list.find((n) => n.kind === 'digest');
  assert.ok(digest.body.startsWith('Iqbal Day.'));
  assert.deepEqual(digest.view.override, { kind: 'holiday', label: 'Iqbal Day', follows: null });
  assert.deepEqual(digest.view.classes, []);
  // And at class-end time, still nothing — there were no real classes today.
  assert.ok(!due(at('15:20'), { overrides }).some((n) => n.kind === 'attendance'));
});

test('a no_class override behaves like a holiday; an empty label falls back to a generic one', () => {
  const overrides = [{ startDate: '2026-10-06', endDate: '2026-10-06', kind: 'no_class', label: '' }];
  const digest = due(at('07:00'), { overrides }).find((n) => n.kind === 'digest');
  assert.ok(digest.body.startsWith('No classes.'));
});

test('an exam_period override silences the regular class-attendance prompt and asks about the paper instead', () => {
  const overrides = [{ startDate: '2026-10-06', endDate: '2026-10-12', kind: 'exam_period', label: 'Midterms' }];
  const exams = [{
    id: 'p1', title: 'Compiler Construction Paper', type: 'Exam', date: '2026-10-06', time: '14:00',
    duration: 60, subjectId: 'S-CC', subjectName: 'Compiler Construction', location: 'LR26',
  }];
  // The regular "did you attend [class]?" never fires during the exam period, paper or not.
  const noPaper = computeDue({ now: at('15:20'), settings: DEFAULT_SETTINGS, classes: CLASSES, overrides, exams: [] });
  assert.ok(!noPaper.some((n) => n.kind === 'attendance'));
  // A paper-attendance prompt fires `attendanceDelay` minutes after the exam ends (14:00+60=15:00),
  // carries the subject (so it lands in the normal attendance records the same way) plus the exam.
  const list = computeDue({ now: at('15:00'), settings: DEFAULT_SETTINGS, classes: CLASSES, overrides, exams });
  const att = list.find((n) => n.kind === 'attendance');
  assert.ok(att);
  assert.equal(att.key, 'att:exam:p1:2026-10-06');
  assert.equal(att.title, 'Did you sit Compiler Construction Paper?');
  assert.deepEqual(att.data, { subjectId: 'S-CC', subjectName: 'Compiler Construction', date: '2026-10-06', examId: 'p1', examTitle: 'Compiler Construction Paper' });
  // Already marked that subject today → no duplicate prompt.
  assert.ok(!computeDue({
    now: at('15:00'), settings: DEFAULT_SETTINGS, classes: CLASSES, overrides, exams, markedSubjectIds: new Set(['S-CC']),
  }).some((n) => n.kind === 'attendance'));
});

test('a day inside the paper period with no paper is simply quiet', () => {
  // The owner's own case: papers run 30 Nov to 8 Dec, so there are no classes on any day
  // in between — including the days with no paper scheduled. Wednesday 2 December has
  // Artificial Intelligence on the timetable (09:35–11:05) and no exam.
  const overrides = [{ startDate: '2026-11-30', endDate: '2026-12-08', kind: 'exam_period', label: 'Midterms' }];
  const onGapDay = (hhmm) => computeDue({ now: at(hhmm, '2026-12-02'), settings: DEFAULT_SETTINGS, classes: CLASSES, overrides, exams: [] });

  assert.ok(!onGapDay('08:35').some((n) => n.kind === 'class'));      // no "class starts in an hour"
  assert.ok(!onGapDay('11:05').some((n) => n.kind === 'attendance')); // no "did you attend?"
  // The morning email says what the day is instead of listing a class that is not happening.
  const digest = onGapDay('07:00').find((n) => n.kind === 'digest');
  assert.ok(digest.body.startsWith('Midterms — no regular classes today.'));
  assert.deepEqual(digest.view.classes, []);
  // The whole range behaves the same way, first day and last day included.
  for (const day of ['2026-11-30', '2026-12-05', '2026-12-08']) {
    const list = computeDue({ now: at('11:05', day), settings: DEFAULT_SETTINGS, classes: CLASSES, overrides, exams: [] });
    assert.ok(!list.some((n) => n.kind === 'attendance' || n.kind === 'class'), `${day} should be quiet`);
  }
  // The day after it ends, the timetable is back: Wednesday 9 December asks about AI again.
  const after = computeDue({ now: at('11:05', '2026-12-09'), settings: DEFAULT_SETTINGS, classes: CLASSES, overrides, exams: [] });
  assert.equal(after.filter((n) => n.kind === 'attendance').length, 1);
});

test('an exam with no linked subject gets no paper-attendance prompt (nothing to attach it to)', () => {
  const overrides = [{ startDate: '2026-10-06', endDate: '2026-10-06', kind: 'exam_period', label: 'Midterms' }];
  const exams = [{ id: 'p2', title: 'General Studies Paper', type: 'Exam', date: '2026-10-06', time: '14:00', duration: 60, location: 'LR26' }];
  const list = computeDue({ now: at('15:00'), settings: DEFAULT_SETTINGS, classes: CLASSES, overrides, exams });
  assert.ok(!list.some((n) => n.kind === 'attendance'));
});

test('the evening check-in asks the night before a class day, once, at the chosen time', () => {
  // Tuesday evening; Wednesday has Artificial Intelligence on the timetable.
  const list = due(at('21:00'));
  const checkin = list.find((n) => n.kind === 'checkin');
  assert.ok(checkin);
  assert.equal(checkin.key, 'checkin:2026-10-07');
  assert.equal(checkin.title, 'Anything different about tomorrow?');
  assert.match(checkin.body, /Wednesday has 1 class on your timetable/);
  assert.deepEqual(checkin.data, { date: '2026-10-07' });
  // Not before its time.
  assert.ok(!due(at('20:59')).some((n) => n.kind === 'checkin'));
});

test('the check-in stays quiet when tomorrow has no classes, is already marked, or it is switched off', () => {
  // Friday evening: Saturday has nothing on this timetable, so there is nothing to ask about.
  assert.ok(!due(at('21:00', '2026-10-09')).some((n) => n.kind === 'checkin'));
  // Tomorrow is already marked as papers — asking again would be noise.
  const overrides = [{ startDate: '2026-10-07', endDate: '2026-10-09', kind: 'exam_period', label: 'Midterms' }];
  assert.ok(!due(at('21:00'), { overrides }).some((n) => n.kind === 'checkin'));
  // Switched off in settings.
  assert.ok(!computeDue({ now: at('21:00'), settings: { ...DEFAULT_SETTINGS, checkinEnabled: false }, classes: CLASSES }).some((n) => n.kind === 'checkin'));
});

test('the check-in time is configurable and the question stops being useful at midnight', () => {
  const s = { ...DEFAULT_SETTINGS, checkinTime: '23:30' };
  const ask = (hhmm, date) => computeDue({ now: at(hhmm, date), settings: s, classes: CLASSES }).filter((n) => n.kind === 'checkin');
  assert.equal(ask('23:30')[0].key, 'checkin:2026-10-07');
  // Past midnight the day has rolled over, so the late catch-up never asks about the wrong day.
  assert.equal(ask('00:10', '2026-10-07').length, 0);
});

test('with no override covering today, behaviour is exactly the pre-override default', () => {
  // Spelled out rather than compared against another call with the same defaults, which
  // would pass even if overrides silenced everything.
  assert.deepEqual(due(at('15:20')).map((n) => n.kind).sort(), ['attendance']);
  // An override for other days must not touch today, in either direction.
  const elsewhere = [
    { startDate: '2026-10-01', endDate: '2026-10-05', kind: 'holiday', label: 'Last week' },
    { startDate: '2026-10-07', endDate: '2026-10-20', kind: 'exam_period', label: 'Next week' },
  ];
  assert.deepEqual(due(at('15:20'), { overrides: elsewhere }).map((n) => n.kind).sort(), ['attendance']);
  // 12:15 is an hour before Compiler Construction starts: its class reminder, the lab's
  // attendance question and the quiz-marks question are all still live.
  assert.deepEqual(due(at('12:15')).map((n) => n.kind).sort(), ['attendance', 'class', 'quiz']);
  assert.deepEqual(due(at('12:15'), { overrides: elsewhere }).map((n) => n.kind).sort(), ['attendance', 'class', 'quiz']);
});

test('without the overrides table the check-in is not asked, since the answer would have nowhere to go', () => {
  assert.ok(due(at('21:00')).some((n) => n.kind === 'checkin'));
  assert.ok(!due(at('21:00'), { overridesReady: false }).some((n) => n.kind === 'checkin'));
  // Everything else still behaves exactly as it did before any of this existed.
  assert.deepEqual(due(at('15:20'), { overridesReady: false }).map((n) => n.kind).sort(), ['attendance']);
});

// ── Substitute days: a weekend running a lost weekday's timetable ──────────────────
// The owner's university: a holiday kills a weekday, so the classes move to a weekend
// day at the same times. Saturday 10 October runs Tuesday's timetable here, because
// Tuesday is the day this fixture has classes on.
const SATURDAY = '2026-10-10';
const runsTuesday = [{ startDate: SATURDAY, endDate: SATURDAY, kind: 'substitute_day', followsWeekday: 'Tuesday', label: 'Monday classes moved' }];
const onSaturday = (hhmm, overrides = runsTuesday) =>
  computeDue({ now: at(hhmm, SATURDAY), settings: DEFAULT_SETTINGS, classes: CLASSES, overrides });

test('a substitute day runs the other weekday\'s classes, not the real day\'s', () => {
  // Saturday has no classes of its own: without the substitution nothing is asked about
  // (the morning digest still goes out, as it does on any free day).
  const plain = computeDue({ now: at('08:00', SATURDAY), settings: DEFAULT_SETTINGS, classes: CLASSES });
  assert.deepEqual(plain.filter((n) => n.kind === 'class' || n.kind === 'attendance'), []);
  assert.match(plain.find((n) => n.kind === 'digest').body, /No classes today\./);
  // With it, the lab that normally runs on Tuesday is reminded about at its usual time.
  const soon = onSaturday('07:00').find((n) => n.kind === 'class');
  assert.ok(soon);
  assert.equal(soon.title, 'ADBMS Lab in 1 hour');
  assert.equal(soon.key, `class:db:${SATURDAY}`); // keyed by the real date, so it cannot
                                                  // collide with the actual Tuesday
});

test('attendance is asked for on the substitute day, for the classes that really ran', () => {
  const asked = onSaturday('11:05').filter((n) => n.kind === 'attendance');
  assert.deepEqual(asked.map((n) => n.data.subjectName), ['ADBMS Lab']);
  assert.equal(asked[0].data.date, SATURDAY);
  assert.equal(asked[0].key, `att:db:${SATURDAY}`);
  // And the one marked already is not asked about twice.
  assert.equal(onSaturday('11:05').filter((n) => n.kind === 'attendance' && n.data.subjectId === 'S-DBL').length, 1);
});

test('the morning email says whose timetable the day is running', () => {
  const digest = onSaturday('07:00').find((n) => n.kind === 'digest');
  assert.ok(digest.body.startsWith("Running Tuesday's classes today (2):"));
  assert.match(digest.body, /ADBMS Lab/);
  assert.match(digest.view.sub, /Running Tuesday's timetable today — 2 classes\./);
  assert.equal(digest.view.override.follows, 'Tuesday');
  assert.equal(digest.view.classes.length, 2); // the classes are listed, unlike a day off
});

test('a substitute day is not a day off, and outranks a range someone marked earlier', () => {
  // A holiday range covering the same Saturday: the deliberate single-date substitution
  // wins, because it says classes DO happen.
  const both = [
    { startDate: '2026-10-05', endDate: '2026-10-12', kind: 'holiday', label: 'Mid-term break' },
    ...runsTuesday,
  ];
  assert.equal(overrideFor(both, SATURDAY).kind, 'substitute_day');
  assert.ok(onSaturday('07:00', both).some((n) => n.kind === 'class'));
  assert.ok(onSaturday('11:05', both).some((n) => n.kind === 'attendance'));
});

test('a substitute day pointing at a weekday with no classes is simply quiet', () => {
  const quiet = [{ startDate: SATURDAY, endDate: SATURDAY, kind: 'substitute_day', followsWeekday: 'Friday' }];
  const list = onSaturday('07:00', quiet);
  assert.ok(!list.some((n) => n.kind === 'class' || n.kind === 'attendance'));
  assert.match(list.find((n) => n.kind === 'digest').body, /Running Friday's timetable today — but there are no classes on it\./);
});

test('a substitution with no weekday on it changes nothing', () => {
  // Rather than silently inventing a day: the column is empty, so the real weekday stands.
  const broken = [{ startDate: SATURDAY, endDate: SATURDAY, kind: 'substitute_day', followsWeekday: null }];
  assert.deepEqual(onSaturday('08:00', broken).filter((n) => n.kind === 'class' || n.kind === 'attendance'), []);
});

// ── A single teacher moving their own class ───────────────────────────────────────
// On a swapped Saturday running Tuesday's timetable, one teacher says "not Saturday,
// Sunday" — and Sunday is already running another weekday's classes, so it can clash.
const SUNDAY = '2026-10-11';

test('a class moved off a date is not asked about on that date', () => {
  const moves = [{ scheduleId: 'cc', fromDate: '2026-10-06', toDate: SUNDAY }];
  const left = classesOn(CLASSES, { date: '2026-10-06', weekday: 'Tuesday', moves });
  assert.deepEqual(left.map((c) => c.scheduleId), ['db']); // Compiler Construction has gone
  // And nothing is asked about it at its old end time.
  const list = computeDue({ now: at('15:20'), settings: DEFAULT_SETTINGS, classes: CLASSES, moves });
  assert.ok(!list.some((n) => n.kind === 'attendance' && n.data.subjectId === 'S-CC'));
});

test('a class moved onto a date arrives there, at its new time', () => {
  const moves = [{ scheduleId: 'cc', fromDate: '2026-10-06', toDate: SUNDAY, startTime: '10:00', endTime: '12:00', note: 'Sir moved it' }];
  const landed = classesOn(CLASSES, { date: SUNDAY, weekday: 'Sunday', moves });
  assert.deepEqual(landed.map((c) => [c.scheduleId, c.start, c.end]), [['cc', '10:00', '12:00']]);
  assert.equal(landed[0].movedFrom, '2026-10-06');
  // The attendance question follows it to the new date and time.
  const asked = computeDue({ now: at('12:00', SUNDAY), settings: DEFAULT_SETTINGS, classes: CLASSES, moves })
    .filter((n) => n.kind === 'attendance');
  assert.deepEqual(asked.map((n) => n.data.subjectName), ['Compiler Construction']);
  assert.equal(asked[0].data.date, SUNDAY);
});

test('a move with no new date is a class called off for that date only', () => {
  const moves = [{ scheduleId: 'cc', fromDate: '2026-10-06', toDate: null }];
  assert.deepEqual(classesOn(CLASSES, { date: '2026-10-06', weekday: 'Tuesday', moves }).map((c) => c.scheduleId), ['db']);
  // The following Tuesday is untouched — a move is for one date, not for ever.
  assert.deepEqual(classesOn(CLASSES, { date: '2026-10-13', weekday: 'Tuesday', moves }).map((c) => c.scheduleId).sort(), ['cc', 'db']);
});

test('a move onto the same date is a time change', () => {
  const moves = [{ scheduleId: 'cc', fromDate: '2026-10-06', toDate: '2026-10-06', startTime: '16:00', endTime: '17:30' }];
  const today = classesOn(CLASSES, { date: '2026-10-06', weekday: 'Tuesday', moves });
  assert.deepEqual(today.map((c) => [c.scheduleId, c.start]), [['db', '08:00'], ['cc', '16:00']]);
});

test('a move whose timetable slot has since been deleted is ignored, not crashed on', () => {
  const moves = [{ scheduleId: 'gone', fromDate: '2026-10-06', toDate: SUNDAY }];
  assert.deepEqual(classesOn(CLASSES, { date: SUNDAY, weekday: 'Sunday', moves }), []);
});

test('two classes at the same time are reported as a clash', () => {
  const overlap = [
    { scheduleId: 'a', name: 'Compiler Construction', start: '10:00', end: '12:00' },
    { scheduleId: 'b', name: 'Artificial Intelligence', start: '11:00', end: '13:00' },
    { scheduleId: 'c', name: 'ADBMS Lab', start: '13:00', end: '14:00' },
  ];
  const found = clashesIn(overlap);
  assert.equal(found.length, 1);
  assert.deepEqual(found[0].map((c) => c.scheduleId), ['a', 'b']);
  // Back to back is not a clash: one ends exactly as the other starts.
  assert.deepEqual(clashesIn([overlap[1], overlap[2]]), []);
  // A class with no times cannot be judged, so it is left alone rather than guessed at.
  assert.deepEqual(clashesIn([{ scheduleId: 'x', start: null, end: null }, overlap[0]]), []);
});

test('the morning email calls out a clash a move has caused', () => {
  // Sunday already runs Tuesday's timetable, and a teacher moves Compiler Construction
  // onto it at a time that lands on top of the lab.
  const overrides = [{ startDate: SUNDAY, endDate: SUNDAY, kind: 'substitute_day', followsWeekday: 'Tuesday' }];
  const moves = [{ scheduleId: 'cc', fromDate: '2026-10-06', toDate: SUNDAY, startTime: '09:00', endTime: '10:30' }];
  const digest = computeDue({ now: at('07:00', SUNDAY), settings: DEFAULT_SETTINGS, classes: CLASSES, overrides, moves })
    .find((n) => n.kind === 'digest');
  assert.match(digest.body, /Clash: .* and .* overlap \(/);
  assert.equal(digest.view.clashes.length, 1);
  assert.deepEqual([digest.view.clashes[0].a, digest.view.clashes[0].b].sort(), ['ADBMS Lab', 'Compiler Construction']);
});

test('no moves means the timetable behaves exactly as before', () => {
  assert.deepEqual(
    classesOn(CLASSES, { date: '2026-10-06', weekday: 'Tuesday' }).map((c) => c.scheduleId),
    ['db', 'cc']
  );
  assert.deepEqual(due(at('15:20')).map((n) => n.kind).sort(), ['attendance']);
});
