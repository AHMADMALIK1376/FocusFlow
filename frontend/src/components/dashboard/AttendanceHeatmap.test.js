import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import AttendanceHeatmap, { CHART_H } from "./AttendanceHeatmap";
import { buildSkyline } from "../../features/attendance/skylineShapes";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }), { virtual: true });
jest.mock("../../features/account/useAccountYears", () => ({ useAccountYears: () => [2026] }));
jest.mock("../../services/api", () => ({ subjectAttendanceAPI: { getAllForUser: jest.fn() } }));
const { subjectAttendanceAPI } = require("../../services/api");

const rec = (date, present, absent = 0) => ({ date, present, late: 0, absent, excused: 0, total: present + absent, classes: [] });
const TODAY = new Date(2026, 11, 13);
const BY_DATE = {
  "2026-10-06": rec("2026-10-06", 2),
  "2026-10-08": rec("2026-10-08", 3),
  "2026-10-13": rec("2026-10-13", 0, 2), // a class day with nothing attended breaks the streak
  "2026-10-15": rec("2026-10-15", 1),
  "2026-10-20": rec("2026-10-20", 2),
};

describe("buildSkyline", () => {
  test("draws only the term's weeks, with the year's numbers", () => {
    const sky = buildSkyline(BY_DATE, 2026, TODAY);
    expect(sky.towers.length % 7).toBe(0);
    expect(sky.towers.length).toBeLessThan(120); // a term, not all 365 days
    expect(sky.towers.length).toBeGreaterThanOrEqual(8 * 7);
    expect(sky.stats.total).toBe(8);
    expect(sky.stats.classDayCount).toBe(5);
    expect(sky.stats.busiest.attended).toBe(3);
    expect(sky.stats.longest.len).toBe(2);
    expect(sky.stats.current.len).toBe(2);
    expect(sky.range).toBe("Oct to Oct");
    // A first class late in a week that straddles two months starts the label at that month.
    expect(buildSkyline({ "2026-09-29": rec("2026-09-29", 1), "2026-12-01": rec("2026-12-01", 1) }, 2026, TODAY).range).toBe("Sep to Dec");
    expect(sky.months.map((m) => m.label)).toContain("Oct");
    expect(sky.days).toHaveLength(7);
  });

  test("towers are drawn back to front, and a busier day is taller", () => {
    const sky = buildSkyline(BY_DATE, 2026, TODAY);
    const orders = sky.towers.map((t) => t.order);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    const height = (t) => { const ys = t.left.split(" ").map((p) => +p.split(",")[1]); return Math.max(...ys) - Math.min(...ys); };
    const t3 = sky.towers.find((t) => t.key === "2026-10-08");
    const t1 = sky.towers.find((t) => t.key === "2026-10-15");
    expect(height(t3)).toBeGreaterThan(height(t1));
  });

  test("a very busy day is scaled down so it still fits", () => {
    const sky = buildSkyline({ "2026-10-08": rec("2026-10-08", 9) }, 2026, TODAY);
    const t = sky.towers.find((x) => x.key === "2026-10-08");
    const ys = t.left.split(" ").map((p) => +p.split(",")[1]);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(58 + 10);
  });

  test("future days and empty years draw flat tiles", () => {
    const sky = buildSkyline({ "2026-12-20": rec("2026-12-20", 3) }, 2026, TODAY);
    expect(sky.stats.total).toBe(0);
    expect(sky.towers.every((t) => !t.hasClass)).toBe(true);
    expect(sky.towers.length).toBe(365); // nothing to zoom into: the whole year
  });
});

describe("the card", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(TODAY);
    subjectAttendanceAPI.getAllForUser.mockResolvedValue(Object.values(BY_DATE));
  });
  afterEach(() => jest.useRealTimers());

  test("keeps the old heatmap's height and shows the numbers beside the chart", async () => {
    const { container } = render(<AttendanceHeatmap />);
    await screen.findByRole("img", { name: /8 classes attended/ });
    const area = screen.getByTestId("skyline-area");
    expect(area.style.height).toBe(`${CHART_H}px`);
    // the row itself is pinned, so a wide card cannot grow the chart past it
    expect(area.style.gridTemplateRows).toBe(`${CHART_H}px`);
    expect(area).toHaveClass("overflow-hidden");
    expect(CHART_H).toBe(160);
    expect(screen.getByText("8")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /8 classes attended on 5 class days/ })).toBeInTheDocument();
  });

  test("pointing at a tower shows its day; clicking opens the Attendance page", async () => {
    const { container } = render(<AttendanceHeatmap />);
    await screen.findByRole("img", { name: /8 classes attended/ });
    const g = container.querySelector('[data-key="2026-10-08"] polygon');
    fireEvent.pointerMove(g);
    expect(screen.getByText("3 classes attended")).toBeInTheDocument();
    fireEvent.pointerLeave(screen.getByRole("img", { name: /attendance skyline/i }));
    expect(screen.queryByText("3 classes attended")).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: /open the 3d attendance skyline/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/attendance");
    fireEvent.click(screen.getByRole("button", { name: /open the full skyline/i }));
    expect(mockNavigate).toHaveBeenCalledTimes(2);
  });

  test("with no attendance it says how to start", async () => {
    subjectAttendanceAPI.getAllForUser.mockResolvedValue([]);
    render(<AttendanceHeatmap />);
    expect(await screen.findByText(/mark attendance on a subject page/i)).toBeInTheDocument();
  });
});

test("computeStreaks lives in the shared rules", () => {
  const { computeStreaks } = require("../../features/attendance/skylineRules");
  const d = (n) => new Date(2026, 9, n);
  const r = computeStreaks([{ date: d(1), attended: 1 }, { date: d(2), attended: 2 }, { date: d(3), attended: 0 }, { date: d(4), attended: 1 }]);
  expect(r.longest).toEqual({ len: 2, start: d(1), end: d(2) });
  expect(r.current).toEqual({ len: 1, start: d(4), end: d(4) });
});
