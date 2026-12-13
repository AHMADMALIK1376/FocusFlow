import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { subjectBeads, beadsFor, beadKind, SubjectBreakdown } from "./AttendanceSkylinePage";

jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
const mockOverview = jest.fn();
jest.mock("../services/api", () => ({ subjectAttendanceAPI: { getOverview: (...a) => mockOverview(...a) } }));

const BY_DATE = {
  "2026-10-02": { date: "2026-10-02", classes: [{ subjectId: 1, name: "Web Engineering", status: "Absent" }] },
  "2026-09-30": { date: "2026-09-30", classes: [{ subjectId: 1, name: "Web Engineering", status: "Present" }, { subjectId: 2, name: "AI", status: "Late" }] },
  "2026-10-05": { date: "2026-10-05", classes: [{ subjectId: 1, name: "Web Engineering", status: "Excused" }] },
  "2025-12-01": { date: "2025-12-01", classes: [{ subjectId: 1, name: "Web Engineering", status: "Present" }] },
};

test("beads are grouped per subject, oldest first, for the chosen year only", () => {
  const map = subjectBeads(BY_DATE, 2026);
  expect(beadsFor(map, { id: 1, name: "Web Engineering" }).map((b) => [b.date, b.status])).toEqual([
    ["2026-09-30", "Present"], ["2026-10-02", "Absent"], ["2026-10-05", "Excused"],
  ]);
  expect(beadsFor(map, { id: 2, name: "AI" })).toHaveLength(1);
  expect(beadsFor(map, { id: 9, name: "Nothing" })).toEqual([]);
  expect(beadsFor(subjectBeads(BY_DATE, 2025), { id: 1, name: "Web Engineering" })).toHaveLength(1);
});

test("an older server without subject ids still matches by name", () => {
  const map = subjectBeads({ "2026-10-01": { classes: [{ name: "AI", status: "Present" }] } }, 2026);
  expect(beadsFor(map, { id: 2, name: "AI" })).toHaveLength(1);
});

test("each status gets its own bead", () => {
  expect(beadKind("Present")).toBe("attended");
  expect(beadKind("Late")).toBe("late");
  expect(beadKind("Absent")).toBe("missed");
  expect(beadKind("Excused")).toBe("excused");
  // A class that never happened is its own thing, and never drawn as a miss.
  expect(beadKind("Cancelled")).toBe("notHeld");
});

test("each subject row shows its beads and only the percentage; pointing at it pops up the numbers and missed dates", async () => {
  mockOverview.mockResolvedValue({
    overallPercentage: 67,
    subjects: [{ id: 1, name: "Web Engineering", code: "CS301", color: "#7C3AED", present: 1, late: 0, absent: 1, percentage: 50, isAtRisk: true }],
  });
  render(<SubjectBreakdown byDate={BY_DATE} year={2026} />);
  const row = await screen.findByRole("button", { name: /Web Engineering, 50%, 1 attended, 1 missed/ });
  expect(row.querySelectorAll("[data-testid=bead]")).toHaveLength(3);
  expect(Array.from(row.querySelectorAll("[data-testid=bead]")).map((b) => b.dataset.kind)).toEqual(["attended", "missed", "excused"]);
  expect(screen.getByText("50%")).toBeInTheDocument();
  expect(screen.queryByText(/1 attended · 1 missed/)).toBeNull();
  expect(screen.queryByRole("tooltip")).toBeNull();

  fireEvent.mouseEnter(row);
  const pop = screen.getByRole("tooltip");
  expect(pop).toHaveTextContent("1 attended · 1 missed");
  expect(pop).toHaveTextContent(/Missed on/i);
  expect(pop).toHaveTextContent(/Oct 2/);
  expect(row).toHaveAttribute("aria-describedby", "subject-pop");
  fireEvent.mouseLeave(row);
  expect(screen.queryByRole("tooltip")).toBeNull();

  fireEvent.focus(row);
  expect(screen.getByRole("tooltip")).toBeInTheDocument();
  fireEvent.blur(row);
  expect(screen.queryByRole("tooltip")).toBeNull();
});

