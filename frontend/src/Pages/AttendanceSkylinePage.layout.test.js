import React from "react";
import { render, screen, waitFor, fireEvent, within, act } from "@testing-library/react";
import AttendanceSkylinePage from "./AttendanceSkylinePage";

// Pinned to the end of 2026: the chart only draws days that have already happened. Left on the real clock, these fail in a new year.
jest.useFakeTimers("modern").setSystemTime(new Date(2026, 11, 26, 12));

jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../features/account/useAccountYears", () => ({ useAccountYears: () => [new Date().getFullYear()] }));
jest.mock("../services/api", () => ({
  authAPI: { getMe: jest.fn() },
  subjectAttendanceAPI: { getAllForUser: jest.fn(), getOverview: jest.fn() },
  calendarOverrideAPI: { getAll: jest.fn(() => Promise.resolve([])) },
  examAPI: { getAll: jest.fn(() => Promise.resolve([])) },
  classMoveAPI: { getAll: jest.fn(() => Promise.resolve([])) },
  subjectAPI: { getAll: jest.fn(() => Promise.resolve([])) },
}));
const { subjectAttendanceAPI } = require("../services/api");

const Y = new Date().getFullYear();
const rec = (date, classes) => ({
  date, present: classes.filter((c) => c.status === "Present").length, late: 0,
  absent: classes.filter((c) => c.status === "Absent").length, excused: 0, total: classes.length, percentage: 0, classes,
});
const cls = (name, status) => ({ subjectId: name, name, code: name, status });

const OVERVIEW = {
  atRiskBelow: 75, overallPercentage: 70,
  subjects: [
    { id: "a", name: "Calculus", color: "#aaa", present: 5, late: 0, absent: 2, percentage: 71, isAtRisk: true },
    { id: "b", name: "Physics", color: "#bbb", present: 9, late: 0, absent: 0, percentage: 100, isAtRisk: false },
  ],
};

beforeEach(() => {
  subjectAttendanceAPI.getOverview.mockResolvedValue(OVERVIEW);
  subjectAttendanceAPI.getAllForUser.mockResolvedValue([
    rec(`${Y}-01-15`, [cls("Calculus", "Present")]),
    rec(`${Y}-02-12`, [cls("Calculus", "Present"), cls("Physics", "Present"), cls("Chemistry", "Absent")]),
    rec(`${Y}-02-19`, [cls("Physics", "Present")]),
  ]);
  Element.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 600, height: 300, right: 600, bottom: 300 }; };
});

async function renderPage() {
  const view = render(<AttendanceSkylinePage />);
  await waitFor(() => expect(view.container.querySelector("[data-key]")).not.toBeNull());
  await screen.findByTestId("needs-attention");
  return view;
}
const towerCount = (view) => view.container.querySelectorAll("svg[role='img'] [data-key]").length;

test("the Selected day folder opens on the busiest day with its classes", async () => {
  await renderPage();
  const folder = screen.getByTestId("selected-day");
  expect(within(folder).getByText(/the busiest day of/i)).toBeInTheDocument();
  expect(within(folder).getByText("Calculus")).toBeInTheDocument();
  expect(within(folder).getByText("Chemistry")).toBeInTheDocument();
  expect(within(folder).getByText("Missed")).toBeInTheDocument();
});

test("clicking a tower picks that day, and the arrows step between class days", async () => {
  const view = await renderPage();
  const jan15 = Array.from(view.container.querySelectorAll("svg[role='img'] [data-key]")).find((g) => {
    fireEvent.click(g);
    return /^Thu, Jan 15|^Jan 15/.test(screen.getByTestId("selected-day").querySelector("p").textContent);
  });
  expect(jan15).toBeTruthy();
  const folder = screen.getByTestId("selected-day");
  expect(within(folder).queryByText(/the busiest day of/i)).toBeNull();
  expect(screen.getByRole("button", { name: /previous class day/i })).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(screen.getByRole("button", { name: /next class day/i }));
  expect(within(folder).getByText(/the busiest day of/i)).toBeInTheDocument(); // Feb 12 is the busiest
  fireEvent.click(screen.getByRole("button", { name: /next class day/i }));
  expect(screen.getByRole("button", { name: /next class day/i })).toHaveAttribute("aria-disabled", "true"); // Feb 19 is the last
  expect(within(folder).getByText("Physics")).toBeInTheDocument();
});

test("Term shows only the weeks with classes, Full year shows all of them", async () => {
  const view = await renderPage();
  const term = towerCount(view);
  expect(screen.getByRole("radio", { name: "Term" })).toHaveAttribute("aria-checked", "true");
  fireEvent.click(screen.getByRole("radio", { name: "Full year" }));
  expect(towerCount(view)).toBeGreaterThan(term);
  expect(towerCount(view)).toBeGreaterThanOrEqual(360);
  expect(term).toBeLessThan(120);
  expect(screen.getByTestId("term-outline").style.width).toBe("100%");
  fireEvent.click(screen.getByRole("radio", { name: "Term" }));
  expect(towerCount(view)).toBe(term);
  expect(screen.getByTestId("term-outline").style.width).not.toBe("100%");
});

test("Needs attention names the subject and how many classes win it back", async () => {
  await renderPage();
  const box = screen.getByTestId("needs-attention");
  expect(within(box).getByText("Calculus")).toBeInTheDocument();
  expect(within(box).getByText(/71% now, below the 75% you need\. Attend the next 1 in a row to get back to 75%\./)).toBeInTheDocument();
  expect(within(box).queryByText("Physics")).toBeNull();
});

test("with nobody below the line the folder says so", async () => {
  subjectAttendanceAPI.getOverview.mockResolvedValue({ ...OVERVIEW, subjects: [OVERVIEW.subjects[1]] });
  await renderPage();
  expect(within(screen.getByTestId("needs-attention")).getByText(/every subject is at 75% or more/i)).toBeInTheDocument();
});

test("the numbers strip shows the totals", async () => {
  await renderPage();
  const strip = screen.getByLabelText("Attendance in numbers");
  expect(within(strip).getByText(`Total ${Y}`)).toBeInTheDocument();
  expect(within(strip).getByText("4")).toBeInTheDocument(); // 1 + 2 + 1 attended
  expect(within(strip).getByText(/across 3 class days/)).toBeInTheDocument();
});

test("a failed overview or no subjects says nothing about attention, rather than all clear", async () => {
  subjectAttendanceAPI.getOverview.mockRejectedValue(new Error("down"));
  const view = render(<AttendanceSkylinePage />);
  await waitFor(() => expect(view.container.querySelector("[data-key]")).not.toBeNull());
  await screen.findByTestId("selected-day");
  await act(async () => { jest.advanceTimersByTime(20); });
  expect(screen.queryByTestId("needs-attention")).toBeNull();
});
