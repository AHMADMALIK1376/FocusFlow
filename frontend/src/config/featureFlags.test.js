import { DISABLED_FEATURES, isFeatureEnabled } from "./featureFlags";

test("v1 keeps notes, goals, timetrack and finance off", () => {
  expect(isFeatureEnabled("notes")).toBe(false);
  expect(isFeatureEnabled("goals")).toBe(false);
  expect(isFeatureEnabled("timetrack")).toBe(false);
  expect(isFeatureEnabled("finance")).toBe(false);
});

test("habits, kanban and the core v1 features stay on", () => {
  expect(isFeatureEnabled("habits")).toBe(true);
  expect(isFeatureEnabled("kanban")).toBe(true);
  expect(isFeatureEnabled("attendance")).toBe(true);
  expect(isFeatureEnabled("something-nobody-disabled")).toBe(true);
});

test("DISABLED_FEATURES is exactly the agreed v1 list", () => {
  expect([...DISABLED_FEATURES].sort()).toEqual(["finance", "goals", "notes", "timetrack"]);
});
