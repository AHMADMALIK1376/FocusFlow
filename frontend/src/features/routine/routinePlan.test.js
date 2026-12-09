import { unusedColor, daysLabel, listDays, nextUp, inLabel, weeksDone, removalSummary, colorName, orderDays, ROUTINE_COLORS } from "./routinePlan";

describe("routinePlan", () => {
  it("picks a colour no activity uses yet, and any colour once all are taken", () => {
    const used = ROUTINE_COLORS.slice(1).map((c, i) => ({ id: i, color: c.color }));
    expect(unusedColor(used, () => 0.99)).toBe(ROUTINE_COLORS[0].color);
    const viaDay = [{ color: ROUTINE_COLORS[0].color, dayColors: Object.fromEntries(ROUTINE_COLORS.slice(1).map((c, i) => [`d${i}`, c.color])) }];
    expect(unusedColor(viaDay, () => 0)).toBe(ROUTINE_COLORS[0].color);
    expect(unusedColor([], () => 0)).toBe(ROUTINE_COLORS[0].color);
  });

  it("names days", () => {
    expect(daysLabel(["Mon", "Tue", "Wed", "Thu", "Fri"])).toBe("Weekdays");
    expect(daysLabel(["Sun", "Sat"])).toBe("Weekend");
    expect(daysLabel(["Fri", "Mon"])).toBe("Mon, Fri");
    expect(listDays(["Wed"])).toBe("Wednesday");
    expect(listDays(["Fri", "Mon", "Wed"])).toBe("Monday, Wednesday and Friday");
    expect(orderDays(["Sun", "Mon", "Mon", "Nope"])).toEqual(["Mon", "Sun"]);
    expect(colorName("#22C55E")).toBe("Green");
    expect(colorName("#123456")).toBe("Custom");
  });

  it("finds what is next today", () => {
    const tasks = [{ id: 1, time: "07:00" }, { id: 2, time: "18:30" }, { id: 3, time: "12:00" }];
    expect(nextUp(tasks, 10 * 60 + 51)).toEqual({ task: tasks[2], minutesUntil: 69 });
    expect(nextUp(tasks, 19 * 60)).toBeNull();
    expect(inLabel(99)).toBe("in 1 h 39 m");
    expect(inLabel(120)).toBe("in 2 h");
    expect(inLabel(5)).toBe("in 5 m");
  });

  it("counts the weeks an activity was done", () => {
    const now = new Date(2026, 11, 10); // Thursday
    expect(weeksDone(["2026-12-07", "2026-12-08", "2026-11-30", "2026-10-01"], now)).toBe(2);
    expect(weeksDone([], now)).toBe(0);
  });

  it("says what a removal will do", () => {
    expect(removalSummary({ whole: true, count: 4 })).toMatch(/Every activity \(4\)/);
    expect(removalSummary({ name: "Gym", repeatOn: ["Mon", "Wed", "Fri"], removing: ["Wed"] })).toBe("Gym will be removed from Wednesday. It stays on Monday and Friday.");
    expect(removalSummary({ name: "Gym", repeatOn: ["Mon"], removing: ["Mon"] })).toBe("Gym will be removed completely.");
    expect(removalSummary({ name: "", repeatOn: [], removing: [] })).toBe("Pick an activity to remove.");
    expect(removalSummary({ name: "Gym", repeatOn: ["Mon"], removing: [] })).toBe("Pick the days to remove it from.");
  });
});
