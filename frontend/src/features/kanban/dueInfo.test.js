import { dueInfo, isOverdue } from "./dueInfo";

const TODAY = new Date(2026, 11, 14, 15, 30); // Mon, Dec 14

test("overdue, today, tomorrow, soon and later", () => {
  expect(dueInfo("2026-10-30", false, TODAY)).toEqual({ tone: "overdue", text: "Overdue since Oct 30" });
  expect(dueInfo("2026-12-14", false, TODAY)).toEqual({ tone: "soon", text: "Due today" });
  expect(dueInfo("2026-12-15", false, TODAY)).toEqual({ tone: "soon", text: "Due tomorrow" });
  expect(dueInfo("2026-12-16", false, TODAY)).toEqual({ tone: "soon", text: "Due Wed, Dec 16" });
  expect(dueInfo("2026-12-17", false, TODAY).tone).toBe("soon");
  expect(dueInfo("2026-12-21", false, TODAY)).toEqual({ tone: "later", text: "Due Mon, Dec 21" });
});

test("a done task just shows its date, never overdue", () => {
  expect(dueInfo("2026-10-30", true, TODAY)).toEqual({ tone: "done", text: "Oct 30" });
  expect(isOverdue({ dueDate: "2026-10-30" }, true, TODAY)).toBe(false);
  expect(isOverdue({ dueDate: "2026-10-30" }, false, TODAY)).toBe(true);
});

test("no date, or a broken one, gives nothing", () => {
  expect(dueInfo(null, false, TODAY)).toBeNull();
  expect(dueInfo("", false, TODAY)).toBeNull();
  expect(dueInfo("soon", false, TODAY)).toBeNull();
  expect(isOverdue({}, false, TODAY)).toBe(false);
});
