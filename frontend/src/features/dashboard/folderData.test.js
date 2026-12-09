import {
  creditDots, MAX_CREDIT_DOTS, attendanceFor, toneFor, attendanceCycle, routineItems, ringColours, ringSlices,
  routineTimeline, untilLabel, upcomingExams, daysLeftLabel, openAssignments, dueLabel,
} from './folderData';

// A Wednesday, 7:21 PM local time.
const NOW = new Date(2026, 11, 9, 19, 21);
const NOW_MIN = 19 * 60 + 21;

describe('creditDots', () => {
  it('is one dot per whole credit hour', () => {
    expect([creditDots(3), creditDots('4'), creditDots(1), creditDots(2.6)]).toEqual([3, 4, 1, 3]);
  });
  it('is none for a missing, zero or nonsense value', () => {
    expect([creditDots(null), creditDots(undefined), creditDots(0), creditDots(-2), creditDots('abc')]).toEqual([0, 0, 0, 0, 0]);
  });
  it('never draws more than the cap', () => {
    expect(creditDots(40)).toBe(MAX_CREDIT_DOTS);
  });
});

describe('attendanceFor', () => {
  const subjects = [
    { id: 'a', name: 'Database Systems', percentage: 93.6, isAtRisk: false },
    { id: 'b', name: 'Operating Systems', percentage: 65, isAtRisk: true },
    { id: 'c', name: 'Software Engineering', percentage: null, isAtRisk: false },
  ];
  it('matches by subject id first', () => {
    expect(attendanceFor(subjects, { subjectId: 'b', subject: 'Database Systems' })).toEqual({ percentage: 65, isAtRisk: true });
  });
  it('falls back to the name, ignoring case and spaces', () => {
    expect(attendanceFor(subjects, { subject: '  database systems ' })).toEqual({ percentage: 94, isAtRisk: false });
  });
  it('is null when the subject is unknown or has no records yet', () => {
    expect(attendanceFor(subjects, { subjectId: 'zz', subject: 'Physics' })).toBeNull();
    expect(attendanceFor(subjects, { subjectId: 'c' })).toBeNull();
    expect(attendanceFor(null, { subjectId: 'a' })).toBeNull();
    expect(attendanceFor(subjects, {})).toBeNull();
  });
});

describe('toneFor', () => {
  it('rotates so neighbouring rows differ', () => {
    expect([0, 1, 2, 3].map((i) => toneFor(i, false))).toEqual(['coral', 'info', 'sage', 'coral']);
  });
  it('is solid red for a subject at risk, whatever its place', () => {
    expect(toneFor(1, true)).toBe('danger');
  });
});

describe('attendanceCycle', () => {
  it('keeps only subjects with a percentage, rounded', () => {
    expect(attendanceCycle([{ id: 'a', name: 'DB', percentage: 91.4 }, { id: 'b', name: 'OS', percentage: null }]))
      .toEqual([{ id: 'a', name: 'DB', percentage: 91, isAtRisk: false }]);
    expect(attendanceCycle(undefined)).toEqual([]);
  });
});

describe('routineItems', () => {
  const routines = [
    { id: 'gym', activity: 'Gym', time: '21:00', repeatOn: ['Wed'], dayColors: { Wed: '#f97316' }, completedDays: [] },
    { id: 'lunch', activity: 'Lunch', time: '19:26', repeatOn: ['Wed', 'Thu'], dayColors: {}, completedDays: ['2026-12-09'] },
    { id: 'run', activity: 'Run', time: '06:00', repeatOn: ['Thu'] },
  ];
  it("keeps today's items, by time, with today's colour and whether today is ticked", () => {
    expect(routineItems(routines, NOW)).toEqual([
      { id: 'lunch', activity: 'Lunch', time: '19:26', color: null, done: true },
      { id: 'gym', activity: 'Gym', time: '21:00', color: '#f97316', done: false },
    ]);
  });
  it('is empty with no routines', () => {
    expect(routineItems(undefined, NOW)).toEqual([]);
  });
});

describe('ringColours', () => {
  const FB = ['f0', 'f1', 'f2'];
  it("keeps each item's own colour when they differ, filling gaps from the fallbacks", () => {
    expect(ringColours([{ color: 'a' }, { color: null }, { color: 'b' }], FB)).toEqual(['a', 'f1', 'b']);
  });
  it('rotates the fallbacks when every item has the same colour, or none', () => {
    expect(ringColours([{ color: 'x' }, { color: 'x' }, { color: 'x' }, { color: 'x' }], FB)).toEqual(['f0', 'f1', 'f2', 'f0']);
    expect(ringColours([{}, {}], FB)).toEqual(['f0', 'f1']);
  });
  it('lets a single item keep its colour', () => {
    expect(ringColours([{ color: 'x' }], FB)).toEqual(['x']);
    expect(ringColours(undefined, FB)).toEqual([]);
  });
});

