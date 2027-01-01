import { slabLayout, towerFaces, VIEWS, weeksInView, yearOfDays } from "./skylineYear";

const now = new Date(2026, 10, 10, 9);
const rows = { "2026-10-08": { present: 2, late: 1, absent: 0, classes: [] }, "2026-10-09": { present: 0, late: 0, absent: 1, classes: [] }, "2026-12-01": { present: 1, late: 0, absent: 0, classes: [] } };

test("a year has every day once, and nothing from the future counts", () => {
  const y = yearOfDays(rows, {}, 2026, now);
  expect(y.cells).toHaveLength(365);
  expect(y.stats).toMatchObject({ total: 3, classDayCount: 2, busiest: { attended: 3 }, longest: { len: 1 }, current: { len: 0 } });
  expect(y.cells.find((c) => c.key === "2026-12-01")).toMatchObject({ isFuture: true, hasClass: false, sub: "Upcoming" });
  expect(y.cells.find((c) => c.key === "2026-10-09").sub).toBe("0 classes attended · 1 missed");
});

test("part of a year starts at week 0 and names its first month", () => {
  const y = yearOfDays(rows, {}, 2026, now);
  const v = weeksInView(y, { start: 40, end: 48 });
  expect(Math.min(...v.cells.map((c) => c.w))).toBe(0);
  expect(v.ticks[0]).toEqual({ w: 0, label: "Oct" });
  expect(v.maxTowerH).toBe(3 * 18 + 3.5);
});

test.each(Object.keys(VIEWS))("every tower stays inside the picture from the %s camera", (key) => {
  const y = yearOfDays(rows, {}, 2026, now);
  const v = weeksInView(y, { start: 0, end: y.weeks });
  const { width, height, oX, oY } = slabLayout(VIEWS[key], y.weeks, v.maxTowerH);
  for (const c of v.cells) for (const face of Object.values(towerFaces(c, VIEWS[key], oX, oY))) for (const [px, py] of face) {
    expect(px >= 0 && px <= width && py >= 0 && py <= height).toBe(true);
  }
});
