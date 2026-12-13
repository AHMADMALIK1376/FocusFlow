import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import MovedClassesPanel, { slotsOf, slotLabel } from "./MovedClassesPanel";

const mockApi = { getAll: jest.fn(), create: jest.fn(), remove: jest.fn(), subjects: jest.fn() };
jest.mock("../../services/api", () => ({
  classMoveAPI: {
    getAll: (...a) => mockApi.getAll(...a),
    create: (...a) => mockApi.create(...a),
    remove: (...a) => mockApi.remove(...a),
  },
  subjectAPI: { getAll: (...a) => mockApi.subjects(...a) },
  calendarOverrideAPI: { getAll: jest.fn(() => Promise.resolve([])) },
}));
const api = mockApi;

const SUBJECTS = [
  { id: "s1", name: "Compiler Construction", schedule: [{ id: "cc", day: "Tuesday", start: "13:15", end: "15:20" }] },
  { id: "s2", name: "ADBMS Lab", schedule: [{ id: "db", day: "Tuesday", start: "08:00", end: "11:05" }] },
];

beforeEach(() => {
  api.getAll.mockReset().mockResolvedValue([]);
  api.create.mockReset().mockResolvedValue({ id: "m9", clashes: [] });
  api.remove.mockReset().mockResolvedValue({ success: true });
  api.subjects.mockReset().mockResolvedValue(SUBJECTS);
});

const set = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

test("a slot reads as its subject, day and time", () => {
  expect(slotLabel("Compiler Construction", { day: "Tuesday", start: "13:15" })).toBe("Compiler Construction · Tuesday 13:15");
});

test("every timetable slot is offered, and archived subjects are left out", () => {
  const slots = slotsOf([...SUBJECTS, { id: "s3", name: "Old Subject", isArchived: true, schedule: [{ id: "x", day: "Monday" }] }]);
  expect(slots.map((s) => s.id).sort()).toEqual(["cc", "db"]);
  expect(slotsOf([])).toEqual([]);
  expect(slotsOf(undefined)).toEqual([]);
  // A subject with no timetable rows contributes nothing rather than breaking.
  expect(slotsOf([{ id: "s4", name: "No slots" }])).toEqual([]);
});

test("with no timetable at all it says to add a class first", async () => {
  api.subjects.mockResolvedValue([]);
  render(<MovedClassesPanel />);
  expect(await screen.findByText("No timetable yet")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /move a class/i })).toBeDisabled();
});

test("moving a class sends the date it was due and the date it is now", async () => {
  render(<MovedClassesPanel />);
  await screen.findByText("Nothing moved");
  fireEvent.click(screen.getByRole("button", { name: /move a class/i }));

  set(/which class/i, "cc");
  set(/was due on/i, "2026-10-10");
  set(/now on/i, "2026-10-11");
  set(/new start/i, "10:00");
  set(/new end/i, "12:00");
  set(/note/i, "Sir moved it");
  fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

  await waitFor(() => expect(api.create).toHaveBeenCalledWith({
    scheduleId: "cc", fromDate: "2026-10-10", toDate: "2026-10-11",
    startTime: "10:00", endTime: "12:00", note: "Sir moved it",
  }));
});

test("calling a class off sends no new date and hides the date and time fields", async () => {
  render(<MovedClassesPanel />);
  await screen.findByText("Nothing moved");
  fireEvent.click(screen.getByRole("button", { name: /move a class/i }));
  expect(screen.getByLabelText(/now on/i)).toBeInTheDocument();

  set(/what happened/i, "off");
  expect(screen.queryByLabelText(/now on/i)).toBeNull();
  expect(screen.queryByLabelText(/new start/i)).toBeNull();

  set(/which class/i, "cc");
  set(/was due on/i, "2026-10-10");
  fireEvent.click(screen.getByRole("button", { name: /^save$/i }));
  await waitFor(() => expect(api.create).toHaveBeenCalledWith({
    scheduleId: "cc", fromDate: "2026-10-10", note: "",
  }));
});

test("a clash is shown as a warning, and the move is still saved", async () => {
  api.create.mockResolvedValue({
    id: "m9",
    clashes: [{ a: "ADBMS Lab", b: "Compiler Construction", aAt: "08:00–11:05", bAt: "09:00–10:30" }],
  });
  render(<MovedClassesPanel />);
  await screen.findByText("Nothing moved");
  fireEvent.click(screen.getByRole("button", { name: /move a class/i }));
  set(/which class/i, "cc");
  fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

  expect(await screen.findByText(/two classes at once/i)).toBeInTheDocument();
  expect(screen.getByText(/ADBMS Lab \(08:00–11:05\) and Compiler Construction \(09:00–10:30\)/)).toBeInTheDocument();
  expect(api.create).toHaveBeenCalled();           // saved, not refused
  expect(api.getAll).toHaveBeenCalledTimes(2);     // and the list reloaded
});

test("a refused save keeps the form open and says why", async () => {
  api.create.mockRejectedValue(new Error("That class is not on your timetable."));
  render(<MovedClassesPanel />);
  await screen.findByText("Nothing moved");
  fireEvent.click(screen.getByRole("button", { name: /move a class/i }));
  fireEvent.click(screen.getByRole("button", { name: /^save$/i }));
  expect(await screen.findByText("That class is not on your timetable.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^save$/i })).toBeInTheDocument();
});

test("the list says what moved where, and a called-off class reads differently", async () => {
  api.getAll.mockResolvedValue([
    { id: "m1", scheduleId: "cc", subjectName: "Compiler Construction", fromDate: "2026-10-10", toDate: "2026-10-11", startTime: "10:00", endTime: "12:00" },
    { id: "m2", scheduleId: "db", subjectName: "ADBMS Lab", fromDate: "2026-10-13", toDate: null },
  ]);
  render(<MovedClassesPanel />);
  expect(await screen.findByText("Moved")).toBeInTheDocument();
  expect(screen.getByText("Called off")).toBeInTheDocument();
  expect(screen.getByText(/10 Oct 2026 → 11 Oct 2026, 10:00–12:00/)).toBeInTheDocument();
});

test("putting a class back deletes the move", async () => {
  api.getAll.mockResolvedValue([{ id: "m1", subjectName: "Compiler Construction", fromDate: "2026-10-10", toDate: "2026-10-11" }]);
  render(<MovedClassesPanel />);
  await screen.findByText("Moved");
  fireEvent.click(screen.getByRole("button", { name: /put it back/i }));
  await waitFor(() => expect(api.remove).toHaveBeenCalledWith("m1"));
});

test("it is a folder with a + button that opens and closes the form", async () => {
  render(<MovedClassesPanel />);
  await screen.findByText("Nothing moved");
  expect(screen.getByTestId("moved-classes-folder")).toHaveTextContent(/moved classes/i);
  const plus = screen.getByRole("button", { name: "Move a class" });
  expect(plus).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(plus);
  expect(plus).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByLabelText(/which class/i)).toBeInTheDocument();
  fireEvent.click(plus);
  expect(screen.queryByLabelText(/which class/i)).toBeNull();
});

test("it is a blue folder whose list scrolls inside it", async () => {
  render(<MovedClassesPanel />);
  await screen.findByText("Nothing moved");
  const folder = screen.getByTestId("moved-classes-folder");
  expect(folder).toHaveAttribute("data-tone", "info");
  expect(folder).toHaveClass("hover-scroll-host");
});