test("a subject with nothing missed says so in its pop-up", async () => {
  mockOverview.mockResolvedValue({ overallPercentage: 100, subjects: [{ id: 2, name: "AI", color: "#059669", present: 0, late: 1, absent: 0, percentage: 100, isAtRisk: false }] });
  render(<SubjectBreakdown byDate={BY_DATE} year={2026} />);
  fireEvent.mouseEnter(await screen.findByRole("button", { name: /AI, 100%/ }));
  expect(screen.getByRole("tooltip")).toHaveTextContent("No classes missed.");
});

test("five subjects show and the rest scroll inside the card", async () => {
  const subjects = Array.from({ length: 7 }, (_, i) => ({ id: i, name: `Subject ${i}`, color: "#059669", present: 1, late: 0, absent: 0, percentage: 100 }));
  mockOverview.mockResolvedValue({ overallPercentage: 100, subjects });
  render(<SubjectBreakdown byDate={{}} year={2026} />);
  await screen.findByText("Subject 6");
  const list = screen.getByTestId("subject-list");
  expect(list).toHaveClass("hover-scroll", "overflow-y-auto");
  const rowH = parseInt(screen.getAllByTestId("bead-row")[0].style.height, 10);
  expect(parseInt(list.style.maxHeight, 10)).toBe(5 * rowH);
});

test("a subject with no classes marked this year says so", async () => {
  mockOverview.mockResolvedValue({ overallPercentage: null, subjects: [{ id: 5, name: "New Course", color: "#059669", percentage: null }] });
  render(<SubjectBreakdown byDate={{}} year={2026} />);
  expect(await screen.findByText("No classes marked in 2026")).toBeInTheDocument();
});

test("the pop-up closes on Escape, on a second tap, and when the page scrolls", async () => {
  mockOverview.mockResolvedValue({ overallPercentage: 50, subjects: [{ id: 1, name: "Web Engineering", color: "#7C3AED", present: 1, late: 0, absent: 1, percentage: 50, isAtRisk: true }] });
  render(<SubjectBreakdown byDate={BY_DATE} year={2026} />);
  const row = await screen.findByRole("button", { name: /Web Engineering/ });
  fireEvent.focus(row);
  fireEvent.keyDown(row, { key: "Escape" });
  expect(screen.queryByRole("tooltip")).toBeNull();
  fireEvent.click(row);
  expect(screen.getByRole("tooltip")).toBeInTheDocument();
  fireEvent.click(row);
  expect(screen.queryByRole("tooltip")).toBeNull();
  // A tap: pointer down on a closed row, then the browser's mouseenter, focus and click. It stays open.
  fireEvent.pointerDown(row);
  fireEvent.mouseEnter(row);
  fireEvent.focus(row);
  fireEvent.click(row);
  expect(screen.getByRole("tooltip")).toBeInTheDocument();
  fireEvent.scroll(window);
  expect(screen.queryByRole("tooltip")).toBeNull();
});

test("popPlacement keeps the card on screen", () => {
  const { popPlacement } = require("./AttendanceSkylinePage");
  const below = popPlacement({ top: 100, bottom: 160, right: 900 }, 800, 1200);
  expect(below).toEqual({ top: 166, right: 300, width: 288 });
  const above = popPlacement({ top: 700, bottom: 760, right: 900 }, 800, 1200);
  expect(above.bottom).toBe(106);
  expect(above.top).toBeUndefined();
  const phone = popPlacement({ top: 100, bottom: 160, right: 276 }, 640, 320);
  expect(phone.width).toBe(288);
  expect(320 - phone.right - phone.width).toBeGreaterThanOrEqual(8); // left edge stays on screen
});
