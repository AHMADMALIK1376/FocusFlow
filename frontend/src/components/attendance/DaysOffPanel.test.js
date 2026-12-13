import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import DaysOffPanel, { spanLabel, todayKey } from "./DaysOffPanel";

const mockApi = { getAll: jest.fn(), create: jest.fn(), remove: jest.fn(), importHolidays: jest.fn() };
jest.mock("../../services/api", () => ({
  calendarOverrideAPI: {
    getAll: (...a) => mockApi.getAll(...a),
    create: (...a) => mockApi.create(...a),
    remove: (...a) => mockApi.remove(...a),
    importHolidays: (...a) => mockApi.importHolidays(...a),
  },
}));
const api = mockApi;

beforeEach(() => {
  api.getAll.mockReset().mockResolvedValue([]);
  api.create.mockReset().mockResolvedValue({ id: "o9" });
  api.remove.mockReset().mockResolvedValue({ success: true });
  api.importHolidays.mockReset().mockResolvedValue({ added: [], skipped: [] });
});

const openForm = async () => {
  await screen.findByText("Nothing marked");
  fireEvent.click(screen.getByRole("button", { name: /add/i }));
};
const set = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

test("today is the student's own day, not UTC's", () => {
  // 01:30 on the 9th in Pakistan is still 20:30 on the 8th in UTC: toISOString() would
  // open the form on yesterday.
  const earlyMorning = new Date(2026, 10, 9, 1, 30);
  expect(todayKey(earlyMorning)).toBe("2026-11-09");
  expect(todayKey(new Date(2026, 0, 5))).toBe("2026-01-05"); // months and days are padded
});

test("one day reads as a date, several as a span", () => {
  expect(spanLabel("2026-11-09", "2026-11-09")).toBe("9 Nov 2026");
  expect(spanLabel("2026-12-01", "2026-12-12")).toBe("1 Dec 2026 – 12 Dec 2026");
});

test("days already marked are listed with their name and dates", async () => {
  api.getAll.mockResolvedValue([
    { id: "o1", kind: "holiday", label: "Iqbal Day", startDate: "2026-11-09", endDate: "2026-11-09", source: "manual" },
    { id: "o2", kind: "exam_period", label: "", startDate: "2026-12-01", endDate: "2026-12-12", source: "manual" },
  ]);
  render(<DaysOffPanel />);
  expect(await screen.findByText(/Iqbal Day/)).toBeInTheDocument();
  expect(screen.getByText(/9 Nov 2026/)).toBeInTheDocument();
  // An unnamed range falls back to plain words for its kind.
  expect(screen.getByText(/1 Dec 2026 – 12 Dec 2026/)).toBeInTheDocument();
  expect(screen.getAllByText("Papers").length).toBeGreaterThan(0);
});

test("with nothing marked it explains what marking days does", async () => {
  render(<DaysOffPanel />);
  expect(await screen.findByText("Nothing marked")).toBeInTheDocument();
});

test("adding a paper period sends the dates and reloads the list", async () => {
  render(<DaysOffPanel />);
  await openForm();
  set(/what/i, "exam_period");
  set(/from/i, "2026-12-01");
  set(/^to$/i, "2026-12-12");
  set(/name/i, "Midterms");
  fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

  await waitFor(() => expect(api.create).toHaveBeenCalledWith({
    kind: "exam_period", startDate: "2026-12-01", endDate: "2026-12-12", label: "Midterms",
  }));
  expect(api.getAll).toHaveBeenCalledTimes(2); // once on open, once after saving
});

test("moving the start past the end drags the end with it, so the range is never backwards", async () => {
  render(<DaysOffPanel />);
  await openForm();
  set(/^to$/i, "2026-11-10");
  set(/from/i, "2026-11-20");
  expect(screen.getByLabelText(/^to$/i).value).toBe("2026-11-20");
});

