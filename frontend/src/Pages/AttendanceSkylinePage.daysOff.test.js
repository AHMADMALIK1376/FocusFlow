import { daysOff, DAY_OFF_LABEL } from "./AttendanceSkylinePage";

jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../services/api", () => ({ subjectAttendanceAPI: {}, calendarOverrideAPI: {}, examAPI: {} }));

const MIDTERMS = { id: "o1", kind: "exam_period", label: "Midterms", startDate: "2026-11-30", endDate: "2026-12-08" };
const IQBAL = { id: "o2", kind: "holiday", label: "Iqbal Day", startDate: "2026-11-09", endDate: "2026-11-09" };

test("every day of a marked range is covered, both ends included", () => {
  const map = daysOff([MIDTERMS], []);
  expect(Object.keys(map)).toHaveLength(9);
  expect(map["2026-11-30"].kind).toBe("exam_period");  // first day
  expect(map["2026-12-08"].kind).toBe("exam_period");  // last day
  expect(map["2026-12-04"].label).toBe("Midterms");    // a day in the middle
  expect(map["2026-12-09"]).toBeUndefined();           // the day after is back to normal
  expect(map["2026-11-29"]).toBeUndefined();           // and the day before was too
});

test("a range crosses the end of a month without losing a day", () => {
  const map = daysOff([{ kind: "holiday", label: "Winter break", startDate: "2026-12-30", endDate: "2027-01-02" }], []);
  expect(Object.keys(map).sort()).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
});

test("a day with no name of its own falls back to plain words", () => {
  const map = daysOff([{ kind: "no_class", label: "", startDate: "2026-11-09", endDate: "2026-11-09" }], []);
  expect(map["2026-11-09"].label).toBe(DAY_OFF_LABEL.no_class);
});

test("the papers sat that day are listed, and only on paper days", () => {
  const exams = [
    { id: "e1", title: "Compiler Construction", date: "2026-12-01" },
    { id: "e2", title: "Artificial Intelligence", date: "2026-12-01" },
    { id: "e3", title: "Database Systems", date: "2026-12-03" },
    { id: "e4", title: "Something in another term", date: "2026-06-01" },
  ];
  const map = daysOff([MIDTERMS, IQBAL], exams);
  expect(map["2026-12-01"].papers).toEqual(["Compiler Construction", "Artificial Intelligence"]);
  expect(map["2026-12-03"].papers).toEqual(["Database Systems"]);
  // A day inside the paper period with no paper is still a day off, just an empty one.
  expect(map["2026-12-02"].papers).toEqual([]);
  // A holiday never collects papers, and an exam outside any marked range is ignored.
  expect(map["2026-11-09"].papers).toEqual([]);
  expect(map["2026-06-01"]).toBeUndefined();
});

test("where ranges overlap, the paper period wins — same rule as the server", () => {
  const map = daysOff([
    { kind: "holiday", label: "Public holiday", startDate: "2026-12-01", endDate: "2026-12-03" },
    MIDTERMS,
  ], [{ id: "e1", title: "Compiler Construction", date: "2026-12-01" }]);
  expect(map["2026-12-01"].kind).toBe("exam_period");
  expect(map["2026-12-01"].papers).toEqual(["Compiler Construction"]);
});

test("rubbish in the list is skipped rather than throwing", () => {
  expect(daysOff([null, {}, { kind: "holiday", startDate: "2026-11-09" }], [])).toEqual({});
  expect(daysOff(undefined, undefined)).toEqual({});
  expect(daysOff([IQBAL], [null, {}])["2026-11-09"].papers).toEqual([]);
});

// ── Swapped days: a weekend running a lost weekday's timetable ────────────────────
const SWAP = { id: "o3", kind: "substitute_day", label: "Monday classes moved", followsWeekday: "Monday", startDate: "2026-10-10", endDate: "2026-10-10" };

test("a swapped day carries the weekday whose classes it runs", () => {
  const map = daysOff([SWAP], []);
  expect(map["2026-10-10"].kind).toBe("substitute_day");
  expect(map["2026-10-10"].followsWeekday).toBe("Monday");
  expect(map["2026-10-11"]).toBeUndefined(); // one date only
});

test("a swapped day beats a range marked off over the same date", () => {
  // The university called the week off, then put Monday's classes on the Saturday.
  const map = daysOff([{ kind: "holiday", label: "Mid-term break", startDate: "2026-10-05", endDate: "2026-10-12" }, SWAP], []);
  expect(map["2026-10-10"].kind).toBe("substitute_day");
  expect(map["2026-10-10"].followsWeekday).toBe("Monday");
  // The rest of the marked week is still a holiday.
  expect(map["2026-10-09"].kind).toBe("holiday");
});

test("the other kinds carry no weekday", () => {
  expect(daysOff([IQBAL], [])["2026-11-09"].followsWeekday).toBeNull();
  expect(daysOff([MIDTERMS], [])["2026-12-01"].followsWeekday).toBeNull();
});
