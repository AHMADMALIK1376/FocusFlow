import { daysUntil, countdownLabel, groupExams } from './examsLogic';

const T = new Date('2026-07-01T12:00:00');

test('daysUntil', () => {
  expect(daysUntil('2026-07-04', T)).toBe(3);
  expect(daysUntil('2026-06-29', T)).toBe(-2);
});

test('countdownLabel', () => {
  expect(countdownLabel('2026-07-01', T)).toBe('Today');
  expect(countdownLabel('2026-07-02', T)).toBe('Tomorrow');
  expect(countdownLabel('2026-07-08', T)).toBe('in 7 days');
  expect(countdownLabel('2026-06-30', T)).toBe('Yesterday');
});

test('groupExams', () => {
  const g = groupExams([
    { date: '2026-06-28', isDone: false },
    { date: '2026-07-01', isDone: false },
    { date: '2026-07-05', isDone: false },
    { date: '2026-07-20', isDone: false },
    { date: '2026-07-03', isDone: true },
  ], T);
  expect(g.overdue.length).toBe(1);
  expect(g.today.length).toBe(1);
  expect(g.week.length).toBe(1);
  expect(g.later.length).toBe(1);
  expect(g.done.length).toBe(1);
});

describe("next up, countdown and calendar", () => {
  const { nextUp, countdownParts, monthWeeks, startOf, ymd } = require("./examsLogic");
  const NOW = new Date(2026, 11, 14, 8, 42); // Mon, Dec 14, 8:42
  const X = (id, type, date, time, isDone = false) => ({ id, type, date, time, isDone });

  test("the next exam that has not started, not an assignment or a past one", () => {
    const list = [
      X("hw", "Assignment", "2026-12-14", "23:59"),
      X("past", "Quiz", "2026-12-14", "08:00"),
      X("adms", "Exam", "2026-12-18", "09:00"),
      X("iot", "Quiz", "2026-12-14", "11:00"),
      X("done", "Exam", "2026-12-15", "09:00", true),
    ];
    expect(nextUp(list, NOW)).toEqual({ item: list[3], isExam: true, at: new Date(2026, 11, 14, 11, 0) });
  });

  test("with no exam ahead, the next open deadline", () => {
    const list = [X("old", "Assignment", "2026-12-01", null), X("hw", "Submission", "2026-12-20", "17:00")];
    expect(nextUp(list, NOW)).toEqual({ item: list[1], isExam: false, at: new Date(2026, 11, 20, 17, 0) });
    expect(nextUp([X("old", "Assignment", "2026-12-01", null)], NOW)).toBeNull();
    expect(nextUp([], NOW)).toBeNull();
  });

  test("a deadline already due today, or an exam that has started, is not next; a deadline with no time lasts the day", () => {
    const late = new Date(2026, 11, 14, 18, 0);
    expect(nextUp([X("sub", "Submission", "2026-12-14", "17:00"), X("ex", "Exam", "2026-12-14", "08:00")], late)).toBeNull();
    const allDay = X("hw", "Assignment", "2026-12-14", null);
    expect(nextUp([allDay], late)).toEqual({ item: allDay, isExam: false, at: new Date(2026, 11, 14, 23, 59) });
  });

  test("countdown in days, hours and minutes, never negative", () => {
    expect(countdownParts(startOf(X("a", "Exam", "2026-12-18", "09:00")), NOW)).toEqual({ days: 4, hours: 0, minutes: 18 });
    expect(countdownParts(startOf(X("a", "Exam", "2026-12-14", "11:00")), NOW)).toEqual({ days: 0, hours: 2, minutes: 18 });
    expect(countdownParts(new Date(2020, 0, 1), NOW)).toEqual({ days: 0, hours: 0, minutes: 0 });
  });

  test("monthWeeks starts on a Monday and covers the whole month", () => {
    const weeks = monthWeeks(2026, 11); // December 2026 starts on a Tuesday
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(ymd(weeks[0][0])).toBe("2026-11-30");
    expect(ymd(weeks[weeks.length - 1][6])).toBe("2027-01-03");
    expect(weeks).toHaveLength(5);
    expect(monthWeeks(2027, 1)).toHaveLength(4); // February 2027: Monday the 1st to Sunday the 28th
    expect(monthWeeks(2026, 1)).toHaveLength(5); // February 2026 starts on a Sunday
  });
});
