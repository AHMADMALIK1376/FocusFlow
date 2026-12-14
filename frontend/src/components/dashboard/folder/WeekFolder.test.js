import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import WeekFolder, { attendanceById, weekLine } from "./WeekFolder";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }), { virtual: true });
jest.mock("../../../features/subjects/useSubjects", () => ({ useSubjects: () => ({ subjects: global.__subjects() }) }));

const SUBJECTS = [
  { id: "s1", code: "CSC467", name: "Internet of Things", color: "#E86562", instructor: "Mr. Hamza Ali", creditHours: 2,
    schedule: [{ day: "Monday", start: "09:30", end: "10:45", room: "LR14" }, { day: "Thursday", start: "08:00", end: "09:15", room: "LR14" }] },
  { id: "s2", code: "CSC332L", name: "Database Lab", color: "#2563EB", instructor: "Ms. Zill E Huma Minhas", creditHours: 1,
    schedule: [{ day: "Monday", start: "13:15", end: "16:10", room: "COMP LAB4" }] },
];
const SUMMARY = { subjects: [{ id: "s1", present: 9, late: 1, absent: 2, percentage: 83 }, { id: "s2", present: 4, late: 0, absent: 0, percentage: 100 }] };
const THU = new Date(2026, 11, 10, 8, 30);

beforeEach(() => { global.__subjects = () => SUBJECTS; mockNavigate.mockClear(); });

test("a tube per weekday with a bead per class; today is ringed; the line under it", () => {
  render(<WeekFolder attendanceSummary={SUMMARY} now={THU} />);
  const f = screen.getByTestId("week-folder");
  expect(f).toHaveTextContent("YOUR WEEK");
  expect(f).toHaveTextContent("2 subjects · 3 cr");
  expect(within(screen.getByTestId("tube-Monday")).getAllByRole("button")).toHaveLength(2);
  expect(within(screen.getByTestId("tube-Tuesday")).queryAllByRole("button")).toHaveLength(0);
  expect(screen.getByTestId("tube-Thursday")).toHaveClass("ring-2");
  expect(f).toHaveTextContent("3 classes · Mon is busiest");
});

test("pointing at a bead pops up the subject's teacher, room, times and attendance; clicking opens it", () => {
  render(<WeekFolder attendanceSummary={SUMMARY} now={THU} />);
  const bead = screen.getByRole("button", { name: /CSC467 Internet of Things, Thursday 8:00/ });
  fireEvent.mouseEnter(bead);
  const pop = screen.getByRole("tooltip");
  expect(pop).toHaveTextContent("Mr. Hamza Ali");
  expect(pop).toHaveTextContent("LR14");
  expect(pop).toHaveTextContent("Mon 9:30");
  expect(pop).toHaveTextContent("10 of 12 classes attended");
  expect(pop).toHaveTextContent("83%");
  fireEvent.keyDown(bead, { key: "Escape" });
  expect(screen.queryByRole("tooltip")).toBeNull();
  fireEvent.click(bead);
  expect(mockNavigate).toHaveBeenCalledWith("/subjects/s1");
});

test("with no subjects it says how to start", () => {
  global.__subjects = () => [];
  render(<WeekFolder attendanceSummary={null} now={THU} />);
  expect(screen.getByTestId("week-folder")).toHaveTextContent("Add your subjects to see your week here.");
});

test("helpers", () => {
  expect(attendanceById(SUMMARY).s1).toEqual({ attended: 10, total: 12, pct: 83 });
  expect(attendanceById(null)).toEqual({});
  expect(weekLine([{ day: "Monday", count: 0 }, { day: "Tuesday", count: 0 }])).toBe("No classes this week");
  expect(weekLine([{ day: "Monday", count: 2 }, { day: "Tuesday", count: 2 }, { day: "Friday", count: 1 }])).toBe("5 classes · Mon is busiest");
});
