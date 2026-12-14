import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import NextUpFolder from "./NextUpFolder";
import ExamCalendar from "./ExamCalendar";

const NOW = new Date(2026, 11, 14, 8, 42);
const X = (id, title, type, date, time, extra = {}) => ({ id, title, type, date, time, isDone: false, ...extra });

test("the countdown counts to the next exam and mentions what else is due today", () => {
  render(<NextUpFolder now={NOW} exams={[
    X("q", "Quiz 2", "Quiz", "2026-12-14", "08:00", { subjectName: "IoT" }),
    X("f", "Final exam", "Exam", "2026-12-18", "09:00", { subjectName: "ADMS", location: "Hall A", duration: 180 }),
  ]} />);
  const f = screen.getByTestId("next-up");
  expect(f).toHaveTextContent("Next exam");
  expect(f).toHaveTextContent("ADMS: Final exam");
  expect(f).toHaveTextContent("Hall A · 3 hours");
  expect(screen.getByRole("timer")).toHaveAccessibleName("4 days, 0 hours and 18 minutes to go");
  expect(f).toHaveTextContent("Today: IoT Quiz 2 at 8:00 AM");
});

test("with nothing ahead it says so", () => {
  render(<NextUpFolder now={NOW} exams={[]} />);
  expect(screen.getByTestId("next-up")).toHaveTextContent(/Nothing coming up/);
});

test("the calendar starts on this month, steps months, and comes back with Today", () => {
  const onEdit = jest.fn();
  render(<ExamCalendar today={NOW} onEdit={onEdit} exams={[X("f", "Final exam", "Exam", "2026-12-18", "09:00"), X("j", "Lab report", "Submission", "2027-01-04", "17:00")]} />);
  const cal = screen.getByTestId("exam-calendar");
  expect(within(cal).getByRole("heading")).toHaveTextContent("December 2026");
  expect(within(screen.getByTestId("day-2026-12-14")).getByText("TODAY")).toBeInTheDocument();
  fireEvent.click(within(screen.getByTestId("day-2026-12-18")).getByRole("button", { name: /Final exam, Exam, Fri, Dec 18, 9:00 AM/ }));
  expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: "f" }));
  fireEvent.click(screen.getByRole("button", { name: "Next month" }));
  expect(within(cal).getByRole("heading")).toHaveTextContent("January 2027");
  expect(within(screen.getByTestId("day-2027-01-04")).getByRole("button", { name: /Lab report/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Today" }));
  expect(within(cal).getByRole("heading")).toHaveTextContent("December 2026");
});
