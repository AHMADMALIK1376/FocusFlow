import { deadlineSkyline, keyOf, RANGE } from "./deadlineSkyline";

const now = new Date(2026, 10, 10, 9);

test("a tile for every day of the range, back to front, with each day's items in the order of the legend", () => {
  const s = deadlineSkyline([{ id: 1, date: "2026-11-12", type: "Quiz" }, { id: 2, date: "2026-11-12", type: "Exam" }, { id: 3, date: "2027-08-01", type: "Exam" }], now, RANGE.narrow);
  expect(s.cells).toHaveLength(12 * 7);
  expect(s.cells.find((c) => keyOf(c.date) === "2026-11-12").list.map((x) => x.id)).toEqual([2, 1]);
  expect(s.counts).toEqual({ Exam: 1, Quiz: 1 }); // one is outside the range
  expect(s.cells.filter((c) => c.isToday).map((c) => keyOf(c.date))).toEqual(["2026-11-10"]);
  s.cells.reduce((a, b) => { expect(a.w + a.d).toBeLessThanOrEqual(b.w + b.d); return b; });
});
