import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import AttendanceSkylinePage from "./AttendanceSkylinePage";

// Pinned to the end of 2026: the chart only draws days that have already happened. Left on the real clock, these fail in a new year.
jest.useFakeTimers("modern").setSystemTime(new Date(2026, 11, 26, 12));

jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../features/account/useAccountYears", () => ({ useAccountYears: () => [2026] }));
jest.mock("../services/api", () => ({
  authAPI: { getMe: jest.fn() },
  subjectAttendanceAPI: { getAllForUser: jest.fn(), getOverview: jest.fn() },
  calendarOverrideAPI: { getAll: jest.fn() },
  examAPI: { getAll: jest.fn() },
  // The page also carries the moved-classes card now; these tests are about the chart.
  classMoveAPI: { getAll: jest.fn(() => Promise.resolve([])) },
  subjectAPI: { getAll: jest.fn(() => Promise.resolve([])) },
}));
const { subjectAttendanceAPI, calendarOverrideAPI, examAPI } = require("../services/api");

beforeEach(() => {
  subjectAttendanceAPI.getOverview.mockResolvedValue({ subjects: [] });
  subjectAttendanceAPI.getAllForUser.mockResolvedValue([
    { date: "2026-02-03", present: 1, absent: 0, late: 0, excused: 0, total: 1, percentage: 100,
      classes: [{ subjectId: "s1", name: "Compiler Construction", code: "CSC467", status: "Present" }] },
  ]);
  // Early February on purpose. The chart draws nothing for a day still in the future, so a
  // range near today would be counted differently depending on the clock and the timezone
  // of the machine running this — green here and red on a UTC runner a few hours behind.
  // A 9-day paper period plus a 1-day holiday = 10 marked days, whenever this is run.
  calendarOverrideAPI.getAll.mockResolvedValue([
    { id: "o1", kind: "exam_period", label: "Midterms", startDate: "2026-02-02", endDate: "2026-02-10" },
    { id: "o2", kind: "holiday", label: "Iqbal Day", startDate: "2026-01-19", endDate: "2026-01-19" },
  ]);
  examAPI.getAll.mockResolvedValue([{ id: "e1", title: "Compiler Construction Paper", date: "2026-02-03" }]);
  Element.prototype.getBoundingClientRect = function () { return { left: 10, top: 10, width: 600, height: 300, right: 610, bottom: 310 }; };
});

test("marked days are drawn with a dashed outline, and the chart says what that means", async () => {
  const view = render(<AttendanceSkylinePage />);
  expect(await screen.findByText(/Dashed days are marked off/)).toBeInTheDocument();
  await waitFor(() => expect(view.container.querySelectorAll("polygon[stroke-dasharray]").length).toBe(10));
});

test("a year with nothing marked draws no dashed days and no note", async () => {
  calendarOverrideAPI.getAll.mockResolvedValue([]);
  examAPI.getAll.mockResolvedValue([]);
  const view = render(<AttendanceSkylinePage />);
  await waitFor(() => expect(view.container.querySelector("[data-key]")).not.toBeNull());
  expect(view.container.querySelectorAll("polygon[stroke-dasharray]").length).toBe(0);
  expect(screen.queryByText(/Dashed days are marked off/)).toBeNull();
});

test("the chart still draws when the days-off calls fail", async () => {
  calendarOverrideAPI.getAll.mockRejectedValue(new Error("no table yet"));
  examAPI.getAll.mockRejectedValue(new Error("nope"));
  const view = render(<AttendanceSkylinePage />);
  await waitFor(() => expect(view.container.querySelector("[data-key]")).not.toBeNull());
  expect(view.container.querySelectorAll("polygon[stroke-dasharray]").length).toBe(0);
});