describe('ringSlices', () => {
  it('splits the circle evenly, one slice per item', () => {
    const s = ringSlices([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]);
    expect(s.map((x) => [x.start, x.length])).toEqual([[0, 0.25], [0.25, 0.25], [0.5, 0.25], [0.75, 0.25]]);
  });
  it('is a whole circle for one item and nothing for none', () => {
    expect(ringSlices([{ id: 1 }])[0]).toMatchObject({ start: 0, length: 1 });
    expect(ringSlices([])).toEqual([]);
  });
});

describe('routineTimeline', () => {
  const items = [
    { id: 'early', time: '08:00', done: false },
    { id: 'gym', time: '21:00', done: false },
    { id: 'lunch', time: '19:35', done: false },
    { id: 'walk', time: '20:00', done: true },
    { id: 'untimed', time: '', done: false },
  ];
  it('puts the nearest item still to come first and flags it when it is 20 minutes away or less', () => {
    const t = routineTimeline(items, NOW_MIN);
    expect(t.map((x) => x.id)).toEqual(['lunch', 'gym', 'early', 'walk', 'untimed']);
    expect(t[0]).toMatchObject({ minutesUntil: 14, soon: true });
    expect(t[1]).toMatchObject({ minutesUntil: 99, soon: false });
  });
  it('treats exactly 20 minutes as soon and 21 as not', () => {
    expect(routineTimeline([{ id: 'x', time: '19:41' }], NOW_MIN)[0].soon).toBe(true);
    expect(routineTimeline([{ id: 'x', time: '19:42' }], NOW_MIN)[0].soon).toBe(false);
  });
  it('does not flag an item already done, even if it is close', () => {
    expect(routineTimeline([{ id: 'x', time: '19:30', done: true }], NOW_MIN)[0].soon).toBe(false);
  });
});

describe('untilLabel', () => {
  it('reads naturally', () => {
    expect([untilLabel(5), untilLabel(60), untilLabel(70), untilLabel(0), untilLabel(null)]).toEqual(['in 5 min', 'in 1 h', 'in 1 h 10 min', 'Now', '']);
  });
});

describe('upcomingExams', () => {
  const exams = [
    { id: 'old', date: '2026-12-01', isDone: false },
    { id: 'mid', date: '2026-12-14', isDone: false },
    { id: 'quiz', date: '2026-12-10', isDone: false },
    { id: 'done', date: '2026-12-11', isDone: true },
    { id: 'today', date: '2026-12-09', isDone: false, time: '15:00' },
    { id: 'later', date: '2026-12-30', isDone: false },
  ];
  it('keeps exams still to come, soonest first, with days left, up to the limit', () => {
    expect(upcomingExams(exams, NOW).map((e) => [e.id, e.daysLeft])).toEqual([['today', 0], ['quiz', 1], ['mid', 5]]);
  });
  it('is empty with no exams', () => {
    expect(upcomingExams(null, NOW)).toEqual([]);
  });
  it('puts real exams ahead of plain deadlines, and falls back to deadlines when there is no exam', () => {
    const mixed = [
      { id: 'd1', date: '2026-12-10', type: 'deadline' },
      { id: 'q', date: '2026-12-12', type: 'quiz' },
      { id: 'm', date: '2026-12-20', type: 'exam' },
    ];
    expect(upcomingExams(mixed, NOW).map((e) => e.id)).toEqual(['q', 'm']);
    expect(upcomingExams([mixed[0]], NOW).map((e) => e.id)).toEqual(['d1']);
  });
  it('labels the days left', () => {
    expect([daysLeftLabel(0), daysLeftLabel(1), daysLeftLabel(9)]).toEqual(['Today', '1 day', '9 days']);
  });
});

describe('openAssignments', () => {
  const tasks = [
    { id: 'nodate', title: 'Read', completed: false, date: null },
    { id: 'done', title: 'Form', completed: true, date: '2026-12-10' },
    { id: 'soon', title: 'Report', completed: false, date: '2026-12-10T00:00:00.000Z' },
    { id: 'late', title: 'Slides', completed: false, date: '2026-12-12' },
    { id: 'over', title: 'Lab', completed: false, date: '2026-12-07' },
  ];
  it('keeps what is not done, overdue and soonest first, undated last', () => {
    expect(openAssignments(tasks, NOW).map((t) => [t.id, t.daysLeft])).toEqual([['over', -2], ['soon', 1], ['late', 3], ['nodate', null]]);
  });
  it('treats a malformed due date as no date, so the order stays stable', () => {
    const out = openAssignments([{ id: 'bad', completed: false, date: 'soon' }, { id: 'ok', completed: false, date: '2026-12-10' }], NOW);
    expect(out.map((t) => [t.id, t.daysLeft])).toEqual([['ok', 1], ['bad', null]]);
  });
  it('stops at the limit', () => {
    expect(openAssignments(tasks, NOW, 2)).toHaveLength(2);
  });
  it('labels the due date', () => {
    expect([dueLabel(-1), dueLabel(0), dueLabel(1), dueLabel(4), dueLabel(null)]).toEqual(['Overdue', 'Due today', 'Due tomorrow', 'Due in 4 days', '']);
  });
});
