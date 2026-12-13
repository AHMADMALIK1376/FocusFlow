import { weekPlan, gapLabel, toMin } from "./weekPlan";

const S = (id, schedule, extra = {}) => ({ id, code: id, name: id, color: "#E86562", schedule, ...extra });
const THU_1040 = new Date(2026, 11, 10, 10, 40); // a Thursday

test("Monday to Friday always, weekend days only with classes", () => {
  expect(weekPlan([], THU_1040).map((d) => d.day)).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]);
  const sat = weekPlan([S("a", [{ day: "Saturday", start: "09:00", end: "10:00" }])], THU_1040);
  expect(sat.map((d) => d.day)).toContain("Saturday");
  expect(sat.map((d) => d.day)).not.toContain("Sunday");
});

test("classes come in time order with the free time between them", () => {
  const plan = weekPlan([
    S("late", [{ day: "Monday", start: "13:15", end: "16:10" }]),
    S("early", [{ day: "Monday", start: "08:00", end: "09:15" }]),
    S("next", [{ day: "Monday", start: "09:20", end: "10:45" }]),
  ], THU_1040);
  const mon = plan[0];
  expect(mon.count).toBe(3);
  expect(mon.items.map((x) => (x.kind === "gap" ? `gap ${x.minutes}` : x.subject.id))).toEqual(["early", "next", "gap 150", "late"]);
});

test("today is marked, and the class on now", () => {
  const plan = weekPlan([S("lab", [{ day: "Thursday", start: "09:30", end: "12:25" }]), S("later", [{ day: "Thursday", start: "13:15", end: "14:30" }])], THU_1040);
  const thu = plan.find((d) => d.day === "Thursday");
  expect(thu.isToday).toBe(true);
  expect(plan.filter((d) => d.isToday)).toHaveLength(1);
  const classes = thu.items.filter((x) => x.kind === "class");
  expect(classes.map((x) => x.isNow)).toEqual([true, false]);
});

test("slots with no start or an unknown day are left out; overlaps make no gap", () => {
  const plan = weekPlan([
    S("a", [{ day: "Tuesday", start: "", end: "" }, { day: "Funday", start: "08:00" }, { day: "Tuesday", start: "08:00", end: "11:00" }]),
    S("b", [{ day: "Tuesday", start: "10:00", end: "10:30" }]),
    S("c", [{ day: "Tuesday", start: "11:10", end: "12:00" }]),
  ], THU_1040);
  const tue = plan[1];
  expect(tue.count).toBe(3);
  expect(tue.items.filter((x) => x.kind === "gap")).toHaveLength(0); // 11:00 to 11:10 is under 15 minutes
});

test("gapLabel and toMin", () => {
  expect([gapLabel(45), gapLabel(60), gapLabel(80)]).toEqual(["45m", "1h", "1h 20m"]);
  expect([toMin("8:05"), toMin("13:15"), toMin(""), toMin(null)]).toEqual([485, 795, null, null]);
});

test("a class with no end time counts as an hour long", () => {
  const plan = weekPlan([
    S("noend", [{ day: "Thursday", start: "10:00" }]),
    S("after", [{ day: "Thursday", start: "11:30", end: "12:30" }]),
  ], THU_1040);
  const thu = plan.find((d) => d.day === "Thursday");
  expect(thu.items[0].isNow).toBe(true); // 10:40 is inside 10:00-11:00
  expect(thu.items[1]).toEqual({ kind: "gap", minutes: 30 });
});
