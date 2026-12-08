import { WIDGETS, WIDGET_BY_ID, ALL_WIDGET_IDS } from "./registry";

test("v1-disabled widgets are not in WIDGETS, so they cannot be switched on from WidgetManager", () => {
  const ids = WIDGETS.map((w) => w.id);
  expect(ids).not.toContain("notes");
  expect(ids).not.toContain("goalsx");
  expect(ids).not.toContain("timetrack");
  expect(ids).not.toContain("finance");
});

test("widgets kept on for v1 (habits, kanban) and the original widgets are untouched", () => {
  const ids = WIDGETS.map((w) => w.id);
  ["habits", "kanban", "goals", "uniCalendar", "dailyTimetable", "academic", "focus", "metrics"].forEach(
    (id) => expect(ids).toContain(id)
  );
});

test("WIDGET_BY_ID and ALL_WIDGET_IDS are derived from the same filtered list, so a saved dashboard that still has an old enabled flag for a disabled widget finds nothing to render", () => {
  expect(WIDGET_BY_ID.notes).toBeUndefined();
  expect(WIDGET_BY_ID.finance).toBeUndefined();
  expect(ALL_WIDGET_IDS).not.toContain("timetrack");
  expect(ALL_WIDGET_IDS).toEqual(WIDGETS.map((w) => w.id));
});
