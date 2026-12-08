import { NAV_ITEMS } from "./navItems";

test("v1-disabled features never reach the nav (desktop sidebar or mobile tab bar)", () => {
  const ids = NAV_ITEMS.map((i) => i.id);
  expect(ids).not.toContain("notes");
  expect(ids).not.toContain("goalsx");
  expect(ids).not.toContain("timetrack");
  expect(ids).not.toContain("finance");
});

test("the core v1 pages and the features kept on for v1 are all still there", () => {
  const ids = NAV_ITEMS.map((i) => i.id);
  [
    "dashboard", "subjects", "grades", "exams", "flashcards",
    "deepwork", "routine", "attendance", "habits", "kanban",
  ].forEach((id) => expect(ids).toContain(id));
  expect(ids).toHaveLength(10);
});