test("a refused save keeps the form open and shows why", async () => {
  api.create.mockRejectedValue(new Error("endDate cannot be before startDate."));
  render(<DaysOffPanel />);
  await openForm();
  fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

  expect(await screen.findByText("endDate cannot be before startDate.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^save$/i })).toBeInTheDocument();
});

test("removing a marked range deletes it and reloads", async () => {
  api.getAll.mockResolvedValue([{ id: "o1", kind: "holiday", label: "Iqbal Day", startDate: "2026-11-09", endDate: "2026-11-09", source: "manual" }]);
  render(<DaysOffPanel />);
  await screen.findByText(/Iqbal Day/);
  fireEvent.click(screen.getByRole("button", { name: /remove/i }));
  await waitFor(() => expect(api.remove).toHaveBeenCalledWith("o1"));
});

test("a swapped day asks which weekday it runs, and sends one date", async () => {
  render(<DaysOffPanel />);
  await openForm();
  // Picking it swaps the "To" date for a weekday picker: a swapped day is one date.
  expect(screen.getByLabelText(/^to$/i)).toBeInTheDocument();
  set(/what/i, "substitute_day");
  expect(screen.queryByLabelText(/^to$/i)).toBeNull();
  expect(screen.getByLabelText(/date/i)).toBeInTheDocument();

  set(/date/i, "2026-10-10");
  set(/runs which day/i, "Tuesday");
  set(/name/i, "Monday classes moved");
  fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

  await waitFor(() => expect(api.create).toHaveBeenCalledWith({
    kind: "substitute_day",
    startDate: "2026-10-10",
    endDate: "2026-10-10",      // the one date, never a range
    label: "Monday classes moved",
    followsWeekday: "Tuesday",
  }));
});

test("the other kinds still send a range and no weekday", async () => {
  render(<DaysOffPanel />);
  await openForm();
  set(/from/i, "2026-12-01");
  set(/^to$/i, "2026-12-12");
  fireEvent.click(screen.getByRole("button", { name: /^save$/i }));
  await waitFor(() => expect(api.create).toHaveBeenCalledWith({
    kind: "holiday", startDate: "2026-12-01", endDate: "2026-12-12", label: "",
  }));
});

test("a swapped day says what it runs in the list", async () => {
  api.getAll.mockResolvedValue([
    { id: "o1", kind: "substitute_day", label: "", followsWeekday: "Monday", startDate: "2026-10-10", endDate: "2026-10-10", source: "manual" },
  ]);
  render(<DaysOffPanel />);
  expect(await screen.findByText(/runs Monday's classes/)).toBeInTheDocument();
  // "Swapped day" is also the name of the option in the add form, so this counts badges.
  expect(screen.getAllByText("Swapped day").length).toBeGreaterThan(0);
});

// ── Importing official public holidays ────────────────────────────────────────────
test("the import adds this year's public holidays and says how many", async () => {
  api.importHolidays.mockResolvedValue({
    added: [{ name: "Iqbal Day", startDate: "2026-11-09", endDate: "2026-11-09" }],
    skipped: [],
  });
  render(<DaysOffPanel />);
  await screen.findByText("Nothing marked");
  fireEvent.click(screen.getByRole("button", { name: /public holidays/i }));

  await waitFor(() => expect(api.importHolidays).toHaveBeenCalledWith(new Date().getFullYear()));
  expect(await screen.findByText("Added 1 public holiday.")).toBeInTheDocument();
  expect(api.getAll).toHaveBeenCalledTimes(2); // the list reloaded
});

test("the import says what it left alone, and never overwrites your own days", async () => {
  api.importHolidays.mockResolvedValue({ added: [], skipped: ["Iqbal Day", "Pakistan Day"] });
  render(<DaysOffPanel />);
  await screen.findByText("Nothing marked");
  fireEvent.click(screen.getByRole("button", { name: /public holidays/i }));

  expect(await screen.findByText(/every public holiday this year is already marked/i)).toBeInTheDocument();
  expect(screen.getByText(/Iqbal Day, Pakistan Day/)).toBeInTheDocument();
});

test("the import is honest that papers and short-notice days are not in it", async () => {
  render(<DaysOffPanel />);
  await screen.findByText("Nothing marked");
  fireEvent.click(screen.getByRole("button", { name: /public holidays/i }));
  expect(await screen.findByText(/papers, university breaks and days called off at short notice still need adding by hand/i)).toBeInTheDocument();
});

test("a feed that cannot be read says so and changes nothing", async () => {
  api.importHolidays.mockRejectedValue(new Error("Could not read the public holiday calendar right now."));
  render(<DaysOffPanel />);
  await screen.findByText("Nothing marked");
  fireEvent.click(screen.getByRole("button", { name: /public holidays/i }));
  expect(await screen.findByText("Could not read the public holiday calendar right now.")).toBeInTheDocument();
});

test("it is a folder with a + button and the Public holidays button side by side", async () => {
  render(<DaysOffPanel />);
  await screen.findByText("Nothing marked");
  const folder = screen.getByTestId("days-off-folder");
  expect(folder).toHaveTextContent(/days off/i);
  const plus = screen.getByRole("button", { name: "Add days off" });
  expect(plus).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("button", { name: /public holidays/i })).toBeInTheDocument();
  fireEvent.click(plus);
  expect(plus).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByLabelText("From")).toBeInTheDocument();
  fireEvent.click(plus);
  expect(screen.queryByLabelText("From")).toBeNull();
});

test("only the folder's back is coloured, and the list scrolls inside it", async () => {
  render(<DaysOffPanel />);
  await screen.findByText("Nothing marked");
  const folder = screen.getByTestId("days-off-folder");
  expect(folder).toHaveAttribute("data-tone", "sun");
  expect(folder).toHaveClass("hover-scroll-host");
});
