import { termWindow, classesToRecover, neighbourDay, MIN_TERM_WEEKS } from "./skylineRules";

const weeks = (n, ...on) => Array.from({ length: n }, (_, i) => on.includes(i));

describe("termWindow", () => {
  test("no classes shows the whole year", () => {
    expect(termWindow(weeks(53))).toEqual({ start: 0, end: 53 });
  });
  test("runs from one week before the first class to one week after the last", () => {
    const on = Array.from({ length: 16 }, (_, i) => 30 + i); // weeks 30..45
    expect(termWindow(weeks(53, ...on))).toEqual({ start: 29, end: 47 });
  });
  test("a short run is widened to the minimum, and stays inside the year", () => {
    const w = termWindow(weeks(53, 20, 21));
    expect(w.end - w.start).toBe(MIN_TERM_WEEKS);
    expect(w.start).toBeLessThanOrEqual(19);
    expect(w.end).toBeGreaterThanOrEqual(23);
    const edge = termWindow(weeks(53, 0));
    expect(edge.start).toBe(0);
    expect(edge.end - edge.start).toBe(MIN_TERM_WEEKS);
    const late = termWindow(weeks(53, 52));
    expect(late.end).toBe(53);
    expect(late.end - late.start).toBe(MIN_TERM_WEEKS);
  });
});

describe("classesToRecover", () => {
  test("counts the classes needed to get back to 75%", () => {
    // 5 of 7 held = 71%. Attending 4 more: 9 of 11 = 81.8%; 3 more: 8 of 10 = 80%; 1 more: 6 of 8 = 75%.
    expect(classesToRecover({ present: 5, late: 0, absent: 2 })).toBe(1);
    // 3 of 7 = 43%. Needs n with (3+n)/(7+n) >= .75 -> n >= 9.
    expect(classesToRecover({ present: 2, late: 1, absent: 4 })).toBe(9);
  });
  test("late counts as attended", () => {
    expect(classesToRecover({ present: 4, late: 1, absent: 2 })).toBe(1);
  });
  test("nothing to recover when at or above the line, or with no classes", () => {
    expect(classesToRecover({ present: 3, late: 0, absent: 1 })).toBeNull();
    expect(classesToRecover({ present: 0, late: 0, absent: 0 })).toBeNull();
    expect(classesToRecover(null)).toBeNull();
    expect(classesToRecover({ present: 1, absent: 5 }, 100)).toBeNull();
  });
  test("the answer really does reach the line, and one fewer does not", () => {
    for (const [p, a] of [[10, 6], [3, 9], [20, 11], [0, 4]]) {
      const n = classesToRecover({ present: p, absent: a });
      expect(((p + n) * 100) >= 75 * (p + a + n)).toBe(true);
      expect(((p + n - 1) * 100) >= 75 * (p + a + n - 1)).toBe(false);
    }
  });
});

describe("neighbourDay", () => {
  const keys = ["2026-10-06", "2026-10-08", "2026-10-13"];
  test("steps to the next and previous class day", () => {
    expect(neighbourDay(keys, "2026-10-08", 1)).toBe("2026-10-13");
    expect(neighbourDay(keys, "2026-10-08", -1)).toBe("2026-10-06");
  });
  test("works from a day that has no classes", () => {
    expect(neighbourDay(keys, "2026-10-09", 1)).toBe("2026-10-13");
    expect(neighbourDay(keys, "2026-10-09", -1)).toBe("2026-10-08");
  });
  test("null at either end", () => {
    expect(neighbourDay(keys, "2026-10-13", 1)).toBeNull();
    expect(neighbourDay(keys, "2026-10-06", -1)).toBeNull();
    expect(neighbourDay([], "2026-10-06", 1)).toBeNull();
  });
});
