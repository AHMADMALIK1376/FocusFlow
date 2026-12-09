// The folder dashboard wires the app's data into the right cards (docs/superpowers/specs/2026-12-09-dashboard-folders.md).
import React from "react";
import { render, screen, within, act } from "@testing-library/react";
import Home from "./Home";

jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("react-i18next", () => ({ initReactI18next: { type: "3rdParty", init: () => {} }, useTranslation: () => ({ t: (k) => ({ "dashboard.goodMorning": "Good morning", "dashboard.goodAfternoon": "Good afternoon", "dashboard.goodEvening": "Good evening" }[k] || k) }) }));
jest.mock("../features/lms/useLmsAutoSync", () => () => {});
jest.mock("../components/dashboard/AttendanceHeatmap", () => () => <div data-testid="heatmap" />);
jest.mock("../components/auth/UserContext", () => ({ useUser: () => ({ userName: "Ahmad Malik" }) }));

const mockApp = {};
jest.mock("../components/context/AppContext", () => ({ useApp: () => mockApp }));
jest.mock("../preferences/usePreferences", () => ({
  usePreferences: () => ({ profile: { mascot: "cap" }, activeDashboard: { name: "Iqra University" }, updateActiveDashboard: () => {}, updateProfile: () => {} }),
}));
jest.mock("../services/api", () => ({
  gradeAPI: { getGpa: () => Promise.resolve({ cgpa: 3.4167 }) },
  examAPI: { getAll: () => Promise.reject(new Error("offline")) },
}));

const today = () => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];

beforeEach(() => {
  Object.keys(mockApp).forEach((k) => delete mockApp[k]);
  Object.assign(mockApp, {
    loading: false,
    tasks: [{ id: "t1", title: "DB report", completed: false, date: null }],
    timetable: [{ id: "r1", activity: "Gym", time: "21:00", repeatOn: [today()], completedDays: [] }],
    todaysClasses: [{ subjectId: "s1", subject: "Database Systems", code: "CS301", creditHours: 3, startTime: "09:00", endTime: "10:15", room: "204", lecturer: "Dr. Farah" }],
    attendanceSummary: { overallPercentage: 94, subjects: [{ id: "s1", name: "Database Systems", percentage: 94, isAtRisk: false }] },
  });
});

test("every card gets its data: greeting, attendance, classes, routine, assignments and CGPA", async () => {
  const { container } = render(<Home />);
  expect(screen.getByText("Iqra University")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Ahmad Malik\./);
  expect(container.querySelector("header").textContent).toMatch(/· 1 class today/);
  expect(within(screen.getByTestId("attendance-folder")).getByText("94%")).toBeInTheDocument();
  const row = screen.getByTestId("class-row");
  expect(within(row).getByText("CS301")).toBeInTheDocument();
  expect(within(row).getByText("94%")).toBeInTheDocument();
  expect(screen.getAllByTestId("routine-slice")).toHaveLength(1);
  expect(screen.getByText("DB report")).toBeInTheDocument();
  expect(screen.getByTestId("heatmap")).toBeInTheDocument();
  expect(await screen.findByText("3.42")).toBeInTheDocument();
  // exams failed to load: the folder still renders, all clear, and the rest of the page is unaffected
  expect(screen.getByText("All clear")).toBeInTheDocument();
});

test("a day with nothing in it still renders every card, with honest empty states", async () => {
  Object.assign(mockApp, { tasks: [], timetable: [], todaysClasses: [], attendanceSummary: null });
  render(<Home />);
  await act(async () => {}); // let the CGPA and exam requests settle
  expect(screen.getAllByText(/No classes today/).length).toBeGreaterThan(0);
  expect(screen.getByText("Free day")).toBeInTheDocument();
  expect(screen.getByText("No attendance marked yet")).toBeInTheDocument();
  expect(screen.getByText("Nothing on your routine today.")).toBeInTheDocument();
  expect(screen.getByText("No assignments yet.")).toBeInTheDocument();
});

test("shows the loader while the app's data is loading", async () => {
  mockApp.loading = true;
  render(<Home />);
  await act(async () => {});
  expect(screen.queryByTestId("attendance-folder")).toBeNull();
});
