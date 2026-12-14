import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import ExamsPage, { LIST_MAX } from "./ExamsPage";
import { ToastProvider } from "../components/ui";

const mockToggle = jest.fn();
const mockRemove = jest.fn();
jest.mock("../features/exams/useExams", () => ({
  useExams: () => ({ exams: global.__exams(), loading: false, refresh: jest.fn(), create: jest.fn(), update: jest.fn(), toggle: (...a) => global.__toggle(...a), remove: (...a) => global.__remove(...a) }),
}));
jest.mock("../features/subjects/useSubjects", () => ({ useSubjects: () => ({ subjects: [] }) }));
jest.mock("../features/scanner/ScanImportModal", () => () => null);
jest.mock("../components/charts/DeadlineSkyline", () => {
  const actual = jest.requireActual("../components/charts/DeadlineSkyline");
  return { __esModule: true, ...actual, default: () => <div data-testid="skyline" /> };
});

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
const X = (id, title, type, date, extra = {}) => ({ id, title, type, date, time: "09:00", isDone: false, subjectName: "Artificial Intelligence", subjectColor: "#2f9a6a", ...extra });
const EXAMS = [
  X("o", "Assignment 3", "Assignment", inDays(-4)),
  X("t", "Quiz 2", "Quiz", inDays(0), { time: "23:59", location: "LR14", duration: 20 }),
  X("w", "Final exam", "Exam", inDays(4), { location: "Hall A", duration: 180, notes: "Chapters 6 to 11" }),
  X("l", "Lab report", "Submission", inDays(21)),
  X("d", "Midterm", "Exam", inDays(-50), { isDone: true }),
];

beforeAll(() => { global.__toggle = mockToggle; global.__remove = mockRemove; });
beforeEach(() => { global.__exams = () => EXAMS; mockToggle.mockClear(); mockRemove.mockClear(); });
const page = () => render(<ToastProvider><ExamsPage /></ToastProvider>);

test("one summary strip, the skyline with the countdown beside it", () => {
  page();
  const strip = screen.getByRole("region", { name: "Exams in numbers" });
  expect(within(strip).getByText("Upcoming").nextSibling).toHaveTextContent("4");
  expect(within(strip).getByText("Overdue").nextSibling).toHaveTextContent("1");
  expect(within(strip).getByText("Done").nextSibling).toHaveTextContent("1");
  expect(screen.getByTestId("skyline")).toBeInTheDocument();
  const next = screen.getByTestId("next-up");
  expect(next).toHaveTextContent(/Next quiz|Next exam/);
  expect(within(next).getByRole("timer")).toBeInTheDocument();
});

test("a folder per time, each list capped so long ones scroll inside", () => {
  page();
  expect(screen.getByTestId("section-overdue")).toHaveTextContent("OVERDUE · 1");
  expect(screen.getByTestId("section-today")).toHaveTextContent("TODAY · 1");
  expect(screen.getByTestId("section-week")).toHaveTextContent("THIS WEEK · 1");
  expect(screen.getByTestId("section-later")).toHaveTextContent("LATER · 1");
  expect(screen.getByTestId("section-done")).toHaveTextContent("DONE · 1");
  const list = within(screen.getByTestId("section-week")).getByRole("list");
  expect(list.style.maxHeight).toBe(LIST_MAX);
  expect(list).toHaveClass("overflow-y-auto", "hover-scroll");
  expect(within(screen.getByTestId("section-overdue")).getByText("4 days ago")).toHaveClass("text-focus-ink");
  expect(within(screen.getByTestId("section-week")).getByText(/Hall A · 180 min/)).toBeInTheDocument();
});

test("ticking and deleting still work", () => {
  jest.spyOn(window, "confirm").mockReturnValue(true);
  page();
  fireEvent.click(screen.getByRole("checkbox", { name: "Done: Lab report" }));
  expect(screen.getByRole("checkbox", { name: "Done: Midterm" })).toHaveAttribute("aria-checked", "true");
  expect(mockToggle).toHaveBeenCalledWith("l");
  fireEvent.click(screen.getByRole("button", { name: "Delete Lab report" }));
  expect(mockRemove).toHaveBeenCalledWith("l");
  window.confirm.mockRestore();
});

test("the Folders / Calendar switch swaps the list for the date sheet; a calendar item opens for editing", () => {
  page();
  const sw = screen.getByRole("radiogroup", { name: "Exams view" });
  expect(within(sw).getByRole("radio", { name: /Folders/ })).toHaveAttribute("aria-checked", "true");
  fireEvent.click(within(sw).getByRole("radio", { name: /Calendar/ }));
  expect(screen.queryByTestId("section-week")).toBeNull();
  const cal = screen.getByTestId("exam-calendar");
  const today = within(cal).getByTestId(`day-${inDays(0)}`);
  expect(today).toHaveClass("ring-2");
  const chip = within(today).getByRole("button", { name: /Quiz 2, Quiz/ });
  fireEvent.mouseEnter(chip);
  expect(screen.getByRole("tooltip")).toHaveTextContent("LR14");
  fireEvent.click(chip);
  expect(screen.queryByRole("tooltip")).toBeNull(); // the pop-up closes when the editor opens
  expect(screen.getByRole("dialog")).toHaveTextContent("Edit item");
  expect(screen.getByDisplayValue("Quiz 2")).toBeInTheDocument();
});

test("with nothing scheduled: the empty state, no switch", () => {
  global.__exams = () => [];
  page();
  expect(screen.getByText("Nothing scheduled")).toBeInTheDocument();
  expect(screen.queryByRole("radiogroup", { name: "Exams view" })).toBeNull();
});
