import { migratePreferences, sanitizeFocusGoal, DEFAULT_FOCUS_GOAL } from "./migrate";

describe("the Deep Flow daily goal preference", () => {
  it("defaults to 2 hours for a new student, an old v1 save and a v3 save without it", () => {
    expect(DEFAULT_FOCUS_GOAL).toBe(120);
    expect(migratePreferences(null).focusGoalMinutes).toBe(120);
    expect(migratePreferences({ profile: { displayName: "Old" } }).focusGoalMinutes).toBe(120);
    const { focusGoalMinutes, ...v3 } = migratePreferences(null);
    expect(migratePreferences(v3).focusGoalMinutes).toBe(120);
  });
  it("keeps a saved goal", () => {
    expect(migratePreferences({ ...migratePreferences(null), focusGoalMinutes: 180 }).focusGoalMinutes).toBe(180);
  });
  it("only accepts whole minutes from 15 minutes to 12 hours", () => {
    expect([sanitizeFocusGoal(15), sanitizeFocusGoal(720), sanitizeFocusGoal("90"), sanitizeFocusGoal(59.6)]).toEqual([15, 720, 90, 60]);
    [0, 14, 721, -5, "abc", null, undefined, Infinity].forEach((bad) => expect(sanitizeFocusGoal(bad)).toBe(120));
  });
});
